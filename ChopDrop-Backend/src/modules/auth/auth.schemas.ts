import { z } from "zod";

import { isReasonablePhoneNumber, normalizePhoneNumber } from "../../shared/validation/phone";
import { normalizeEmail } from "./auth.crypto";

const emailSchema = z
  .string()
  .trim()
  .email()
  .max(254)
  .transform((email) => normalizeEmail(email));

const nameSchema = z.string().trim().min(1).max(80);
const phoneSchema = z
  .string()
  .trim()
  .min(7)
  .max(32)
  .refine((phone) => isReasonablePhoneNumber(phone), "Phone number is invalid.")
  .transform((phone) => normalizePhoneNumber(phone));

export const requestOtpBodySchema = z
  .object({
    email: emailSchema,
    purpose: z.literal("LOGIN").default("LOGIN")
  })
  .strict();

export const verifyOtpBodySchema = z
  .object({
    email: emailSchema,
    purpose: z.literal("LOGIN").default("LOGIN"),
    otp: z.string().trim().regex(/^\d{6}$/)
  })
  .strict();

export const registerBodySchema = z
  .object({
    firstName: nameSchema,
    lastName: nameSchema,
    email: emailSchema,
    phone: phoneSchema
  })
  .strict();

export const registerVerifyBodySchema = z
  .object({
    email: emailSchema,
    otp: z.string().trim().regex(/^\d{6}$/)
  })
  .strict();

export const loginOtpRequestBodySchema = z
  .object({
    email: emailSchema
  })
  .strict();

export const loginOtpVerifyBodySchema = z
  .object({
    email: emailSchema,
    otp: z.string().trim().regex(/^\d{6}$/)
  })
  .strict();

export type RequestOtpBody = z.infer<typeof requestOtpBodySchema>;
export type VerifyOtpBody = z.infer<typeof verifyOtpBodySchema>;
export type RegisterBody = z.infer<typeof registerBodySchema>;
export type RegisterVerifyBody = z.infer<typeof registerVerifyBodySchema>;
export type LoginOtpRequestBody = z.infer<typeof loginOtpRequestBodySchema>;
export type LoginOtpVerifyBody = z.infer<typeof loginOtpVerifyBodySchema>;
