import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, describe, it } from "node:test";

import request from "supertest";
import { z } from "zod";

import { createApp } from "../src/app";
import { config } from "../src/shared/config/env";
import { closeDatabasePool, getDatabasePool } from "../src/shared/database/postgres";

const skipDatabaseTests = !config.databaseUrl;

const authSessionResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({
    accessToken: z.string().min(20),
    user: z.object({
      customerProfileId: z.string().uuid()
    })
  })
});

const customerAddressSchema = z.object({
  id: z.string().uuid()
});

const orderDetailSchema = z.object({
  id: z.string().uuid(),
  orderNumber: z.string(),
  restaurantName: z.string(),
  fulfillmentType: z.union([z.literal("DELIVERY"), z.literal("PICKUP")]),
  status: z.string(),
  subtotalXaf: z.number(),
  deliveryFeeXaf: z.number(),
  totalXaf: z.number(),
  items: z.array(
    z.object({
      menuItemId: z.string().uuid().nullable(),
      itemName: z.string(),
      unitPriceXaf: z.number(),
      quantity: z.number(),
      lineTotalXaf: z.number()
    })
  ),
  statusHistory: z.array(
    z.object({
      toStatus: z.string()
    })
  )
});

const createOrderResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({
    order: orderDetailSchema
  })
});

const listOrdersResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({
    orders: z.array(
      z.object({
        id: z.string().uuid(),
        orderNumber: z.string()
      })
    ),
    count: z.number()
  })
});

const errorResponseSchema = z.object({
  success: z.literal(false),
  error: z.object({
    code: z.string(),
    message: z.string()
  })
});

function parseJsonResponse(text: string): unknown {
  return JSON.parse(text) as unknown;
}

function uniqueEmail(prefix: string): string {
  return `${prefix}.${randomUUID()}@chopdrop.test`;
}

async function registerCustomer(app: ReturnType<typeof createApp>): Promise<{
  accessToken: string;
  customerProfileId: string;
}> {
  const email = uniqueEmail("orders.customer");
  const otpResponse = await request(app)
    .post("/api/v1/auth/register")
    .send({
      firstName: "Order",
      lastName: "Customer",
      email,
      phone: "+237650000001"
    })
    .expect(202);
  const otpBody = z
    .object({
      success: z.literal(true),
      data: z.object({
        developmentOtp: z.string().length(6)
      })
    })
    .parse(parseJsonResponse(otpResponse.text));
  const verifyResponse = await request(app)
    .post("/api/v1/auth/register/verify")
    .send({
      email,
      otp: otpBody.data.developmentOtp
    })
    .expect(201);
  const verifyBody = authSessionResponseSchema.parse(parseJsonResponse(verifyResponse.text));

  return {
    accessToken: verifyBody.data.accessToken,
    customerProfileId: verifyBody.data.user.customerProfileId
  };
}

async function createAddress(app: ReturnType<typeof createApp>, accessToken: string): Promise<string> {
  const response = await request(app)
    .post("/api/v1/customers/me/addresses")
    .set("Authorization", `Bearer ${accessToken}`)
    .send({
      label: "Home",
      city: "Douala",
      area: "Bonamoussadi",
      streetAddress: "Rue 1.842 near Denver",
      phone: "+237650000001",
      isDefault: true
    })
    .expect(201);
  const body = z
    .object({
      success: z.literal(true),
      data: z.object({
        address: customerAddressSchema
      })
    })
    .parse(parseJsonResponse(response.text));

  return body.data.address.id;
}

type TestMenuItem = {
  id: string;
  restaurant_id: string;
  price_xaf: number;
};

async function getTwoOpenMenuItems(): Promise<[TestMenuItem, TestMenuItem]> {
  const result = await getDatabasePool().query<{ id: string; restaurant_id: string; price_xaf: number }>(
    `
      select mi.id, mi.restaurant_id, mi.price_xaf
      from menu_items mi
      join restaurants r on r.id = mi.restaurant_id
      where r.slug = 'mama-rose-kitchen'
        and r.platform_status = 'APPROVED'
        and r.operational_status = 'OPEN'
        and mi.is_active = true
        and mi.is_available = true
      order by mi.created_at
      limit 2
    `
  );

  assert.equal(result.rows.length, 2);

  return [result.rows[0]!, result.rows[1]!];
}

