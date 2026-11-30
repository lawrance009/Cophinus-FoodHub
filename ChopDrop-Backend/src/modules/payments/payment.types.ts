export const paymentMethods = ["CASH_ON_DELIVERY"] as const;
export type PaymentMethod = (typeof paymentMethods)[number];

export const paymentStatuses = ["PENDING_COLLECTION", "COLLECTED", "NOT_COLLECTED"] as const;
export type PaymentStatus = (typeof paymentStatuses)[number];
