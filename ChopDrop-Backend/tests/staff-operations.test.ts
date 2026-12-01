import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";

import request from "supertest";
import { z } from "zod";

import { createApp } from "../src/app";
import { config } from "../src/shared/config/env";
import { closeDatabasePool, getDatabasePool } from "../src/shared/database/postgres";
import {
  errorCode,
  getOrderState,
  parseJson,
  placePickupOrder,
  registerCustomer,
  resetStaffChallenges,
  staffLogin,
  staffOtpSchema,
  vendorEmailFor,
  uniqueEmail,
} from "./helpers/fixtures";

const skipDatabaseTests = !config.databaseUrl;
const SUPER_ADMIN_EMAIL = "superadmin@chopdrop.test";

void describe("staff sign-in", { skip: skipDatabaseTests }, () => {
  const app = createApp();

  void it("issues a code to an active vendor and signs them in with the VENDOR role", async () => {
    const { email } = await vendorEmailFor("mama-rose-kitchen");
    const session = await staffLogin(app, email);
    assert.equal(session.role, "VENDOR");
  });

  void it("answers unknown and customer emails exactly like staff ones, without issuing a code", async () => {
    const customerEmail = "amina.customer@chopdrop.test";
    for (const email of [uniqueEmail("nobody"), customerEmail]) {
      const response = await request(app).post("/api/v1/auth/staff/otp/request").send({ email }).expect(202);
      const body = staffOtpSchema.parse(parseJson(response.text)).data;
      assert.equal(body.developmentOtp, undefined);
      assert.deepEqual(Object.keys(body).sort(), ["email", "expiresInMinutes", "resendAfterSeconds"]);
    }
    const challenges = await getDatabasePool().query(
      `select 1 from otp_challenges where email = $1 and purpose = 'ADMIN_LOGIN'`,
      [customerEmail],
    );
    assert.equal(challenges.rowCount, 0);
  });

  void it("does not reveal a cooldown: a second request inside it still answers 202", async () => {
    const { email } = await vendorEmailFor("mama-rose-kitchen");
    await resetStaffChallenges(email);
    await request(app).post("/api/v1/auth/staff/otp/request").send({ email }).expect(202);
    const second = await request(app).post("/api/v1/auth/staff/otp/request").send({ email }).expect(202);
    assert.equal(staffOtpSchema.parse(parseJson(second.text)).data.developmentOtp, undefined);
  });

  void it("gives one generic error for a wrong code and for an email with no code", async () => {
    const { email } = await vendorEmailFor("mama-rose-kitchen");
    await resetStaffChallenges(email);
    await request(app).post("/api/v1/auth/staff/otp/request").send({ email }).expect(202);
    const wrong = await request(app).post("/api/v1/auth/staff/otp/verify").send({ email, otp: "000000" }).expect(401);
    const none = await request(app)
      .post("/api/v1/auth/staff/otp/verify")
      .send({ email: uniqueEmail("nobody"), otp: "123456" })
      .expect(401);
    assert.equal(errorCode(wrong.text), "STAFF_SIGN_IN_FAILED");
    assert.equal(errorCode(none.text), "STAFF_SIGN_IN_FAILED");
  });
});

