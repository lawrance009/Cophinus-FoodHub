import type { FulfillmentType } from "../restaurants/restaurant.types";
import type { UserRole } from "../users/user.types";

export const orderStatuses = [
  "PLACED",
  "ACCEPTED",
  "PREPARING",
  "READY_FOR_DELIVERY",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "READY_FOR_PICKUP",
  "PICKED_UP",
  "COMPLETED",
  "REJECTED",
  "CANCELLED"
] as const;

export type OrderStatus = (typeof orderStatuses)[number];

export type OrderTransitionContext = {
  fulfillmentType: FulfillmentType;
  actorRole: UserRole;
};

const vendorTransitions: Record<OrderStatus, readonly OrderStatus[]> = {
  PLACED: ["ACCEPTED", "REJECTED"],
  ACCEPTED: ["PREPARING"],
  PREPARING: ["READY_FOR_DELIVERY", "READY_FOR_PICKUP"],
  READY_FOR_DELIVERY: ["OUT_FOR_DELIVERY"],
  OUT_FOR_DELIVERY: ["DELIVERED"],
  DELIVERED: ["COMPLETED"],
  READY_FOR_PICKUP: ["PICKED_UP"],
  PICKED_UP: ["COMPLETED"],
  COMPLETED: [],
  REJECTED: [],
  CANCELLED: []
};

const customerTransitions: Record<OrderStatus, readonly OrderStatus[]> = {
  PLACED: ["CANCELLED"],
  ACCEPTED: [],
  PREPARING: [],
  READY_FOR_DELIVERY: [],
  OUT_FOR_DELIVERY: [],
  DELIVERED: [],
  READY_FOR_PICKUP: [],
  PICKED_UP: [],
  COMPLETED: [],
  REJECTED: [],
  CANCELLED: []
};

export function getAllowedOrderTransitions(status: OrderStatus, actorRole: UserRole): readonly OrderStatus[] {
  if (actorRole === "CUSTOMER") {
    return customerTransitions[status];
  }

  if (actorRole === "VENDOR" || actorRole === "ADMIN" || actorRole === "SUPER_ADMIN") {
    return vendorTransitions[status];
  }

  return [];
}

export function canTransitionOrder(
  fromStatus: OrderStatus,
  toStatus: OrderStatus,
  context: OrderTransitionContext
): boolean {
  const allowedStatuses = getAllowedOrderTransitions(fromStatus, context.actorRole);

  if (!allowedStatuses.includes(toStatus)) {
    return false;
  }

  if (toStatus === "READY_FOR_DELIVERY" || toStatus === "OUT_FOR_DELIVERY" || toStatus === "DELIVERED") {
    return context.fulfillmentType === "DELIVERY";
  }

  if (toStatus === "READY_FOR_PICKUP" || toStatus === "PICKED_UP") {
    return context.fulfillmentType === "PICKUP";
  }

  return true;
}
