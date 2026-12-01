import { apiClient } from "./client";
import type { ApiSuccessResponse } from "../../types/api";
import type { CreateOrderInput, CustomerOrderDetail, CustomerOrderSummary } from "../../types/order";

type AccessToken = string;

export async function createOrder(accessToken: AccessToken, input: CreateOrderInput): Promise<CustomerOrderDetail> {
  const response = await apiClient.post<ApiSuccessResponse<{ order: CustomerOrderDetail }>>(
    "/orders",
    normalizeOrderInput(input),
    {
      headers: authHeaders(accessToken)
    }
  );

  return response.data.data.order;
}

export async function listOrders(accessToken: AccessToken): Promise<CustomerOrderSummary[]> {
  const response = await apiClient.get<ApiSuccessResponse<{ orders: CustomerOrderSummary[]; count: number }>>(
    "/orders",
    {
      headers: authHeaders(accessToken)
    }
  );

  return response.data.data.orders;
}

export async function getOrder(accessToken: AccessToken, orderId: string): Promise<CustomerOrderDetail> {
  const response = await apiClient.get<ApiSuccessResponse<{ order: CustomerOrderDetail }>>(`/orders/${orderId}`, {
    headers: authHeaders(accessToken)
  });

  return response.data.data.order;
}

export async function cancelOrder(
  accessToken: AccessToken,
  orderId: string,
  reason?: string
): Promise<CustomerOrderDetail> {
  const response = await apiClient.post<ApiSuccessResponse<{ order: CustomerOrderDetail }>>(
    `/orders/${orderId}/cancel`,
    reason ? { reason } : {},
    { headers: authHeaders(accessToken) }
  );

  return response.data.data.order;
}

function normalizeOrderInput(input: CreateOrderInput): Record<string, unknown> {
  return {
    fulfillmentType: input.fulfillmentType,
    addressId: input.fulfillmentType === "DELIVERY" ? input.addressId : undefined,
    customerNote: input.customerNote.trim().length > 0 ? input.customerNote : undefined,
    items: input.items
  };
}

function authHeaders(accessToken: AccessToken): { Authorization: string } {
  return {
    Authorization: `Bearer ${accessToken}`
  };
}
