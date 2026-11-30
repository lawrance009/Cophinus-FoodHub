export const restaurantPlatformStatuses = ["PENDING_REVIEW", "APPROVED", "REJECTED", "SUSPENDED"] as const;
export type RestaurantPlatformStatus = (typeof restaurantPlatformStatuses)[number];

export const restaurantOperationalStatuses = ["OPEN", "CLOSED"] as const;
export type RestaurantOperationalStatus = (typeof restaurantOperationalStatuses)[number];

export const fulfillmentTypes = ["DELIVERY", "PICKUP"] as const;
export type FulfillmentType = (typeof fulfillmentTypes)[number];
