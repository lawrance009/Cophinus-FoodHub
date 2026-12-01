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

  // Body-parser errors (too large, bad JSON) carry their own 4xx status.
  if (isBodyParserError(error)) {
    if (error.type === "entity.too.large") {
      response.status(413).json(errorResponse("PAYLOAD_TOO_LARGE", "That file or request is too large."));
      return;
    }
    response.status(400).json(errorResponse("BAD_REQUEST", "The request body could not be read."));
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

function isBodyParserError(error: unknown): error is { type: string; status: number } {
  return (
    typeof error === "object" &&
    error !== null &&
    "type" in error &&
    typeof (error).type === "string" &&
    "status" in error &&
    typeof (error as { status: unknown }).status === "number" &&
    (error as { status: number }).status >= 400 &&
    (error as { status: number }).status < 500
  );
}
