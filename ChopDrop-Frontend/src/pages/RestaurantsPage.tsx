import type { ReactElement } from "react";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Filter, SearchX, X } from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import { EmptyState } from "../components/common/EmptyState";
import { LoadingPanel } from "../components/common/LoadingPanel";
import { SectionHeading } from "../components/common/SectionHeading";
import { CategoryTile } from "../components/discovery/CategoryTile";
import { LocationSearchPanel, type LocationSearchValues } from "../components/discovery/LocationSearchPanel";
import { RestaurantCard } from "../components/discovery/RestaurantCard";
import { PublicPageLayout } from "../components/layout/PublicPageLayout";
import { fetchCategories, fetchLocations, fetchRestaurants } from "../lib/api/discovery";
import { buildRestaurantsUrl } from "../lib/discovery-urls";
import { defaultLocations } from "../lib/locations";
import { publicRoutes } from "../routes/routes";
import type { DiscoveryCategory, LocationOption, RestaurantSummary } from "../types/discovery";

type RestaurantsLoadState = "loading" | "ready" | "error";

export function RestaurantsPage(): ReactElement {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const city = searchParams.get("city") ?? "";
  const area = searchParams.get("area") ?? "";
  const search = searchParams.get("search") ?? "";
  const cuisine = searchParams.get("cuisine") ?? "";
  const [restaurants, setRestaurants] = useState<RestaurantSummary[]>([]);
  const [categories, setCategories] = useState<DiscoveryCategory[]>([]);
  const [locations, setLocations] = useState<LocationOption[]>(defaultLocations);
  const [loadState, setLoadState] = useState<RestaurantsLoadState>("loading");

  useEffect(() => {
    let isMounted = true;

    async function loadFilters(): Promise<void> {
      try {
        const [locationData, categoryData] = await Promise.all([fetchLocations(), fetchCategories(8)]);

        if (isMounted) {
          setLocations(locationData.length > 0 ? locationData : defaultLocations);
          setCategories(categoryData);
        }
      } catch {
        if (isMounted) {
          setLocations(defaultLocations);
          setCategories([]);
        }
      }
    }

    void loadFilters();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let isMounted = true;

    async function loadRestaurants(): Promise<void> {
      setLoadState("loading");

      try {
        const restaurantData = await fetchRestaurants({
          city: city || undefined,
          area: area || undefined,
          search: search || undefined,
          cuisine: cuisine || undefined,
          limit: 24
        });

        if (isMounted) {
          setRestaurants(restaurantData);
          setLoadState("ready");
        }
      } catch {
        if (isMounted) {
          setLoadState("error");
        }
      }
    }

    void loadRestaurants();

    return () => {
      isMounted = false;
    };
  }, [area, city, cuisine, search]);

  const initialValues = useMemo(
    () => getInitialValues({ area, city, locations, search }),
    [area, city, locations, search]
  );
  const hasFilters = Boolean(city || area || search || cuisine);

  function handleSearch(values: LocationSearchValues): void {
    void navigate(buildRestaurantsUrl(values));
  }

  return (
    <PublicPageLayout mainClassName="bg-[var(--gray-light)]">
      <section className="bg-white">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="inline-flex items-center gap-2 rounded-chopdrop bg-[var(--green-light)] px-3 py-2 text-sm font-extrabold text-[var(--green-primary)]">
                <Filter aria-hidden="true" size={16} />
                Public Discovery
              </p>
              <h1 className="mt-4 text-3xl font-extrabold tracking-normal md:text-5xl">Restaurants near you</h1>
              <p className="mt-3 max-w-2xl text-base leading-7 text-[var(--text-secondary)]">
                Browse approved Cameroon restaurants by city, area, cuisine, or meal name.
              </p>
            </div>
            <Link
              to={publicRoutes.cart}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-chopdrop bg-[var(--green-primary)] px-5 text-sm font-extrabold text-white"
            >
              View Cart
              <ArrowRight aria-hidden="true" size={17} />
            </Link>
          </div>

          <div className="mt-7">
            <LocationSearchPanel locations={locations} initialValues={initialValues} onSubmit={handleSearch} compact />
          </div>

          {hasFilters ? (
            <div className="mt-4 flex flex-wrap items-center gap-2 text-sm font-bold">
              {[city, area, cuisine, search].filter(Boolean).map((value) => (
                <span key={value} className="rounded-full bg-[var(--green-light)] px-3 py-2 text-[var(--green-primary)]">
                  {value}
                </span>
              ))}
              <Link
                to={publicRoutes.restaurants}
                className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-2 text-[var(--text-secondary)]"
              >
                <X aria-hidden="true" size={14} />
                Clear
              </Link>
            </div>
          ) : null}
        </div>
      </section>

      <section className="mx-auto grid max-w-7xl gap-8 px-4 py-8 sm:px-6 lg:px-8">
        <section>
          <SectionHeading title={loadState === "ready" ? `${restaurants.length} restaurants found` : "Restaurants"} />
          {loadState === "loading" ? (
            <LoadingPanel label="Loading restaurants" />
          ) : loadState === "error" ? (
            <EmptyState
              title="Unable to load restaurants"
              message="Check that the backend API and PostgreSQL database are running."
            />
          ) : restaurants.length > 0 ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {restaurants.map((restaurant) => (
                <RestaurantCard key={restaurant.id} restaurant={restaurant} />
              ))}
            </div>
          ) : (
            <EmptyState
              title="No restaurants matched"
              message="Try a different city, area, food name, or cuisine."
              icon={SearchX}
            />
          )}
        </section>

        <section>
          <SectionHeading title="Browse by craving" />
          {categories.length > 0 ? (
            <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-4 xl:grid-cols-8">
              {categories.map((category) => (
                <CategoryTile key={category.slug} category={category} />
              ))}
            </div>
          ) : (
            <EmptyState title="No categories found" message="Approved menu categories will appear here." />
          )}
        </section>
      </section>
    </PublicPageLayout>
  );
}

function getInitialValues({
  area,
  city,
  locations,
  search
}: {
  area: string;
  city: string;
  locations: LocationOption[];
  search: string;
}): LocationSearchValues {
  const selectedLocation = locations.find((location) => location.city === city) ?? locations[0];

  return {
    city: city || selectedLocation?.city || "Douala",
    area: area || selectedLocation?.areas[0] || "Bonamoussadi",
    search
  };
}
