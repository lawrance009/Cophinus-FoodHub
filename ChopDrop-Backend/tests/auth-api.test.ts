import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, describe, it } from "node:test";

import request from "supertest";
import { z } from "zod";

import { createApp } from "../src/app";
import { createAccessToken } from "../src/modules/auth/auth.crypto";
import { findAuthenticatedUserByEmail } from "../src/modules/auth/auth.repository";
import { config } from "../src/shared/config/env";
import { closeDatabasePool, getDatabasePool } from "../src/shared/database/postgres";

const skipDatabaseTests = !config.databaseUrl;
const registeredSeedEmail = "amina.customer@chopdrop.test";

const otpDeliverySchema = z.object({
  channel: z.literal("EMAIL"),
  mode: z.union([z.literal("console"), z.literal("smtp")]),
  sent: z.boolean()
});

const registerOtpResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({
    email: z.string().email(),
    purpose: z.literal("REGISTRATION_VERIFY"),
    firstName: z.string(),
    lastName: z.string(),
    phone: z.string(),
    expiresAt: z.string(),
    resendAvailableAt: z.string(),
    delivery: otpDeliverySchema,
    developmentOtp: z.string().length(6).optional()
  })
});

const loginOtpResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({
    email: z.string().email(),
    purpose: z.literal("LOGIN"),
    expiresAt: z.string(),
    resendAvailableAt: z.string(),
    delivery: otpDeliverySchema,
    developmentOtp: z.string().length(6).optional()
  })
});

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
      role: z.string(),
      status: z.string(),
      emailVerifiedAt: z.string().nullable(),
      customerProfileId: z.string().uuid().nullable(),
      vendorProfileId: z.string().uuid().nullable(),
      vendorStatus: z.string().nullable(),
      restaurantId: z.string().uuid().nullable()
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

