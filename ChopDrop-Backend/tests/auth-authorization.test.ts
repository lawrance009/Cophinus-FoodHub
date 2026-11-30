import assert from "node:assert/strict";
import { after, describe, it } from "node:test";

import express from "express";
import request from "supertest";
import { z } from "zod";

import { createAccessToken } from "../src/modules/auth/auth.crypto";
import { findAuthenticatedUserByEmail } from "../src/modules/auth/auth.repository";
import type { AuthenticatedUser } from "../src/modules/auth/auth.types";
import { config } from "../src/shared/config/env";
import { closeDatabasePool } from "../src/shared/database/postgres";
import { errorHandler } from "../src/shared/errors/error-handler";
import { authenticateRequest } from "../src/shared/middleware/authenticate";
import { requireApprovedVendor, requireRestaurantOwnership, requireRoles } from "../src/shared/middleware/authorize";
import { requestIdMiddleware } from "../src/shared/middleware/request-id";
import { successResponse } from "../src/shared/responses/api-response";

const skipDatabaseTests = !config.databaseUrl;

const errorResponseSchema = z.object({
  success: z.literal(false),
  error: z.object({
    code: z.string()
  })
});

function createGuardTestApp(): express.Express {
  const app = express();

  app.use(requestIdMiddleware);

  app.get(
    "/admin-only",
    authenticateRequest,
    requireRoles(["ADMIN", "SUPER_ADMIN"]),
    (_request, response) => {
      response.status(200).json(successResponse({ ok: true }));
    }
  );
  app.get("/vendor-only", authenticateRequest, requireApprovedVendor(), (_request, response) => {
    response.status(200).json(successResponse({ ok: true }));
  });
  app.get(
    "/restaurants/:restaurantId",
    authenticateRequest,
    requireApprovedVendor(),
    requireRestaurantOwnership((request) => {
      const restaurantId = request.params.restaurantId;

      return Array.isArray(restaurantId) ? restaurantId[0] : restaurantId;
    }),
    (_request, response) => {
      response.status(200).json(successResponse({ ok: true }));
    }
  );
  app.use(errorHandler);

  return app;
}

async function loadUser(email: string): Promise<AuthenticatedUser> {
  const user = await findAuthenticatedUserByEmail(email);

  assert.ok(user, `${email} should exist in the seeded database`);

  return user;
}

async function createTokenForEmail(email: string): Promise<string> {
  const user = await loadUser(email);

  return createAccessToken(user).token;
}

function parseErrorCode(text: string): string {
  return errorResponseSchema.parse(JSON.parse(text) as unknown).error.code;
}

void describe("auth authorization middleware", { skip: skipDatabaseTests }, () => {
  const app = createGuardTestApp();

  after(async () => {
    await closeDatabasePool();
  });

  void it("blocks a customer from admin-only routes", async () => {
    const token = await createTokenForEmail("amina.customer@chopdrop.test");

    const response = await request(app).get("/admin-only").set("Authorization", `Bearer ${token}`).expect(403);

    assert.equal(parseErrorCode(response.text), "ROLE_FORBIDDEN");
  });

  void it("blocks a pending vendor from operational vendor routes", async () => {
    const token = await createTokenForEmail("garouarice.vendor@chopdrop.test");

    const response = await request(app).get("/vendor-only").set("Authorization", `Bearer ${token}`).expect(403);

    assert.equal(parseErrorCode(response.text), "VENDOR_NOT_APPROVED");
  });

  void it("allows a vendor's restaurant and blocks another vendor's restaurant", async () => {
    const vendor = await loadUser("mamarose.vendor@chopdrop.test");
    const otherVendor = await loadUser("soya.vendor@chopdrop.test");

    assert.ok(vendor.restaurantId, "approved vendor should own a restaurant");
    assert.ok(otherVendor.restaurantId, "other approved vendor should own a restaurant");

    const token = createAccessToken(vendor).token;

    await request(app).get(`/restaurants/${vendor.restaurantId}`).set("Authorization", `Bearer ${token}`).expect(200);

    const response = await request(app)
      .get(`/restaurants/${otherVendor.restaurantId}`)
      .set("Authorization", `Bearer ${token}`)
      .expect(403);

    assert.equal(parseErrorCode(response.text), "RESOURCE_OWNERSHIP_REQUIRED");
  });
});
