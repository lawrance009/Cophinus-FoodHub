import type { Request, Response } from "express";

import { successResponse } from "../../shared/responses/api-response";
import type {
  FoodIdParams,
  LimitQuery,
  ListRestaurantsQuery,
  RestaurantSlugParams
} from "./public-discovery.schemas";
import {
  getPublicFoodById,
  getPublicRestaurantBySlug,
  listDiscoveryCategories,
  listFeaturedMeals,
  listLocations,
  listPublicRestaurants
} from "./public-discovery.repository";

export async function listRestaurantsController(request: Request, response: Response): Promise<void> {
  const query = request.query as ListRestaurantsQuery;
  const restaurants = await listPublicRestaurants(query);

  response.status(200).json(
    successResponse({
      restaurants,
      count: restaurants.length
    })
  );
}

export async function getRestaurantController(request: Request, response: Response): Promise<void> {
  const params = request.params as RestaurantSlugParams;
  const restaurant = await getPublicRestaurantBySlug(params.slug);

  response.status(200).json(successResponse({ restaurant }));
}

export async function listFeaturedMealsController(request: Request, response: Response): Promise<void> {
  const query = request.query as LimitQuery;
  const meals = await listFeaturedMeals(query.limit);

  response.status(200).json(
    successResponse({
      meals,
      count: meals.length
    })
  );
}

export async function listCategoriesController(request: Request, response: Response): Promise<void> {
  const query = request.query as LimitQuery;
  const categories = await listDiscoveryCategories(query.limit);

  response.status(200).json(
    successResponse({
      categories,
      count: categories.length
    })
  );
}

export async function listLocationsController(_request: Request, response: Response): Promise<void> {
  const locations = await listLocations();

  response.status(200).json(
    successResponse({
      locations,
      count: locations.length
    })
  );
}

export async function getFoodController(request: Request, response: Response): Promise<void> {
  const params = request.params as FoodIdParams;
  const food = await getPublicFoodById(params.id);

  response.status(200).json(successResponse({ food }));
}
