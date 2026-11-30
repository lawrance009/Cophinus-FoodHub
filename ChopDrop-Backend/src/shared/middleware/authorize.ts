import type { Request, RequestHandler } from "express";

import type { AuthenticatedUser } from "../../modules/auth/auth.types";
import type { UserRole } from "../../modules/users/user.types";
import { AppError } from "../errors/app-error";

const adminRoles: readonly UserRole[] = ["ADMIN", "SUPER_ADMIN"];

export function requireRoles(allowedRoles: readonly UserRole[]): RequestHandler {
  return (request, _response, next) => {
    const user = requireAuthenticatedUser(request);

    if (!allowedRoles.includes(user.role)) {
      throw new AppError(403, "ROLE_FORBIDDEN", "This account is not allowed to perform that action.");
    }

    next();
  };
}

export function requireApprovedVendor(): RequestHandler {
  return (request, _response, next) => {
    const user = requireAuthenticatedUser(request);

    if (user.role !== "VENDOR") {
      throw new AppError(403, "VENDOR_ROLE_REQUIRED", "Vendor access is required.");
    }

    if (user.vendorStatus !== "APPROVED") {
      throw new AppError(403, "VENDOR_NOT_APPROVED", "Vendor account is not approved for operations.");
    }

    next();
  };
}

export function requireRestaurantOwnership(
  getRestaurantId: (request: Request) => string | null | undefined,
  options: { allowAdminOverride?: boolean } = {}
): RequestHandler {
  return (request, _response, next) => {
    const user = requireAuthenticatedUser(request);
    const restaurantId = getRestaurantId(request);

    if (!restaurantId) {
      throw new AppError(404, "RESOURCE_NOT_FOUND", "Resource was not found.");
    }

    if (options.allowAdminOverride && adminRoles.includes(user.role)) {
      next();
      return;
    }

    if (user.role !== "VENDOR" || user.restaurantId !== restaurantId) {
      throw new AppError(403, "RESOURCE_OWNERSHIP_REQUIRED", "This resource belongs to another account.");
    }

    next();
  };
}

export function requireSelfOrRoles(
  getUserId: (request: Request) => string | null | undefined,
  allowedRoles: readonly UserRole[]
): RequestHandler {
  return (request, _response, next) => {
    const user = requireAuthenticatedUser(request);
    const requestedUserId = getUserId(request);

    if (!requestedUserId) {
      throw new AppError(404, "RESOURCE_NOT_FOUND", "Resource was not found.");
    }

    if (user.id !== requestedUserId && !allowedRoles.includes(user.role)) {
      throw new AppError(403, "RESOURCE_OWNERSHIP_REQUIRED", "This resource belongs to another account.");
    }

    next();
  };
}

function requireAuthenticatedUser(request: Request): AuthenticatedUser {
  if (!request.auth) {
    throw new AppError(401, "AUTHENTICATION_REQUIRED", "Authentication is required.");
  }

  return request.auth;
}
