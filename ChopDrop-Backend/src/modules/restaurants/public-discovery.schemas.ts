import { z } from "zod";

const optionalSearchText = z
  .string()
  .trim()
  .min(1)
  .max(120)
  .optional();

export const listRestaurantsQuerySchema = z
  .object({
    city: optionalSearchText,
    area: optionalSearchText,
    search: optionalSearchText,
    cuisine: optionalSearchText,
    limit: z.coerce.number().int().positive().max(50).optional()
  })
  .strict();

export const limitQuerySchema = z
  .object({
    limit: z.coerce.number().int().positive().max(24).optional()
  })
  .strict();

export const restaurantSlugParamsSchema = z
  .object({
    slug: z.string().trim().min(1).max(200)
  })
  .strict();

export const foodIdParamsSchema = z
  .object({
    id: z.string().uuid()
  })
  .strict();

export type ListRestaurantsQuery = z.infer<typeof listRestaurantsQuerySchema>;
export type LimitQuery = z.infer<typeof limitQuerySchema>;
export type RestaurantSlugParams = z.infer<typeof restaurantSlugParamsSchema>;
export type FoodIdParams = z.infer<typeof foodIdParamsSchema>;
