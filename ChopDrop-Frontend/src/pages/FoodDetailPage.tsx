import type { ReactElement } from "react";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, Clock3, Minus, Plus, ShoppingBasket, Store } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { toast } from "sonner";

import { EmptyState } from "../components/common/EmptyState";
import { FoodImage } from "../components/common/FoodImage";
import { MealCard } from "../components/discovery/MealCard";
import { PublicPageLayout } from "../components/layout/PublicPageLayout";
import { easeOutExpo, Reveal, springPop, Stagger, StaggerItem } from "../components/motion/primitives";
import { Button } from "../components/ui/Button";
import { Skeleton } from "../components/ui/primitives";
import { fetchFood } from "../lib/api/discovery";
import { useCartUi } from "../lib/cart/CartUiContext";
import { useGuestCart } from "../lib/cart/GuestCartContext";
import { formatEta, formatXaf } from "../lib/format";
import { getFoodImage } from "../lib/images";
import { publicRoutes } from "../routes/routes";
import type { FoodDetail } from "../types/discovery";

type FoodLoadState = "loading" | "ready" | "error";

const MAX_QUANTITY = 20;

export function FoodDetailPage(): ReactElement {
  const { id } = useParams();
  const [food, setFood] = useState<FoodDetail | null>(null);
  const [loadState, setLoadState] = useState<FoodLoadState>("loading");

  useEffect(() => {
    let isMounted = true;
    if (!id) {
      setLoadState("error");
      return;
    }
    setLoadState("loading");
    fetchFood(id)
      .then((data) => {
        if (!isMounted) return;
        setFood(data);
        setLoadState("ready");
      })
      .catch(() => {
        if (isMounted) setLoadState("error");
      });
    return () => {
      isMounted = false;
    };
  }, [id]);

  return (
    <PublicPageLayout>
      {loadState === "loading" ? (
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-8 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:px-8">
          <Skeleton className="h-80 rounded-stage md:h-[520px]" />
          <div className="grid content-start gap-4">
            <Skeleton className="h-6 w-40 rounded-tag" />
            <Skeleton className="h-14 w-3/4 rounded-control" />
            <Skeleton className="h-24 rounded-card" />
          </div>
        </div>
      ) : loadState === "error" || !food ? (
        <div className="mx-auto max-w-3xl px-4 py-20">
          <EmptyState title="This dish isn't available" message="It may have been taken off the menu, or the link is out of date." />
        </div>
      ) : (
        // Keyed by id so quantity resets when moving between related dishes.
        <FoodScene key={food.id} food={food} />
      )}
    </PublicPageLayout>
  );
}

