import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { AppError } from "../src/shared/errors/app-error";
import {
  createAccessToken,
  hashOtp,
  hashRefreshToken,
  verifyAccessToken,
  verifyOtpHash
} from "../src/modules/auth/auth.crypto";
import type { AuthenticatedUser } from "../src/modules/auth/auth.types";

const activeCustomer: AuthenticatedUser = {
  id: "c0000000-0000-4000-8000-000000000001",
  email: "amina.customer@chopdrop.test",
  role: "CUSTOMER",
  status: "ACTIVE",
  emailVerifiedAt: "2026-01-01T00:00:00.000Z",
  customerProfileId: "c1000000-0000-4000-8000-000000000001",
  vendorProfileId: null,
  vendorStatus: null,
  restaurantId: null
};

void describe("auth crypto", () => {
  void it("hashes and verifies OTPs without storing plaintext", () => {
    const hash = hashOtp("Amina.Customer@ChopDrop.test", "LOGIN", "123456");

    assert.notEqual(hash, "123456");
    assert.equal(verifyOtpHash("amina.customer@chopdrop.test", "LOGIN", "123456", hash), true);
    assert.equal(verifyOtpHash("amina.customer@chopdrop.test", "LOGIN", "654321", hash), false);
  });

  void it("hashes refresh tokens deterministically", () => {
    const token = "refresh-token-value";

    assert.equal(hashRefreshToken(token), hashRefreshToken(token));
    assert.notEqual(hashRefreshToken(token), token);
  });

  void it("creates and verifies access tokens", () => {
    const now = new Date("2026-01-01T00:00:00.000Z");
    const result = createAccessToken(activeCustomer, {
      now,
      expiresInSeconds: 900
    });
    const payload = verifyAccessToken(result.token, {
      now: new Date("2026-01-01T00:05:00.000Z")
    });

    assert.equal(payload.sub, activeCustomer.id);
    assert.equal(payload.role, "CUSTOMER");
  });

  void it("rejects expired and tampered access tokens", () => {
    const now = new Date("2026-01-01T00:00:00.000Z");
    const result = createAccessToken(activeCustomer, {
      now,
      expiresInSeconds: 1
    });

    assert.throws(
      () =>
        verifyAccessToken(result.token, {
          now: new Date("2026-01-01T00:00:02.000Z")
        }),
      (error: unknown) => error instanceof AppError && error.code === "ACCESS_TOKEN_EXPIRED"
    );

    const [header, payload] = result.token.split(".");

    assert.throws(
      () => verifyAccessToken(`${header}.${payload}.tampered`),
      (error: unknown) => error instanceof AppError && error.code === "ACCESS_TOKEN_INVALID"
    );
  });
});
