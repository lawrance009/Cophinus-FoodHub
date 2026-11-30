import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, describe, it } from "node:test";

import request from "supertest";
import { z } from "zod";

import { createApp } from "../src/app";
import { config } from "../src/shared/config/env";
import { closeDatabasePool } from "../src/shared/database/postgres";

const skipDatabaseTests = !config.databaseUrl;

const authSessionResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({
    accessToken: z.string().min(20),
    tokenType: z.literal("Bearer"),
    accessTokenExpiresAt: z.string(),
    refreshTokenExpiresAt: z.string(),
    profileComplete: z.boolean(),
    user: z.object({
      id: z.string().uuid(),
      email: z.string().email(),
      role: z.literal("CUSTOMER"),
      status: z.literal("ACTIVE"),
      customerProfileId: z.string().uuid().nullable()
    })
  })
});

const customerProfileSchema = z.object({
  id: z.string().uuid(),
  userId: z.string().uuid(),
  email: z.string().email(),
  firstName: z.string(),
  lastName: z.string(),
  fullName: z.string(),
  phone: z.string(),
  createdAt: z.string(),
  updatedAt: z.string()
});

const customerAddressSchema = z.object({
  id: z.string().uuid(),
  customerProfileId: z.string().uuid(),
  label: z.string(),
  city: z.string(),
  area: z.string(),
  streetAddress: z.string(),
  landmark: z.string().nullable(),
  phone: z.string(),
  deliveryInstructions: z.string().nullable(),
  isDefault: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string()
});

