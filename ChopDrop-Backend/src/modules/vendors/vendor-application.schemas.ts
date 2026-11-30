import { z } from "zod";

import {
  isReasonablePhoneNumber,
  normalizePhoneNumber,
} from "../../shared/validation/phone";
import { normalizeEmail } from "../auth/auth.crypto";

const requiredText = (max: number) => z.string().trim().min(1).max(max);
const emailSchema = z
  .string()
  .trim()
  .email()
  .max(254)
  .transform(normalizeEmail);
const phoneSchema = z
  .string()
  .trim()
  .min(7)
  .max(32)
  .refine((phone) => isReasonablePhoneNumber(phone), "Phone number is invalid.")
  .transform(normalizePhoneNumber);
const noteSchema = z
  .string()
  .trim()
  .max(2000)
  .optional()
  .transform((note) => (note && note.length > 0 ? note : null));

export const vendorApplicationBodySchema = z
  .object({
    businessName: requiredText(180),
    contactName: requiredText(160),
    email: emailSchema,
    phone: phoneSchema,
    city: requiredText(80),
    area: requiredText(120),
    note: noteSchema,
  })
  .strict();

export const verifyVendorApplicationEmailBodySchema = z
  .object({
    email: emailSchema,
    otp: z
      .string()
      .trim()
      .regex(/^\d{6}$/),
  })
  .strict();

export type VendorApplicationBody = z.infer<typeof vendorApplicationBodySchema>;
export type VerifyVendorApplicationEmailBody = z.infer<
  typeof verifyVendorApplicationEmailBodySchema
>;
