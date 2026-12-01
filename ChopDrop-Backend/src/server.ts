import { createServer, type Server } from "node:http";

import { createApp } from "./app";
import { config } from "./shared/config/env";
import {
  checkDatabaseReadiness,
  closeDatabasePool,
} from "./shared/database/postgres";
import { logger } from "./shared/logging/logger";
import { setDraining } from "./modules/health/health.controller";
import { closeRedis, connectRedis } from "./shared/redis/redis";

const greenCheck = "\u001B[32m\u2713\u001B[0m";

export async function startServer(): Promise<Server> {
  const port = config.port;
  const database = await checkDatabaseReadiness();

  if (!database.ok) {
    logger.error(
      {
        configured: database.configured,
        message: database.message,
      },
      "Database connection failed",
    );
    throw new Error(
      "Database connection failed. Check DATABASE_URL and PostgreSQL availability.",
    );
  }

  logger.info(
    {
      latencyMs: database.latencyMs,
    },
    "Database connected successfully",
  );
  console.log(`${greenCheck} Database connected successfully`);

  // Before createApp(): the rate limiters and cache pick Redis up when they are built.
  await connectRedis();

  const app = createApp();
  const server = createServer(app);

  server.listen(port, () => {
    console.log(`${greenCheck} ChopDrop backend server started`);
    console.log(`${greenCheck} Port: ${port}`);
    console.log(`${greenCheck} Environment: ${config.nodeEnv}`);
    console.log(
      `${greenCheck} API Base: http://localhost:${port}/api/${config.apiVersion}`,
    );
    console.log(
      `${greenCheck} Health: http://localhost:${port}/api/${config.apiVersion}/health`,
    );
    console.log(
      `${greenCheck} Readiness: http://localhost:${port}/api/${config.apiVersion}/readiness`,
    );

    logger.info(
      {
        port,
        environment: config.nodeEnv,
        apiBasePath: `/api/${config.apiVersion}`,
      },
      "ChopDrop backend server started",
    );
    logger.info(
      {
        port,
        environment: config.nodeEnv,
        apiBasePath: `/api/${config.apiVersion}`,
      },
      "NexSolveX Team has successfully started the ChopDrop backend server",
    );
  });

  registerShutdownHandlers(server);

  return server;
}

function registerShutdownHandlers(server: Server): void {
  const shutdown = (signal: NodeJS.Signals): void => {
    logger.info({ signal, drainMs: config.shutdownDrainMs }, "Shutdown signal received");

    // 1. Readiness goes red so the load balancer stops routing here,
    // 2. requests already in flight keep being served for SHUTDOWN_DRAIN_MS,
    // 3. then the server stops accepting, idle keep-alive sockets close, and the pools close.
    setDraining(true);
    setTimeout(() => closeEverything(), config.shutdownDrainMs).unref();

    setTimeout(() => {
      logger.error("Forced shutdown timeout reached");
      process.exit(1);
    }, config.shutdownDrainMs + 10000).unref();
  };

  const closeEverything = (): void => {
    server.close((error?: Error) => {
      if (error) {
        logger.error({ error }, "Failed to close HTTP server cleanly");
        process.exit(1);
      }

      void Promise.all([closeDatabasePool(), closeRedis()])
        .then(() => {
          logger.info("Shutdown complete");
          process.exit(0);
        })
        .catch((poolError: unknown) => {
          logger.error({ error: poolError }, "Failed to close database pool");
          process.exit(1);
        });
    });
    server.closeIdleConnections();
  };

  process.once("SIGTERM", shutdown);
  process.once("SIGINT", shutdown);
}
