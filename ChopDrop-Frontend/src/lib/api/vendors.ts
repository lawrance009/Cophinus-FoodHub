import { apiClient } from "./client";
import type { ApiSuccessResponse } from "../../types/api";

export type VendorApplicationInput = {
  businessName: string;
  contactName: string;
  email: string;
  phone: string;
  city: string;
  area: string;
  note: string;
};

export type VendorApplicationOtpResult = {
  email: string;
  purpose: "VENDOR_APPLICATION";
  expiresAt: string;
  resendAvailableAt: string;
  delivery: {
    channel: "EMAIL";
    mode: "console" | "smtp";
    sent: boolean;
  };
  developmentOtp?: string;
};

export async function submitVendorApplication(
  input: VendorApplicationInput,
): Promise<VendorApplicationOtpResult> {
  const response = await apiClient.post<
    ApiSuccessResponse<VendorApplicationOtpResult>
  >("/vendor-applications", input);

  return response.data.data;
}

export async function verifyVendorApplicationEmail(
  email: string,
  otp: string,
): Promise<{
  emailVerified: true;
  applicationStatus: "PENDING";
  message: string;
}> {
  const response = await apiClient.post<
    ApiSuccessResponse<{
      emailVerified: true;
      applicationStatus: "PENDING";
      message: string;
    }>
  >("/vendor-applications/verify-email", { email, otp });

  return response.data.data;
}
