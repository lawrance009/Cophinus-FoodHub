import type { RequestHandler } from "express";

import { verifyAccessToken } from "../../modules/auth/auth.crypto";
import { findAuthenticatedUserById } from "../../modules/auth/auth.repository";
import { AppError } from "../errors/app-error";

export const authenticateRequest: RequestHandler = async (request, _response, next) => {
  const token = getBearerToken(request.get("authorization"));

  if (!token) {
    throw new AppError(401, "AUTHENTICATION_REQUIRED", "Authentication is required.");
  }

  const payload = verifyAccessToken(token);
  const user = await findAuthenticatedUserById(payload.sub);

  if (!user) {
    throw new AppError(401, "AUTHENTICATION_REQUIRED", "Authentication is required.");
  }

  if (user.status !== "ACTIVE") {
    throw new AppError(403, "ACCOUNT_NOT_ACTIVE", "Account is not active.");
  }

  request.auth = user;
  next();
};

function getBearerToken(headerValue: string | undefined): string | null {
  if (!headerValue) {
    return null;
  }

  const [scheme, token] = headerValue.split(" ");

  if (scheme !== "Bearer" || !token) {
    return null;
  }

  return token;
}
