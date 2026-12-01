import type { ReactElement } from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useScroll, useTransform } from "framer-motion";
import { ArrowLeft, Clock3, MapPin, Phone, ShoppingBasket } from "lucide-react";
import { Link, useParams } from "react-router-dom";

import { EmptyState } from "../components/common/EmptyState";
import { FoodImage } from "../components/common/FoodImage";
import { MealCard } from "../components/discovery/MealCard";
import { PublicPageLayout } from "../components/layout/PublicPageLayout";
import { easeOutExpo, springPop, Stagger, StaggerItem } from "../components/motion/primitives";
import { Skeleton } from "../components/ui/primitives";
import { fetchRestaurant } from "../lib/api/discovery";
import { useCartUi } from "../lib/cart/CartUiContext";
import { useGuestCart } from "../lib/cart/GuestCartContext";
import { formatEta, formatXaf } from "../lib/format";
import { publicRoutes } from "../routes/routes";
import type { RestaurantDetail } from "../types/discovery";

type LoadState = "loading" | "ready" | "error";

export function RestaurantDetailPage(): ReactElement {
  const { slug } = useParams();
  const [restaurant, setRestaurant] = useState<RestaurantDetail | null>(null);
  const [loadState, setLoadState] = useState<LoadState>("loading");

  useEffect(() => {
    let isMounted = true;
    if (!slug) {
      setLoadState("error");
      return;
    }
    setLoadState("loading");
    fetchRestaurant(slug)
      .then((data) => {
        if (!isMounted) return;
        setRestaurant(data);
        setLoadState("ready");
      })
      .catch(() => {
        if (isMounted) setLoadState("error");
      });
    return () => {
      isMounted = false;
    };
  }, [slug]);

  return (
    <PublicPageLayout>
      {loadState === "loading" ? (
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <Skeleton className="h-[360px] rounded-stage" />
          <Skeleton className="mt-8 h-10 w-72 rounded-control" />
        </div>
      ) : loadState === "error" || !restaurant ? (
        <div className="mx-auto max-w-3xl px-4 py-20">
          <EmptyState title="This kitchen isn't available" message="It may be closed for review, or the link is out of date." />
        </div>
      ) : (
        <RestaurantScene restaurant={restaurant} />
      )}
    </PublicPageLayout>
  );
}

function RestaurantScene({ restaurant }: { restaurant: RestaurantDetail }): ReactElement {
  const heroRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: heroRef, offset: ["start start", "end start"] });
  const imageScale = useTransform(scrollYProgress, [0, 1], [1.05, 1.25]);
  const titleY = useTransform(scrollYProgress, [0, 1], [0, 90]);
  const categories = useMemo(() => restaurant.menuCategories.filter((c) => c.items.length > 0), [restaurant]);
  const activeCategory = useScrollSpy(categories.map((c) => c.slug));
  const isOpen = restaurant.operationalStatus === "OPEN";

  return (
    <>
      <section ref={heroRef} className="px-4 pt-4 sm:px-6 lg:px-8">
        <div className="relative mx-auto h-[420px] max-w-7xl overflow-hidden rounded-stage bg-forest-900 sm:h-[480px]">
          <motion.div className="absolute inset-0" style={{ scale: imageScale }}>
            <FoodImage src={restaurant.heroImageUrl} alt="" className="h-full w-full object-cover" />
          </motion.div>
          <div className="absolute inset-0 bg-gradient-to-t from-forest-950 via-forest-950/40 to-transparent" />
          <Link
            to={publicRoutes.restaurants}
            className="absolute left-5 top-5 inline-flex items-center gap-2 rounded-full bg-white/90 px-4 py-2 text-sm font-semibold text-ink-900 backdrop-blur transition hover:bg-white"
          >
            <ArrowLeft size={16} aria-hidden="true" />
            All kitchens
          </Link>
          <motion.div className="absolute inset-x-0 bottom-0 p-6 text-leaf-50 sm:p-10" style={{ y: titleY }}>
            {/* Words animate separately, so the accessible name is given whole. */}
            <h1 className="max-w-3xl text-display-xl font-extrabold" aria-label={restaurant.name}>
              {restaurant.name.split(" ").map((word, index) => (
                <span key={`${word}-${index}`} aria-hidden="true" className="inline-block overflow-hidden pr-[0.22em] align-bottom">
                  <motion.span
                    className="inline-block"
                    initial={{ y: "100%" }}
                    animate={{ y: 0 }}
                    transition={{ duration: 0.8, ease: easeOutExpo, delay: 0.1 + index * 0.08 }}
                  >
                    {word}
                  </motion.span>
                </span>
              ))}
            </h1>
            <p className="mt-3 max-w-xl text-lg text-leaf-50/85">{restaurant.description ?? restaurant.cuisineType}</p>
          </motion.div>
        </div>
      </section>

      <section className="mx-auto mt-6 flex max-w-7xl flex-wrap gap-x-8 gap-y-3 px-4 text-ink-600 sm:px-6 lg:px-8">
        <Fact icon={<MapPin size={18} />} text={`${restaurant.area}, ${restaurant.city}`} />
        <Fact icon={<Clock3 size={18} />} text={`${formatEta(restaurant.estimatedMinMinutes, restaurant.estimatedMaxMinutes)} to prepare`} />
        {restaurant.phone ? <Fact icon={<Phone size={18} />} text={restaurant.phone} /> : null}
        {restaurant.startingPriceXaf ? (
          <span className="font-semibold text-ink-900">Dishes from {formatXaf(restaurant.startingPriceXaf)}</span>
        ) : null}
      </section>

      {/* Sticky menu tabs. The highlight follows the section in view (scroll-spy). */}
      <nav
        className="sticky top-[var(--header-height)] z-30 mt-8 border-y border-line bg-leaf-50/90 backdrop-blur-xl"
        aria-label="Menu sections"
      >
        <div className="rail mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 py-2 sm:px-6 lg:px-8">
          {categories.map((category) => {
            const isActive = activeCategory === category.slug;
            return (
              <a
                key={category.slug}
                href={`#menu-${category.slug}`}
                className={`relative shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
                  isActive ? "text-leaf-50" : "text-ink-600 hover:text-ink-900"
                }`}
                aria-current={isActive ? "true" : undefined}
              >
                {isActive ? (
                  <motion.span layoutId="menu-tab" className="absolute inset-0 rounded-full bg-forest-800" transition={springPop} />
                ) : null}
                <span className="relative">{category.name}</span>
              </a>
            );
          })}
        </div>
      </nav>

      <div className="mx-auto max-w-7xl px-4 pb-32 sm:px-6 lg:px-8">
        {!isOpen ? (
          <p className="mt-8 rounded-card bg-pepper-100 px-5 py-4 font-semibold text-ink-900">
            This kitchen is closed, so dishes can't be ordered right now. You can still look through the menu.
          </p>
        ) : null}
        {categories.map((category) => (
          <section key={category.slug} id={`menu-${category.slug}`} data-spy={category.slug} className="scroll-mt-40 pt-12">
            <h2 className="text-display-md font-bold text-ink-900">{category.name}</h2>
            <Stagger className="mt-6 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
              {category.items.map((meal) => (
                <StaggerItem key={meal.id}>
                  <MealCard meal={isOpen ? meal : { ...meal, isAvailable: false }} showRestaurant={false} />
                </StaggerItem>
              ))}
            </Stagger>
          </section>
        ))}
      </div>

      <BasketBar restaurantId={restaurant.id} />
    </>
  );
}

