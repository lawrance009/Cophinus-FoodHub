import type { ReactElement } from "react";
import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, LayoutGroup, motion } from "framer-motion";
import { SearchX, X } from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";

import { EmptyState } from "../components/common/EmptyState";
import { LocationSearchPanel, type LocationSearchValues } from "../components/discovery/LocationSearchPanel";
import { RestaurantCard } from "../components/discovery/RestaurantCard";
import { PublicPageLayout } from "../components/layout/PublicPageLayout";
import { easeOutExpo, springPop } from "../components/motion/primitives";
import { Button } from "../components/ui/Button";
import { Skeleton } from "../components/ui/primitives";
import { fetchCategories, fetchLocations, fetchRestaurants } from "../lib/api/discovery";
import { buildRestaurantsUrl } from "../lib/discovery-urls";
import { defaultLocations } from "../lib/locations";
import { publicRoutes } from "../routes/routes";
import type { DiscoveryCategory, LocationOption, RestaurantSummary } from "../types/discovery";

type LoadState = "loading" | "ready" | "error";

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
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [openOnly, setOpenOnly] = useState(false);

  useEffect(() => {
    let isMounted = true;
    void Promise.all([fetchLocations(), fetchCategories(12)])
      .then(([locationData, categoryData]) => {
        if (!isMounted) return;
        setLocations(locationData.length > 0 ? locationData : defaultLocations);
        setCategories(categoryData);
      })
      .catch(() => undefined);
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let isMounted = true;
    setLoadState("loading");
    fetchRestaurants({
      city: city || undefined,
      area: area || undefined,
      search: search || undefined,
      cuisine: cuisine || undefined,
      limit: 24,
    })
      .then((data) => {
        if (!isMounted) return;
        setRestaurants(data);
        setLoadState("ready");
      })
      .catch(() => {
        if (isMounted) setLoadState("error");
      });
    return () => {
      isMounted = false;
    };
  }, [area, city, cuisine, search]);

  const initialValues = useMemo<LocationSearchValues>(
    () => ({ city: city || "Douala", area: area || locations.find((l) => l.city === (city || "Douala"))?.areas[0] || "", search }),
    [area, city, locations, search],
  );
  const visible = openOnly ? restaurants.filter((r) => r.operationalStatus === "OPEN") : restaurants;
  const activeFilters = [
    city && { key: "city", label: city },
    area && { key: "area", label: area },
    search && { key: "search", label: `“${search}”` },
    cuisine && { key: "cuisine", label: cuisine },
  ].filter(Boolean) as Array<{ key: string; label: string }>;

  function removeFilter(key: string): void {
    const next = { city, area, search, cuisine, [key]: "" };
    if (key === "city") next.area = "";
    void navigate(buildRestaurantsUrl(next));
  }

  const title = search ? `Kitchens serving ${search}` : area ? `Kitchens in ${area}` : city ? `Kitchens in ${city}` : "Every kitchen on Cophinus";

  return (
    <PublicPageLayout>
      <section className="border-b border-line bg-white">
        <div className="mx-auto max-w-7xl px-4 pb-8 pt-10 sm:px-6 lg:px-8">
          <AnimatePresence mode="wait">
            <motion.h1
              key={title}
              className="text-display-lg font-extrabold text-forest-900"
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.5, ease: easeOutExpo }}
            >
              {title}
            </motion.h1>
          </AnimatePresence>
          <div className="mt-6">
            <LocationSearchPanel locations={locations} initialValues={initialValues} onSubmit={(v) => void navigate(buildRestaurantsUrl(v))} compact />
          </div>

          {/* Category chips: the selected one slides its highlight across with a shared layoutId. */}
          <LayoutGroup>
            <div className="rail -mx-4 mt-6 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
              {[{ name: "All", slug: "" }, ...categories].map((category) => {
                const isActive = category.slug ? search.toLowerCase() === category.name.toLowerCase() : !search;
                return (
                  <button
                    key={category.slug || "all"}
                    type="button"
                    onClick={() => void navigate(buildRestaurantsUrl({ city, area, search: category.slug ? category.name : "" }))}
                    className={`relative shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
                      isActive ? "text-leaf-50" : "text-ink-600 hover:text-ink-900"
                    }`}
                    aria-pressed={isActive}
                  >
                    {isActive ? (
                      <motion.span layoutId="category-chip" className="absolute inset-0 rounded-full bg-forest-800" transition={springPop} />
                    ) : null}
                    <span className="relative">{category.name}</span>
                  </button>
                );
              })}
            </div>
          </LayoutGroup>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <p className="mr-2 text-ink-600" aria-live="polite">
              {loadState === "ready" ? `${visible.length} kitchen${visible.length === 1 ? "" : "s"}` : "Looking…"}
            </p>
            <AnimatePresence>
              {activeFilters.map((filter) => (
                <motion.button
                  key={filter.key}
                  type="button"
                  layout
                  initial={{ opacity: 0, scale: 0.6 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.6 }}
                  transition={springPop}
                  onClick={() => removeFilter(filter.key)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-pepper-100 py-1 pl-3 pr-2 text-sm font-semibold text-ink-900 hover:bg-pepper-400"
                  aria-label={`Remove filter ${filter.label}`}
                >
                  {filter.label}
                  <X size={14} aria-hidden="true" />
                </motion.button>
              ))}
            </AnimatePresence>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-3 text-sm font-semibold text-ink-900">
            <span>Open now only</span>
            <button
              type="button"
              role="switch"
              aria-checked={openOnly}
              onClick={() => setOpenOnly((v) => !v)}
              className={`relative h-7 w-12 rounded-full transition-colors ${openOnly ? "bg-leaf-500" : "bg-line"}`}
            >
              <motion.span
                className="absolute top-1 h-5 w-5 rounded-full bg-white shadow"
                animate={{ left: openOnly ? 24 : 4 }}
                transition={springPop}
              />
            </button>
          </label>
        </div>

        <div className="mt-8">
          {loadState === "error" ? (
            <EmptyState title="We couldn't load kitchens" message="Check your connection and try again." />
          ) : loadState === "ready" && visible.length === 0 ? (
            <EmptyState
              icon={SearchX}
              title="No kitchens match yet"
              message="Try a nearby area, or clear a filter to see more."
              action={
                <Button variant="outline" onClick={() => void navigate(publicRoutes.restaurants)}>
                  Clear all filters
                </Button>
              }
            />
          ) : (
            <motion.div layout className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              <AnimatePresence mode="popLayout">
                {loadState === "loading"
                  ? Array.from({ length: 6 }, (_, i) => (
                      <motion.div key={`s${i}`} exit={{ opacity: 0 }}>
                        <Skeleton className="aspect-[16/13] rounded-card" />
                      </motion.div>
                    ))
                  : visible.map((restaurant, index) => (
                      <motion.div
                        key={restaurant.id}
                        layout
                        initial={{ opacity: 0, y: 24, scale: 0.97 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.9 }}
                        transition={{ duration: 0.5, ease: easeOutExpo, delay: Math.min(index, 8) * 0.04 }}
                      >
                        <RestaurantCard restaurant={restaurant} />
                      </motion.div>
                    ))}
              </AnimatePresence>
            </motion.div>
          )}
        </div>
      </section>
    </PublicPageLayout>
  );
}
