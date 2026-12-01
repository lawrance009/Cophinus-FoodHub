import type { ReactElement } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Banknote, Minus, Plus, ShoppingBasket, Store, Trash2 } from "lucide-react";
import { Link } from "react-router-dom";

import { FoodImage } from "../components/common/FoodImage";
import { PublicPageLayout } from "../components/layout/PublicPageLayout";
import { easeOutExpo, Reveal, springPop } from "../components/motion/primitives";
import { Button, ButtonLink } from "../components/ui/Button";
import { useAuth } from "../lib/auth/AuthContext";
import { useGuestCart } from "../lib/cart/GuestCartContext";
import { formatXaf } from "../lib/format";
import { publicRoutes } from "../routes/routes";

/** Shown as an estimate only; checkout confirms the real fee for the chosen fulfilment. */
const DELIVERY_ESTIMATE_XAF = 500;

export function CartPage(): ReactElement {
  const { accessToken } = useAuth();
  const { clearCart, itemCount, items, restaurantName, removeItem, subtotalXaf, updateQuantity } = useGuestCart();
  const deliveryFeeXaf = items.length > 0 ? DELIVERY_ESTIMATE_XAF : 0;
  const totalXaf = subtotalXaf + deliveryFeeXaf;
  const checkoutHref = accessToken
    ? publicRoutes.checkout
    : `${publicRoutes.auth}?redirectTo=${encodeURIComponent(publicRoutes.checkout)}`;

  return (
    <PublicPageLayout>
      <section className="mx-auto max-w-7xl px-4 pb-4 pt-10 sm:px-6 lg:px-8">
        <Reveal>
          <h1 className="text-display-lg font-extrabold text-ink-900">
            {items.length === 0 ? "Nothing in here yet" : "Ready when you are"}
          </h1>
          {items.length > 0 ? (
            <p className="mt-3 max-w-2xl text-lg text-ink-600">
              One kitchen per basket, so your food is cooked and sent together.
            </p>
          ) : null}
        </Reveal>
      </section>

      <section className="mx-auto max-w-7xl px-4 pb-24 pt-4 sm:px-6 lg:px-8">
        {items.length === 0 ? (
          <EmptyBasket />
        ) : (
          <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
            <div className="min-w-0">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <span className="inline-flex items-center gap-2 font-semibold text-ink-900">
                  <Store size={18} className="text-basket-500" aria-hidden="true" />
                  {restaurantName}
                </span>
                <Button variant="ghost" size="sm" onClick={clearCart}>
                  <Trash2 size={16} aria-hidden="true" />
                  Empty basket
                </Button>
              </div>

              <ul className="grid gap-3">
                <AnimatePresence initial={false}>
                  {items.map((item) => (
                    <motion.li
                      key={item.id}
                      layout
                      initial={{ opacity: 0, y: 16 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, x: 80, transition: { duration: 0.3 } }}
                      transition={{ duration: 0.5, ease: easeOutExpo }}
                      className="grid grid-cols-[88px_1fr] gap-4 rounded-card bg-white p-3 shadow-lift ring-1 ring-line sm:grid-cols-[112px_1fr_auto] sm:items-center"
                    >
                      <FoodImage src={item.imageUrl} alt="" className="h-[88px] w-[88px] rounded-control object-cover sm:h-28 sm:w-28" />
                      <div className="min-w-0">
                        <h2 className="truncate text-lg font-bold text-ink-900">{item.name}</h2>
                        <p className="text-sm text-ink-400">{formatXaf(item.priceXaf)} each</p>
                        <p className="mt-1 font-display text-xl font-bold text-forest-800">
                          {formatXaf(item.priceXaf * item.quantity)}
                        </p>
                      </div>
                      <div className="col-span-2 flex items-center justify-between gap-3 sm:col-span-1 sm:justify-end">
                        <div className="flex items-center gap-1 rounded-full bg-leaf-50 p-1 ring-1 ring-line">
                          <StepButton label={`One fewer ${item.name}`} onClick={() => updateQuantity(item.id, item.quantity - 1)}>
                            <Minus size={16} aria-hidden="true" />
                          </StepButton>
                          <span className="relative w-7 overflow-hidden text-center font-bold" aria-live="polite">
                            <AnimatePresence mode="popLayout" initial={false}>
                              <motion.span
                                key={item.quantity}
                                className="inline-block"
                                initial={{ y: -14, opacity: 0 }}
                                animate={{ y: 0, opacity: 1 }}
                                exit={{ y: 14, opacity: 0 }}
                                transition={springPop}
                              >
                                {item.quantity}
                              </motion.span>
                            </AnimatePresence>
                          </span>
                          <StepButton label={`One more ${item.name}`} onClick={() => updateQuantity(item.id, item.quantity + 1)}>
                            <Plus size={16} aria-hidden="true" />
                          </StepButton>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeItem(item.id)}
                          className="flex h-10 w-10 items-center justify-center rounded-full text-tomato-600 transition hover:bg-tomato-100"
                          aria-label={`Remove ${item.name}`}
                        >
                          <Trash2 size={17} aria-hidden="true" />
                        </button>
                      </div>
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
            </div>

            <aside className="h-fit rounded-card bg-white p-6 shadow-lift ring-1 ring-line lg:sticky lg:top-[calc(var(--header-height)+1.5rem)]">
              <h2 className="text-2xl font-bold text-ink-900">Summary</h2>
              <dl className="mt-5 grid gap-3 text-sm">
                <SummaryRow label={`${itemCount} ${itemCount === 1 ? "dish" : "dishes"}`} value={formatXaf(subtotalXaf)} />
                <SummaryRow label="Delivery (estimate)" value={formatXaf(deliveryFeeXaf)} />
              </dl>
              <div className="mt-5 flex items-baseline justify-between border-t border-line pt-5">
                <span className="font-semibold text-ink-900">Total</span>
                <span className="font-display text-3xl font-bold text-forest-800">{formatXaf(totalXaf)}</span>
              </div>
              <p className="mt-5 flex gap-3 rounded-control bg-pepper-100 p-4 text-sm text-ink-900">
                <Banknote size={20} className="shrink-0 text-basket-600" aria-hidden="true" />
                Cash on delivery. Pickup has no delivery fee; you choose at checkout.
              </p>
              <ButtonLink to={checkoutHref} variant="warm" size="lg" className="mt-5 w-full">
                {accessToken ? "Go to checkout" : "Sign in to check out"}
                <ArrowRight size={18} aria-hidden="true" className="transition-transform group-hover/btn:translate-x-1" />
              </ButtonLink>
            </aside>
          </div>
        )}
      </section>
    </PublicPageLayout>
  );
}

function EmptyBasket(): ReactElement {
  return (
    <div className="flex flex-col items-center rounded-stage bg-white px-6 py-16 text-center shadow-lift ring-1 ring-line">
      <motion.div
        initial={{ y: -30, rotate: -12, opacity: 0 }}
        animate={{ y: 0, rotate: 0, opacity: 1 }}
        transition={{ type: "spring", stiffness: 240, damping: 12 }}
        className="flex h-24 w-24 items-center justify-center rounded-full bg-leaf-100 text-forest-800"
      >
        <ShoppingBasket size={44} aria-hidden="true" />
      </motion.div>
      <p className="mt-6 max-w-sm text-lg text-ink-600">Pick a kitchen and add a dish. It lands right here.</p>
      <ButtonLink to={publicRoutes.restaurants} className="mt-6">
        Find a kitchen
      </ButtonLink>
      <Link to={publicRoutes.home} className="mt-4 text-sm font-semibold text-forest-800 hover:underline">
        Back to home
      </Link>
    </div>
  );
}

function StepButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: ReactElement;
}): ReactElement {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="flex h-9 w-9 items-center justify-center rounded-full text-forest-800 transition hover:bg-leaf-100"
    >
      {children}
    </button>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }): ReactElement {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-ink-600">{label}</dt>
      <dd className="font-semibold text-ink-900">{value}</dd>
    </div>
  );
}
