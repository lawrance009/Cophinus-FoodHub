import type { OrderStatus } from "../../lib/api/admin";

/**
 * How the admin room groups order statuses. Four groups, each with one
 * food colour from the brand, used the same way on the day dial, in the
 * order list and on the kitchen ticket:
 *   waiting  basket orange  nobody has accepted it yet
 *   cooking  pepper yellow  accepted and moving through the kitchen
 *   done     leaf green     delivered, picked up or completed
 *   dropped  tomato         rejected by the kitchen or cancelled
 */
export type StatusGroup = "waiting" | "cooking" | "done" | "dropped";

export const groupOf: Record<OrderStatus, StatusGroup> = {
  PLACED: "waiting",
  ACCEPTED: "cooking",
  PREPARING: "cooking",
  READY_FOR_DELIVERY: "cooking",
  OUT_FOR_DELIVERY: "cooking",
  READY_FOR_PICKUP: "cooking",
  DELIVERED: "done",
  PICKED_UP: "done",
  COMPLETED: "done",
  REJECTED: "dropped",
  CANCELLED: "dropped",
};

export const groupStyle: Record<StatusGroup, { label: string; color: string; dot: string; text: string }> = {
  waiting: { label: "Waiting for a kitchen", color: "#e8892f", dot: "bg-[#e8892f]", text: "text-[#f3a35c]" },
  cooking: { label: "In the kitchen", color: "#f5b700", dot: "bg-pepper-400", text: "text-pepper-400" },
  done: { label: "Done", color: "#7cc449", dot: "bg-[#7cc449]", text: "text-[#9ad46f]" },
  dropped: { label: "Rejected or cancelled", color: "#f0705f", dot: "bg-[#f0705f]", text: "text-[#f58a7b]" },
};

export const statusLabel: Record<OrderStatus, string> = {
  PLACED: "Waiting",
  ACCEPTED: "Accepted",
  PREPARING: "Cooking",
  READY_FOR_DELIVERY: "Packed",
  OUT_FOR_DELIVERY: "On the road",
  READY_FOR_PICKUP: "Ready to collect",
  DELIVERED: "Delivered",
  PICKED_UP: "Picked up",
  COMPLETED: "Completed",
  REJECTED: "Rejected",
  CANCELLED: "Cancelled",
};

export const allStatuses = Object.keys(statusLabel) as OrderStatus[];
