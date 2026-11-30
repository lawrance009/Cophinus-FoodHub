import type { Request, Response } from "express";

import { config } from "../../shared/config/env";
import { checkDatabaseReadiness } from "../../shared/database/postgres";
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
  const database = await checkDatabaseReadiness();

  if (!database.ok) {
    response.status(503).json(
      errorResponse("SERVICE_NOT_READY", "ChopDrop backend is not ready to serve traffic.", {
        checks: {
          database
        }
      })
    );
    return;
  }

  response.status(200).json(
    successResponse({
      status: "ready",
      checks: {
        database
      }
    })
  );
}
