import { apiClient } from "./client";
import type { ApiSuccessResponse } from "../../types/api";
import type {
  DiscoveryCategory,
  FoodDetail,
  LocationOption,
  MenuItemSummary,
  RestaurantDetail,
  RestaurantSummary
} from "../../types/discovery";

export type RestaurantFilters = {
  city?: string;
  area?: string;
  search?: string;
  cuisine?: string;
  limit?: number;
};

export async function fetchRestaurants(filters: RestaurantFilters = {}): Promise<RestaurantSummary[]> {
  const response = await apiClient.get<ApiSuccessResponse<{ restaurants: RestaurantSummary[]; count: number }>>(
    "/restaurants",
    {
      params: filters
    }
  );

  return response.data.data.restaurants;
}

export async function fetchRestaurant(slug: string): Promise<RestaurantDetail> {
  const response = await apiClient.get<ApiSuccessResponse<{ restaurant: RestaurantDetail }>>(`/restaurants/${slug}`);

  return response.data.data.restaurant;
}

export async function fetchFeaturedMeals(limit = 8): Promise<MenuItemSummary[]> {
  const response = await apiClient.get<ApiSuccessResponse<{ meals: MenuItemSummary[]; count: number }>>(
    "/featured-meals",
    {
      params: {
        limit
      }
    }
  );

  return response.data.data.meals;
}

export async function fetchCategories(limit = 8): Promise<DiscoveryCategory[]> {
  const response = await apiClient.get<ApiSuccessResponse<{ categories: DiscoveryCategory[]; count: number }>>(
    "/categories",
    {
      params: {
        limit
      }
    }
  );

  return response.data.data.categories;
}

export async function fetchLocations(): Promise<LocationOption[]> {
  const response = await apiClient.get<ApiSuccessResponse<{ locations: LocationOption[]; count: number }>>(
    "/locations"
  );

  return response.data.data.locations;
}

export async function fetchFood(id: string): Promise<FoodDetail> {
  const response = await apiClient.get<ApiSuccessResponse<{ food: FoodDetail }>>(`/food/${id}`);

  return response.data.data.food;
}
