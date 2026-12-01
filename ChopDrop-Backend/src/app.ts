import path from "node:path";

import express from "express";
import pinoHttp from "pino-http";

import { authRouter } from "./modules/auth/auth.routes";
import { customerRouter } from "./modules/customers/customer.routes";
import { healthRouter } from "./modules/health/health.routes";
import { orderRouter } from "./modules/orders/order.routes";
import { publicDiscoveryRouter } from "./modules/restaurants/public-discovery.routes";
import { adminRouter } from "./modules/admin/admin.routes";
import { vendorApplicationRouter } from "./modules/vendors/vendor-application.routes";
import { vendorOperationsRouter } from "./modules/vendors/vendor-operations.routes";
import { config } from "./shared/config/env";
import { errorHandler } from "./shared/errors/error-handler";
import { notFoundHandler } from "./shared/errors/not-found-handler";
import { logger } from "./shared/logging/logger";
import { cachePublicResponses } from "./shared/cache/public-cache";
import { authLimitedPaths, createApiRateLimiter, createAuthRateLimiter } from "./shared/middleware/rate-limit";
import { requestIdMiddleware } from "./shared/middleware/request-id";
import { securityMiddleware } from "./shared/middleware/security";

export function createApp(): express.Express {
  const app = express();

  app.disable("x-powered-by");
  // Behind a load balancer the client's address arrives in X-Forwarded-For. Trust exactly as many
  // hops as there are proxies (TRUST_PROXY), never more, or clients could fake their IP.
  app.set("trust proxy", config.trustProxy);

  app.use(requestIdMiddleware);
  app.use(
    pinoHttp({
      logger,
      genReqId: (request) => request.requestId,
      customProps: (request) => ({
        requestId: request.requestId,
      }),
    }),
  );
  app.use(securityMiddleware);
  app.use(express.json({ limit: "1mb" }));
  app.use(express.urlencoded({ extended: false, limit: "1mb" }));
  app.use(createApiRateLimiter());
  app.post(
    authLimitedPaths.map((path) => `/api/${config.apiVersion}${path}`),
    createAuthRateLimiter(),
  );

  // Local photo storage (development). Production serves photos from object storage.
  if (config.storageDriver === "local") {
    app.use(
      "/uploads",
      express.static(path.resolve(config.uploadsDir), {
        immutable: true,
        maxAge: "365d",
        index: false,
        dotfiles: "deny",
        setHeaders: (response) => response.setHeader("X-Content-Type-Options", "nosniff"),
      }),
    );
  }

  app.use(`/api/${config.apiVersion}`, healthRouter);
  app.use(`/api/${config.apiVersion}/auth`, authRouter);
  app.use(`/api/${config.apiVersion}/customers`, customerRouter);
  app.use(`/api/${config.apiVersion}/orders`, orderRouter);
  app.use(
    `/api/${config.apiVersion}/vendor-applications`,
    vendorApplicationRouter,
  );
  app.use(`/api/${config.apiVersion}/vendor`, vendorOperationsRouter);
  app.use(`/api/${config.apiVersion}/admin`, adminRouter);
  app.use(`/api/${config.apiVersion}`, cachePublicResponses(), publicDiscoveryRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
