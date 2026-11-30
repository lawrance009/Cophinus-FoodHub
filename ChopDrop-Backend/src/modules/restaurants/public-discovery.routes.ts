import { Router } from "express";

import { validateRequest } from "../../shared/validation/validate";
import {
  getFoodController,
  getRestaurantController,
  listCategoriesController,
  listFeaturedMealsController,
  listLocationsController,
  listRestaurantsController
} from "./public-discovery.controller";
import {
  foodIdParamsSchema,
  limitQuerySchema,
  listRestaurantsQuerySchema,
  restaurantSlugParamsSchema
} from "./public-discovery.schemas";

export const publicDiscoveryRouter = Router();

publicDiscoveryRouter.get("/locations", listLocationsController);
publicDiscoveryRouter.get(
  "/categories",
  validateRequest({
    query: limitQuerySchema
  }),
  listCategoriesController
);
publicDiscoveryRouter.get(
  "/featured-meals",
  validateRequest({
    query: limitQuerySchema
  }),
  listFeaturedMealsController
);
publicDiscoveryRouter.get(
  "/restaurants",
  validateRequest({
    query: listRestaurantsQuerySchema
  }),
  listRestaurantsController
);
publicDiscoveryRouter.get(
  "/restaurants/:slug",
  validateRequest({
    params: restaurantSlugParamsSchema
  }),
  getRestaurantController
);
publicDiscoveryRouter.get(
  "/food/:id",
  validateRequest({
    params: foodIdParamsSchema
  }),
  getFoodController
);
