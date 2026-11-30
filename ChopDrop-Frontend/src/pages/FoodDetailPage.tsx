import type { ReactElement } from "react";
import { useEffect, useState } from "react";
import { ArrowLeft, Clock3, Minus, Plus, ShoppingBag, Store } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { toast } from "sonner";

import { EmptyState } from "../components/common/EmptyState";
import { FoodImage } from "../components/common/FoodImage";
import { LoadingPanel } from "../components/common/LoadingPanel";
import { SectionHeading } from "../components/common/SectionHeading";
import { StatusBadge } from "../components/common/StatusBadge";
import { MealCard } from "../components/discovery/MealCard";
import { PublicPageLayout } from "../components/layout/PublicPageLayout";
import { fetchFood } from "../lib/api/discovery";
import { useGuestCart } from "../lib/cart/GuestCartContext";
import { formatEta, formatXaf } from "../lib/format";
import { publicRoutes } from "../routes/routes";
import type { FoodDetail } from "../types/discovery";

type FoodLoadState = "loading" | "ready" | "error";

export function FoodDetailPage(): ReactElement {
  const { id } = useParams();
  const { addItem } = useGuestCart();
  const [food, setFood] = useState<FoodDetail | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [notice, setNotice] = useState<string | null>(null);
  const [loadState, setLoadState] = useState<FoodLoadState>("loading");

  useEffect(() => {
    let isMounted = true;

    async function loadFood(): Promise<void> {
      if (!id) {
        setLoadState("error");
        return;
      }

      setLoadState("loading");

      try {
        const foodData = await fetchFood(id);

        if (isMounted) {
          setFood(foodData);
          setQuantity(1);
          setNotice(null);
          setLoadState("ready");
        }
      } catch {
        if (isMounted) {
          toast.error("Meal could not be loaded.");
          setLoadState("error");
        }
      }
    }

    void loadFood();

    return () => {
      isMounted = false;
    };
  }, [id]);

  function handleAdd(): void {
    if (!food) {
      return;
    }

    const result = addItem(food, quantity);
    const message = result === "replaced_restaurant" ? "Cart switched to this restaurant." : `${food.name} added to cart.`;

    setNotice(message);
    toast.success(message);
  }

  return (
    <PublicPageLayout mainClassName="bg-[var(--gray-light)]">
      <section className="bg-white">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          <Link
            to={food ? publicRoutes.restaurantDetail.replace(":slug", food.restaurantSlug) : publicRoutes.restaurants}
            className="inline-flex items-center gap-2 text-sm font-extrabold text-[var(--green-primary)]"
          >
            <ArrowLeft aria-hidden="true" size={17} />
            {food ? food.restaurantName : "Restaurants"}
          </Link>
        </div>
      </section>

      {loadState === "loading" ? (
        <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <LoadingPanel label="Loading meal" />
        </section>
      ) : loadState === "error" || !food ? (
        <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <EmptyState title="Meal not found" message="The meal may be unavailable or pending approval." />
        </section>
      ) : (
        <section className="mx-auto grid max-w-7xl gap-8 px-4 py-8 sm:px-6 lg:grid-cols-[1fr_0.9fr] lg:px-8">
          <div className="min-w-0">
            <div className="overflow-hidden rounded-[28px] bg-white shadow-chopdrop">
              <FoodImage src={food.imageUrl} alt={food.name} className="h-80 w-full object-cover md:h-[460px]" />
            </div>
          </div>

          <div className="min-w-0">
            <div className="rounded-chopdrop border border-[var(--gray-border)] bg-white p-5 shadow-sm md:p-7">
              <p className="inline-flex items-center gap-2 rounded-chopdrop bg-[var(--green-light)] px-3 py-2 text-sm font-extrabold text-[var(--green-primary)]">
                <Store aria-hidden="true" size={16} />
                {food.restaurantName}
              </p>
              <h1 className="mt-4 text-3xl font-extrabold tracking-normal md:text-5xl">{food.name}</h1>
              <p className="mt-4 text-base leading-7 text-[var(--text-secondary)]">
                {food.description ?? "Cameroonian meal from an approved Cophinus restaurant."}
              </p>

              <div className="mt-5 flex flex-wrap gap-3">
                <span className="inline-flex items-center gap-2 rounded-chopdrop bg-[var(--gray-light)] px-3 py-2 text-sm font-bold text-[var(--text-secondary)]">
                  <Clock3 aria-hidden="true" size={16} />
                  {formatEta(food.restaurant.estimatedMinMinutes, food.restaurant.estimatedMaxMinutes)}
                </span>
                <StatusBadge status={food.restaurant.operationalStatus} />
                <span className="rounded-chopdrop bg-[var(--gold-light)] px-3 py-2 text-sm font-extrabold text-[var(--gold-secondary)]">
                  {food.categoryName}
                </span>
              </div>

              <div className="mt-8 flex items-end justify-between gap-4">
                <div>
                  <p className="text-sm font-bold text-[var(--text-secondary)]">Price</p>
                  <p className="mt-1 text-3xl font-extrabold text-[var(--green-primary)]">{formatXaf(food.priceXaf)}</p>
                </div>
                <div className="flex h-12 items-center rounded-chopdrop border border-[var(--gray-border)] bg-white">
                  <button
                    type="button"
                    onClick={() => setQuantity((value) => Math.max(1, value - 1))}
                    className="flex h-12 w-12 items-center justify-center text-[var(--green-primary)]"
                    aria-label="Decrease quantity"
                  >
                    <Minus aria-hidden="true" size={17} />
                  </button>
                  <span className="w-10 text-center text-sm font-extrabold">{quantity}</span>
                  <button
                    type="button"
                    onClick={() => setQuantity((value) => Math.min(20, value + 1))}
                    className="flex h-12 w-12 items-center justify-center text-[var(--green-primary)]"
                    aria-label="Increase quantity"
                  >
                    <Plus aria-hidden="true" size={17} />
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={handleAdd}
                disabled={!food.isAvailable}
                className="mt-7 inline-flex h-12 w-full items-center justify-center gap-2 rounded-chopdrop bg-[var(--green-primary)] px-5 text-sm font-extrabold text-white disabled:cursor-not-allowed disabled:bg-[var(--gray-border)] disabled:text-[var(--text-secondary)]"
              >
                <ShoppingBag aria-hidden="true" size={18} />
                Add {formatXaf(food.priceXaf * quantity)}
              </button>
              {notice ? <p className="mt-3 text-sm font-extrabold text-[var(--green-primary)]">{notice}</p> : null}
            </div>

            {food.relatedItems.length > 0 ? (
              <section className="mt-8">
                <SectionHeading title="More from this restaurant" />
                <div className="grid gap-4 sm:grid-cols-2">
                  {food.relatedItems.map((meal) => (
                    <MealCard key={meal.id} meal={meal} />
                  ))}
                </div>
              </section>
            ) : null}
          </div>
        </section>
      )}
    </PublicPageLayout>
  );
}