function Fact({ icon, text }: { icon: ReactElement; text: string }): ReactElement {
  return (
    <span className="inline-flex items-center gap-2">
      <span className="text-basket-500" aria-hidden="true">
        {icon}
      </span>
      {text}
    </span>
  );
}

/** Floating bar that rises in once this restaurant's dishes are in the basket. */
function BasketBar({ restaurantId }: { restaurantId: string }): ReactElement {
  const { restaurantId: basketRestaurantId, itemCount, subtotalXaf } = useGuestCart();
  const { openDrawer } = useCartUi();
  const show = itemCount > 0 && basketRestaurantId === restaurantId;

  return (
    <AnimatePresence>
      {show ? (
        <motion.div
          className="fixed inset-x-0 bottom-4 z-40 flex justify-center px-4"
          initial={{ y: 120 }}
          animate={{ y: 0 }}
          exit={{ y: 120 }}
          transition={{ type: "spring", stiffness: 260, damping: 26 }}
        >
          <button
            type="button"
            onClick={openDrawer}
            className="flex w-full max-w-md items-center justify-between gap-4 rounded-card bg-forest-800 px-5 py-4 text-leaf-50 shadow-float transition hover:bg-forest-900"
          >
            <span className="flex items-center gap-3 font-semibold">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-pepper-400 font-extrabold text-ink-900">
                {itemCount}
              </span>
              View basket
            </span>
            <span className="flex items-center gap-2 font-display text-xl font-bold">
              {formatXaf(subtotalXaf)}
              <ShoppingBasket size={20} aria-hidden="true" />
            </span>
          </button>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

/** Returns the id of the menu section nearest the top of the viewport. */
function useScrollSpy(ids: string[]): string | undefined {
  const [active, setActive] = useState<string | undefined>(ids[0]);
  const key = ids.join("|");

  useEffect(() => {
    const sections = key
      .split("|")
      .map((id) => document.querySelector<HTMLElement>(`[data-spy="${id}"]`))
      .filter((el): el is HTMLElement => el !== null);
    if (sections.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        const first = visible[0]?.target.getAttribute("data-spy");
        if (first) setActive(first);
      },
      // A thin band just under the sticky header and tabs.
      { rootMargin: "-160px 0px -60% 0px" },
    );
    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, [key]);

  return active;
}