function FoodScene({ food }: { food: FoodDetail }): ReactElement {
  const { addItem } = useGuestCart();
  const { flyToCart } = useCartUi();
  const imageRef = useRef<HTMLDivElement>(null);
  const [quantity, setQuantity] = useState(1);
  const restaurantHref = publicRoutes.restaurantDetail.replace(":slug", food.restaurantSlug);
  const isOpen = food.restaurant.operationalStatus === "OPEN";
  const canOrder = food.isAvailable && isOpen;

  function handleAdd(): void {
    const result = addItem(food, quantity);
    flyToCart(imageRef.current, getFoodImage(food.imageUrl));
    toast.success(
      result === "replaced_restaurant"
        ? `Your basket now holds dishes from ${food.restaurantName} only.`
        : `${quantity} × ${food.name} added to your basket.`,
    );
  }

  return (
    <>
      <section className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
        <Link
          to={restaurantHref}
          className="inline-flex items-center gap-2 rounded-full px-1 py-1 text-sm font-semibold text-forest-800 transition hover:text-forest-950"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          Back to {food.restaurantName}
        </Link>
      </section>

      <section className="mx-auto grid max-w-7xl gap-8 px-4 py-6 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:gap-14 lg:px-8">
        <motion.div
          ref={imageRef}
          className="relative overflow-hidden rounded-stage bg-forest-900 shadow-float"
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.8, ease: easeOutExpo }}
        >
          <FoodImage src={food.imageUrl} alt={food.name} className="h-80 w-full object-cover md:h-[520px]" />
        </motion.div>

        <div className="flex min-w-0 flex-col justify-center">
          <Reveal>
            <Link
              to={restaurantHref}
              className="inline-flex items-center gap-2 text-sm font-semibold text-basket-600 hover:text-basket-500"
            >
              <Store size={16} aria-hidden="true" />
              {food.restaurantName}
            </Link>
            <h1 className="mt-3 text-display-lg font-extrabold text-ink-900">{food.name}</h1>
            <p className="mt-4 max-w-xl text-lg leading-8 text-ink-600">
              {food.description ?? "Cooked to order by an approved Cophinus kitchen."}
            </p>
          </Reveal>

          <Reveal delay={0.1}>
            <div className="mt-6 flex flex-wrap items-center gap-3 text-sm">
              <span className="inline-flex items-center gap-2 text-ink-600">
                <Clock3 size={16} className="text-basket-500" aria-hidden="true" />
                {formatEta(food.restaurant.estimatedMinMinutes, food.restaurant.estimatedMaxMinutes)} to prepare
              </span>
              {!isOpen ? <span className="font-semibold text-ink-900">The kitchen is closed right now.</span> : null}
              {isOpen && !food.isAvailable ? <span className="font-semibold text-tomato-600">Sold out today.</span> : null}
            </div>
          </Reveal>

          <Reveal delay={0.18}>
            <div className="mt-8 rounded-card bg-white p-5 shadow-lift ring-1 ring-line sm:p-6">
              <div className="flex items-end justify-between gap-4">
                <div>
                  <p className="text-sm text-ink-400">Price</p>
                  <p className="font-display text-4xl font-bold text-forest-800">{formatXaf(food.priceXaf)}</p>
                </div>
                <QuantityStepper
                  value={quantity}
                  onChange={setQuantity}
                  disabled={!canOrder}
                  label={food.name}
                />
              </div>

              <Button variant="warm" size="lg" className="mt-6 w-full" onClick={handleAdd} disabled={!canOrder}>
                <ShoppingBasket size={20} aria-hidden="true" />
                {canOrder ? (
                  <>
                    Add for <AnimatedPrice value={food.priceXaf * quantity} />
                  </>
                ) : isOpen ? (
                  "Sold out"
                ) : (
                  "Kitchen is closed"
                )}
              </Button>
              <p className="mt-3 text-center text-sm text-ink-400">You pay cash when your food arrives.</p>
            </div>
          </Reveal>
        </div>
      </section>

      {food.relatedItems.length > 0 ? (
        <section className="mx-auto max-w-7xl px-4 pb-24 pt-10 sm:px-6 lg:px-8">
          <Reveal>
            <h2 className="text-display-md font-bold text-ink-900">More from {food.restaurantName}</h2>
          </Reveal>
          <Stagger className="mt-6 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
            {food.relatedItems.map((meal) => (
              <StaggerItem key={meal.id}>
                <MealCard meal={isOpen ? meal : { ...meal, isAvailable: false }} showRestaurant={false} />
              </StaggerItem>
            ))}
          </Stagger>
        </section>
      ) : null}
    </>
  );
}

function QuantityStepper({
  value,
  onChange,
  disabled,
  label,
}: {
  value: number;
  onChange: (value: number) => void;
  disabled: boolean;
  label: string;
}): ReactElement {
  const stepClass =
    "flex h-11 w-11 items-center justify-center rounded-full text-forest-800 transition hover:bg-leaf-100 disabled:opacity-40";

  return (
    <div className="flex items-center gap-1 rounded-full bg-leaf-50 p-1 ring-1 ring-line">
      <button
        type="button"
        className={stepClass}
        onClick={() => onChange(Math.max(1, value - 1))}
        disabled={disabled || value <= 1}
        aria-label={`Fewer ${label}`}
      >
        <Minus size={18} aria-hidden="true" />
      </button>
      <span className="relative w-8 overflow-hidden text-center font-display text-xl font-bold" aria-live="polite">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={value}
            className="inline-block"
            initial={{ y: -16, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 16, opacity: 0 }}
            transition={springPop}
          >
            {value}
          </motion.span>
        </AnimatePresence>
      </span>
      <button
        type="button"
        className={stepClass}
        onClick={() => onChange(Math.min(MAX_QUANTITY, value + 1))}
        disabled={disabled || value >= MAX_QUANTITY}
        aria-label={`More ${label}`}
      >
        <Plus size={18} aria-hidden="true" />
      </button>
    </div>
  );
}

function AnimatedPrice({ value }: { value: number }): ReactElement {
  return (
    <AnimatePresence mode="popLayout" initial={false}>
      <motion.span
        key={value}
        className="inline-block"
        initial={{ y: -10, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 10, opacity: 0 }}
        transition={springPop}
      >
        {formatXaf(value)}
      </motion.span>
    </AnimatePresence>
  );
}
