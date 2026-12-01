import assert from "node:assert/strict";
import { after, describe, it } from "node:test";

import request from "supertest";
import { z } from "zod";

import { createApp } from "../src/app";
import { config } from "../src/shared/config/env";
import { closeDatabasePool, getDatabasePool } from "../src/shared/database/postgres";
import { errorCode, getOrderState, parseJson, placePickupOrder, registerCustomer } from "./helpers/fixtures";

const skipDatabaseTests = !config.databaseUrl;

const cancelledOrderSchema = z.object({
  success: z.literal(true),
  data: z.object({
    order: z.object({
      status: z.literal("CANCELLED"),
      statusHistory: z.array(z.object({ toStatus: z.string() })),
    }),
  }),
});

void describe("customer order cancellation", { skip: skipDatabaseTests }, () => {
  const app = createApp();

  after(async () => {
    await closeDatabasePool();
  });

  void it("cancels a placed order, records history and audit, and voids the cash collection", async () => {
    const customer = await registerCustomer(app);
    const order = await placePickupOrder(app, customer.accessToken);

    const response = await request(app)
      .post(`/api/v1/orders/${order.id}/cancel`)
      .set("Authorization", `Bearer ${customer.accessToken}`)
      .send({ reason: "Ordered by mistake" })
      .expect(200);
    const body = cancelledOrderSchema.parse(parseJson(response.text));

    assert.deepEqual(
      body.data.order.statusHistory.map((entry) => entry.toStatus),
      ["PLACED", "CANCELLED"],
    );
    assert.deepEqual(await getOrderState(order.id), { status: "CANCELLED", paymentStatus: "NOT_COLLECTED" });

    const audit = await getDatabasePool().query(
      `select 1 from audit_logs where entity_id = $1 and action = 'ORDER_CANCELLED' and actor_user_id = $2`,
      [order.id, customer.userId],
    );
    assert.equal(audit.rowCount, 1);
  });

  void it("hides other customers' orders behind a 404 and leaves them untouched", async () => {
    const owner = await registerCustomer(app);
    const intruder = await registerCustomer(app);
    const order = await placePickupOrder(app, owner.accessToken);

    const response = await request(app)
      .post(`/api/v1/orders/${order.id}/cancel`)
      .set("Authorization", `Bearer ${intruder.accessToken}`)
      .send({})
      .expect(404);

    assert.equal(errorCode(response.text), "ORDER_NOT_FOUND");
    assert.equal((await getOrderState(order.id)).status, "PLACED");
  });

  void it("refuses to cancel once the restaurant has accepted", async () => {
    const customer = await registerCustomer(app);
    const order = await placePickupOrder(app, customer.accessToken);
    await getDatabasePool().query(`update orders set status = 'ACCEPTED' where id = $1`, [order.id]);

    const response = await request(app)
      .post(`/api/v1/orders/${order.id}/cancel`)
      .set("Authorization", `Bearer ${customer.accessToken}`)
      .send({})
      .expect(409);

    assert.equal(errorCode(response.text), "ORDER_TRANSITION_NOT_ALLOWED");
  });

  void it("lets exactly one of two simultaneous cancellations win (row lock)", async () => {
    const customer = await registerCustomer(app);
    const order = await placePickupOrder(app, customer.accessToken);
    const send = () =>
      request(app).post(`/api/v1/orders/${order.id}/cancel`).set("Authorization", `Bearer ${customer.accessToken}`).send({});

    const statuses = (await Promise.all([send(), send()])).map((response) => response.status).sort();

    assert.deepEqual(statuses, [200, 409]);
    const history = await getDatabasePool().query(
      `select 1 from order_status_history where order_id = $1 and to_status = 'CANCELLED'`,
      [order.id],
    );
    assert.equal(history.rowCount, 1, "only one CANCELLED history row may exist");
  });

  void it("rejects client attempts to choose the target status", async () => {
    const customer = await registerCustomer(app);
    const order = await placePickupOrder(app, customer.accessToken);

    const response = await request(app)
      .post(`/api/v1/orders/${order.id}/cancel`)
      .set("Authorization", `Bearer ${customer.accessToken}`)
      .send({ status: "COMPLETED" })
      .expect(422);

    assert.equal(errorCode(response.text), "VALIDATION_FAILED");
  });
});
