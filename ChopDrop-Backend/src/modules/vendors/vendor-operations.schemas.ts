import { z } from "zod";

export const vendorOrderParamsSchema = z.object({ id: z.string().uuid() }).strict();

/** Commands that need nothing but the order id. An empty body is required so no extra fields slip through. */
export const emptyBodySchema = z.preprocess((value) => value ?? {}, z.object({}).strict());

export const rejectOrderBodySchema = z
  .object({
    reason: z.string().trim().min(3, "Give the customer a short reason.").max(300),
  })
  .strict();

export const restaurantStatusBodySchema = z
  .object({
    operationalStatus: z.enum(["OPEN", "CLOSED"]),
  })
  .strict();

export type VendorOrderParams = z.infer<typeof vendorOrderParamsSchema>;
export type RejectOrderBody = z.infer<typeof rejectOrderBodySchema>;
export type RestaurantStatusBody = z.infer<typeof restaurantStatusBodySchema>;
