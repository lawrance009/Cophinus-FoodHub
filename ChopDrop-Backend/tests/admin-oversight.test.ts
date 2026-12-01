import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";

import request from "supertest";
import { z } from "zod";

import { createApp } from "../src/app";
import { config } from "../src/shared/config/env";
import { closeDatabasePool, getDatabasePool } from "../src/shared/database/postgres";
import { errorCode, parseJson, placePickupOrder, registerCustomer, staffLogin, vendorEmailFor } from "./helpers/fixtures";

const skipDatabaseTests = !config.databaseUrl;
const SUPER_ADMIN_EMAIL = "superadmin@chopdrop.test";

const pageSchema = <T extends z.ZodTypeAny>(item: T) =>
  z.object({ data: z.object({ items: z.array(item), nextCursor: z.string().nullable() }) });
const orderRow = z.object({
  id: z.string().uuid(),
  orderNumber: z.string(),
  status: z.string(),
  totalXaf: z.number(),
  restaurant: z.object({ name: z.string() }),
  customer: z.object({ userId: z.string().uuid(), email: z.string() }),
});
const customerRow = z.object({ userId: z.string().uuid(), email: z.string(), status: z.string(), orders: z.number() });
const auditRow = z.object({
  action: z.string(),
  entityId: z.string().nullable(),
  actor: z.object({ email: z.string().nullable() }),
  metadata: z.record(z.string(), z.unknown()),
});

