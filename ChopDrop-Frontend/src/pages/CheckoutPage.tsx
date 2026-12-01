import type { FormEvent, ReactElement } from "react";
import { useEffect, useState } from "react";
import { LayoutGroup, motion } from "framer-motion";
import { ArrowRight, Banknote, Loader2, MapPin, ShoppingBag, Store, Truck, UserRound } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";

import { EmptyState } from "../components/common/EmptyState";
import { LoadingPanel } from "../components/common/LoadingPanel";
import { PublicPageLayout } from "../components/layout/PublicPageLayout";
import { easeOutExpo, springPop } from "../components/motion/primitives";
import { ButtonLink } from "../components/ui/Button";
import { getFoodImage } from "../lib/images";
import { listCustomerAddresses } from "../lib/api/customer";
import { getApiErrorMessage } from "../lib/api/errors";
import { createOrder } from "../lib/api/orders";
import { useAuth } from "../lib/auth/AuthContext";
import { useGuestCart } from "../lib/cart/GuestCartContext";
import { formatXaf } from "../lib/format";
import { customerRoutes, publicRoutes } from "../routes/routes";
import type { CustomerAddress } from "../types/customer";
import type { FulfillmentType } from "../types/order";

type CheckoutLoadState = "idle" | "loading" | "ready" | "error";

