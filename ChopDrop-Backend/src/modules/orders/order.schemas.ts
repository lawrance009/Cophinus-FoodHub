import { z } from "zod";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((value) => (value && value.length > 0 ? value : null));

export const createOrderBodySchema = z
  .object({
    fulfillmentType: z.enum(["DELIVERY", "PICKUP"]),
    addressId: z.string().uuid().optional(),
    customerNote: optionalText(500),
    items: z
      .array(
        z
          .object({
            menuItemId: z.string().uuid(),
            quantity: z.number().int().min(1).max(20)
          })
          .strict()
      )
      .min(1)
      .max(30)
  })
  .strict()
  .superRefine((value, context) => {
    if (value.fulfillmentType === "DELIVERY" && !value.addressId) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["addressId"],
        message: "Delivery address is required."
      });
    }
  });

export const orderParamsSchema = z
  .object({
    id: z.string().uuid()
  })
  .strict();

export const cancelOrderBodySchema = z
  .object({
    reason: optionalText(300)
  })
  .strict();

export type CreateOrderBody = z.infer<typeof createOrderBodySchema>;
export type OrderParams = z.infer<typeof orderParamsSchema>;
export type CancelOrderBody = z.infer<typeof cancelOrderBodySchema>;
