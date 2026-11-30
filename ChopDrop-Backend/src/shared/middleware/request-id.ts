import { randomUUID } from "node:crypto";

import type { RequestHandler } from "express";

export const requestIdMiddleware: RequestHandler = (request, response, next) => {
  const headerValue = request.header("x-request-id");
  const requestId = headerValue && headerValue.trim().length > 0 ? headerValue : randomUUID();

  request.requestId = requestId;
  response.setHeader("x-request-id", requestId);

  next();
};
