/**
 * How order statuses read to customers. One source, so the order page, the
 * order list and the account overview always use the same words.
 */
const customerWording: Record<string, string> = {
  PLACED: "Waiting for the kitchen",
  ACCEPTED: "The kitchen has it",
  PREPARING: "Your food is cooking",
  READY_FOR_DELIVERY: "Packed and ready",
  OUT_FOR_DELIVERY: "On the way to you",
  READY_FOR_PICKUP: "Ready to collect",
  DELIVERED: "Enjoy your meal",
  PICKED_UP: "Enjoy your meal",
  COMPLETED: "Enjoy your meal",
  CANCELLED: "Order cancelled",
  REJECTED: "The kitchen couldn't take it",
};

const finished = new Set(["DELIVERED", "PICKED_UP", "COMPLETED", "CANCELLED", "REJECTED"]);

export function customerStatusText(status: string): string {
  return customerWording[status] ?? status;
}

/** True while the order is still moving through the kitchen. */
export function isOrderActive(status: string): boolean {
  return !finished.has(status);
}