const dashboardSchema = z.object({
  success: z.literal(true),
  data: z.object({
    dashboard: z.object({
      profile: customerProfileSchema.nullable(),
      defaultAddress: customerAddressSchema.nullable(),
      addressCount: z.number(),
      activeOrderCount: z.number(),
      recentOrders: z.array(
        z.object({
          id: z.string().uuid(),
          orderNumber: z.string(),
          restaurantName: z.string(),
          fulfillmentType: z.union([z.literal("DELIVERY"), z.literal("PICKUP")]),
          status: z.string(),
          totalXaf: z.number(),
          placedAt: z.string()
        })
      )
    })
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

async function loginNewCustomer(app: ReturnType<typeof createApp>, email: string): Promise<string> {
  const otpResponse = await request(app)
    .post("/api/v1/auth/register")
    .send({
      firstName: "Amina",
      lastName: "Njoya",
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

  assert.equal(verifyBody.data.profileComplete, true);

  return verifyBody.data.accessToken;
}

void describe("customer account API", { skip: skipDatabaseTests }, () => {
  const app = createApp();

  after(async () => {
    await closeDatabasePool();
  });

  void it("supports OTP-created customer onboarding, profile, dashboard, and addresses", async () => {
    const email = uniqueEmail("customer.account");
    const accessToken = await loginNewCustomer(app, email);
    const authorization = `Bearer ${accessToken}`;

    const dashboardBeforeResponse = await request(app)
      .get("/api/v1/customers/me/dashboard")
      .set("Authorization", authorization)
      .expect(200);
    const dashboardBefore = dashboardSchema.parse(parseJsonResponse(dashboardBeforeResponse.text));

    assert.equal(dashboardBefore.data.dashboard.profile?.fullName, "Amina Njoya");
    assert.equal(dashboardBefore.data.dashboard.addressCount, 0);

    const addressesBeforeResponse = await request(app)
      .get("/api/v1/customers/me/addresses")
      .set("Authorization", authorization)
      .expect(200);
    const addressesBeforeBody = z
      .object({
        success: z.literal(true),
        data: z.object({
          addresses: z.array(customerAddressSchema),
          count: z.number()
        })
      })
      .parse(parseJsonResponse(addressesBeforeResponse.text));

    assert.equal(addressesBeforeBody.data.count, 0);

    const profileResponse = await request(app)
      .put("/api/v1/customers/me/profile")
      .set("Authorization", authorization)
      .send({
        firstName: "Amina",
        lastName: "Muna",
        phone: "+237650000001"
      })
      .expect(200);
    const profileBody = z
      .object({
        success: z.literal(true),
        data: z.object({
          profile: customerProfileSchema
        })
      })
      .parse(parseJsonResponse(profileResponse.text));

    assert.equal(profileBody.data.profile.email, email);
    assert.equal(profileBody.data.profile.firstName, "Amina");
    assert.equal(profileBody.data.profile.lastName, "Muna");
    assert.equal(profileBody.data.profile.fullName, "Amina Muna");

    const meResponse = await request(app).get("/api/v1/auth/me").set("Authorization", authorization).expect(200);
    const meBody = z
      .object({
        success: z.literal(true),
        data: z.object({
          profileComplete: z.literal(true),
          user: z.object({
            customerProfileId: z.string().uuid()
          })
        })
      })
      .parse(parseJsonResponse(meResponse.text));

    assert.equal(meBody.data.user.customerProfileId, profileBody.data.profile.id);

    const firstAddressResponse = await request(app)
      .post("/api/v1/customers/me/addresses")
      .set("Authorization", authorization)
      .send({
        label: "Home",
        city: "Douala",
        area: "Bonamoussadi",
        streetAddress: "Street 12, near market",
        landmark: "Green gate",
        phone: "+237650000001",
        deliveryInstructions: "Call before arrival."
      })
      .expect(201);
    const firstAddress = z
      .object({
        success: z.literal(true),
        data: z.object({
          address: customerAddressSchema
        })
      })
      .parse(parseJsonResponse(firstAddressResponse.text)).data.address;

    assert.equal(firstAddress.isDefault, true);

    const secondAddressResponse = await request(app)
      .post("/api/v1/customers/me/addresses")
      .set("Authorization", authorization)
      .send({
        label: "Office",
        city: "Yaounde",
        area: "Bastos",
        streetAddress: "Avenue Kennedy",
        phone: "+237650000002",
        isDefault: true
      })
      .expect(201);
    const secondAddress = z
      .object({
        success: z.literal(true),
        data: z.object({
          address: customerAddressSchema
        })
      })
      .parse(parseJsonResponse(secondAddressResponse.text)).data.address;

    assert.equal(secondAddress.isDefault, true);

    const listResponse = await request(app)
      .get("/api/v1/customers/me/addresses")
      .set("Authorization", authorization)
      .expect(200);
    const listBody = z
      .object({
        success: z.literal(true),
        data: z.object({
          addresses: z.array(customerAddressSchema),
          count: z.number()
        })
      })
      .parse(parseJsonResponse(listResponse.text));

    assert.equal(listBody.data.count, 2);
    assert.equal(listBody.data.addresses.filter((address) => address.isDefault).length, 1);
    assert.equal(listBody.data.addresses.find((address) => address.isDefault)?.id, secondAddress.id);

    const defaultResponse = await request(app)
      .patch(`/api/v1/customers/me/addresses/${firstAddress.id}/default`)
      .set("Authorization", authorization)
      .expect(200);
    const defaultAddress = z
      .object({
        success: z.literal(true),
        data: z.object({
          address: customerAddressSchema
        })
      })
      .parse(parseJsonResponse(defaultResponse.text)).data.address;

    assert.equal(defaultAddress.id, firstAddress.id);
    assert.equal(defaultAddress.isDefault, true);

    const dashboardAfterResponse = await request(app)
      .get("/api/v1/customers/me/dashboard")
      .set("Authorization", authorization)
      .expect(200);
    const dashboardAfter = dashboardSchema.parse(parseJsonResponse(dashboardAfterResponse.text));

    assert.equal(dashboardAfter.data.dashboard.profile?.id, profileBody.data.profile.id);
    assert.equal(dashboardAfter.data.dashboard.addressCount, 2);
    assert.equal(dashboardAfter.data.dashboard.defaultAddress?.id, firstAddress.id);

    await request(app)
      .delete(`/api/v1/customers/me/addresses/${firstAddress.id}`)
      .set("Authorization", authorization)
      .expect(200);

    const listAfterDeleteResponse = await request(app)
      .get("/api/v1/customers/me/addresses")
      .set("Authorization", authorization)
      .expect(200);
    const listAfterDelete = z
      .object({
        success: z.literal(true),
        data: z.object({
          addresses: z.array(customerAddressSchema),
          count: z.number()
        })
      })
      .parse(parseJsonResponse(listAfterDeleteResponse.text));

    assert.equal(listAfterDelete.data.count, 1);
    assert.equal(listAfterDelete.data.addresses[0]?.id, secondAddress.id);
    assert.equal(listAfterDelete.data.addresses[0]?.isDefault, true);
  });

  void it("requires authentication for customer account routes", async () => {
    const response = await request(app).get("/api/v1/customers/me/dashboard").expect(401);
    const body = errorResponseSchema.parse(parseJsonResponse(response.text));

    assert.equal(body.error.code, "AUTHENTICATION_REQUIRED");
  });
});
