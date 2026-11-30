import assert from "node:assert/strict";
import { describe, it } from "node:test";

import request from "supertest";
import { z } from "zod";

import { createApp } from "../src/app";
import { config } from "../src/shared/config/env";

const healthResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({
    status: z.literal("ok"),
    service: z.literal("chopdrop-backend"),
    apiVersion: z.literal("v1"),
    environment: z.string(),
    uptimeSeconds: z.number()
  })
});

const notReadyResponseSchema = z.object({
  success: z.literal(false),
  error: z.object({
    code: z.literal("SERVICE_NOT_READY"),
    message: z.literal("ChopDrop backend is not ready to serve traffic."),
    details: z.object({
      checks: z.object({
        database: z.object({
          ok: z.literal(false),
          configured: z.literal(false),
          message: z.literal("DATABASE_URL is not configured.")
        })
      })
    })
  })
});

const readyResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({
    status: z.literal("ready"),
    checks: z.object({
      database: z.object({
        ok: z.literal(true),
        configured: z.literal(true),
        latencyMs: z.number(),
        message: z.literal("PostgreSQL connection is available.")
      })
    })
  })
});

function parseJsonResponse(text: string): unknown {
  return JSON.parse(text) as unknown;
}

void describe("health routes", () => {
  const app = createApp();

  void it("returns a successful health response", async () => {
    const response = await request(app).get("/api/v1/health").expect(200);
    const body = healthResponseSchema.parse(parseJsonResponse(response.text));

    assert.equal(body.success, true);
    assert.equal(body.data.status, "ok");
  });

  void it("reports readiness according to PostgreSQL configuration", async () => {
    const expectedStatus = config.databaseUrl ? 200 : 503;
    const response = await request(app).get("/api/v1/readiness").expect(expectedStatus);

    if (config.databaseUrl) {
      const body = readyResponseSchema.parse(parseJsonResponse(response.text));

      assert.equal(body.data.checks.database.ok, true);
      return;
    }

    const body = notReadyResponseSchema.parse(parseJsonResponse(response.text));

    assert.deepEqual(body, {
      success: false,
      error: {
        code: "SERVICE_NOT_READY",
        message: "ChopDrop backend is not ready to serve traffic.",
        details: {
          checks: {
            database: {
              ok: false,
              configured: false,
              message: "DATABASE_URL is not configured."
            }
          }
        }
      }
    });
  });
});
