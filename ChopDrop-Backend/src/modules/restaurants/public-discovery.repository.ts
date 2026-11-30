import { getDatabasePool } from "../../shared/database/postgres";
import { AppError } from "../../shared/errors/app-error";
import type {
  DiscoveryCategory,
  FoodDetail,
  LocationOption,
  MenuCategoryWithItems,
  MenuItemSummary,
  RestaurantDetail,
  RestaurantSummary
} from "./public-discovery.types";

type RestaurantSummaryRow = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  cuisine_type: string | null;
  city: string;
  area: string;
  address_text: string | null;
  phone: string | null;
  hero_image_url: string | null;
  operational_status: "OPEN" | "CLOSED";
  estimated_min_minutes: number;
  estimated_max_minutes: number;
  menu_item_count: string;
  starting_price_xaf: number | null;
};

type MenuItemRow = {
  id: string;
  restaurant_id: string;
  restaurant_name: string;
  restaurant_slug: string;
  category_id: string;
  category_name: string;
  name: string;
  slug: string;
  description: string | null;
  price_xaf: number;
  currency: "XAF";
  image_url: string | null;
  is_available: boolean;
};

type MenuCategoryRow = {
  id: string;
  name: string;
  slug: string;
  sort_order: number;
  items: MenuItemRow[] | null;
};

type DiscoveryCategoryRow = {
  name: string;
  slug: string;
  image_url: string | null;
  item_count: string;
};

type LocationRow = {
  city: string;
  areas: string[];
};

type ListRestaurantFilters = {
  city?: string;
  area?: string;
  search?: string;
  cuisine?: string;
  limit?: number;
};

const approvedRestaurantWhere = "r.platform_status = 'APPROVED'";
const defaultLocations: LocationOption[] = [
  {
    city: "Douala",
    areas: ["Akwa", "Bali", "Bonamoussadi", "Bonapriso", "Bonaberi", "Deido", "Logpom", "Makepe"]
  },
  {
    city: "Yaounde",
    areas: ["Bastos", "Biyem-Assi", "Elig-Essono", "Melen", "Mfoundi", "Mvan", "Nlongkak", "Odza"]
  },
  {
    city: "Buea",
    areas: ["Bokwaongo", "Great Soppo", "Molyko", "Muea", "Sandpit", "Soppo"]
  },
  {
    city: "Bamenda",
    areas: ["Commercial Avenue", "Mile 3", "Mile 4", "Nkwen", "Up Station"]
  },
  {
    city: "Bafoussam",
    areas: ["Banengo", "Djeleng", "Kamkop", "Tamdja", "Tougang"]
  },
  {
    city: "Garoua",
    areas: ["Barmare", "Marouare", "Plateau", "Poumpoumre", "Roumde Adjia"]
  },
  {
    city: "Limbe",
    areas: ["Bota", "Down Beach", "Mile 4", "Mokundange", "New Town"]
  },
  {
    city: "Kribi",
    areas: ["Bongandoue", "Dombe", "Mboamanga", "Ngoye", "Petit Paris"]
  },
  {
    city: "Kumba",
    areas: ["Buea Road", "Fiango", "Kosala", "Mbonge Road", "Town Green"]
  },
  {
    city: "Maroua",
    areas: ["Domayo", "Dougoi", "Founangue", "Palar", "Pont Vert"]
  },
  {
    city: "Ngaoundere",
    areas: ["Bamyanga", "Dang", "Joli Soir", "Mbideng", "Sabongari"]
  },
  {
    city: "Bertoua",
    areas: ["Enia", "Mokolo", "Nkolbikon", "Tigaza", "Yademe"]
  },
  {
    city: "Edea",
    areas: ["Bepanda", "Bilalang", "Pongo", "Sikoum", "Village"]
  }
];

