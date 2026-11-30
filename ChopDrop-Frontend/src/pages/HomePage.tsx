import type { ReactElement } from "react";
import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Banknote, MapPin, ShieldCheck } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";

import { ToghuBand } from "../components/brand/ToghuBand";
import { EmptyState } from "../components/common/EmptyState";
import { CategoryTile } from "../components/discovery/CategoryTile";
import { LocationSearchPanel, type LocationSearchValues } from "../components/discovery/LocationSearchPanel";
import { MealCard } from "../components/discovery/MealCard";
import { RestaurantCard } from "../components/discovery/RestaurantCard";
import { HeroStage } from "../components/home/HeroStage";
import { HowItWorks } from "../components/home/HowItWorks";
import { VendorScene } from "../components/home/VendorScene";
import { PublicPageLayout } from "../components/layout/PublicPageLayout";
import { easeOutExpo, Marquee, Reveal, Stagger, StaggerItem } from "../components/motion/primitives";
import { ButtonLink } from "../components/ui/Button";
import { Skeleton } from "../components/ui/primitives";
import { fetchCategories, fetchFeaturedMeals, fetchLocations, fetchRestaurants } from "../lib/api/discovery";
import { buildRestaurantsUrl } from "../lib/discovery-urls";
import { defaultLocations } from "../lib/locations";
import { publicRoutes } from "../routes/routes";
import type { DiscoveryCategory, LocationOption, MenuItemSummary, RestaurantSummary } from "../types/discovery";

type HomeLoadState = "loading" | "ready" | "error";

const DEFAULT_CITY = "Douala";
const DEFAULT_AREA = "Bonamoussadi";

const reassurances = [
  { icon: Banknote, text: "Pay cash on arrival" },
  { icon: ShieldCheck, text: "Every kitchen reviewed" },
  { icon: MapPin, text: "Delivery or pickup" },
] as const;

