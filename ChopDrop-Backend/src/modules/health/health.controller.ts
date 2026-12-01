import type { Request, Response } from "express";

import { config } from "../../shared/config/env";
import { checkDatabaseReadiness } from "../../shared/database/postgres";
import { checkRedisReadiness } from "../../shared/redis/redis";

let draining = false;

/** Set on shutdown: readiness turns red so the load balancer stops sending new requests. */
export function setDraining(value: boolean): void {
  draining = value;
}
import { errorResponse, successResponse } from "../../shared/responses/api-response";

export function healthCheck(_request: Request, response: Response): void {
  response.status(200).json(
    successResponse({
      status: "ok",
      service: "chopdrop-backend",
      apiVersion: config.apiVersion,
      environment: config.nodeEnv,
      uptimeSeconds: Math.round(process.uptime())
    })
  );
}

export async function readinessCheck(_request: Request, response: Response): Promise<void> {
  if (draining) {
    response.status(503).json(errorResponse("SERVICE_DRAINING", "This instance is shutting down."));
    return;
  }

  const [database, redis] = await Promise.all([checkDatabaseReadiness(), checkRedisReadiness()]);

  if (!database.ok || !redis.ok) {
    response.status(503).json(
      errorResponse("SERVICE_NOT_READY", "ChopDrop backend is not ready to serve traffic.", {
        checks: { database, redis }
      })
    );
    return;
  }

  response.status(200).json(
    successResponse({
      status: "ready",
      checks: { database, redis }
    })
  );
}