void describe("vendor order operations", { skip: skipDatabaseTests }, () => {
  const app = createApp();
  let vendor: { accessToken: string };
  let otherVendor: { accessToken: string };
  let customer: { accessToken: string; userId: string };

  before(async () => {
    vendor = await staffLogin(app, (await vendorEmailFor("mama-rose-kitchen")).email);
    otherVendor = await staffLogin(app, (await vendorEmailFor("soya-palace")).email);
    customer = await registerCustomer(app);
  });

  after(async () => {
    await closeDatabasePool();
  });

  function command(token: string, orderId: string, name: string, body: object = {}) {
    return request(app).post(`/api/v1/vendor/orders/${orderId}/${name}`).set("Authorization", `Bearer ${token}`).send(body);
  }

  void it("walks a pickup order from placed to completed and collects the cash on hand-over", async () => {
    const order = await placePickupOrder(app, customer.accessToken);

    const board = await request(app).get("/api/v1/vendor/orders").set("Authorization", `Bearer ${vendor.accessToken}`).expect(200);
    assert.ok(board.text.includes(order.id), "new order is on the vendor board");

    await command(vendor.accessToken, order.id, "accept").expect(200);
    await command(vendor.accessToken, order.id, "start-preparing").expect(200);
    const ready = await command(vendor.accessToken, order.id, "mark-ready").expect(200);
    assert.ok(ready.text.includes("READY_FOR_PICKUP"), "mark-ready resolves to pickup for a pickup order");
    await command(vendor.accessToken, order.id, "mark-picked-up").expect(200);
    assert.deepEqual(await getOrderState(order.id), { status: "PICKED_UP", paymentStatus: "COLLECTED" });
    await command(vendor.accessToken, order.id, "complete").expect(200);
    assert.equal((await getOrderState(order.id)).status, "COMPLETED");
  });

  void it("blocks steps that are out of order or wrong for the fulfilment type (409)", async () => {
    const order = await placePickupOrder(app, customer.accessToken);
    const early = await command(vendor.accessToken, order.id, "complete").expect(409);
    assert.equal(errorCode(early.text), "ORDER_TRANSITION_NOT_ALLOWED");
    await command(vendor.accessToken, order.id, "accept").expect(200);
    await command(vendor.accessToken, order.id, "accept").expect(409);
    await command(vendor.accessToken, order.id, "start-preparing").expect(200);
    await command(vendor.accessToken, order.id, "mark-ready").expect(200);
    await command(vendor.accessToken, order.id, "dispatch").expect(409);
  });

  void it("hides another restaurant's orders behind a 404", async () => {
    const order = await placePickupOrder(app, customer.accessToken);
    const response = await command(otherVendor.accessToken, order.id, "accept").expect(404);
    assert.equal(errorCode(response.text), "ORDER_NOT_FOUND");
    assert.equal((await getOrderState(order.id)).status, "PLACED");
  });

  void it("requires a reason to reject, then voids the cash collection", async () => {
    const order = await placePickupOrder(app, customer.accessToken);
    await command(vendor.accessToken, order.id, "reject", {}).expect(422);
    await command(vendor.accessToken, order.id, "reject", { reason: "Out of plantain tonight" }).expect(200);
    assert.deepEqual(await getOrderState(order.id), { status: "REJECTED", paymentStatus: "NOT_COLLECTED" });
  });

  void it("rejects client-chosen extra fields on commands", async () => {
    const order = await placePickupOrder(app, customer.accessToken);
    await command(vendor.accessToken, order.id, "accept", { toStatus: "COMPLETED" }).expect(422);
  });

  void it("keeps customers and vendors out of each other's routes", async () => {
    await request(app).get("/api/v1/vendor/orders").set("Authorization", `Bearer ${customer.accessToken}`).expect(403);
    await request(app).get("/api/v1/admin/vendor-applications").set("Authorization", `Bearer ${vendor.accessToken}`).expect(403);
  });

  void it("toggles only its own dishes and opens/closes only its own restaurant", async () => {
    const menu = await request(app).get("/api/v1/vendor/menu").set("Authorization", `Bearer ${vendor.accessToken}`).expect(200);
    const itemId = z.object({ data: z.object({ items: z.array(z.object({ id: z.string() })).min(1) }) }).parse(parseJson(menu.text))
      .data.items[0]!.id;

    const toggle = (token: string, isAvailable: boolean) =>
      request(app)
        .patch(`/api/v1/vendor/menu/items/${itemId}/availability`)
        .set("Authorization", `Bearer ${token}`)
        .send({ isAvailable });
    await toggle(vendor.accessToken, false).expect(200);
    await toggle(otherVendor.accessToken, true).expect(404);
    await toggle(vendor.accessToken, true).expect(200);

    const setStatus = (operationalStatus: string) =>
      request(app)
        .patch("/api/v1/vendor/restaurant/status")
        .set("Authorization", `Bearer ${vendor.accessToken}`)
        .send({ operationalStatus });
    await setStatus("CLOSED").expect(200);
    await setStatus("OPEN").expect(200);
  });
});

