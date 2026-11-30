import type { ReactElement } from "react";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Clock3, MapPin, Phone, ShoppingBag, Utensils } from "lucide-react";
import { Link, useParams } from "react-router-dom";

import { EmptyState } from "../components/common/EmptyState";
import { FoodImage } from "../components/common/FoodImage";
import { LoadingPanel } from "../components/common/LoadingPanel";
import { SectionHeading } from "../components/common/SectionHeading";
import { StatusBadge } from "../components/common/StatusBadge";
import { MealCard } from "../components/discovery/MealCard";
import { PublicPageLayout } from "../components/layout/PublicPageLayout";
import { fetchRestaurant } from "../lib/api/discovery";
import { formatEta, formatXaf } from "../lib/format";
import { publicRoutes } from "../routes/routes";
import type { RestaurantDetail } from "../types/discovery";

type DetailLoadState = "loading" | "ready" | "error";

export function RestaurantDetailPage(): ReactElement {
  const { slug } = useParams();
  const [restaurant, setRestaurant] = useState<RestaurantDetail | null>(null);
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [loadState, setLoadState] = useState<DetailLoadState>("loading");

  useEffect(() => {
    let isMounted = true;

    async function loadRestaurant(): Promise<void> {
      if (!slug) {
        setLoadState("error");
        return;
      }

      setLoadState("loading");

      try {
        const restaurantData = await fetchRestaurant(slug);

        if (isMounted) {
          setRestaurant(restaurantData);
          setSelectedCategory("all");
          setLoadState("ready");
        }
      } catch {
        if (isMounted) {
          setLoadState("error");
        }
      }
    }

    void loadRestaurant();

    return () => {
      isMounted = false;
    };
  }, [slug]);

  const menuCategories = useMemo(
    () => restaurant?.menuCategories.filter((category) => category.items.length > 0) ?? [],
    [restaurant]
  );
  const visibleCategories = useMemo(
    () =>
      selectedCategory === "all"
        ? menuCategories
        : menuCategories.filter((category) => category.slug === selectedCategory),
    [menuCategories, selectedCategory]
  );
  const startingPrice = restaurant?.startingPriceXaf ? formatXaf(restaurant.startingPriceXaf) : "Menu pricing";

  return (
    <PublicPageLayout mainClassName="bg-[var(--gray-light)]">
      <section className="bg-white">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          <Link
            to={publicRoutes.restaurants}
            className="inline-flex items-center gap-2 text-sm font-extrabold text-[var(--green-primary)]"
          >
            <ArrowLeft aria-hidden="true" size={17} />
            Restaurants
          </Link>
        </div>
      </section>

      {loadState === "loading" ? (
        <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <LoadingPanel label="Loading restaurant" />
        </section>
      ) : loadState === "error" || !restaurant ? (
        <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <EmptyState title="Restaurant not found" message="The restaurant may be unavailable or pending approval." />
        </section>
      ) : (
        <>
          <section className="bg-white">
            <div className="mx-auto grid max-w-7xl gap-6 px-4 pb-8 sm:px-6 lg:grid-cols-[1.1fr_0.9fr] lg:px-8">
              <div>
                <div className="relative h-72 overflow-hidden rounded-[28px] bg-[var(--green-light)] shadow-chopdrop md:h-[380px]">
                  <FoodImage
                    src={restaurant.heroImageUrl}
                    alt={`${restaurant.name} meals`}
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute left-5 top-5">
                    <StatusBadge status={restaurant.operationalStatus} />
                  </div>
                </div>
              </div>

              <div className="flex flex-col justify-center">
                <p className="inline-flex w-fit items-center gap-2 rounded-chopdrop bg-[var(--green-light)] px-3 py-2 text-sm font-extrabold text-[var(--green-primary)]">
                  <Utensils aria-hidden="true" size={16} />
                  {restaurant.cuisineType ?? "Cameroonian"}
                </p>
                <h1 className="mt-4 text-3xl font-extrabold tracking-normal md:text-5xl">{restaurant.name}</h1>
                <p className="mt-4 text-base leading-7 text-[var(--text-secondary)]">
                  {restaurant.description ?? "Approved restaurant on Cophinus."}
                </p>

                <div className="mt-6 grid gap-3 text-sm font-bold text-[var(--text-secondary)] sm:grid-cols-2">
                  <span className="inline-flex items-center gap-2 rounded-chopdrop bg-[var(--gray-light)] px-3 py-3">
                    <MapPin aria-hidden="true" size={17} />
                    {restaurant.area}, {restaurant.city}
                  </span>
                  <span className="inline-flex items-center gap-2 rounded-chopdrop bg-[var(--gray-light)] px-3 py-3">
                    <Clock3 aria-hidden="true" size={17} />
                    {formatEta(restaurant.estimatedMinMinutes, restaurant.estimatedMaxMinutes)}
                  </span>
                  <span className="inline-flex items-center gap-2 rounded-chopdrop bg-[var(--gray-light)] px-3 py-3">
                    <ShoppingBag aria-hidden="true" size={17} />
                    {restaurant.menuItemCount} menu items
                  </span>
                  <span className="inline-flex items-center gap-2 rounded-chopdrop bg-[var(--gray-light)] px-3 py-3">
                    <Phone aria-hidden="true" size={17} />
                    {restaurant.phone ?? "Phone pending"}
                  </span>
                </div>

                <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                  <a
                    href="#menu"
                    className="inline-flex h-12 items-center justify-center rounded-chopdrop bg-[var(--green-primary)] px-6 text-sm font-extrabold text-white"
                  >
                    View Menu
                  </a>
                  <span className="inline-flex h-12 items-center justify-center rounded-chopdrop border border-[var(--gray-border)] bg-white px-6 text-sm font-extrabold text-[var(--dark)]">
                    From {startingPrice}
                  </span>
                </div>
              </div>
            </div>
          </section>

          <section id="menu" className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
            <SectionHeading title="Menu" />
            <div className="mb-5 flex gap-2 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setSelectedCategory("all")}
                className={
                  selectedCategory === "all"
                    ? "h-10 shrink-0 rounded-full bg-[var(--green-primary)] px-4 text-sm font-extrabold text-white"
                    : "h-10 shrink-0 rounded-full bg-white px-4 text-sm font-extrabold text-[var(--text-secondary)]"
                }
              >
                All
              </button>
              {menuCategories.map((category) => (
                <button
                  key={category.slug}
                  type="button"
                  onClick={() => setSelectedCategory(category.slug)}
                  className={
                    selectedCategory === category.slug
                      ? "h-10 shrink-0 rounded-full bg-[var(--green-primary)] px-4 text-sm font-extrabold text-white"
                      : "h-10 shrink-0 rounded-full bg-white px-4 text-sm font-extrabold text-[var(--text-secondary)]"
                  }
                >
                  {category.name}
                </button>
              ))}
            </div>

            <div className="grid gap-8">
              {visibleCategories.map((category) => (
                <section key={category.id}>
                  <h2 className="mb-4 text-xl font-extrabold tracking-normal">{category.name}</h2>
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {category.items.map((meal) => (
                      <MealCard key={meal.id} meal={meal} />
                    ))}
                  </div>
                </section>
              ))}
            </div>
          </section>
        </>
      )}
    </PublicPageLayout>
  );
}