export async function listPublicRestaurants(filters: ListRestaurantFilters): Promise<RestaurantSummary[]> {
  const params: unknown[] = [];
  const conditions = [approvedRestaurantWhere];

  if (filters.city) {
    params.push(filters.city);
    conditions.push(`r.city = $${params.length}`);
  }

  if (filters.area) {
    params.push(filters.area);
    conditions.push(`r.area = $${params.length}`);
  }

  if (filters.cuisine) {
    params.push(filters.cuisine);
    conditions.push(`r.cuisine_type = $${params.length}`);
  }

  if (filters.search) {
    params.push(`%${filters.search}%`);
    conditions.push(
      `(
        r.name ilike $${params.length}
        or r.description ilike $${params.length}
        or r.cuisine_type ilike $${params.length}
        or exists (
          select 1
          from menu_items search_item
          where search_item.restaurant_id = r.id
            and search_item.is_active = true
            and search_item.name ilike $${params.length}
        )
      )`
    );
  }

  params.push(Math.min(filters.limit ?? 24, 50));

  const result = await getDatabasePool().query<RestaurantSummaryRow>(
    `
      select
        r.id,
        r.name,
        r.slug,
        r.description,
        r.cuisine_type,
        r.city,
        r.area,
        r.address_text,
        r.phone,
        r.hero_image_url,
        r.operational_status,
        r.estimated_min_minutes,
        r.estimated_max_minutes,
        count(mi.id)::text as menu_item_count,
        min(mi.price_xaf) as starting_price_xaf
      from restaurants r
      left join menu_items mi
        on mi.restaurant_id = r.id
        and mi.is_active = true
        and mi.is_available = true
      where ${conditions.join(" and ")}
      group by r.id
      order by
        case when r.operational_status = 'OPEN' then 0 else 1 end,
        r.created_at asc
      limit $${params.length}
    `,
    params
  );

  return result.rows.map(mapRestaurantSummary);
}

export async function getPublicRestaurantBySlug(slug: string): Promise<RestaurantDetail> {
  const restaurantResult = await getDatabasePool().query<RestaurantSummaryRow>(
    `
      select
        r.id,
        r.name,
        r.slug,
        r.description,
        r.cuisine_type,
        r.city,
        r.area,
        r.address_text,
        r.phone,
        r.hero_image_url,
        r.operational_status,
        r.estimated_min_minutes,
        r.estimated_max_minutes,
        count(mi.id)::text as menu_item_count,
        min(mi.price_xaf) as starting_price_xaf
      from restaurants r
      left join menu_items mi
        on mi.restaurant_id = r.id
        and mi.is_active = true
        and mi.is_available = true
      where ${approvedRestaurantWhere}
        and r.slug = $1
      group by r.id
      limit 1
    `,
    [slug]
  );
  const restaurant = restaurantResult.rows[0];

  if (!restaurant) {
    throw new AppError(404, "RESTAURANT_NOT_FOUND", "Restaurant was not found.");
  }

  const menuResult = await getDatabasePool().query<MenuCategoryRow>(
    `
      select
        mc.id,
        mc.name,
        mc.slug,
        mc.sort_order,
        coalesce(
          json_agg(
            json_build_object(
              'id', mi.id,
              'restaurant_id', r.id,
              'restaurant_name', r.name,
              'restaurant_slug', r.slug,
              'category_id', mc.id,
              'category_name', mc.name,
              'name', mi.name,
              'slug', mi.slug,
              'description', mi.description,
              'price_xaf', mi.price_xaf,
              'currency', mi.currency,
              'image_url', mi.image_url,
              'is_available', mi.is_available
            )
            order by mi.name
          ) filter (where mi.id is not null),
          '[]'::json
        ) as items
      from menu_categories mc
      join restaurants r on r.id = mc.restaurant_id
      left join menu_items mi
        on mi.category_id = mc.id
        and mi.restaurant_id = mc.restaurant_id
        and mi.is_active = true
      where mc.restaurant_id = $1
        and mc.is_active = true
      group by mc.id, mc.name, mc.slug, mc.sort_order
      order by mc.sort_order, mc.name
    `,
    [restaurant.id]
  );

  return {
    ...mapRestaurantSummary(restaurant),
    menuCategories: menuResult.rows.map(mapMenuCategory)
  };
}

export async function listFeaturedMeals(limit = 8): Promise<MenuItemSummary[]> {
  const result = await getDatabasePool().query<MenuItemRow>(
    `
      select
        mi.id,
        mi.restaurant_id,
        r.name as restaurant_name,
        r.slug as restaurant_slug,
        mc.id as category_id,
        mc.name as category_name,
        mi.name,
        mi.slug,
        mi.description,
        mi.price_xaf,
        mi.currency,
        mi.image_url,
        mi.is_available
      from menu_items mi
      join restaurants r on r.id = mi.restaurant_id
      join menu_categories mc on mc.id = mi.category_id
      where r.platform_status = 'APPROVED'
        and mi.is_active = true
        and mi.is_available = true
        and mc.is_active = true
      order by
        case when r.operational_status = 'OPEN' then 0 else 1 end,
        mi.created_at asc
      limit $1
    `,
    [Math.min(limit, 24)]
  );

  return result.rows.map(mapMenuItem);
}

