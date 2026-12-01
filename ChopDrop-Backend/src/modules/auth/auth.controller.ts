import type { Request, Response } from "express";

import { AppError } from "../../shared/errors/app-error";
import { successResponse } from "../../shared/responses/api-response";
import { clearRefreshCookie, readRefreshCookie, setRefreshCookie } from "./auth.cookies";
import type {
  LoginOtpRequestBody,
  LoginOtpVerifyBody,
  RegisterBody,
  RegisterVerifyBody,
  RequestOtpBody,
  VerifyOtpBody
} from "./auth.schemas";
import {
  logout,
  refreshSession,
  registerCustomer,
  requestLoginOtp,
  requestOtp,
  requestStaffLoginOtp,
  verifyCustomerRegistration,
  verifyLoginOtp,
  verifyOtp,
  verifyStaffLoginOtp
} from "./auth.service";
import type { AuthSessionResult } from "./auth.types";

type PublicAuthSessionResponse = Omit<AuthSessionResult, "refreshToken"> & {
  tokenType: "Bearer";
  profileComplete: boolean;
};

export async function requestOtpController(request: Request, response: Response): Promise<void> {
  const body = request.body as RequestOtpBody;
  const result = await requestOtp(body);

  response.status(202).json(successResponse(result));
}

export async function verifyOtpController(request: Request, response: Response): Promise<void> {
  const body = request.body as VerifyOtpBody;
  const session = await verifyOtp(body, getAuditContext(request));

  setRefreshCookie(response, session.refreshToken, session.refreshTokenExpiresAt);
  response.status(200).json(successResponse(toPublicSession(session)));
}

export async function registerCustomerController(request: Request, response: Response): Promise<void> {
  const body = request.body as RegisterBody;
  const result = await registerCustomer(body);

  response.status(202).json(successResponse(result));
}

export async function verifyCustomerRegistrationController(request: Request, response: Response): Promise<void> {
  const body = request.body as RegisterVerifyBody;
  const session = await verifyCustomerRegistration(body, getAuditContext(request));

  setRefreshCookie(response, session.refreshToken, session.refreshTokenExpiresAt);
  response.status(201).json(successResponse(toPublicSession(session)));
}

export async function requestLoginOtpController(request: Request, response: Response): Promise<void> {
  const body = request.body as LoginOtpRequestBody;
  const result = await requestLoginOtp(body);

  response.status(202).json(successResponse(result));
}

export async function verifyLoginOtpController(request: Request, response: Response): Promise<void> {
  const body = request.body as LoginOtpVerifyBody;
  const session = await verifyLoginOtp(body, getAuditContext(request));

  setRefreshCookie(response, session.refreshToken, session.refreshTokenExpiresAt);
  response.status(200).json(successResponse(toPublicSession(session)));
}

export async function requestStaffLoginOtpController(request: Request, response: Response): Promise<void> {
  const body = request.body as LoginOtpRequestBody;
  const result = await requestStaffLoginOtp(body);

  response.status(202).json(successResponse(result));
}

export async function verifyStaffLoginOtpController(request: Request, response: Response): Promise<void> {
  const body = request.body as LoginOtpVerifyBody;
  const session = await verifyStaffLoginOtp(body, getAuditContext(request));

  setRefreshCookie(response, session.refreshToken, session.refreshTokenExpiresAt);
  response.status(200).json(successResponse(toPublicSession(session)));
}

export async function refreshSessionController(request: Request, response: Response): Promise<void> {
  const refreshToken = readRefreshCookie(request.headers.cookie);

  if (!refreshToken) {
    throw new AppError(401, "REFRESH_SESSION_REQUIRED", "Refresh session is required.");
  }

  const session = await refreshSession(refreshToken, getAuditContext(request));

  setRefreshCookie(response, session.refreshToken, session.refreshTokenExpiresAt);
  response.status(200).json(successResponse(toPublicSession(session)));
}

export function meController(request: Request, response: Response): void {
  if (!request.auth) {
    throw new AppError(401, "AUTHENTICATION_REQUIRED", "Authentication is required.");
  }

  response.status(200).json(
    successResponse({
      user: request.auth,
      profileComplete: isProfileComplete(request.auth)
    })
  );
}

export async function logoutController(request: Request, response: Response): Promise<void> {
  const refreshToken = readRefreshCookie(request.headers.cookie);

  await logout(refreshToken, getAuditContext(request));
  clearRefreshCookie(response);

  response.status(200).json(
    successResponse({
      loggedOut: true
    })
  );
}

function toPublicSession(session: AuthSessionResult): PublicAuthSessionResponse {
  return {
    accessToken: session.accessToken,
    tokenType: "Bearer",
    accessTokenExpiresAt: session.accessTokenExpiresAt,
    refreshTokenExpiresAt: session.refreshTokenExpiresAt,
    user: session.user,
    profileComplete: isProfileComplete(session.user)
  };
}

function isProfileComplete(user: AuthSessionResult["user"]): boolean {
  if (user.role === "CUSTOMER") {
    return Boolean(user.customerProfileId);
  }

  if (user.role === "VENDOR") {
    return Boolean(user.vendorProfileId);
  }

  return true;
}

function getAuditContext(request: Request): { ipAddress?: string | null; userAgent?: string | null } {
  return {
    ipAddress: request.ip,
    userAgent: request.get("user-agent") ?? null
  };
}
