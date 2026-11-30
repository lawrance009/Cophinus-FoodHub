import rateLimit from "express-rate-limit";

import { config } from "../config/env";
import { errorResponse } from "../responses/api-response";

export const apiRateLimiter = rateLimit({
  windowMs: config.rateLimitWindowMs,
  limit: config.rateLimitMax,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  handler: (_request, response) => {
    response.status(429).json(errorResponse("RATE_LIMITED", "Too many requests. Please try again shortly."));
  }
});