void describe("admin oversight", { skip: skipDatabaseTests }, () => {
  const app = createApp();
  let admin: { accessToken: string };
  let adminUserId: string;
  let customer: { accessToken: string; userId: string };
  let orderId: string;
  let orderNumber: string;

  const get = (path: string, token = admin.accessToken) =>
    request(app).get(`/api/v1/admin${path}`).set("Authorization", `Bearer ${token}`);
  const post = (path: string, body: object = {}, token = admin.accessToken) =>
    request(app).post(`/api/v1/admin${path}`).set("Authorization", `Bearer ${token}`).send(body);

  before(async () => {
    admin = await staffLogin(app, SUPER_ADMIN_EMAIL);
    const me = await getDatabasePool().query<{ id: string }>(`select id from users where email = $1`, [SUPER_ADMIN_EMAIL]);
    adminUserId = me.rows[0]!.id;
    customer = await registerCustomer(app);
    const order = await placePickupOrder(app, customer.accessToken);
    orderId = order.id;
    const row = await getDatabasePool().query<{ order_number: string }>(`select order_number from orders where id = $1`, [orderId]);
    orderNumber = row.rows[0]!.order_number;
  });

  after(async () => {
    await closeDatabasePool();
  });

  void it("is for admins only", async () => {
    const vendor = await staffLogin(app, (await vendorEmailFor("mama-rose-kitchen")).email);
    for (const path of ["/orders", "/customers", "/audit-logs", `/orders/${orderId}`]) {
      await get(path, customer.accessToken).expect(403);
      await get(path, vendor.accessToken).expect(403);
    }
    await request(app).get("/api/v1/admin/orders").expect(401);
  });

  void it("finds an order by number and shows its items and history", async () => {
    const found = pageSchema(orderRow).parse(parseJson((await get(`/orders?q=${orderNumber}`).expect(200)).text)).data;
    assert.equal(found.items.length, 1);
    assert.equal(found.items[0]!.id, orderId);
    assert.equal(found.items[0]!.customer.userId, customer.userId);

    const placed = pageSchema(orderRow).parse(parseJson((await get(`/orders?status=PLACED&limit=100`).expect(200)).text)).data;
    assert.ok(placed.items.every((item) => item.status === "PLACED"));

    const detail = z
      .object({
        data: z.object({
          order: z.object({
            items: z.array(z.object({ name: z.string(), quantity: z.number() })),
            history: z.array(z.object({ to: z.string() })),
          }),
        }),
      })
      .parse(parseJson((await get(`/orders/${orderId}`).expect(200)).text)).data.order;
    assert.equal(detail.items.length, 1);
    assert.equal(detail.history[0]?.to, "PLACED");

    await get("/orders/00000000-0000-4000-8000-000000000000").expect(404);
  });

  void it("pages through orders without repeating any", async () => {
    const first = pageSchema(orderRow).parse(parseJson((await get("/orders?limit=2").expect(200)).text)).data;
    assert.equal(first.items.length, 2);
    assert.ok(first.nextCursor);
    const second = pageSchema(orderRow).parse(
      parseJson((await get(`/orders?limit=2&cursor=${encodeURIComponent(first.nextCursor)}`).expect(200)).text),
    ).data;
    const firstIds = new Set(first.items.map((item) => item.id));
    assert.ok(second.items.every((item) => !firstIds.has(item.id)));

    assert.equal(errorCode((await get("/orders?cursor=not-a-cursor").expect(400)).text), "INVALID_CURSOR");
    await get("/orders?from=yesterday").expect(422);
    await get("/orders?limit=500").expect(422);
  });

  void it("treats search wildcards as plain text", async () => {
    const response = await get(`/customers?q=${encodeURIComponent("%_%")}`).expect(200);
    assert.equal(pageSchema(customerRow).parse(parseJson(response.text)).data.items.length, 0);
  });

  void it("suspends a customer everywhere at once, records why, and can reactivate them", async () => {
    const email = (await getDatabasePool().query<{ email: string }>(`select email::text as email from users where id = $1`, [customer.userId]))
      .rows[0]!.email;
    const list = pageSchema(customerRow).parse(parseJson((await get(`/customers?q=${encodeURIComponent(email)}`).expect(200)).text)).data;
    assert.equal(list.items[0]?.userId, customer.userId);
    assert.equal(list.items[0]?.orders, 1);

    await post(`/users/${customer.userId}/suspend`, {}).expect(422);
    await post(`/users/${customer.userId}/suspend`, { reason: "Repeated fake orders" }).expect(200);
    await post(`/users/${customer.userId}/suspend`, { reason: "Again" }).expect(409);

    // The customer's current access token stops working immediately...
    const blocked = await request(app).get("/api/v1/orders").set("Authorization", `Bearer ${customer.accessToken}`).expect(403);
    assert.equal(errorCode(blocked.text), "ACCOUNT_NOT_ACTIVE");
    // ...and every refresh session is revoked.
    const live = await getDatabasePool().query(`select 1 from auth_sessions where user_id = $1 and revoked_at is null`, [customer.userId]);
    assert.equal(live.rowCount, 0);

    const suspendedOnly = pageSchema(customerRow).parse(parseJson((await get(`/customers?status=SUSPENDED&limit=100`).expect(200)).text)).data;
    assert.ok(suspendedOnly.items.some((item) => item.userId === customer.userId));

    const audit = pageSchema(auditRow).parse(
      parseJson((await get(`/audit-logs?action=ACCOUNT_SUSPENDED&entityId=${customer.userId}`).expect(200)).text),
    ).data;
    assert.equal(audit.items.length, 1);
    assert.equal(audit.items[0]!.metadata.reason, "Repeated fake orders");
    assert.equal(audit.items[0]!.actor.email, SUPER_ADMIN_EMAIL);

    await post(`/users/${customer.userId}/reactivate`).expect(200);
    await request(app).get("/api/v1/orders").set("Authorization", `Bearer ${customer.accessToken}`).expect(200);
  });

  void it("closes a suspended vendor's kitchen", async () => {
    const { email, restaurantId } = await vendorEmailFor("soya-palace");
    const pool = getDatabasePool();
    const vendorId = (await pool.query<{ id: string }>(`select id from users where email = $1`, [email])).rows[0]!.id;
    const before = (await pool.query<{ operational_status: string }>(`select operational_status from restaurants where id = $1`, [restaurantId]))
      .rows[0]!.operational_status;
    await pool.query(`update restaurants set operational_status = 'OPEN' where id = $1`, [restaurantId]);
    try {
      await post(`/users/${vendorId}/suspend`, { reason: "Health inspection pending" }).expect(200);
      const now = await pool.query<{ operational_status: string }>(`select operational_status from restaurants where id = $1`, [restaurantId]);
      assert.equal(now.rows[0]!.operational_status, "CLOSED");
      await post(`/users/${vendorId}/reactivate`).expect(200);
    } finally {
      await pool.query(`update users set status = 'ACTIVE' where id = $1`, [vendorId]);
      await pool.query(`update restaurants set operational_status = $2 where id = $1`, [restaurantId, before]);
    }
  });

  void it("never lets an admin suspend themselves", async () => {
    const response = await post(`/users/${adminUserId}/suspend`, { reason: "Testing the guard" }).expect(409);
    assert.equal(errorCode(response.text), "CANNOT_SUSPEND_SELF");
    await post("/users/00000000-0000-4000-8000-000000000000/suspend", { reason: "Nobody" }).expect(404);
  });

  void it("lists the audit actions for the filter", async () => {
    const actions = z.object({ data: z.object({ actions: z.array(z.string()) }) }).parse(
      parseJson((await get("/audit-logs/actions").expect(200)).text),
    ).data.actions;
    assert.ok(actions.includes("ACCOUNT_SUSPENDED"));
  });
});