void describe("customer orders API", { skip: skipDatabaseTests }, () => {
  const app = createApp();

  after(async () => {
    await closeDatabasePool();
  });

  void it("requires authenticated customer identity to place an order", async () => {
    const [item] = await getTwoOpenMenuItems();
    const response = await request(app)
      .post("/api/v1/orders")
      .send({
        fulfillmentType: "PICKUP",
        items: [{ menuItemId: item.id, quantity: 1 }]
      })
      .expect(401);
    const body = errorResponseSchema.parse(parseJsonResponse(response.text));

    assert.equal(body.error.code, "AUTHENTICATION_REQUIRED");
  });

  void it("rejects spoofed customer identity fields from the frontend", async () => {
    const customer = await registerCustomer(app);
    const [item] = await getTwoOpenMenuItems();
    const response = await request(app)
      .post("/api/v1/orders")
      .set("Authorization", `Bearer ${customer.accessToken}`)
      .send({
        customerProfileId: randomUUID(),
        fulfillmentType: "PICKUP",
        items: [{ menuItemId: item.id, quantity: 1 }]
      })
      .expect(422);
    const body = errorResponseSchema.parse(parseJsonResponse(response.text));

    assert.equal(body.error.code, "VALIDATION_FAILED");
  });

  void it("recalculates current menu prices and creates the order for the authenticated customer", async () => {
    const customer = await registerCustomer(app);
    const addressId = await createAddress(app, customer.accessToken);
    const [firstItem, secondItem] = await getTwoOpenMenuItems();
    const response = await request(app)
      .post("/api/v1/orders")
      .set("Authorization", `Bearer ${customer.accessToken}`)
      .send({
        fulfillmentType: "DELIVERY",
        addressId,
        customerNote: "Extra pepper.",
        items: [
          { menuItemId: firstItem.id, quantity: 2 },
          { menuItemId: secondItem.id, quantity: 1 }
        ]
      })
      .expect(201);
    const body = createOrderResponseSchema.parse(parseJsonResponse(response.text));
    const expectedSubtotal = firstItem.price_xaf * 2 + secondItem.price_xaf;

    assert.equal(body.data.order.subtotalXaf, expectedSubtotal);
    assert.equal(body.data.order.deliveryFeeXaf, 500);
    assert.equal(body.data.order.totalXaf, expectedSubtotal + 500);
    assert.equal(body.data.order.items.length, 2);
    assert.equal(body.data.order.statusHistory[0]?.toStatus, "PLACED");

    const ownerResult = await getDatabasePool().query<{ customer_profile_id: string }>(
      `
        select customer_profile_id
        from orders
        where id = $1
      `,
      [body.data.order.id]
    );

    assert.equal(ownerResult.rows[0]?.customer_profile_id, customer.customerProfileId);
  });

  void it("returns only the authenticated customer's orders and protects order detail ownership", async () => {
    const customerA = await registerCustomer(app);
    const customerB = await registerCustomer(app);
    const [item] = await getTwoOpenMenuItems();
    const createResponse = await request(app)
      .post("/api/v1/orders")
      .set("Authorization", `Bearer ${customerA.accessToken}`)
      .send({
        fulfillmentType: "PICKUP",
        items: [{ menuItemId: item.id, quantity: 1 }]
      })
      .expect(201);
    const createdOrder = createOrderResponseSchema.parse(parseJsonResponse(createResponse.text)).data.order;

    const customerAOrdersResponse = await request(app)
      .get("/api/v1/orders")
      .set("Authorization", `Bearer ${customerA.accessToken}`)
      .expect(200);
    const customerAOrders = listOrdersResponseSchema.parse(parseJsonResponse(customerAOrdersResponse.text));

    assert.equal(customerAOrders.data.orders.some((order) => order.id === createdOrder.id), true);

    await request(app)
      .get(`/api/v1/orders/${createdOrder.id}`)
      .set("Authorization", `Bearer ${customerA.accessToken}`)
      .expect(200);

    const customerBDetailResponse = await request(app)
      .get(`/api/v1/orders/${createdOrder.id}`)
      .set("Authorization", `Bearer ${customerB.accessToken}`)
      .expect(404);
    const customerBDetailBody = errorResponseSchema.parse(parseJsonResponse(customerBDetailResponse.text));

    assert.equal(customerBDetailBody.error.code, "ORDER_NOT_FOUND");
  });
});