export function CheckoutPage(): ReactElement {
  const { accessToken, profileComplete, status, user } = useAuth();
  const { clearCart, itemCount, items, restaurantName, subtotalXaf } = useGuestCart();
  const [addresses, setAddresses] = useState<CustomerAddress[]>([]);
  const [loadState, setLoadState] = useState<CheckoutLoadState>("idle");
  const [fulfillmentType, setFulfillmentType] = useState<FulfillmentType>("DELIVERY");
  const [addressId, setAddressId] = useState("");
  const [customerNote, setCustomerNote] = useState("");
  const navigate = useNavigate();
  const [isPlacingOrder, setIsPlacingOrder] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const deliveryFeeXaf = fulfillmentType === "DELIVERY" && items.length > 0 ? 500 : 0;
  const totalXaf = subtotalXaf + deliveryFeeXaf;

  useEffect(() => {
    if (!accessToken || user?.role !== "CUSTOMER" || !profileComplete) {
      return undefined;
    }

    const token: string = accessToken;
    let isMounted = true;

    async function loadAddresses(): Promise<void> {
      setLoadState("loading");
      setError(null);

      try {
        const result = await listCustomerAddresses(token);

        if (isMounted) {
          setAddresses(result);
          setAddressId((currentAddressId) => {
            if (currentAddressId && result.some((address) => address.id === currentAddressId)) {
              return currentAddressId;
            }

            return result.find((address) => address.isDefault)?.id ?? result[0]?.id ?? "";
          });
          setLoadState("ready");
        }
      } catch (loadError) {
        if (isMounted) {
          const message = getApiErrorMessage(loadError);

          setError(message);
          toast.error(message);
          setLoadState("error");
        }
      }
    }

    void loadAddresses();

    return () => {
      isMounted = false;
    };
  }, [accessToken, profileComplete, user?.role]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();

    if (!accessToken) {
      return;
    }

    setIsPlacingOrder(true);
    setError(null);

    try {
      const order = await createOrder(accessToken, {
        fulfillmentType,
        addressId: fulfillmentType === "DELIVERY" ? addressId : undefined,
        customerNote,
        items: items.map((item) => ({
          menuItemId: item.id,
          quantity: item.quantity
        }))
      });

      clearCart();
      // Straight into the tracking scene; it plays a "sent" moment from this state.
      void navigate(customerRoutes.orderDetail.replace(":id", order.id), { state: { justPlaced: true } });
    } catch (placeOrderError) {
      const message = getApiErrorMessage(placeOrderError);

      setError(message);
      toast.error(message);
    } finally {
      setIsPlacingOrder(false);
    }
  }

  if (status === "checking") {
    return (
      <PublicPageLayout>
        <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <LoadingPanel label="Checking account" />
        </section>
      </PublicPageLayout>
    );
  }

  if (!accessToken) {
    return (
      <PublicPageLayout>
        <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <EmptyState title="Login required for checkout" message="Create an account or log in to place your Cophinus order." icon={UserRound} />
          <div className="mt-5 flex justify-center">
            <ButtonLink to={`${publicRoutes.auth}?redirectTo=${encodeURIComponent(publicRoutes.checkout)}`}>
              Sign in to check out
              <ArrowRight aria-hidden="true" size={17} />
            </ButtonLink>
          </div>
        </section>
      </PublicPageLayout>
    );
  }

  if (user?.role !== "CUSTOMER") {
    return (
      <PublicPageLayout>
        <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <EmptyState title="Customer account required" message="Checkout is available for customer accounts." icon={UserRound} />
        </section>
      </PublicPageLayout>
    );
  }

  if (!profileComplete) {
    return (
      <PublicPageLayout>
        <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <EmptyState title="Complete your profile" message="Add your name and phone before checkout." icon={UserRound} />
          <div className="mt-5 flex justify-center">
            <ButtonLink to={customerRoutes.profile}>
              Complete profile
              <ArrowRight aria-hidden="true" size={17} />
            </ButtonLink>
          </div>
        </section>
      </PublicPageLayout>
    );
  }

  const canSubmit = !isPlacingOrder && (fulfillmentType === "PICKUP" || Boolean(addressId));

  return (
    <PublicPageLayout>
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <motion.h1
          className="text-display-lg font-extrabold text-forest-900"
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: easeOutExpo }}
        >
          Almost at your door.
        </motion.h1>
        <p className="mt-3 max-w-xl text-ink-600">
          We check prices and availability again on our side before the kitchen sees your order.
        </p>

        {items.length === 0 ? (
          <div className="mt-10">
            <EmptyState
              title="Your basket is empty"
              message="Add a few dishes first, then come back here."
              icon={ShoppingBag}
              action={<ButtonLink to={publicRoutes.restaurants}>Find restaurants</ButtonLink>}
            />
          </div>
        ) : (
          <div className="mt-10 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_400px]">
            <form id="checkout-form" onSubmit={(event) => void handleSubmit(event)} className="grid gap-8">
              <fieldset>
                <legend className="font-display text-2xl font-bold text-ink-900">How do you want it?</legend>
                <LayoutGroup>
                  <div className="mt-4 grid gap-3 sm:grid-cols-2" role="radiogroup">
                    {fulfillmentOptions.map((option) => {
                      const active = fulfillmentType === option.value;
                      return (
                        <button
                          key={option.value}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => setFulfillmentType(option.value)}
                          className={`relative flex items-center gap-4 rounded-card p-5 text-left transition-colors ${
                            active ? "text-leaf-50" : "bg-white text-ink-900 ring-1 ring-line hover:ring-forest-800"
                          }`}
                        >
                          {active ? (
                            <motion.span layoutId="fulfillment" className="absolute inset-0 rounded-card bg-forest-800" transition={springPop} />
                          ) : null}
                          <option.icon className="relative shrink-0" size={26} aria-hidden="true" />
                          <span className="relative">
                            <span className="block font-display text-xl font-bold">{option.title}</span>
                            <span className={`text-sm ${active ? "text-leaf-50/75" : "text-ink-600"}`}>{option.note}</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </LayoutGroup>
              </fieldset>

              {fulfillmentType === "DELIVERY" ? (
                <motion.fieldset initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
                  <div className="flex items-baseline justify-between gap-3">
                    <legend className="font-display text-2xl font-bold text-ink-900">Where to?</legend>
                    <Link to={customerRoutes.addresses} className="text-sm font-semibold text-forest-800 hover:underline">
                      Add or edit addresses
                    </Link>
                  </div>
                  {loadState === "loading" ? <LoadingPanel label="Loading your addresses" /> : null}
                  {loadState === "error" && error ? (
                    <EmptyState title="We couldn't load your addresses" message={error} icon={MapPin} />
                  ) : null}
                  {loadState === "ready" && addresses.length === 0 ? (
                    <div className="mt-4">
                      <EmptyState
                        title="No saved address yet"
                        message="Add one so the rider knows where to go."
                        icon={MapPin}
                        action={<ButtonLink to={customerRoutes.addresses}>Add an address</ButtonLink>}
                      />
                    </div>
                  ) : null}
                  <div className="mt-4 grid gap-3">
                    {addresses.map((address) => {
                      const active = address.id === addressId;
                      return (
                        <label
                          key={address.id}
                          className={`flex cursor-pointer gap-4 rounded-card bg-white p-4 ring-2 transition-colors ${
                            active ? "ring-basket-500" : "ring-transparent hover:ring-line"
                          }`}
                        >
                          <input
                            type="radio"
                            name="address"
                            value={address.id}
                            checked={active}
                            onChange={() => setAddressId(address.id)}
                            className="mt-1 h-4 w-4 accent-[var(--basket-500)]"
                          />
                          <span>
                            <span className="block font-semibold text-ink-900">
                              {address.label}, {address.area}, {address.city}
                            </span>
                            <span className="text-sm text-ink-600">
                              {address.streetAddress}. {address.phone}
                            </span>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </motion.fieldset>
              ) : null}

              <label className="grid gap-2">
                <span className="font-display text-2xl font-bold text-ink-900">Anything the kitchen should know?</span>
                <textarea
                  value={customerNote}
                  onChange={(event) => setCustomerNote(event.target.value)}
                  maxLength={500}
                  className="min-h-24 rounded-card bg-white p-4 outline-none ring-1 ring-line focus:ring-2 focus:ring-forest-800"
                  placeholder="Extra pepper, no onions, call when you arrive…"
                />
              </label>
              {error && loadState !== "error" ? (
                <p className="font-semibold text-tomato-600" role="alert">
                  {error}
                </p>
              ) : null}
            </form>

            <aside className="rounded-card bg-white p-6 shadow-lift lg:sticky lg:top-24">
              <h2 className="text-2xl font-bold text-ink-900">Your basket</h2>
              <p className="text-sm text-ink-600">from {restaurantName}</p>
              <ul className="mt-5 grid gap-3">
                {items.map((item) => (
                  <li key={item.id} className="flex items-center gap-3">
                    <img src={getFoodImage(item.imageUrl)} alt="" className="h-12 w-12 rounded-control object-cover" loading="lazy" />
                    <span className="min-w-0 flex-1 truncate">
                      <span className="font-semibold">{item.quantity}×</span> {item.name}
                    </span>
                    <span className="tabular-nums text-ink-600">{formatXaf(item.priceXaf * item.quantity)}</span>
                  </li>
                ))}
              </ul>
              <dl className="mt-5 grid gap-2 border-t-2 border-dashed border-line pt-4 text-ink-600">
                <SummaryRow label={`Food (${itemCount})`} value={formatXaf(subtotalXaf)} />
                <SummaryRow label="Delivery" value={deliveryFeeXaf ? formatXaf(deliveryFeeXaf) : "Free"} />
              </dl>
              <div className="mt-4 flex items-baseline justify-between">
                <span className="font-semibold text-ink-900">Pay in cash</span>
                <span className="font-display text-3xl font-bold text-ink-900">{formatXaf(totalXaf)}</span>
              </div>
              {/* `form` attribute ties this button to the form even though it lives in the sidebar. */}
              <button
                type="submit"
                form="checkout-form"
                disabled={!canSubmit}
                className="mt-6 flex h-14 w-full items-center justify-center gap-2 rounded-[14px] bg-basket-500 font-bold text-white shadow-lift transition hover:bg-basket-600 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isPlacingOrder ? (
                  <Loader2 className="animate-spin" size={18} aria-hidden="true" />
                ) : (
                  <Banknote size={18} aria-hidden="true" />
                )}
                {isPlacingOrder ? "Sending to the kitchen…" : `Place order, ${formatXaf(totalXaf)}`}
              </button>
              <p className="mt-3 text-center text-xs text-ink-400">
                You pay {fulfillmentType === "DELIVERY" ? "the rider" : "at the counter"}. No card needed.
              </p>
            </aside>
          </div>
        )}
      </div>
    </PublicPageLayout>
  );
}

const fulfillmentOptions = [
  { value: "DELIVERY", icon: Truck, title: "Deliver to me", note: "500 XAF delivery fee" },
  { value: "PICKUP", icon: Store, title: "I'll pick it up", note: "No delivery fee" },
] as const;

function SummaryRow({ label, value }: { label: string; value: string }): ReactElement {
  return (
    <div className="flex justify-between">
      <dt>{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
}
