import assert from "node:assert/strict";
import { after, describe, it } from "node:test";

import request from "supertest";
import { z } from "zod";

import { createApp } from "../src/app";
import { config } from "../src/shared/config/env";
import { closeDatabasePool } from "../src/shared/database/postgres";

const skipDatabaseTests = !config.databaseUrl;

const restaurantSummarySchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  slug: z.string(),
  city: z.string(),
  area: z.string(),
  cuisineType: z.string().nullable(),
  heroImageUrl: z.string().nullable(),
  operationalStatus: z.union([z.literal("OPEN"), z.literal("CLOSED")]),
  estimatedMinMinutes: z.number(),
  estimatedMaxMinutes: z.number(),
  menuItemCount: z.number(),
  startingPriceXaf: z.number().nullable()
});

const menuItemSchema = z.object({
  id: z.string().uuid(),
  restaurantName: z.string(),
  restaurantSlug: z.string(),
  categoryName: z.string(),
  name: z.string(),
  priceXaf: z.number(),
  currency: z.literal("XAF"),
  imageUrl: z.string().nullable()
});

function parseJsonResponse(text: string): unknown {
  return JSON.parse(text) as unknown;
}

void describe("public discovery API", { skip: skipDatabaseTests }, () => {
  const app = createApp();

  after(async () => {
    await closeDatabasePool();
  });

  void it("lists approved public restaurants and supports location filters", async () => {
    const response = await request(app).get("/api/v1/restaurants?city=Douala&area=Bonamoussadi").expect(200);
    const body = z
      .object({
        success: z.literal(true),
        data: z.object({
          restaurants: z.array(restaurantSummarySchema),
          count: z.number()
        })
      })
      .parse(parseJsonResponse(response.text));

    assert.equal(body.data.restaurants.length >= 1, true);
    assert.equal(body.data.restaurants.every((restaurant) => restaurant.city === "Douala"), true);
    assert.equal(body.data.restaurants.every((restaurant) => restaurant.area === "Bonamoussadi"), true);
  });

  void it("searches by menu item names", async () => {
    const response = await request(app).get("/api/v1/restaurants?search=Ndole").expect(200);
    const body = z
      .object({
        success: z.literal(true),
        data: z.object({
          restaurants: z.array(restaurantSummarySchema)
        })
      })
      .parse(parseJsonResponse(response.text));

    assert.equal(body.data.restaurants.some((restaurant) => restaurant.slug === "mama-rose-kitchen"), true);
  });

  void it("returns restaurant detail with menu categories and items", async () => {
    const response = await request(app).get("/api/v1/restaurants/mama-rose-kitchen").expect(200);
    const body = z
      .object({
        success: z.literal(true),
        data: z.object({
          restaurant: restaurantSummarySchema.extend({
            menuCategories: z.array(
              z.object({
                id: z.string().uuid(),
                name: z.string(),
                slug: z.string(),
                sortOrder: z.number(),
                items: z.array(menuItemSchema)
              })
            )
          })
        })
      })
      .parse(parseJsonResponse(response.text));

    assert.equal(body.data.restaurant.slug, "mama-rose-kitchen");
    assert.equal(body.data.restaurant.menuCategories.length >= 1, true);
    assert.equal(
      body.data.restaurant.menuCategories.some((category) => category.items.length > 0),
      true
    );
  });

  void it("returns featured meals, categories, locations, and food detail", async () => {
    const featuredResponse = await request(app).get("/api/v1/featured-meals?limit=5").expect(200);
    const featuredBody = z
      .object({
        success: z.literal(true),
        data: z.object({
          meals: z.array(menuItemSchema).min(1),
          count: z.number()
        })
      })
      .parse(parseJsonResponse(featuredResponse.text));
    const firstMeal = featuredBody.data.meals[0];

    assert.ok(firstMeal);
    assert.equal(featuredBody.data.count, featuredBody.data.meals.length);

    const categoriesResponse = await request(app).get("/api/v1/categories?limit=8").expect(200);
    const categoriesBody = z
      .object({
        success: z.literal(true),
        data: z.object({
          categories: z.array(
            z.object({
              name: z.string(),
              slug: z.string(),
              itemCount: z.number()
            })
          )
        })
      })
      .parse(parseJsonResponse(categoriesResponse.text));

    assert.equal(categoriesBody.data.categories.length >= 1, true);

    const locationsResponse = await request(app).get("/api/v1/locations").expect(200);
    const locationsBody = z
      .object({
        success: z.literal(true),
        data: z.object({
          locations: z.array(
            z.object({
              city: z.string(),
              areas: z.array(z.string())
            })
          )
        })
      })
      .parse(parseJsonResponse(locationsResponse.text));

    assert.equal(locationsBody.data.locations.some((location) => location.city === "Douala"), true);

    const foodResponse = await request(app).get(`/api/v1/food/${firstMeal.id}`).expect(200);
    const foodBody = z
      .object({
        success: z.literal(true),
        data: z.object({
          food: menuItemSchema.extend({
            restaurant: restaurantSummarySchema,
            relatedItems: z.array(menuItemSchema)
          })
        })
      })
      .parse(parseJsonResponse(foodResponse.text));

    assert.equal(foodBody.data.food.id, firstMeal.id);
    assert.equal(foodBody.data.food.restaurant.slug, firstMeal.restaurantSlug);
  });
});
