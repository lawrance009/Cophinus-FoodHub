import type { ReactElement } from "react";
import { useEffect, useMemo, useState } from "react";
import type { LucideIcon } from "lucide-react";
import {
  ArrowRight,
  BadgeCheck,
  Bike,
  Clock3,
  PackageCheck,
  ShieldCheck,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";

import { EmptyState } from "../components/common/EmptyState";
import { FoodImage } from "../components/common/FoodImage";
import { LoadingPanel } from "../components/common/LoadingPanel";
import { SectionHeading } from "../components/common/SectionHeading";
import { CategoryTile } from "../components/discovery/CategoryTile";
import {
  LocationSearchPanel,
  type LocationSearchValues,
} from "../components/discovery/LocationSearchPanel";
import { MealCard } from "../components/discovery/MealCard";
import { RestaurantCard } from "../components/discovery/RestaurantCard";
import { HowItWorks } from "../components/home/HowItWorks";
import { TrackingPreview } from "../components/home/TrackingPreview";
import { TrustSection } from "../components/home/TrustSection";
import { VendorCta } from "../components/home/VendorCta";
import { PublicPageLayout } from "../components/layout/PublicPageLayout";
import {
  fetchCategories,
  fetchFeaturedMeals,
  fetchLocations,
  fetchRestaurants,
} from "../lib/api/discovery";
import { buildRestaurantsUrl } from "../lib/discovery-urls";
import { formatEta, formatXaf } from "../lib/format";
import cophinusBagLogo from "../assets/images/Cophinus Fresh Local Grocery Tote.png";
import { localHeroImage } from "../lib/images";
import { defaultLocations } from "../lib/locations";
import { publicRoutes } from "../routes/routes";
import type {
  DiscoveryCategory,
  LocationOption,
  MenuItemSummary,
  RestaurantSummary,
} from "../types/discovery";

type HomeLoadState = "loading" | "ready" | "error";

const benefitChips = [
  { icon: BadgeCheck, label: "Local Restaurants" },
  { icon: ShieldCheck, label: "Authentic Meals" },
  { icon: PackageCheck, label: "Fast Ordering" },
] satisfies Array<{
  icon: LucideIcon;
  label: string;
}>;

const fallbackCities = defaultLocations.map((location) => location.city);

export function HomePage(): ReactElement {
  const navigate = useNavigate();
  const [restaurants, setRestaurants] = useState<RestaurantSummary[]>([]);
  const [featuredMeals, setFeaturedMeals] = useState<MenuItemSummary[]>([]);
  const [categories, setCategories] = useState<DiscoveryCategory[]>([]);
  const [locations, setLocations] =
    useState<LocationOption[]>(defaultLocations);
  const [loadState, setLoadState] = useState<HomeLoadState>("loading");

  useEffect(() => {
    let isMounted = true;

    async function loadHomeData(): Promise<void> {
      try {
        const [locationData, restaurantData, mealData, categoryData] =
          await Promise.all([
            fetchLocations(),
            fetchRestaurants({
              city: "Douala",
              area: "Bonamoussadi",
              limit: 6,
            }),
            fetchFeaturedMeals(8),
            fetchCategories(8),
          ]);

        if (!isMounted) {
          return;
        }

        setLocations(locationData.length > 0 ? locationData : defaultLocations);
        setRestaurants(restaurantData);
        setFeaturedMeals(mealData);
        setCategories(categoryData);
        setLoadState("ready");
      } catch {
        if (isMounted) {
          setLoadState("error");
        }
      }
    }

    void loadHomeData();

    return () => {
      isMounted = false;
    };
  }, []);

  const defaultLocationValues = useMemo(
    () => getDefaultLocationValues(locations),
    [locations],
  );
  const heroRestaurant = restaurants[0];
  const heroMeal = featuredMeals[0];
  const secondHeroMeal = featuredMeals[1];
  const heroTotal =
    (heroMeal?.priceXaf ?? 2500) + (secondHeroMeal?.priceXaf ?? 2000);
  const popularCities =
    locations.length > 0
      ? locations.map((location) => location.city).slice(0, 8)
      : fallbackCities;

  function handleLocationSearch(values: LocationSearchValues): void {
    void navigate(buildRestaurantsUrl(values));
  }

  return (
    <PublicPageLayout>
      <section className="overflow-hidden bg-white">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 pb-6 pt-10 sm:px-6 lg:grid-cols-[0.9fr_1.1fr] lg:items-center lg:px-8 lg:pb-8 lg:pt-12">
          <div className="min-w-0">
            <h1 className="mt-5 max-w-2xl text-4xl font-extrabold leading-tight tracking-normal text-[var(--dark)] sm:text-5xl lg:text-6xl">
              Your favourite Cameroonian food,{" "}
              <span className="text-[var(--green-primary)]">closer</span> than
              ever.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-[var(--text-secondary)]">
              Discover trusted local restaurants, order authentic meals, and
              choose delivery or pickup across approved Cameroon cities.
            </p>

            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <Link
                to={publicRoutes.restaurants}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-chopdrop bg-[var(--green-primary)] px-6 text-sm font-extrabold text-white hover:bg-[var(--green-dark)]"
              >
                Explore Restaurants
                <ArrowRight aria-hidden="true" size={18} />
              </Link>
              <Link
                to={publicRoutes.vendorApply}
                className="inline-flex h-12 items-center justify-center rounded-chopdrop border border-[var(--green-primary)] bg-white px-6 text-sm font-extrabold text-[var(--green-primary)] hover:bg-[var(--green-light)]"
              >
                Become a Vendor
              </Link>
            </div>

            <div className="mt-8 grid gap-3 sm:grid-cols-3">
              {benefitChips.map((chip) => {
                const Icon = chip.icon;

                return (
                  <span
                    key={chip.label}
                    className="inline-flex items-center gap-2 text-sm font-extrabold text-[var(--dark)]"
                  >
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--green-light)] text-[var(--green-primary)]">
                      <Icon aria-hidden="true" size={18} />
                    </span>
                    {chip.label}
                  </span>
                );
              })}
            </div>
          </div>

          <div className="relative min-h-[500px] min-w-0 overflow-hidden rounded-[28px] bg-[#082f1a] shadow-chopdrop sm:min-h-[430px]">
            <FoodImage
              src={localHeroImage}
              alt="Cameroonian food platter"
              className="absolute inset-0 h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#082f1a]/20 via-transparent to-[#082f1a]/35" />

            <img
              src={cophinusBagLogo}
              alt="Cophinus tote bag logo mockup"
              className="absolute bottom-5 right-5 z-10 w-[58%] max-w-[420px] rotate-[-6deg] drop-shadow-[0_24px_35px_rgba(0,0,0,0.22)] sm:bottom-8 sm:right-8"
            />

            {heroRestaurant ? (
              <Link
                to={publicRoutes.restaurantDetail.replace(
                  ":slug",
                  heroRestaurant.slug,
                )}
                className="absolute left-4 right-4 top-6 rounded-chopdrop border border-white/60 bg-white/95 p-3 shadow-chopdrop backdrop-blur sm:left-5 sm:right-auto sm:w-56"
              >
                <div className="flex items-center gap-3">
                  <FoodImage
                    src={heroRestaurant.heroImageUrl}
                    alt={`${heroRestaurant.name} preview`}
                    className="h-12 w-12 rounded-chopdrop object-cover"
                  />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-extrabold">
                      {heroRestaurant.name}
                    </span>
                    <span className="mt-1 flex items-center gap-1 text-xs font-semibold text-[var(--text-secondary)]">
                      <Clock3 aria-hidden="true" size={12} />
                      {formatEta(
                        heroRestaurant.estimatedMinMinutes,
                        heroRestaurant.estimatedMaxMinutes,
                      )}
                    </span>
                  </span>
                </div>
              </Link>
            ) : null}

            <div className="absolute left-4 right-4 top-32 rounded-chopdrop border border-white/70 bg-white/95 p-4 shadow-chopdrop backdrop-blur sm:left-6 sm:right-auto sm:top-36 sm:w-52">
              <p className="text-sm font-extrabold">Your Order</p>
              <div className="mt-3 grid gap-2 text-xs font-bold text-[var(--text-secondary)]">
                <span className="flex justify-between gap-3">
                  <span className="truncate">
                    {heroMeal?.name ?? "Ndole with Plantain"}
                  </span>
                  <span>x1</span>
                </span>
                <span className="flex justify-between gap-3">
                  <span className="truncate">
                    {secondHeroMeal?.name ?? "Achu with Stew"}
                  </span>
                  <span>x1</span>
                </span>
              </div>
              <div className="mt-4 flex justify-between border-t border-[var(--gray-border)] pt-3 text-sm font-extrabold">
                <span>Total</span>
                <span>{formatXaf(heroTotal)}</span>
              </div>
            </div>

            <div className="absolute bottom-24 left-4 right-4 rounded-chopdrop border border-white/70 bg-white/95 p-4 shadow-chopdrop backdrop-blur sm:bottom-12 sm:left-36 sm:right-auto sm:w-56">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--gold-light)] text-[var(--gold-secondary)]">
                  <Bike aria-hidden="true" size={21} />
                </span>
                <span>
                  <span className="block text-sm font-extrabold">
                    Delivery Status
                  </span>
                  <span className="mt-1 block text-xs font-semibold text-[var(--text-secondary)]">
                    Preparing your order
                  </span>
                </span>
              </div>
            </div>

            {heroMeal ? (
              <Link
                to={publicRoutes.foodDetail.replace(":id", heroMeal.id)}
                className="absolute bottom-4 left-4 right-4 rounded-chopdrop border border-white/70 bg-white/95 p-3 shadow-chopdrop backdrop-blur sm:bottom-16 sm:left-auto sm:right-6 sm:w-48"
              >
                <div className="flex items-center gap-3">
                  <FoodImage
                    src={heroMeal.imageUrl}
                    alt={heroMeal.name}
                    className="h-12 w-12 rounded-chopdrop object-cover"
                  />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-extrabold">
                      {heroMeal.name}
                    </span>
                    <span className="mt-1 block text-xs font-extrabold text-[var(--green-primary)]">
                      {formatXaf(heroMeal.priceXaf)}
                    </span>
                  </span>
                </div>
              </Link>
            ) : null}
          </div>
        </div>

        <div className="mx-auto max-w-7xl px-4 pb-7 sm:px-6 lg:px-8">
          <LocationSearchPanel
            locations={locations}
            initialValues={defaultLocationValues}
            onSubmit={handleLocationSearch}
          />
          <div className="mt-3 flex flex-wrap justify-center gap-x-6 gap-y-2 text-xs font-semibold text-[var(--text-secondary)]">
            <span>Popular cities:</span>
            {popularCities.map((city) => (
              <Link
                key={city}
                to={buildRestaurantsUrl({ city })}
                className="hover:text-[var(--green-primary)]"
              >
                {city}
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-white pb-10">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:px-6 lg:px-8">
          {loadState === "error" ? (
            <EmptyState
              title="Marketplace data is unavailable"
              message="Start the backend API and seeded PostgreSQL database, then refresh this page."
            />
          ) : null}

          <section>
            <SectionHeading
              title="Popular Restaurants"
              action={
                <Link
                  to={publicRoutes.restaurants}
                  className="inline-flex items-center gap-2 text-sm font-extrabold text-[var(--green-primary)]"
                >
                  View all restaurants
                  <ArrowRight aria-hidden="true" size={17} />
                </Link>
              }
            />
            {loadState === "loading" ? (
              <LoadingPanel label="Loading restaurants" />
            ) : restaurants.length > 0 ? (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
                {restaurants.map((restaurant) => (
                  <RestaurantCard key={restaurant.id} restaurant={restaurant} />
                ))}
              </div>
            ) : (
              <EmptyState
                title="No restaurants found"
                message="Try another Cameroon city or area."
              />
            )}
          </section>

          <section>
            <SectionHeading title="What are you craving?" />
            {loadState === "loading" ? (
              <LoadingPanel label="Loading categories" />
            ) : categories.length > 0 ? (
              <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-4 xl:grid-cols-8">
                {categories.map((category) => (
                  <CategoryTile key={category.slug} category={category} />
                ))}
              </div>
            ) : (
              <EmptyState
                title="No categories found"
                message="Approved menu categories will appear here."
              />
            )}
          </section>

          <section>
            <SectionHeading
              title="Featured Meals"
              action={
                <Link
                  to={publicRoutes.restaurants}
                  className="inline-flex items-center gap-2 text-sm font-extrabold text-[var(--green-primary)]"
                >
                  View all meals
                  <ArrowRight aria-hidden="true" size={17} />
                </Link>
              }
            />
            {loadState === "loading" ? (
              <LoadingPanel label="Loading meals" />
            ) : featuredMeals.length > 0 ? (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5">
                {featuredMeals.slice(0, 5).map((meal) => (
                  <MealCard key={meal.id} meal={meal} />
                ))}
              </div>
            ) : (
              <EmptyState
                title="No meals found"
                message="Available meals from approved restaurants will appear here."
              />
            )}
          </section>

          <HowItWorks />
          <TrackingPreview />
          <VendorCta />
          <TrustSection />
        </div>
      </section>
    </PublicPageLayout>
  );
}

function getDefaultLocationValues(
  locations: LocationOption[],
): LocationSearchValues {
  const doualaLocation =
    locations.find((location) => location.city === "Douala") ?? locations[0];
  const area =
    doualaLocation?.areas.find((item) => item === "Bonamoussadi") ??
    doualaLocation?.areas[0] ??
    "Bonamoussadi";

  return {
    city: doualaLocation?.city ?? "Douala",
    area,
    search: "",
  };
}
