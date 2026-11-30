import assert from "node:assert/strict";
import { describe, it } from "node:test";

import request from "supertest";

import { createApp } from "../src/app";
import {
  vendorApplicationBodySchema,
  verifyVendorApplicationEmailBodySchema,
} from "../src/modules/vendors/vendor-application.schemas";

const validApplication = {
  businessName: " Mama Rose Kitchen ",
  contactName: " Amina Rose ",
  email: "VENDOR@example.com",
  phone: "+237 670 123 456",
  city: " Douala ",
  area: " Bonamoussadi ",
  note: " Local Cameroonian meals ",
};

void describe("vendor application", () => {
  void it("trims input and normalizes email and phone", () => {
    const result = vendorApplicationBodySchema.parse(validApplication);

    assert.equal(result.businessName, "Mama Rose Kitchen");
    assert.equal(result.email, "vendor@example.com");
    assert.equal(result.phone, "+237670123456");
    assert.equal(result.note, "Local Cameroonian meals");
  });

  void it("rejects unknown fields rather than accepting client-controlled data", () => {
    assert.throws(() =>
      vendorApplicationBodySchema.parse({
        ...validApplication,
        status: "APPROVED",
        role: "VENDOR",
      }),
    );
  });

  void it("accepts only a six-digit email verification code and rejects capability fields", () => {
    assert.deepEqual(
      verifyVendorApplicationEmailBodySchema.parse({
        email: "VENDOR@example.com",
        otp: "123456",
      }),
      { email: "vendor@example.com", otp: "123456" },
    );
    assert.throws(() =>
      verifyVendorApplicationEmailBodySchema.parse({
        email: "vendor@example.com",
        otp: "123456",
        role: "VENDOR",
      }),
    );
  });

  void it("returns validation failure for malformed public submissions", async () => {
    const response = await request(createApp())
      .post("/api/v1/vendor-applications")
      .send({ ...validApplication, phone: "not-a-phone", status: "APPROVED" })
      .expect(422);

    assert.equal(errorCode(response.text), "VALIDATION_FAILED");
  });

  void it("rejects invalid email verification requests before database access", async () => {
    const response = await request(createApp())
      .post("/api/v1/vendor-applications/verify-email")
      .send({ email: "vendor@example.com", otp: "123", status: "APPROVED" })
      .expect(422);

    assert.equal(errorCode(response.text), "VALIDATION_FAILED");
  });
});

function errorCode(body: string): string | undefined {
  const parsed = JSON.parse(body) as { error?: { code?: string } };
  return parsed.error?.code;
}
