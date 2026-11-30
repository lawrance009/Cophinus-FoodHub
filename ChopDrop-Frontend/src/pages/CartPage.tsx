import type { ReactElement } from "react";
import { ArrowRight, Banknote, Minus, Plus, ShoppingBag, Store, Trash2 } from "lucide-react";
import { Link } from "react-router-dom";

import { EmptyState } from "../components/common/EmptyState";
import { FoodImage } from "../components/common/FoodImage";
import { PublicPageLayout } from "../components/layout/PublicPageLayout";
import { useAuth } from "../lib/auth/AuthContext";
import { useGuestCart } from "../lib/cart/GuestCartContext";
import { formatXaf } from "../lib/format";
import { publicRoutes } from "../routes/routes";

export function CartPage(): ReactElement {
  const { accessToken } = useAuth();
  const { clearCart, itemCount, items, restaurantName, removeItem, subtotalXaf, updateQuantity } = useGuestCart();
  const deliveryFeeXaf = items.length > 0 ? 500 : 0;
  const totalXaf = subtotalXaf + deliveryFeeXaf;
  const checkoutHref = accessToken
    ? publicRoutes.checkout
    : `${publicRoutes.auth}?redirectTo=${encodeURIComponent(publicRoutes.checkout)}`;

  return (
    <PublicPageLayout mainClassName="bg-[var(--gray-light)]">
      <section className="bg-white">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <p className="inline-flex items-center gap-2 rounded-chopdrop bg-[var(--green-light)] px-3 py-2 text-sm font-extrabold text-[var(--green-primary)]">
            <ShoppingBag aria-hidden="true" size={16} />
            Guest Cart
          </p>
          <h1 className="mt-4 text-3xl font-extrabold tracking-normal md:text-5xl">Your order</h1>
          <p className="mt-3 max-w-2xl text-base leading-7 text-[var(--text-secondary)]">
            Cophinus keeps one restaurant per cart so each order can be prepared and fulfilled cleanly.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {items.length === 0 ? (
          <EmptyState title="Your cart is empty" message="Add a meal from an approved restaurant to start an order." />
        ) : (
          <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
            <section className="rounded-chopdrop border border-[var(--gray-border)] bg-white p-4 shadow-sm md:p-5">
              <div className="mb-5 flex flex-col gap-3 border-b border-[var(--gray-border)] pb-4 sm:flex-row sm:items-center sm:justify-between">
                <span className="inline-flex items-center gap-2 text-sm font-extrabold text-[var(--dark)]">
                  <Store aria-hidden="true" size={17} />
                  {restaurantName}
                </span>
                <button
                  type="button"
                  onClick={clearCart}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-chopdrop border border-[var(--gray-border)] px-4 text-sm font-extrabold text-[var(--text-secondary)]"
                >
                  <Trash2 aria-hidden="true" size={16} />
                  Clear Cart
                </button>
              </div>

              <div className="grid gap-4">
                {items.map((item) => (
                  <article key={item.id} className="grid gap-4 rounded-chopdrop border border-[var(--gray-border)] p-3 sm:grid-cols-[96px_1fr_auto] sm:items-center">
                    <FoodImage src={item.imageUrl} alt={item.name} className="h-24 w-full rounded-chopdrop object-cover sm:w-24" />
                    <div className="min-w-0">
                      <h2 className="text-base font-extrabold tracking-normal">{item.name}</h2>
                      <p className="mt-1 text-sm font-semibold text-[var(--text-secondary)]">{formatXaf(item.priceXaf)} each</p>
                      <p className="mt-2 text-sm font-extrabold text-[var(--green-primary)]">
                        {formatXaf(item.priceXaf * item.quantity)}
                      </p>
                    </div>
                    <div className="flex items-center justify-between gap-3 sm:justify-end">
                      <div className="flex h-10 items-center rounded-chopdrop border border-[var(--gray-border)]">
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.id, item.quantity - 1)}
                          className="flex h-10 w-10 items-center justify-center text-[var(--green-primary)]"
                          aria-label={`Decrease ${item.name}`}
                        >
                          <Minus aria-hidden="true" size={15} />
                        </button>
                        <span className="w-8 text-center text-sm font-extrabold">{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.id, item.quantity + 1)}
                          className="flex h-10 w-10 items-center justify-center text-[var(--green-primary)]"
                          aria-label={`Increase ${item.name}`}
                        >
                          <Plus aria-hidden="true" size={15} />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        className="flex h-10 w-10 items-center justify-center rounded-chopdrop bg-red-50 text-red-700"
                        aria-label={`Remove ${item.name}`}
                      >
                        <Trash2 aria-hidden="true" size={16} />
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </section>

            <aside className="h-fit rounded-chopdrop border border-[var(--gray-border)] bg-white p-5 shadow-sm">
              <h2 className="text-xl font-extrabold tracking-normal">Order Summary</h2>
              <div className="mt-5 grid gap-3 text-sm">
                <SummaryRow label={`${itemCount} items`} value={formatXaf(subtotalXaf)} />
                <SummaryRow label="Delivery estimate" value={formatXaf(deliveryFeeXaf)} />
                <SummaryRow label="Payment" value="Cash on Delivery" />
              </div>
              <div className="mt-5 flex items-center justify-between border-t border-[var(--gray-border)] pt-5 text-lg font-extrabold">
                <span>Total</span>
                <span className="text-[var(--green-primary)]">{formatXaf(totalXaf)}</span>
              </div>
              <div className="mt-5 rounded-chopdrop bg-[var(--gold-light)] p-4 text-sm font-bold leading-6 text-[var(--gold-secondary)]">
                <Banknote aria-hidden="true" className="mb-2" size={20} />
                Final checkout will confirm fulfillment details before the order is placed.
              </div>
              <div className="mt-5 grid gap-3">
                <Link
                  to={checkoutHref}
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-chopdrop bg-[var(--green-primary)] px-5 text-sm font-extrabold text-white"
                >
                  Proceed to Checkout
                  <ArrowRight aria-hidden="true" size={17} />
                </Link>
                <Link
                  to={`${publicRoutes.auth}?redirectTo=${encodeURIComponent(publicRoutes.checkout)}`}
                  className="inline-flex h-12 items-center justify-center rounded-chopdrop border border-[var(--gray-border)] px-5 text-sm font-extrabold text-[var(--dark)]"
                >
                  Login or Create Account
                </Link>
              </div>
            </aside>
          </div>
        )}
      </section>
    </PublicPageLayout>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }): ReactElement {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="font-bold text-[var(--text-secondary)]">{label}</span>
      <span className="text-right font-extrabold text-[var(--dark)]">{value}</span>
    </div>
  );
}
