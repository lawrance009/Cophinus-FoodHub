import { z } from "zod";

import { isReasonablePhoneNumber, normalizePhoneNumber } from "../../shared/validation/phone";

const trimmedText = (max: number) => z.string().trim().min(1).max(max);
const phoneSchema = z
  .string()
  .trim()
  .min(7)
  .max(32)
  .refine((phone) => isReasonablePhoneNumber(phone), "Phone number is invalid.")
  .transform((phone) => normalizePhoneNumber(phone));
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((value) => (value && value.length > 0 ? value : null));

export const customerProfileBodySchema = z
  .object({
    firstName: trimmedText(80),
    lastName: trimmedText(80),
    phone: phoneSchema
  })
  .strict();

export const customerAddressBodySchema = z
  .object({
    label: trimmedText(80).default("Home"),
    city: trimmedText(80),
    area: trimmedText(120),
    streetAddress: trimmedText(500),
    landmark: optionalText(500),
    phone: phoneSchema,
    deliveryInstructions: optionalText(500),
    isDefault: z.boolean().default(false)
  })
  .strict();

export const customerAddressParamsSchema = z
  .object({
    id: z.string().uuid()
  })
  .strict();

export type CustomerProfileBody = z.infer<typeof customerProfileBodySchema>;
export type CustomerAddressBody = z.infer<typeof customerAddressBodySchema>;
export type CustomerAddressParams = z.infer<typeof customerAddressParamsSchema>;
