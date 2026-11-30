import { apiClient } from "./client";
import type { ApiSuccessResponse } from "../../types/api";
import type {
  CustomerAddress,
  CustomerAddressInput,
  CustomerDashboard,
  CustomerProfile,
  CustomerProfileInput
} from "../../types/customer";

type AccessToken = string;

export async function getCustomerDashboard(accessToken: AccessToken): Promise<CustomerDashboard> {
  const response = await apiClient.get<ApiSuccessResponse<{ dashboard: CustomerDashboard }>>("/customers/me/dashboard", {
    headers: authHeaders(accessToken)
  });

  return response.data.data.dashboard;
}

export async function getCustomerProfile(accessToken: AccessToken): Promise<CustomerProfile | null> {
  const response = await apiClient.get<ApiSuccessResponse<{ profile: CustomerProfile | null }>>("/customers/me/profile", {
    headers: authHeaders(accessToken)
  });

  return response.data.data.profile;
}

export async function saveCustomerProfile(
  accessToken: AccessToken,
  input: CustomerProfileInput
): Promise<CustomerProfile> {
  const response = await apiClient.put<ApiSuccessResponse<{ profile: CustomerProfile }>>(
    "/customers/me/profile",
    {
      firstName: input.firstName,
      lastName: input.lastName,
      phone: input.phone
    },
    {
      headers: authHeaders(accessToken)
    }
  );

  return response.data.data.profile;
}

export async function listCustomerAddresses(accessToken: AccessToken): Promise<CustomerAddress[]> {
  const response = await apiClient.get<ApiSuccessResponse<{ addresses: CustomerAddress[]; count: number }>>(
    "/customers/me/addresses",
    {
      headers: authHeaders(accessToken)
    }
  );

  return response.data.data.addresses;
}

export async function createCustomerAddress(
  accessToken: AccessToken,
  input: CustomerAddressInput
): Promise<CustomerAddress> {
  const response = await apiClient.post<ApiSuccessResponse<{ address: CustomerAddress }>>(
    "/customers/me/addresses",
    normalizeAddressInput(input),
    {
      headers: authHeaders(accessToken)
    }
  );

  return response.data.data.address;
}

export async function setDefaultCustomerAddress(accessToken: AccessToken, addressId: string): Promise<CustomerAddress> {
  const response = await apiClient.patch<ApiSuccessResponse<{ address: CustomerAddress }>>(
    `/customers/me/addresses/${addressId}/default`,
    {},
    {
      headers: authHeaders(accessToken)
    }
  );

  return response.data.data.address;
}

export async function deleteCustomerAddress(accessToken: AccessToken, addressId: string): Promise<void> {
  await apiClient.delete(`/customers/me/addresses/${addressId}`, {
    headers: authHeaders(accessToken)
  });
}

function normalizeAddressInput(input: CustomerAddressInput): Record<string, string | boolean | undefined> {
  return {
    label: input.label,
    city: input.city,
    area: input.area,
    streetAddress: input.streetAddress,
    landmark: input.landmark.trim().length > 0 ? input.landmark : undefined,
    phone: input.phone,
    deliveryInstructions: input.deliveryInstructions.trim().length > 0 ? input.deliveryInstructions : undefined,
    isDefault: input.isDefault
  };
}

function authHeaders(accessToken: AccessToken): { Authorization: string } {
  return {
    Authorization: `Bearer ${accessToken}`
  };
}
