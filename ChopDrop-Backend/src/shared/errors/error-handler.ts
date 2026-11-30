import type { ErrorRequestHandler } from "express";
import { ZodError } from "zod";

import { logger } from "../logging/logger";
import { errorResponse } from "../responses/api-response";
import { AppError } from "./app-error";

export const errorHandler: ErrorRequestHandler = (error, request, response, _next) => {
  if (error instanceof ZodError) {
    response.status(422).json(
      errorResponse("VALIDATION_FAILED", "Request validation failed.", {
        issues: error.issues
      })
    );
    return;
  }

  if (error instanceof AppError) {
    response.status(error.statusCode).json(errorResponse(error.code, error.message, error.details));
    return;
  }

  logger.error(
    {
      error,
      requestId: request.requestId,
      path: request.path,
      method: request.method
    },
    "Unhandled application error"
  );

  response.status(500).json(errorResponse("INTERNAL_SERVER_ERROR", "An unexpected server error occurred."));
};