function getRefreshCookie(response: { get(field: string): unknown }): string {
  const rawHeader = response.get("set-cookie");
  const headers = isStringArray(rawHeader) ? rawHeader : typeof rawHeader === "string" ? [rawHeader] : [];
  const refreshCookie = headers.find((header) => header.startsWith(`${config.authRefreshCookieName}=`));
  const cookiePair = refreshCookie?.split(";")[0];

  assert.ok(cookiePair, "refresh cookie should be set");

  return cookiePair;
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

async function requestRegistrationOtp(app: ReturnType<typeof createApp>, email: string): Promise<string> {
  const response = await request(app)
    .post("/api/v1/auth/register")
    .send({
      firstName: "Amina",
      lastName: "Njoya",
      email,
      phone: "+237650000001"
    })
    .expect(202);
  const body = registerOtpResponseSchema.parse(parseJsonResponse(response.text));

  assert.equal(body.data.email, email);
  assert.equal(body.data.firstName, "Amina");
  assert.equal(body.data.lastName, "Njoya");
  assert.equal(body.data.phone, "+237650000001");
  assert.ok(body.data.developmentOtp, "development OTP should be exposed outside production only");

  return body.data.developmentOtp;
}

async function registerVerifiedCustomer(app: ReturnType<typeof createApp>, email: string): Promise<z.infer<typeof authSessionResponseSchema>["data"]> {
  const otp = await requestRegistrationOtp(app, email);
  const response = await request(app).post("/api/v1/auth/register/verify").send({ email, otp }).expect(201);
  const body = authSessionResponseSchema.parse(parseJsonResponse(response.text));

  assert.equal(body.data.user.email, email);
  assert.equal(body.data.user.role, "CUSTOMER");
  assert.equal(body.data.user.status, "ACTIVE");
  assert.ok(body.data.user.emailVerifiedAt);
  assert.ok(body.data.user.customerProfileId);
  assert.equal(body.data.profileComplete, true);

  return body.data;
}

async function requestLoginDevelopmentOtp(app: ReturnType<typeof createApp>, email: string): Promise<string> {
  const response = await request(app).post("/api/v1/auth/login/otp/request").send({ email }).expect(202);
  const body = loginOtpResponseSchema.parse(parseJsonResponse(response.text));

  assert.equal(body.data.email, email);
  assert.ok(body.data.developmentOtp, "development OTP should be exposed outside production only");

  return body.data.developmentOtp;
}

async function countUsersByEmail(email: string): Promise<number> {
  const result = await getDatabasePool().query<{ count: string }>(
    `
      select count(*)::text as count
      from users
      where email = $1
    `,
    [email]
  );

  return Number(result.rows[0]?.count ?? 0);
}

async function expireLatestOtp(email: string, purpose: "LOGIN" | "REGISTRATION_VERIFY"): Promise<void> {
  await getDatabasePool().query(
    `
      update otp_challenges
      set expires_at = now() - interval '1 second'
      where id = (
        select id
        from otp_challenges
        where email = $1
          and purpose = $2
          and consumed_at is null
          and invalidated_at is null
        order by created_at desc
        limit 1
      )
    `,
    [email, purpose]
  );
}

void describe("customer registration and login API", { skip: skipDatabaseTests }, () => {
  const app = createApp();

  after(async () => {
    await closeDatabasePool();
  });

  void it("creates only a pending registration until the registration OTP is verified", async () => {
    const email = uniqueEmail("auth.registration.pending");

    await requestRegistrationOtp(app, email);

    assert.equal(await countUsersByEmail(email), 0);

    const pendingResult = await getDatabasePool().query<{ count: string }>(
      `
        select count(*)::text as count
        from pending_customer_registrations
        where email = $1
      `,
      [email]
    );

    assert.equal(Number(pendingResult.rows[0]?.count ?? 0), 1);
  });

  void it("rejects invalid customer registration data", async () => {
    const response = await request(app)
      .post("/api/v1/auth/register")
      .send({
        firstName: "",
        lastName: "Njoya",
        email: "not-an-email",
        phone: "abc"
      })
      .expect(422);
    const body = errorResponseSchema.parse(parseJsonResponse(response.text));

    assert.equal(body.error.code, "VALIDATION_FAILED");
  });

  void it("does not allow an existing customer email to register twice", async () => {
    const response = await request(app)
      .post("/api/v1/auth/register")
      .send({
        firstName: "Amina",
        lastName: "Njoya",
        email: registeredSeedEmail,
        phone: "+237650000001"
      })
      .expect(409);
    const body = errorResponseSchema.parse(parseJsonResponse(response.text));

    assert.equal(body.error.code, "CUSTOMER_ACCOUNT_ALREADY_EXISTS");
  });

  void it("verifies registration OTP, creates a linked customer profile, and prevents OTP reuse", async () => {
    const email = uniqueEmail("auth.registration.verify");
    const otp = await requestRegistrationOtp(app, email);
    const verifyResponse = await request(app).post("/api/v1/auth/register/verify").send({ email, otp }).expect(201);
    const verifyBody = authSessionResponseSchema.parse(parseJsonResponse(verifyResponse.text));

    assert.equal(verifyBody.data.user.email, email);
    assert.equal(verifyBody.data.profileComplete, true);
    assert.ok(verifyBody.data.user.customerProfileId);

    const profileResult = await getDatabasePool().query<{
      first_name: string;
      last_name: string;
      full_name: string;
      phone: string;
    }>(
      `
        select cp.first_name, cp.last_name, cp.full_name, cp.phone
        from customer_profiles cp
        join users u on u.id = cp.user_id
        where u.email = $1
      `,
      [email]
    );

    assert.deepEqual(profileResult.rows[0], {
      first_name: "Amina",
      last_name: "Njoya",
      full_name: "Amina Njoya",
      phone: "+237650000001"
    });

    const reuseResponse = await request(app).post("/api/v1/auth/register/verify").send({ email, otp }).expect(401);
    const reuseBody = errorResponseSchema.parse(parseJsonResponse(reuseResponse.text));

    assert.equal(reuseBody.error.code, "OTP_CHALLENGE_NOT_FOUND");
  });

  void it("rejects expired registration OTPs without creating a customer account", async () => {
    const email = uniqueEmail("auth.registration.expired");
    const otp = await requestRegistrationOtp(app, email);

    await expireLatestOtp(email, "REGISTRATION_VERIFY");

    const response = await request(app).post("/api/v1/auth/register/verify").send({ email, otp }).expect(401);
    const body = errorResponseSchema.parse(parseJsonResponse(response.text));

    assert.equal(body.error.code, "OTP_EXPIRED");
    assert.equal(await countUsersByEmail(email), 0);
  });

  void it("invalidates a registration OTP challenge after the third wrong attempt", async () => {
    const email = uniqueEmail("auth.registration.invalid");
    const otp = await requestRegistrationOtp(app, email);

    for (const expectedCode of ["OTP_INVALID", "OTP_INVALID", "OTP_CHALLENGE_INVALIDATED"]) {
      const response = await request(app)
        .post("/api/v1/auth/register/verify")
        .send({ email, otp: "000000" })
        .expect(401);
      const body = errorResponseSchema.parse(parseJsonResponse(response.text));

      assert.equal(body.error.code, expectedCode);
    }

    const response = await request(app).post("/api/v1/auth/register/verify").send({ email, otp }).expect(401);
    const body = errorResponseSchema.parse(parseJsonResponse(response.text));

    assert.equal(body.error.code, "OTP_CHALLENGE_NOT_FOUND");
    assert.equal(await countUsersByEmail(email), 0);
  });

  void it("allows registered customers to request and verify a login OTP with refresh rotation and logout revocation", async () => {
    const email = uniqueEmail("auth.login.flow");

    await registerVerifiedCustomer(app, email);

    const otp = await requestLoginDevelopmentOtp(app, email);
    const verifyResponse = await request(app).post("/api/v1/auth/login/otp/verify").send({ email, otp }).expect(200);
    const verifyBody = authSessionResponseSchema.parse(parseJsonResponse(verifyResponse.text));
    const firstRefreshCookie = getRefreshCookie(verifyResponse);

    assert.equal(verifyBody.data.user.email, email);
    assert.equal(verifyBody.data.profileComplete, true);

    const meResponse = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${verifyBody.data.accessToken}`)
      .expect(200);
    const meBody = z
      .object({
        success: z.literal(true),
        data: z.object({
          user: z.object({
            email: z.string().email()
          }),
          profileComplete: z.boolean()
        })
      })
      .parse(parseJsonResponse(meResponse.text));

    assert.equal(meBody.data.user.email, email);
    assert.equal(meBody.data.profileComplete, true);

    const refreshResponse = await request(app)
      .post("/api/v1/auth/refresh")
      .set("Cookie", firstRefreshCookie)
      .expect(200);
    const refreshBody = authSessionResponseSchema.parse(parseJsonResponse(refreshResponse.text));
    const secondRefreshCookie = getRefreshCookie(refreshResponse);

    assert.equal(refreshBody.data.user.email, email);
    assert.notEqual(secondRefreshCookie, firstRefreshCookie);

    const staleRefreshResponse = await request(app)
      .post("/api/v1/auth/refresh")
      .set("Cookie", firstRefreshCookie)
      .expect(401);
    const staleRefreshBody = errorResponseSchema.parse(parseJsonResponse(staleRefreshResponse.text));

    assert.equal(staleRefreshBody.error.code, "REFRESH_SESSION_INVALID");

    await request(app).post("/api/v1/auth/logout").set("Cookie", secondRefreshCookie).expect(200);

    const revokedRefreshResponse = await request(app)
      .post("/api/v1/auth/refresh")
      .set("Cookie", secondRefreshCookie)
      .expect(401);
    const revokedRefreshBody = errorResponseSchema.parse(parseJsonResponse(revokedRefreshResponse.text));

    assert.equal(revokedRefreshBody.error.code, "REFRESH_SESSION_INVALID");
  });

  void it("does not create a customer account for an unknown login email", async () => {
    const email = uniqueEmail("auth.login.unknown");

    for (const path of ["/api/v1/auth/login/otp/request", "/api/v1/auth/request-otp"]) {
      const response = await request(app).post(path).send({ email }).expect(404);
      const body = errorResponseSchema.parse(parseJsonResponse(response.text));

      assert.equal(body.error.code, "CUSTOMER_ACCOUNT_NOT_FOUND");
    }

    assert.equal(await countUsersByEmail(email), 0);
  });

  void it("rejects expired login OTPs", async () => {
    const email = uniqueEmail("auth.login.expired");

    await registerVerifiedCustomer(app, email);

    const otp = await requestLoginDevelopmentOtp(app, email);

    await expireLatestOtp(email, "LOGIN");

    const response = await request(app).post("/api/v1/auth/login/otp/verify").send({ email, otp }).expect(401);
    const body = errorResponseSchema.parse(parseJsonResponse(response.text));

    assert.equal(body.error.code, "OTP_EXPIRED");
  });

  void it("does not allow a registration OTP to authenticate the login flow", async () => {
    const email = uniqueEmail("auth.purpose.separation");
    const registrationOtp = await requestRegistrationOtp(app, email);

    const response = await request(app)
      .post("/api/v1/auth/login/otp/verify")
      .send({ email, otp: registrationOtp })
      .expect(401);
    const body = errorResponseSchema.parse(parseJsonResponse(response.text));

    assert.equal(body.error.code, "OTP_CHALLENGE_NOT_FOUND");
    assert.equal(await countUsersByEmail(email), 0);
  });

  void it("blocks suspended customers from login and protected customer operations", async () => {
    const email = uniqueEmail("auth.suspended");
    const userId = randomUUID();

    await getDatabasePool().query(
      `
        insert into users (id, email, role, status, email_verified_at)
        values ($1, $2, 'CUSTOMER', 'SUSPENDED', now())
      `,
      [userId, email]
    );
    await getDatabasePool().query(
      `
        insert into customer_profiles (user_id, first_name, last_name, full_name, phone)
        values ($1, 'Suspended', 'Customer', 'Suspended Customer', '+237650000099')
      `,
      [userId]
    );

    const response = await request(app).post("/api/v1/auth/login/otp/request").send({ email }).expect(403);
    const body = errorResponseSchema.parse(parseJsonResponse(response.text));

    assert.equal(body.error.code, "ACCOUNT_NOT_ACTIVE");

    const user = await findAuthenticatedUserByEmail(email);

    assert.ok(user);

    const token = createAccessToken(user).token;
    const protectedResponse = await request(app)
      .get("/api/v1/customers/me/dashboard")
      .set("Authorization", `Bearer ${token}`)
      .expect(403);
    const protectedBody = errorResponseSchema.parse(parseJsonResponse(protectedResponse.text));

    assert.equal(protectedBody.error.code, "ACCOUNT_NOT_ACTIVE");
  });

  void it("rejects invalid access tokens", async () => {
    const response = await request(app).get("/api/v1/auth/me").set("Authorization", "Bearer invalid").expect(401);
    const body = errorResponseSchema.parse(parseJsonResponse(response.text));

    assert.equal(body.error.code, "ACCESS_TOKEN_INVALID");
  });
});
