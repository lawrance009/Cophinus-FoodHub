import { apiClient } from "./client";
import type { ApiSuccessResponse } from "../../types/api";
import type { AuthSessionResult } from "../../types/auth";

type AccessToken = string;

const auth = (accessToken: AccessToken) => ({ headers: { Authorization: `Bearer ${accessToken}` } });

/* ---------- Partner (vendor / admin) sign-in ---------- */

export type StaffOtpRequestResult = {
  email: string;
  expiresInMinutes: number;
  resendAfterSeconds: number;
  developmentOtp?: string;
};

export async function requestStaffOtp(email: string): Promise<StaffOtpRequestResult> {
  const response = await apiClient.post<ApiSuccessResponse<StaffOtpRequestResult>>("/auth/staff/otp/request", { email });
  return response.data.data;
}

export async function verifyStaffOtp(email: string, otp: string): Promise<AuthSessionResult> {
  const response = await apiClient.post<ApiSuccessResponse<AuthSessionResult>>("/auth/staff/otp/verify", { email, otp });
  return response.data.data;
}

/* ---------- Vendor operations ---------- */

export type KitchenOrderStatus =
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

export type KitchenOrder = {
  id: string;
  orderNumber: string;
  status: KitchenOrderStatus;
  fulfillmentType: "DELIVERY" | "PICKUP";
  totalXaf: number;
  placedAt: string;
  customerName: string;
  customerPhone: string;
  customerNote: string | null;
  delivery: { area: string | null; streetAddress: string | null; landmark: string | null; instructions: string | null } | null;
  items: { name: string; quantity: number; lineTotalXaf: number }[];
};

export type KitchenRestaurant = {
  id: string;
  name: string;
  slug: string;
  city: string;
  area: string;
  platformStatus: "PENDING_REVIEW" | "APPROVED" | "REJECTED" | "SUSPENDED";
  operationalStatus: "OPEN" | "CLOSED";
};

export type KitchenMenuItem = {
  id: string;
  name: string;
  description: string | null;
  priceXaf: number;
  imageUrl: string | null;
  isAvailable: boolean;
  sectionId: string;
  categoryName: string;
};

export type KitchenMenuSection = { id: string; name: string; sortOrder: number; dishCount: number };

export type KitchenMenu = { sections: KitchenMenuSection[]; items: KitchenMenuItem[] };

export type DishInput = { sectionId: string; name: string; description: string; priceXaf: number };

/** Matches the API's limits so the form can say so before sending. */
export const DISH_PRICE_LIMITS = { min: 50, max: 1_000_000 } as const;

export type KitchenCommand =
  | "accept"
  | "reject"
  | "start-preparing"
  | "mark-ready"
  | "dispatch"
  | "mark-delivered"
  | "mark-picked-up"
  | "complete";

export async function getKitchen(accessToken: AccessToken): Promise<KitchenRestaurant> {
  const response = await apiClient.get<ApiSuccessResponse<{ restaurant: KitchenRestaurant }>>("/vendor/restaurant", auth(accessToken));
  return response.data.data.restaurant;
}

export async function setKitchenOpen(accessToken: AccessToken, open: boolean): Promise<KitchenRestaurant> {
  const response = await apiClient.patch<ApiSuccessResponse<{ restaurant: KitchenRestaurant }>>(
    "/vendor/restaurant/status",
    { operationalStatus: open ? "OPEN" : "CLOSED" },
    auth(accessToken),
  );
  return response.data.data.restaurant;
}

export async function listKitchenOrders(accessToken: AccessToken): Promise<KitchenOrder[]> {
  const response = await apiClient.get<ApiSuccessResponse<{ orders: KitchenOrder[] }>>("/vendor/orders", auth(accessToken));
  return response.data.data.orders;
}

export async function runKitchenCommand(
  accessToken: AccessToken,
  orderId: string,
  command: KitchenCommand,
  reason?: string,
): Promise<KitchenOrderStatus> {
  const response = await apiClient.post<ApiSuccessResponse<{ order: { id: string; status: KitchenOrderStatus } }>>(
    `/vendor/orders/${orderId}/${command}`,
    command === "reject" ? { reason } : {},
    auth(accessToken),
  );
  return response.data.data.order.status;
}

export async function getKitchenMenu(accessToken: AccessToken): Promise<KitchenMenu> {
  const response = await apiClient.get<ApiSuccessResponse<KitchenMenu>>("/vendor/menu", auth(accessToken));
  return response.data.data;
}

export async function setDishAvailable(accessToken: AccessToken, itemId: string, isAvailable: boolean): Promise<void> {
  await apiClient.patch(`/vendor/menu/items/${itemId}/availability`, { isAvailable }, auth(accessToken));
}

export async function createMenuSection(accessToken: AccessToken, name: string): Promise<KitchenMenuSection> {
  const response = await apiClient.post<ApiSuccessResponse<{ section: KitchenMenuSection }>>(
    "/vendor/menu/sections",
    { name },
    auth(accessToken),
  );
  return response.data.data.section;
}

export async function renameMenuSection(accessToken: AccessToken, id: string, name: string): Promise<void> {
  await apiClient.patch(`/vendor/menu/sections/${id}`, { name }, auth(accessToken));
}

export async function reorderMenuSections(accessToken: AccessToken, sectionIds: string[]): Promise<void> {
  await apiClient.put("/vendor/menu/sections/order", { sectionIds }, auth(accessToken));
}

