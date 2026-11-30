import { publicRoutes } from "../routes/routes";

export type RestaurantsUrlFilters = {
  city?: string;
  area?: string;
  search?: string;
  cuisine?: string;
};

export function buildRestaurantsUrl(filters: RestaurantsUrlFilters): string {
  const params = new URLSearchParams();

  Object.entries(filters).forEach(([key, value]) => {
    if (value && value.trim().length > 0) {
      params.set(key, value.trim());
    }
  });

  const query = params.toString();

  return query ? `${publicRoutes.restaurants}?${query}` : publicRoutes.restaurants;
}