export async function listDiscoveryCategories(limit = 8): Promise<DiscoveryCategory[]> {
  const result = await getDatabasePool().query<DiscoveryCategoryRow>(
    `
      select
        mc.name,
        mc.slug,
        min(mi.image_url) as image_url,
        count(mi.id)::text as item_count
      from menu_categories mc
      join menu_items mi on mi.category_id = mc.id and mi.is_active = true
      join restaurants r on r.id = mc.restaurant_id
      where r.platform_status = 'APPROVED'
        and mc.is_active = true
      group by mc.name, mc.slug
      order by count(mi.id) desc, mc.name
      limit $1
    `,
    [Math.min(limit, 16)]
  );

  return result.rows.map((row) => ({
    name: row.name,
    slug: row.slug,
    imageUrl: row.image_url,
    itemCount: Number(row.item_count)
  }));
}

export async function listLocations(): Promise<LocationOption[]> {
  const result = await getDatabasePool().query<LocationRow>(`
    select
      city,
      array_agg(distinct area order by area) as areas
    from restaurants
    where platform_status = 'APPROVED'
    group by city
    order by city
  `);
  const mergedLocations = new Map<string, Set<string>>();

  defaultLocations.forEach((location) => {
    mergedLocations.set(location.city, new Set(location.areas));
  });
  result.rows.forEach((row) => {
    const areas = mergedLocations.get(row.city) ?? new Set<string>();

    row.areas.forEach((area) => areas.add(area));
    mergedLocations.set(row.city, areas);
  });

  return [...mergedLocations.entries()]
    .map(([cityName, areaSet]) => ({
      city: cityName,
      areas: [...areaSet].sort((left, right) => left.localeCompare(right))
    }))
    .sort((left, right) => left.city.localeCompare(right.city));
}

export async function getPublicFoodById(id: string): Promise<FoodDetail> {
  const result = await getDatabasePool().query<MenuItemRow>(
    `
      select
        mi.id,
        mi.restaurant_id,
        r.name as restaurant_name,
        r.slug as restaurant_slug,
        mc.id as category_id,
        mc.name as category_name,
        mi.name,
        mi.slug,
        mi.description,
        mi.price_xaf,
        mi.currency,
        mi.image_url,
        mi.is_available
      from menu_items mi
      join restaurants r on r.id = mi.restaurant_id
      join menu_categories mc on mc.id = mi.category_id
      where r.platform_status = 'APPROVED'
        and mi.is_active = true
        and mi.id = $1
      limit 1
    `,
    [id]
  );
  const food = result.rows[0];

  if (!food) {
    throw new AppError(404, "FOOD_NOT_FOUND", "Food item was not found.");
  }

  const restaurant = await getPublicRestaurantBySlug(food.restaurant_slug);
  const relatedResult = await getDatabasePool().query<MenuItemRow>(
    `
      select
        mi.id,
        mi.restaurant_id,
        r.name as restaurant_name,
        r.slug as restaurant_slug,
        mc.id as category_id,
        mc.name as category_name,
        mi.name,
        mi.slug,
        mi.description,
        mi.price_xaf,
        mi.currency,
        mi.image_url,
        mi.is_available
      from menu_items mi
      join restaurants r on r.id = mi.restaurant_id
      join menu_categories mc on mc.id = mi.category_id
      where r.platform_status = 'APPROVED'
        and mi.is_active = true
        and mi.is_available = true
        and mi.restaurant_id = $1
        and mi.id <> $2
      order by
        case when mi.category_id = $3 then 0 else 1 end,
        mi.name
      limit 4
    `,
    [food.restaurant_id, food.id, food.category_id]
  );

  return {
    ...mapMenuItem(food),
    restaurant,
    relatedItems: relatedResult.rows.map(mapMenuItem)
  };
}

function mapRestaurantSummary(row: RestaurantSummaryRow): RestaurantSummary {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    cuisineType: row.cuisine_type,
    city: row.city,
    area: row.area,
    addressText: row.address_text,
    phone: row.phone,
    heroImageUrl: row.hero_image_url,
    operationalStatus: row.operational_status,
    estimatedMinMinutes: row.estimated_min_minutes,
    estimatedMaxMinutes: row.estimated_max_minutes,
    menuItemCount: Number(row.menu_item_count),
    startingPriceXaf: row.starting_price_xaf
  };
}

function mapMenuCategory(row: MenuCategoryRow): MenuCategoryWithItems {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    sortOrder: row.sort_order,
    items: (row.items ?? []).map(mapMenuItem)
  };
}

function mapMenuItem(row: MenuItemRow): MenuItemSummary {
  return {
    id: row.id,
    restaurantId: row.restaurant_id,
    restaurantName: row.restaurant_name,
    restaurantSlug: row.restaurant_slug,
    categoryId: row.category_id,
    categoryName: row.category_name,
    name: row.name,
    slug: row.slug,
    description: row.description,
    priceXaf: row.price_xaf,
    currency: row.currency,
    imageUrl: row.image_url,
    isAvailable: row.is_available
  };
}
