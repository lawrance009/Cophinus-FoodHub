/**
 * Shared fixtures for database-backed API tests. Every helper goes through the
 * public API where one exists, so tests exercise the same path as real users.
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

import request from "supertest";
import { z } from "zod";

import type { createApp } from "../../src/app";
import { getDatabasePool } from "../../src/shared/database/postgres";

export type App = ReturnType<typeof createApp>;

export const errorResponseSchema = z.object({
  success: z.literal(false),
  error: z.object({ code: z.string(), message: z.string() }),
});

export function parseJson(text: string): unknown {
  return JSON.parse(text) as unknown;
}

export function errorCode(text: string): string {
  return errorResponseSchema.parse(parseJson(text)).error.code;
}

export function uniqueEmail(prefix: string): string {
  return `${prefix}.${randomUUID()}@chopdrop.test`;
}

export async function registerCustomer(app: App): Promise<{ accessToken: string; userId: string }> {
  const email = uniqueEmail("fixture.customer");
  const otpResponse = await request(app)
    .post("/api/v1/auth/register")
    .send({ firstName: "Fixture", lastName: "Customer", email, phone: "+237650000009" })
    .expect(202);
  const otp = z
    .object({ data: z.object({ developmentOtp: z.string().length(6) }) })
    .parse(parseJson(otpResponse.text)).data.developmentOtp;
  const verifyResponse = await request(app).post("/api/v1/auth/register/verify").send({ email, otp }).expect(201);
  const session = z
    .object({ data: z.object({ accessToken: z.string(), user: z.object({ id: z.string().uuid() }) }) })
    .parse(parseJson(verifyResponse.text));

  return { accessToken: session.data.accessToken, userId: session.data.user.id };
}

export async function getOpenMenuItem(restaurantSlug = "mama-rose-kitchen"): Promise<{ id: string; restaurantId: string }> {
  const result = await getDatabasePool().query<{ id: string; restaurant_id: string }>(
    `
      select mi.id, mi.restaurant_id
      from menu_items mi
      join restaurants r on r.id = mi.restaurant_id
      where r.slug = $1 and r.platform_status = 'APPROVED' and r.operational_status = 'OPEN'
        and mi.is_active and mi.is_available
      order by mi.created_at
      limit 1
    `,
    [restaurantSlug],
  );
  const row = result.rows[0];
  assert.ok(row, `No open menu item for ${restaurantSlug}`);
  return { id: row.id, restaurantId: row.restaurant_id };
}

export async function placePickupOrder(
  app: App,
  accessToken: string,
  restaurantSlug?: string,
): Promise<{ id: string; status: string }> {
  const item = await getOpenMenuItem(restaurantSlug);
  const response = await request(app)
    .post("/api/v1/orders")
    .set("Authorization", `Bearer ${accessToken}`)
    .send({ fulfillmentType: "PICKUP", items: [{ menuItemId: item.id, quantity: 1 }] })
    .expect(201);

  return z
    .object({ data: z.object({ order: z.object({ id: z.string().uuid(), status: z.string() }) }) })
    .parse(parseJson(response.text)).data.order;
}

export async function getOrderState(orderId: string): Promise<{ status: string; paymentStatus: string }> {
  const result = await getDatabasePool().query<{ status: string; payment_status: string }>(
    `select o.status, p.status as payment_status from orders o join payments p on p.order_id = o.id where o.id = $1`,
    [orderId],
  );
  const row = result.rows[0];
  assert.ok(row);
  return { status: row.status, paymentStatus: row.payment_status };
}

/* ---------- Partner (vendor / admin) sign-in ---------- */

export const staffOtpSchema = z.object({
  data: z.object({
    email: z.string(),
    expiresInMinutes: z.number(),
    resendAfterSeconds: z.number(),
    developmentOtp: z.string().length(6).optional(),
  }),
});
const sessionSchema = z.object({
  data: z.object({ accessToken: z.string(), user: z.object({ id: z.string(), role: z.string() }) }),
});

/** Clears any outstanding staff code so the resend cooldown never blocks a test run. */
export async function resetStaffChallenges(email: string): Promise<void> {
  await getDatabasePool().query(
    `update otp_challenges set invalidated_at = now() where email = $1 and purpose = 'ADMIN_LOGIN' and consumed_at is null`,
    [email],
  );
}

export async function staffLogin(app: App, email: string): Promise<{ accessToken: string; role: string }> {
  await resetStaffChallenges(email);
  const requested = await request(app).post("/api/v1/auth/staff/otp/request").send({ email }).expect(202);
  const otp = staffOtpSchema.parse(parseJson(requested.text)).data.developmentOtp;
  assert.ok(otp, `no code was issued for ${email}`);
  const verified = await request(app).post("/api/v1/auth/staff/otp/verify").send({ email, otp }).expect(200);
  const session = sessionSchema.parse(parseJson(verified.text)).data;
  return { accessToken: session.accessToken, role: session.user.role };
}

export async function vendorEmailFor(slug: string): Promise<{ email: string; restaurantId: string }> {
  const result = await getDatabasePool().query<{ email: string; restaurant_id: string }>(
    `select u.email::text as email, r.id as restaurant_id
     from restaurants r join vendor_profiles vp on vp.id = r.vendor_profile_id join users u on u.id = vp.user_id
     where r.slug = $1`,
    [slug],
  );
  const row = result.rows[0];
  assert.ok(row, `no vendor for ${slug}`);
  return { email: row.email, restaurantId: row.restaurant_id };
}
