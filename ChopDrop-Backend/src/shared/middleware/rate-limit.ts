/**
 * Rate limits.
 *
 * Two tiers:
 *   - everything: RATE_LIMIT_MAX requests per window per client IP;
 *   - sign-in and email codes: RATE_LIMIT_AUTH_MAX per 15 minutes per IP and
 *     email together, so one person cannot flood an inbox or guess codes,
 *     and a whole office behind one IP is not blocked by one person.
 *
 * With REDIS_URL set, every API instance counts in the same Redis keys, so
 * the limits hold behind a load balancer. If Redis is briefly unreachable the
 * request is let through and the problem logged, rather than taking the
 * whole site down.
 *
 * Client IPs are only real when TRUST_PROXY matches the number of proxies
 * in front of the API (see app.ts).
 */
import type { Request, RequestHandler } from "express";
import rateLimit, { ipKeyGenerator, type Store } from "express-rate-limit";
import { RedisStore } from "rate-limit-redis";

import { config } from "../config/env";
import { logger } from "../logging/logger";
import { errorResponse } from "../responses/api-response";
import { getRedis } from "../redis/redis";

type LimiterOptions = {
  name: string;
  windowMs: number;
  limit: number;
  message: string;
  keyGenerator?: (request: Request) => string;
  store?: Store;
};

export function createRateLimiter(options: LimiterOptions): RequestHandler {
  return rateLimit({
    windowMs: options.windowMs,
    limit: options.limit,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    keyGenerator: options.keyGenerator,
    store: options.store ?? sharedStore(options.name),
    passOnStoreError: true,
    handler: (_request, response) => {
      response.status(429).json(errorResponse("RATE_LIMITED", options.message));
    },
  });
}

function sharedStore(name: string): Store | undefined {
  const redis = getRedis();
  if (!redis) return undefined; // express-rate-limit's in-memory store
  return new RedisStore({
    prefix: `cophinus:rl:${name}:`,
    sendCommand: (...args: string[]) => {
      if (!redis.isReady) {
        logger.warn({ limiter: name }, "Rate limit store unavailable; request allowed");
        return Promise.reject(new Error("Redis is not ready"));
      }
      return redis.sendCommand(args);
    },
  });
}

/** IP (IPv6 grouped by /56, as express-rate-limit recommends) plus the email being used, if any. */
export function ipAndEmailKey(request: Request): string {
  const ip = ipKeyGenerator(request.ip ?? "unknown");
  const body = request.body as { email?: unknown } | undefined;
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase().slice(0, 254) : "";
  return `${ip}|${email}`;
}

/*
 * Built inside createApp(), after Redis has connected: the Redis store loads its
 * counting script when it is created.
 */
export function createApiRateLimiter(): RequestHandler {
  return createRateLimiter({
    name: "api",
    windowMs: config.rateLimitWindowMs,
    limit: config.rateLimitMax,
    message: "Too many requests. Please try again shortly.",
  });
}

/** Sign-in, registration and vendor-application codes: requesting and checking them. */
export function createAuthRateLimiter(): RequestHandler {
  return createRateLimiter({
    name: "auth",
    windowMs: config.rateLimitAuthWindowMs,
    limit: config.rateLimitAuthMax,
    keyGenerator: ipAndEmailKey,
    message: "Too many attempts for this email. Wait 15 minutes, then try again.",
  });
}

/** Every route that sends or checks an email code. */
export const authLimitedPaths = [
  "/auth/register",
  "/auth/register/verify",
  "/auth/login/otp/request",
  "/auth/login/otp/verify",
  "/auth/staff/otp/request",
  "/auth/staff/otp/verify",
  "/auth/request-otp",
  "/auth/verify-otp",
  "/vendor-applications",
  "/vendor-applications/verify-email",
];