export function HomePage(): ReactElement {
  const navigate = useNavigate();
  const [restaurants, setRestaurants] = useState<RestaurantSummary[]>([]);
  const [featuredMeals, setFeaturedMeals] = useState<MenuItemSummary[]>([]);
  const [categories, setCategories] = useState<DiscoveryCategory[]>([]);
  const [locations, setLocations] = useState<LocationOption[]>(defaultLocations);
  const [loadState, setLoadState] = useState<HomeLoadState>("loading");

  useEffect(() => {
    let isMounted = true;

    async function loadHomeData(): Promise<void> {
      try {
        const [locationData, restaurantData, mealData, categoryData] = await Promise.all([
          fetchLocations(),
          fetchRestaurants({ city: DEFAULT_CITY, limit: 6 }),
          fetchFeaturedMeals(10),
          fetchCategories(10),
        ]);
        if (!isMounted) return;
        setLocations(locationData.length > 0 ? locationData : defaultLocations);
        setRestaurants(restaurantData);
        setFeaturedMeals(mealData);
        setCategories(categoryData);
        setLoadState("ready");
      } catch {
        if (isMounted) setLoadState("error");
      }
    }

    void loadHomeData();
    return () => {
      isMounted = false;
    };
  }, []);

  const defaultLocationValues = useMemo(() => getDefaultLocationValues(locations), [locations]);
  // Lead the hero with main dishes; drinks make a weak first impression.
  const heroMeals = useMemo(
    () => [...featuredMeals].sort((a, b) => Number(a.categoryName === "Drinks") - Number(b.categoryName === "Drinks")),
    [featuredMeals],
  );

  function handleLocationSearch(values: LocationSearchValues): void {
    void navigate(buildRestaurantsUrl(values));
  }

  return (
    <PublicPageLayout>
      {/* Scene 1 — the basket. Pulled up under the transparent header. */}
      <section className="relative -mt-[var(--header-height)] overflow-hidden pt-[var(--header-height)]">
        <div
          className="pointer-events-none absolute -right-40 -top-40 h-[620px] w-[620px] rounded-full bg-leaf-100"
          aria-hidden="true"
        />
        <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-4 pb-16 pt-10 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:px-8 lg:pb-24 lg:pt-16">
          <div className="min-w-0">
            <h1 className="text-display-xl font-extrabold text-forest-900">
              {["The whole market,", "in one basket."].map((line, index) => (
                <span key={line} className="block overflow-hidden pb-[0.08em]">
                  <motion.span
                    className="block"
                    initial={{ y: "105%" }}
                    animate={{ y: 0 }}
                    transition={{ duration: 0.9, ease: easeOutExpo, delay: 0.1 + index * 0.12 }}
                  >
                    {line}
                  </motion.span>
                </span>
              ))}
            </h1>
            <motion.p
              className="mt-6 max-w-lg text-lg leading-8 text-ink-600"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, ease: easeOutExpo, delay: 0.4 }}
            >
              Order ndolé, soya, achu and more from local kitchens in your neighbourhood, then pay cash when it reaches you.
            </motion.p>
            <motion.div
              className="mt-8"
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, ease: easeOutExpo, delay: 0.55 }}
            >
              <LocationSearchPanel locations={locations} initialValues={defaultLocationValues} onSubmit={handleLocationSearch} />
            </motion.div>
            <motion.ul
              className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold text-ink-600"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.8, duration: 0.6 }}
            >
              {reassurances.map((item) => (
                <li key={item.text} className="flex items-center gap-2">
                  <item.icon size={17} className="text-basket-500" aria-hidden="true" />
                  {item.text}
                </li>
              ))}
            </motion.ul>
          </div>

          <motion.div
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 1, ease: easeOutExpo, delay: 0.2 }}
          >
            {loadState === "loading" ? (
              <Skeleton className="mx-auto aspect-square w-full max-w-[560px] rounded-full" />
            ) : (
              <HeroStage meals={heroMeals} />
            )}
          </motion.div>
        </div>
      </section>

      <ToghuBand />

      {/* Scene 2 — cities, as a slow ticker of big outlined names. */}
      <section aria-label="Cities we serve" className="border-b border-line bg-white py-6">
        <Marquee seconds={45}>
          {locations.map((location) => (
            <Link
              key={location.city}
              to={buildRestaurantsUrl({ city: location.city })}
              className="group mx-6 flex items-center gap-6 font-display text-4xl font-extrabold text-transparent transition-colors [-webkit-text-stroke:1.5px_var(--forest-800)] hover:text-forest-800 sm:text-5xl"
            >
              {location.city}
              <span className="h-3 w-3 rotate-45 bg-basket-500" aria-hidden="true" />
            </Link>
          ))}
        </Marquee>
      </section>

      {loadState === "error" ? (
        <div className="mx-auto max-w-3xl px-4 py-16">
          <EmptyState
            title="We couldn't reach the kitchen"
            message="The marketplace isn't responding right now. Check your connection, then reload the page."
          />
        </div>
      ) : null}

      {/* Scene 3 — cravings, served on plates. */}
      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Reveal>
            <h2 className="text-display-md font-bold text-ink-900">What are you hungry for?</h2>
          </Reveal>
        </div>
        <Stagger className="rail mx-auto mt-8 flex max-w-7xl gap-6 overflow-x-auto px-4 pb-4 sm:px-6 lg:px-8">
          {loadState === "loading"
            ? Array.from({ length: 7 }, (_, index) => <Skeleton key={index} className="aspect-square w-32 shrink-0 rounded-full sm:w-36" />)
            : categories.map((category) => (
                <StaggerItem key={category.slug}>
                  <CategoryTile category={category} />
                </StaggerItem>
              ))}
        </Stagger>
      </section>

      {/* Scene 4 — dishes. */}
      <section className="pb-16 sm:pb-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <Reveal>
              <h2 className="text-display-md font-bold text-ink-900">Cooking today</h2>
              <p className="mt-2 text-ink-600">Popular dishes from kitchens across Cameroon.</p>
            </Reveal>
            <ButtonLink to={publicRoutes.restaurants} variant="outline" size="sm">
              Browse all kitchens
            </ButtonLink>
          </div>
          <Stagger className="mt-10 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
            {loadState === "loading"
              ? Array.from({ length: 8 }, (_, index) => <Skeleton key={index} className="aspect-[4/3] rounded-card" />)
              : featuredMeals.slice(0, 8).map((meal) => (
                  <StaggerItem key={meal.id}>
                    <MealCard meal={meal} />
                  </StaggerItem>
                ))}
          </Stagger>
        </div>
      </section>

      {/* Scene 5 — kitchens near the default area. */}
      <section className="bg-white py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <Reveal>
              <h2 className="text-display-md font-bold text-ink-900">Kitchens in {DEFAULT_CITY}</h2>
              <p className="mt-2 text-ink-600">Open now and ready for your order.</p>
            </Reveal>
            <ButtonLink to={buildRestaurantsUrl({ city: DEFAULT_CITY })} variant="outline" size="sm">
              See all in {DEFAULT_CITY}
            </ButtonLink>
          </div>
          {loadState === "ready" && restaurants.length === 0 ? (
            <div className="mt-10">
              <EmptyState title={`No kitchens in ${DEFAULT_CITY} yet`} message="Try another city from the list above." />
            </div>
          ) : (
            <Stagger className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {loadState === "loading"
                ? Array.from({ length: 3 }, (_, index) => <Skeleton key={index} className="aspect-[16/13] rounded-card" />)
                : fillRows(restaurants, 3).map((restaurant) => (
                    <StaggerItem key={restaurant.id}>
                      <RestaurantCard restaurant={restaurant} />
                    </StaggerItem>
                  ))}
            </Stagger>
          )}
        </div>
      </section>

      <HowItWorks />
      <VendorScene />
    </PublicPageLayout>
  );
}

function getDefaultLocationValues(locations: LocationOption[]): LocationSearchValues {
  const city = locations.find((location) => location.city === DEFAULT_CITY) ?? locations[0];
  const area = city?.areas.find((item) => item === DEFAULT_AREA) ?? city?.areas[0] ?? DEFAULT_AREA;
  return { city: city?.city ?? DEFAULT_CITY, area, search: "" };
}

/** Trim to whole rows so a 3-column grid never ends with a lonely card. */
function fillRows<T>(items: T[], columns: number): T[] {
  return items.length <= columns ? items : items.slice(0, items.length - (items.length % columns));
}
