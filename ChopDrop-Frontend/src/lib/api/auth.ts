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

export async function refreshAuthSession(): Promise<AuthSessionResult> {
  const response = await apiClient.post<ApiSuccessResponse<AuthSessionResult>>("/auth/refresh");

  return response.data.data;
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
