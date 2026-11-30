import { createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";

import { z } from "zod";

import { config } from "../../shared/config/env";
import { AppError } from "../../shared/errors/app-error";
import { accountStatuses, userRoles } from "../users/user.types";
import type { AccessTokenPayload, AuthenticatedUser, OtpPurpose } from "./auth.types";

const accessTokenHeader = {
  alg: "HS256",
  typ: "JWT"
} as const;

const accessTokenPayloadSchema = z.object({
  sub: z.string().uuid(),
  email: z.string().email(),
  role: z.enum(userRoles),
  status: z.enum(accountStatuses),
  iat: z.number().int(),
  exp: z.number().int(),
  iss: z.literal("chopdrop-api"),
  aud: z.literal("chopdrop-web")
});

type TokenTimingOptions = {
  now?: Date;
  expiresInSeconds?: number;
};

type AccessTokenResult = {
  token: string;
  expiresAt: Date;
};

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function generateOtp(): string {
  return randomInt(100000, 1000000).toString();
}

export function hashOtp(email: string, purpose: OtpPurpose, otp: string): string {
  return hmacHex(`otp:${normalizeEmail(email)}:${purpose}:${otp}`);
}

export function verifyOtpHash(email: string, purpose: OtpPurpose, otp: string, expectedHash: string): boolean {
  return secureCompare(hashOtp(email, purpose, otp), expectedHash);
}

export function generateRefreshToken(): string {
  return randomBytes(48).toString("base64url");
}

export function hashRefreshToken(refreshToken: string): string {
  return hmacHex(`refresh:${refreshToken}`);
}

export function createAccessToken(user: AuthenticatedUser, options: TokenTimingOptions = {}): AccessTokenResult {
  const now = options.now ?? new Date();
  const issuedAt = Math.floor(now.getTime() / 1000);
  const expiresInSeconds = options.expiresInSeconds ?? config.authAccessTokenTtlMinutes * 60;
  const expiresAt = new Date((issuedAt + expiresInSeconds) * 1000);
  const payload: AccessTokenPayload = {
    sub: user.id,
    email: user.email,
    role: user.role,
    status: user.status,
    iat: issuedAt,
    exp: issuedAt + expiresInSeconds,
    iss: "chopdrop-api",
    aud: "chopdrop-web"
  };
  const encodedHeader = encodeJson(accessTokenHeader);
  const encodedPayload = encodeJson(payload);
  const signature = signTokenParts(encodedHeader, encodedPayload);

  return {
    token: `${encodedHeader}.${encodedPayload}.${signature}`,
    expiresAt
  };
}

export function verifyAccessToken(token: string, options: Pick<TokenTimingOptions, "now"> = {}): AccessTokenPayload {
  const parts = token.split(".");

  if (parts.length !== 3) {
    throw new AppError(401, "ACCESS_TOKEN_INVALID", "Access token is invalid.");
  }

  const [encodedHeader, encodedPayload, signature] = parts;

  if (!encodedHeader || !encodedPayload || !signature) {
    throw new AppError(401, "ACCESS_TOKEN_INVALID", "Access token is invalid.");
  }

  const expectedSignature = signTokenParts(encodedHeader, encodedPayload);

  if (!secureCompare(signature, expectedSignature)) {
    throw new AppError(401, "ACCESS_TOKEN_INVALID", "Access token is invalid.");
  }

  const header = decodeJson(encodedHeader);

  if (!isJwtHeader(header)) {
    throw new AppError(401, "ACCESS_TOKEN_INVALID", "Access token is invalid.");
  }

  const parsedPayload = accessTokenPayloadSchema.safeParse(decodeJson(encodedPayload));

  if (!parsedPayload.success) {
    throw new AppError(401, "ACCESS_TOKEN_INVALID", "Access token is invalid.");
  }

  const payload = parsedPayload.data;
  const nowSeconds = Math.floor((options.now ?? new Date()).getTime() / 1000);

  if (payload.exp <= nowSeconds) {
    throw new AppError(401, "ACCESS_TOKEN_EXPIRED", "Access token has expired.");
  }

  return payload;
}

function hmacHex(value: string): string {
  return createHmac("sha256", config.authTokenSecret).update(value).digest("hex");
}

function signTokenParts(encodedHeader: string, encodedPayload: string): string {
  return createHmac("sha256", config.authTokenSecret)
    .update(`${encodedHeader}.${encodedPayload}`)
    .digest("base64url");
}

function encodeJson(value: unknown): string {
  return Buffer.from(JSON.stringify(value), "utf8").toString("base64url");
}

function decodeJson(encoded: string): unknown {
  try {
    return JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as unknown;
  } catch {
    throw new AppError(401, "ACCESS_TOKEN_INVALID", "Access token is invalid.");
  }
}

function secureCompare(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);

  if (leftBuffer.byteLength !== rightBuffer.byteLength) {
    return false;
  }

  return timingSafeEqual(leftBuffer, rightBuffer);
}

function isJwtHeader(value: unknown): value is typeof accessTokenHeader {
  return (
    typeof value === "object" &&
    value !== null &&
    "alg" in value &&
    "typ" in value &&
    value.alg === accessTokenHeader.alg &&
    value.typ === accessTokenHeader.typ
  );
}
