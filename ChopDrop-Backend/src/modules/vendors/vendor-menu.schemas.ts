import { z } from "zod";

/** Whole francs only. The floor stops "0 XAF" slips; the ceiling stops an extra zero. */
export const MIN_PRICE_XAF = 50;
export const MAX_PRICE_XAF = 1_000_000;

const sectionName = z.string().trim().min(2, "Give the section a name.").max(120);
const dishName = z.string().trim().min(2, "Give the dish a name.").max(160);
const description = z
  .string()
  .trim()
  .max(500, "Keep the description under 500 characters.")
  .transform((value) => (value.length === 0 ? null : value));
const price = z
  .number()
  .int("Prices are in whole francs.")
  .min(MIN_PRICE_XAF, `The lowest price is ${MIN_PRICE_XAF} XAF.`)
  .max(MAX_PRICE_XAF, `The highest price is ${MAX_PRICE_XAF.toLocaleString("en")} XAF.`);

export const menuIdParamsSchema = z.object({ id: z.string().uuid() }).strict();

export const createSectionBodySchema = z.object({ name: sectionName }).strict();

export const renameSectionBodySchema = z.object({ name: sectionName }).strict();

export const reorderSectionsBodySchema = z
  .object({
    sectionIds: z
      .array(z.string().uuid())
      .min(1)
      .max(100)
      .refine((ids) => new Set(ids).size === ids.length, "Each section can appear only once."),
  })
  .strict();

export const createDishBodySchema = z
  .object({
    sectionId: z.string().uuid(),
    name: dishName,
    description: description.optional().default(""),
    priceXaf: price,
    isAvailable: z.boolean().optional().default(true),
  })
  .strict();

export const updateDishBodySchema = z
  .object({
    sectionId: z.string().uuid().optional(),
    name: dishName.optional(),
    description: description.optional(),
    priceXaf: price.optional(),
  })
  .strict()
  .refine((body) => Object.keys(body).length > 0, "Send at least one field to change.");

export const menuItemAvailabilityBodySchema = z.object({ isAvailable: z.boolean() }).strict();

export type MenuIdParams = z.infer<typeof menuIdParamsSchema>;
export type CreateSectionBody = z.infer<typeof createSectionBodySchema>;
export type RenameSectionBody = z.infer<typeof renameSectionBodySchema>;
export type ReorderSectionsBody = z.infer<typeof reorderSectionsBodySchema>;
export type CreateDishBody = z.infer<typeof createDishBodySchema>;
export type UpdateDishBody = z.infer<typeof updateDishBodySchema>;
export type MenuItemAvailabilityBody = z.infer<typeof menuItemAvailabilityBodySchema>;