export async function removeMenuSection(accessToken: AccessToken, id: string): Promise<void> {
  await apiClient.delete(`/vendor/menu/sections/${id}`, auth(accessToken));
}

export async function createDish(accessToken: AccessToken, input: DishInput): Promise<string> {
  const response = await apiClient.post<ApiSuccessResponse<{ item: { id: string } }>>(
    "/vendor/menu/items",
    input,
    auth(accessToken),
  );
  return response.data.data.item.id;
}

export async function updateDish(accessToken: AccessToken, id: string, input: Partial<DishInput>): Promise<void> {
  await apiClient.patch(`/vendor/menu/items/${id}`, input, auth(accessToken));
}

export async function removeDish(accessToken: AccessToken, id: string): Promise<void> {
  await apiClient.delete(`/vendor/menu/items/${id}`, auth(accessToken));
}

export const dishPhotoTypes = ["image/jpeg", "image/png", "image/webp"] as const;
export const dishPhotoMaxBytes = 5 * 1024 * 1024;

/** Sends the file's bytes as the body; the API checks the real format and re-encodes it. */
export async function uploadDishPhoto(accessToken: AccessToken, id: string, file: File): Promise<string> {
  const response = await apiClient.put<ApiSuccessResponse<{ item: { id: string; imageUrl: string } }>>(
    `/vendor/menu/items/${id}/photo`,
    file,
    { headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": file.type } },
  );
  return response.data.data.item.imageUrl;
}

export async function removeDishPhoto(accessToken: AccessToken, id: string): Promise<void> {
  await apiClient.delete(`/vendor/menu/items/${id}/photo`, auth(accessToken));
}

/* ---------- Admin overview ---------- */

export type AdminOverview = {
  generatedAt: string;
  today: {
    orders: number;
    orderValueXaf: number;
    cashCollectedXaf: number;
    yesterdayOrders: number;
    yesterdayOrderValueXaf: number;
  };
  activeOrders: number;
  lateOrders: number;
  waiting: { applications: number; unverifiedApplications: number; restaurants: number };
  platform: { customers: number; newCustomers7d: number; liveRestaurants: number; approvedRestaurants: number };
  daily: { date: string; orders: number; orderValueXaf: number }[];
  byStatus: { status: KitchenOrderStatus; count: number }[];
  recentOrders: {
    id: string;
    orderNumber: string;
    restaurantName: string;
    customerName: string;
    totalXaf: number;
    status: KitchenOrderStatus;
    fulfillmentType: "DELIVERY" | "PICKUP";
    placedAt: string;
  }[];
  topRestaurants: { id: string; name: string; orders: number; orderValueXaf: number }[];
};

export async function getAdminOverview(accessToken: AccessToken): Promise<AdminOverview> {
  const response = await apiClient.get<ApiSuccessResponse<AdminOverview>>("/admin/overview", auth(accessToken));
  return response.data.data;
}

/* ---------- Admin review ---------- */

export type ApplicationStatus = "PENDING" | "APPROVED" | "REJECTED";

export type VendorApplication = {
  id: string;
  email: string;
  businessName: string;
  contactName: string;
  phone: string;
  city: string;
  area: string;
  note: string | null;
  status: ApplicationStatus;
  emailVerified: boolean;
  submittedAt: string;
  reviewedAt: string | null;
  rejectionReason: string | null;
};

export type PendingRestaurant = {
  id: string;
  name: string;
  slug: string;
  city: string;
  area: string;
  vendorEmail: string;
  menuItemCount: number;
  createdAt: string;
};

export async function listApplications(accessToken: AccessToken, status: ApplicationStatus): Promise<VendorApplication[]> {
  const response = await apiClient.get<ApiSuccessResponse<{ applications: VendorApplication[] }>>("/admin/vendor-applications", {
    ...auth(accessToken),
    params: { status },
  });
  return response.data.data.applications;
}

/** SENT: emailed. LOGGED: development, printed in the backend log. FAILED: the decision stands but no email went out. */
export type EmailStatus = "SENT" | "LOGGED" | "FAILED";

export async function approveApplication(accessToken: AccessToken, id: string): Promise<EmailStatus> {
  const response = await apiClient.post<ApiSuccessResponse<{ emailStatus: EmailStatus }>>(
    `/admin/vendor-applications/${id}/approve`,
    {},
    auth(accessToken),
  );
  return response.data.data.emailStatus;
}

export async function rejectApplication(accessToken: AccessToken, id: string, reason: string): Promise<EmailStatus> {
  const response = await apiClient.post<ApiSuccessResponse<{ emailStatus: EmailStatus }>>(
    `/admin/vendor-applications/${id}/reject`,
    { reason },
    auth(accessToken),
  );
  return response.data.data.emailStatus;
}

export async function listPendingRestaurants(accessToken: AccessToken): Promise<PendingRestaurant[]> {
  const response = await apiClient.get<ApiSuccessResponse<{ restaurants: PendingRestaurant[] }>>(
    "/admin/restaurants/pending",
    auth(accessToken),
  );
  return response.data.data.restaurants;
}

export async function approveRestaurant(accessToken: AccessToken, id: string): Promise<EmailStatus> {
  const response = await apiClient.post<ApiSuccessResponse<{ emailStatus: EmailStatus }>>(
    `/admin/restaurants/${id}/approve`,
    {},
    auth(accessToken),
  );
  return response.data.data.emailStatus;
}
