import { apiClient } from "./client";
import type { ApiSuccessResponse } from "../../types/api";
import type { AuthSessionResult, MeResult, RegisterCustomerInput, RequestOtpResult } from "../../types/auth";

export async function registerCustomer(input: RegisterCustomerInput): Promise<RequestOtpResult> {
  const response = await apiClient.post<ApiSuccessResponse<RequestOtpResult>>("/auth/register", input);

  return response.data.data;
}

export async function verifyRegistration(email: string, otp: string): Promise<AuthSessionResult> {
  const response = await apiClient.post<ApiSuccessResponse<AuthSessionResult>>("/auth/register/verify", {
    email,
    otp
  });

  return response.data.data;
}

export async function requestLoginOtp(email: string): Promise<RequestOtpResult> {
  const response = await apiClient.post<ApiSuccessResponse<RequestOtpResult>>("/auth/login/otp/request", {
    email
  });

  return response.data.data;
}

export async function verifyLoginOtp(email: string, otp: string): Promise<AuthSessionResult> {
  const response = await apiClient.post<ApiSuccessResponse<AuthSessionResult>>("/auth/login/otp/verify", {
    email,
    otp
  });

  return response.data.data;
}

let refreshInFlight: Promise<AuthSessionResult> | null = null;

/**
 * Single-flight refresh. The server rotates the refresh token on every use, so
 * two parallel refreshes would race: the first wins, the second presents an
 * already-rotated token, gets 401, and logs the user out. Concurrent callers
 * (StrictMode double effects, several components, a retry) share one request.
 */
export function refreshAuthSession(): Promise<AuthSessionResult> {
  refreshInFlight ??= apiClient
    .post<ApiSuccessResponse<AuthSessionResult>>("/auth/refresh")
    .then((response) => response.data.data)
    .finally(() => {
      refreshInFlight = null;
    });

  return refreshInFlight;
}

export async function getCurrentUser(accessToken: string): Promise<MeResult> {
  const response = await apiClient.get<ApiSuccessResponse<MeResult>>("/auth/me", {
    headers: {
      Authorization: `Bearer ${accessToken}`
    }
  });

  return response.data.data;
}

export async function logout(): Promise<void> {
  await apiClient.post("/auth/logout");
}
