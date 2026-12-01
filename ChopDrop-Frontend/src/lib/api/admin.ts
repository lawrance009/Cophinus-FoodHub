import { apiClient } from "./client";
import type { ApiSuccessResponse } from "../../types/api";

/* Admin oversight API (Sprint R4 step 5). Every call needs an ADMIN or SUPER_ADMIN token. */

const auth = (token: string) => ({ headers: { Authorization: `Bearer ${token}` } });

export type Page<T> = { items: T[]; nextCursor: string | null };

export type OrderStatus =
  | "PLACED"
  | "ACCEPTED"
  | "PREPARING"
  | "READY_FOR_DELIVERY"
  | "OUT_FOR_DELIVERY"
  | "DELIVERED"
  | "READY_FOR_PICKUP"
  | "PICKED_UP"
  | "COMPLETED"
  | "REJECTED"
  | "CANCELLED";

export type AdminOrder = {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  fulfillmentType: "DELIVERY" | "PICKUP";
  totalXaf: number;
  paymentMethod: string | null;
  paymentStatus: string | null;
  restaurant: { id: string; name: string };
  customer: { userId: string; name: string; email: string };
  deliveryArea: string | null;
  placedAt: string;
};

export type AdminOrderDetail = AdminOrder & {
  subtotalXaf: number;
  deliveryFeeXaf: number;
  customer: AdminOrder["customer"] & { phone: string | null };
  delivery: { city: string | null; area: string | null; street: string | null; landmark: string | null } | null;
  rejectionReason: string | null;
  items: { name: string; quantity: number; unitPriceXaf: number; lineTotalXaf: number }[];
  history: { from: OrderStatus | null; to: OrderStatus; byRole: string | null; note: string | null; at: string }[];
};

export type OrderFilters = {
  status?: OrderStatus;
  restaurantId?: string;
  from?: string;
  to?: string;
  q?: string;
  cursor?: string;
  limit?: number;
};

export async function listOrders(token: string, filters: OrderFilters): Promise<Page<AdminOrder>> {
  const response = await apiClient.get<ApiSuccessResponse<Page<AdminOrder>>>("/admin/orders", { ...auth(token), params: clean(filters) });
  return response.data.data;
}

export async function getOrder(token: string, id: string): Promise<AdminOrderDetail> {
  const response = await apiClient.get<ApiSuccessResponse<{ order: AdminOrderDetail }>>(`/admin/orders/${id}`, auth(token));
  return response.data.data.order;
}

export type AccountStatus = "ACTIVE" | "SUSPENDED" | "DEACTIVATED";

export type AdminCustomer = {
  userId: string;
  name: string;
  email: string;
  phone: string;
  status: AccountStatus;
  orders: number;
  spentXaf: number;
  lastOrderAt: string | null;
  joinedAt: string;
};

export async function listCustomers(
  token: string,
  filters: { status?: AccountStatus; q?: string; cursor?: string; limit?: number },
): Promise<Page<AdminCustomer>> {
  const response = await apiClient.get<ApiSuccessResponse<Page<AdminCustomer>>>("/admin/customers", { ...auth(token), params: clean(filters) });
  return response.data.data;
}

export async function suspendAccount(token: string, userId: string, reason: string): Promise<void> {
  await apiClient.post(`/admin/users/${userId}/suspend`, { reason }, auth(token));
}

export async function reactivateAccount(token: string, userId: string): Promise<void> {
  await apiClient.post(`/admin/users/${userId}/reactivate`, {}, auth(token));
}

export type AuditEntry = {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  actor: { userId: string | null; email: string | null; role: string | null };
  metadata: Record<string, unknown>;
  ipAddress: string | null;
  at: string;
};

export type AuditFilters = { action?: string; entityId?: string; actor?: string; from?: string; to?: string; cursor?: string; limit?: number };

export async function listAudit(token: string, filters: AuditFilters): Promise<Page<AuditEntry>> {
  const response = await apiClient.get<ApiSuccessResponse<Page<AuditEntry>>>("/admin/audit-logs", { ...auth(token), params: clean(filters) });
  return response.data.data;
}

export async function listAuditActions(token: string): Promise<string[]> {
  const response = await apiClient.get<ApiSuccessResponse<{ actions: string[] }>>("/admin/audit-logs/actions", auth(token));
  return response.data.data.actions;
}

/** Drop empty filters so they never reach the query string. */
function clean<T extends Record<string, unknown>>(filters: T): Partial<T> {
  return Object.fromEntries(Object.entries(filters).filter(([, value]) => value !== undefined && value !== "")) as Partial<T>;
}

/* ---------------------------- Cameroon-time helpers --------------------------- */

const TZ = "Africa/Douala";

/** Today's date in Douala as YYYY-MM-DD, for the API's day filters. */
export function doualaToday(offsetDays = 0): string {
  const date = new Date(Date.now() + offsetDays * 86_400_000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

/** Minutes since Douala midnight, for placing an order on the day dial. */
export function doualaMinuteOfDay(iso: string): number {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(
    new Date(iso),
  );
  const hour = Number(parts.find((part) => part.type === "hour")?.value ?? 0);
  const minute = Number(parts.find((part) => part.type === "minute")?.value ?? 0);
  return hour * 60 + minute;
}

export function doualaTime(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
}

export function doualaDate(iso: string, style: "short" | "long" = "short"): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ,
    ...(style === "short" ? { day: "numeric", month: "short" } : { weekday: "long", day: "numeric", month: "long" }),
  }).format(new Date(iso));
}
