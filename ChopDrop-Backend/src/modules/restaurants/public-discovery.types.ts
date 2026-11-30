import type { RestaurantOperationalStatus } from "./restaurant.types";

export type RestaurantSummary = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  cuisineType: string | null;
  city: string;
  area: string;
  addressText: string | null;
  phone: string | null;
  heroImageUrl: string | null;
  operationalStatus: RestaurantOperationalStatus;
  estimatedMinMinutes: number;
  estimatedMaxMinutes: number;
  menuItemCount: number;
  startingPriceXaf: number | null;
};

export type MenuItemSummary = {
  id: string;
  restaurantId: string;
  restaurantName: string;
  restaurantSlug: string;
  categoryId: string;
  categoryName: string;
  name: string;
  slug: string;
  description: string | null;
  priceXaf: number;
  currency: "XAF";
  imageUrl: string | null;
  isAvailable: boolean;
};

export type MenuCategoryWithItems = {
  id: string;
  name: string;
  slug: string;
  sortOrder: number;
  items: MenuItemSummary[];
};

export type RestaurantDetail = RestaurantSummary & {
  menuCategories: MenuCategoryWithItems[];
};

export type FoodDetail = MenuItemSummary & {
  restaurant: RestaurantSummary;
  relatedItems: MenuItemSummary[];
};

export type DiscoveryCategory = {
  name: string;
  slug: string;
  imageUrl: string | null;
  itemCount: number;
};

export type LocationOption = {
  city: string;
  areas: string[];
};
