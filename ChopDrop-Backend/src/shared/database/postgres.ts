import { Pool } from "pg";

import { config } from "../config/env";
import { AppError } from "../errors/app-error";
import { logger } from "../logging/logger";

let pool: Pool | undefined;

export type ReadinessCheck = {
  ok: boolean;
  configured: boolean;
  latencyMs?: number;
  message: string;
};

export function getDatabasePool(): Pool {
  if (!config.databaseUrl) {
    throw new AppError(500, "DATABASE_NOT_CONFIGURED", "PostgreSQL connection string is not configured.");
  }

  if (!pool) {
    pool = new Pool({
      connectionString: config.databaseUrl,
      ssl: config.databaseSsl ? { rejectUnauthorized: false } : undefined,
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000
    });
    pool.on("error", (error) => {
      logger.error(
        {
          code: "POSTGRES_IDLE_CLIENT_ERROR",
          message: error.message
        },
        "PostgreSQL idle client error"
      );
    });
  }

  return pool;
}

export async function checkDatabaseReadiness(): Promise<ReadinessCheck> {
  if (!config.databaseUrl) {
    return {
      ok: false,
      configured: false,
      message: "DATABASE_URL is not configured."
    };
  }

  const startedAt = Date.now();

  try {
    const client = await getDatabasePool().connect();

    try {
      await client.query("select 1");
    } finally {
      client.release();
    }

    return {
      ok: true,
      configured: true,
      latencyMs: Date.now() - startedAt,
      message: "PostgreSQL connection is available."
    };
  } catch {
    return {
      ok: false,
      configured: true,
      latencyMs: Date.now() - startedAt,
      message: "PostgreSQL connection failed."
    };
  }
}

export async function closeDatabasePool(): Promise<void> {
  if (!pool) {
    return;
  }

  await pool.end();
  pool = undefined;
}