void describe("admin vendor review", { skip: skipDatabaseTests }, () => {
  const app = createApp();
  let admin: { accessToken: string };

  before(async () => {
    admin = await staffLogin(app, SUPER_ADMIN_EMAIL);
  });

  after(async () => {
    // Test applications would otherwise pile up in the real review queue.
    await getDatabasePool().query(`delete from vendor_applications where email like 'applicant.%@chopdrop.test'`);
    await closeDatabasePool();
  });

  async function submitApplication(verify: boolean): Promise<{ id: string; email: string }> {
    const email = uniqueEmail("applicant");
    const submitted = await request(app)
      .post("/api/v1/vendor-applications")
      .send({
        businessName: `Test Kitchen ${email.slice(10, 16)}`,
        contactName: "Test Owner",
        email,
        phone: "+237650000123",
        city: "Douala",
        area: "Akwa",
        note: "Grilled fish and plantain",
      })
      .expect(202);
    if (verify) {
      const otp = z.object({ data: z.object({ developmentOtp: z.string() }) }).parse(parseJson(submitted.text)).data.developmentOtp;
      await request(app).post("/api/v1/vendor-applications/verify-email").send({ email, otp }).expect(200);
    }
    const row = await getDatabasePool().query<{ id: string }>(`select id from vendor_applications where email = $1`, [email]);
    return { id: row.rows[0]!.id, email };
  }

  const post = (path: string, body: object = {}) =>
    request(app).post(`/api/v1/admin${path}`).set("Authorization", `Bearer ${admin.accessToken}`).send(body);

  void it("approves a verified application into a vendor who can sign in, behind a restaurant review", async () => {
    const application = await submitApplication(true);

    const pending = await request(app)
      .get("/api/v1/admin/vendor-applications")
      .set("Authorization", `Bearer ${admin.accessToken}`)
      .expect(200);
    assert.ok(pending.text.includes(application.id));

    const approved = await post(`/vendor-applications/${application.id}/approve`).expect(200);
    const { restaurantId, vendorUserId, emailStatus } = z
      .object({ data: z.object({ restaurantId: z.string(), vendorUserId: z.string(), emailStatus: z.string() }) })
      .parse(parseJson(approved.text)).data;
    // Console delivery in tests: the email is written to the log, not sent.
    assert.equal(emailStatus, "LOGGED");
    await post(`/vendor-applications/${application.id}/approve`).expect(409);

    const newVendor = await staffLogin(app, application.email);
    assert.equal(newVendor.role, "VENDOR");
    const open = () =>
      request(app)
        .patch("/api/v1/vendor/restaurant/status")
        .set("Authorization", `Bearer ${newVendor.accessToken}`)
        .send({ operationalStatus: "OPEN" });
    assert.equal(errorCode((await open().expect(409)).text), "RESTAURANT_NOT_APPROVED");

    const live = await post(`/restaurants/${restaurantId}/approve`).expect(200);
    assert.equal(z.object({ data: z.object({ emailStatus: z.string() }) }).parse(parseJson(live.text)).data.emailStatus, "LOGGED");
    await open().expect(200);

    const audit = await getDatabasePool().query(
      `select 1 from audit_logs where entity_id = $1 and action = 'VENDOR_APPLICATION_APPROVED'`,
      [application.id],
    );
    assert.equal(audit.rowCount, 1);

    // Leave the shared demo database as we found it: removing the user cascades to its profile and restaurant.
    await getDatabasePool().query(`delete from users where id = $1`, [vendorUserId]);
  });

  void it("will not approve an application whose email was never verified", async () => {
    const application = await submitApplication(false);
    const response = await post(`/vendor-applications/${application.id}/approve`).expect(409);
    assert.equal(errorCode(response.text), "APPLICATION_EMAIL_NOT_VERIFIED");
  });

  void it("rejects with a reason, and only once", async () => {
    const application = await submitApplication(true);
    await post(`/vendor-applications/${application.id}/reject`, {}).expect(422);
    const rejected = await post(`/vendor-applications/${application.id}/reject`, { reason: "Outside our delivery area for now" }).expect(200);
    assert.equal(z.object({ data: z.object({ emailStatus: z.string() }) }).parse(parseJson(rejected.text)).data.emailStatus, "LOGGED");
    await post(`/vendor-applications/${application.id}/approve`).expect(409);
  });
});

void describe("admin overview", { skip: skipDatabaseTests }, () => {
  const app = createApp();

  void it("gives admins platform numbers and keeps vendors and customers out", async () => {
    const admin = await staffLogin(app, SUPER_ADMIN_EMAIL);
    const response = await request(app).get("/api/v1/admin/overview").set("Authorization", `Bearer ${admin.accessToken}`).expect(200);
    const body = z
      .object({
        data: z.object({
          today: z.object({ orders: z.number(), orderValueXaf: z.number(), cashCollectedXaf: z.number() }),
          activeOrders: z.number(),
          waiting: z.object({ applications: z.number(), restaurants: z.number() }),
          platform: z.object({ customers: z.number(), liveRestaurants: z.number() }),
          daily: z.array(z.object({ date: z.string(), orders: z.number(), orderValueXaf: z.number() })),
          recentOrders: z.array(z.object({ orderNumber: z.string(), restaurantName: z.string() })),
          topRestaurants: z.array(z.object({ name: z.string(), orders: z.number() })),
        }),
      })
      .parse(parseJson(response.text)).data;
    assert.equal(body.daily.length, 14);
    assert.ok(body.platform.customers > 0);
    assert.ok(body.recentOrders.length <= 8);

    const vendor = await staffLogin(app, (await vendorEmailFor("mama-rose-kitchen")).email);
    await request(app).get("/api/v1/admin/overview").set("Authorization", `Bearer ${vendor.accessToken}`).expect(403);
    const customer = await registerCustomer(app);
    await request(app).get("/api/v1/admin/overview").set("Authorization", `Bearer ${customer.accessToken}`).expect(403);
    await request(app).get("/api/v1/admin/overview").expect(401);
  });
});
