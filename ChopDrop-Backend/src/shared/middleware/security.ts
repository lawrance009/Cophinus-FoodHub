import cors from "cors";
import type { RequestHandler } from "express";
import helmet from "helmet";

import { config } from "../config/env";
import { AppError } from "../errors/app-error";

const corsMiddleware = cors({
  credentials: true,
  origin: (origin, callback) => {
    if (!origin || config.corsOrigins.includes(origin)) {
      callback(null, true);
      return;
    }

    callback(new AppError(403, "CORS_ORIGIN_FORBIDDEN", "This origin is not allowed by ChopDrop CORS policy."));
  }
});

export const securityMiddleware: RequestHandler[] = [
  helmet({
    crossOriginResourcePolicy: {
      policy: "cross-origin"
    }
  }),
  corsMiddleware
];
