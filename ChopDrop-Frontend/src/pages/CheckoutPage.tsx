import type { FormEvent, ReactElement } from "react";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Banknote, ClipboardCheck, Loader2, MapPin, ShoppingBag, Truck, UserRound } from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";

import { EmptyState } from "../components/common/EmptyState";
import { LoadingPanel } from "../components/common/LoadingPanel";
import { PublicPageLayout } from "../components/layout/PublicPageLayout";
import { listCustomerAddresses } from "../lib/api/customer";
import { getApiErrorMessage } from "../lib/api/errors";
import { createOrder } from "../lib/api/orders";
import { useAuth } from "../lib/auth/AuthContext";
import { useGuestCart } from "../lib/cart/GuestCartContext";
import { formatXaf } from "../lib/format";
import { customerRoutes, publicRoutes } from "../routes/routes";
import type { CustomerAddress } from "../types/customer";
import type { CustomerOrderDetail, FulfillmentType } from "../types/order";

type CheckoutLoadState = "idle" | "loading" | "ready" | "error";

export function CheckoutPage(): ReactElement {
  const { accessToken, profileComplete, status, user } = useAuth();
  const { clearCart, itemCount, items, restaurantName, subtotalXaf } = useGuestCart();
  const [addresses, setAddresses] = useState<CustomerAddress[]>([]);
  const [loadState, setLoadState] = useState<CheckoutLoadState>("idle");
  const [fulfillmentType, setFulfillmentType] = useState<FulfillmentType>("DELIVERY");
  const [addressId, setAddressId] = useState("");
  const [customerNote, setCustomerNote] = useState("");
  const [createdOrder, setCreatedOrder] = useState<CustomerOrderDetail | null>(null);
  const [isPlacingOrder, setIsPlacingOrder] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const deliveryFeeXaf = fulfillmentType === "DELIVERY" && items.length > 0 ? 500 : 0;
  const totalXaf = subtotalXaf + deliveryFeeXaf;
  const selectedAddress = useMemo(
    () => addresses.find((address) => address.id === addressId) ?? null,
    [addressId, addresses]
  );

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

      setCreatedOrder(order);
      clearCart();
      toast.success("Order placed successfully.");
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
      <PublicPageLayout mainClassName="bg-[var(--gray-light)]">
        <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <LoadingPanel label="Checking account" />
        </section>
      </PublicPageLayout>
    );
  }

  if (!accessToken) {
    return (
      <PublicPageLayout mainClassName="bg-[var(--gray-light)]">
        <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <EmptyState title="Login required for checkout" message="Create an account or log in to place your ChopDrop order." icon={UserRound} />
          <Link
            to={`${publicRoutes.auth}?redirectTo=${encodeURIComponent(publicRoutes.checkout)}`}
            className="mx-auto mt-5 inline-flex h-12 items-center justify-center gap-2 rounded-chopdrop bg-[var(--green-primary)] px-5 text-sm font-extrabold text-white"
          >
            Login or Create Account
            <ArrowRight aria-hidden="true" size={17} />
          </Link>
        </section>
      </PublicPageLayout>
    );
  }

  if (user?.role !== "CUSTOMER") {
    return (
      <PublicPageLayout mainClassName="bg-[var(--gray-light)]">
        <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <EmptyState title="Customer account required" message="Checkout is available for customer accounts." icon={UserRound} />
        </section>
      </PublicPageLayout>
    );
  }

  if (!profileComplete) {
    return (
      <PublicPageLayout mainClassName="bg-[var(--gray-light)]">
        <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <EmptyState title="Complete your profile" message="Add your name and phone before checkout." icon={UserRound} />
          <Link
            to={customerRoutes.profile}
            className="mx-auto mt-5 inline-flex h-12 items-center justify-center gap-2 rounded-chopdrop bg-[var(--green-primary)] px-5 text-sm font-extrabold text-white"
          >
            Complete Profile
            <ArrowRight aria-hidden="true" size={17} />
          </Link>
        </section>
      </PublicPageLayout>
    );
  }

  if (createdOrder) {
    return (
      <PublicPageLayout mainClassName="bg-[var(--gray-light)]">
        <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="rounded-chopdrop border border-[var(--gray-border)] bg-white p-6 shadow-sm md:p-8">
            <p className="inline-flex items-center gap-2 rounded-chopdrop bg-[var(--green-light)] px-3 py-2 text-sm font-extrabold text-[var(--green-primary)]">
              <ClipboardCheck aria-hidden="true" size={16} />
              Order Placed
            </p>
            <h1 className="mt-5 text-3xl font-extrabold tracking-normal md:text-5xl">{createdOrder.orderNumber}</h1>
            <p className="mt-3 max-w-2xl text-base leading-7 text-[var(--text-secondary)]">
              {createdOrder.restaurantName} received your order. Cash on Delivery is recorded as pending collection.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                to={customerRoutes.orders}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-chopdrop bg-[var(--green-primary)] px-5 text-sm font-extrabold text-white"
              >
                View Orders
                <ArrowRight aria-hidden="true" size={17} />
              </Link>
              <Link
                to={publicRoutes.restaurants}
                className="inline-flex h-12 items-center justify-center rounded-chopdrop border border-[var(--gray-border)] px-5 text-sm font-extrabold text-[var(--dark)]"
              >
                Discover More
              </Link>
            </div>
          </div>
        </section>
      </PublicPageLayout>
    );
  }

  return (
    <PublicPageLayout mainClassName="bg-[var(--gray-light)]">
      <section className="bg-white">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <p className="inline-flex items-center gap-2 rounded-chopdrop bg-[var(--green-light)] px-3 py-2 text-sm font-extrabold text-[var(--green-primary)]">
            <ShoppingBag aria-hidden="true" size={16} />
            Checkout
          </p>
          <h1 className="mt-4 text-3xl font-extrabold tracking-normal md:text-5xl">Confirm your order</h1>
          <p className="mt-3 max-w-2xl text-base leading-7 text-[var(--text-secondary)]">
            Prices and availability are confirmed again by ChopDrop before your order is placed.
          </p>
        </div>
      </section>

      <section className="mx-auto grid max-w-7xl gap-6 px-4 py-8 sm:px-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:px-8">
        {items.length === 0 ? (
          <EmptyState title="Your cart is empty" message="Add meals before starting checkout." icon={ShoppingBag} />
        ) : (
          <>
            <form onSubmit={(event) => void handleSubmit(event)} className="rounded-chopdrop border border-[var(--gray-border)] bg-white p-5 shadow-sm md:p-7">
              <h2 className="text-xl font-extrabold tracking-normal">Fulfillment</h2>
              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setFulfillmentType("DELIVERY")}
                  className={
                    fulfillmentType === "DELIVERY"
                      ? "flex min-h-16 items-center gap-3 rounded-chopdrop border border-[var(--green-primary)] bg-[var(--green-light)] px-4 text-left text-sm font-extrabold text-[var(--green-primary)]"
                      : "flex min-h-16 items-center gap-3 rounded-chopdrop border border-[var(--gray-border)] px-4 text-left text-sm font-extrabold text-[var(--dark)]"
                  }
                >
                  <Truck aria-hidden="true" size={19} />
                  Delivery
                </button>
                <button
                  type="button"
                  onClick={() => setFulfillmentType("PICKUP")}
                  className={
                    fulfillmentType === "PICKUP"
                      ? "flex min-h-16 items-center gap-3 rounded-chopdrop border border-[var(--green-primary)] bg-[var(--green-light)] px-4 text-left text-sm font-extrabold text-[var(--green-primary)]"
                      : "flex min-h-16 items-center gap-3 rounded-chopdrop border border-[var(--gray-border)] px-4 text-left text-sm font-extrabold text-[var(--dark)]"
                  }
                >
                  <ShoppingBag aria-hidden="true" size={19} />
                  Pickup
                </button>
              </div>

              {fulfillmentType === "DELIVERY" ? (
                <div className="mt-6">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <h2 className="text-xl font-extrabold tracking-normal">Delivery address</h2>
                    <Link to={customerRoutes.addresses} className="text-sm font-extrabold text-[var(--green-primary)]">
                      Manage addresses
                    </Link>
                  </div>

                  {loadState === "loading" ? <LoadingPanel label="Loading addresses" /> : null}
                  {loadState === "error" && error ? <EmptyState title="Addresses unavailable" message={error} icon={MapPin} /> : null}
                  {loadState === "ready" && addresses.length === 0 ? (
                    <EmptyState title="No delivery address" message="Add an address before placing a delivery order." icon={MapPin} />
                  ) : null}
                  {addresses.length > 0 ? (
                    <label className="mt-4 grid gap-2 text-sm font-bold text-[var(--dark)]">
                      Saved address
                      <select
                        value={addressId}
                        onChange={(event) => setAddressId(event.target.value)}
                        className="h-12 rounded-chopdrop border border-[var(--gray-border)] bg-white px-4 font-semibold outline-none focus:border-[var(--green-primary)] focus:ring-4 focus:ring-[var(--green-light)]"
                        required={fulfillmentType === "DELIVERY"}
                      >
                        {addresses.map((address) => (
                          <option key={address.id} value={address.id}>
                            {address.label} - {address.area}, {address.city}
                          </option>
                        ))}
                      </select>
                    </label>
                  ) : null}
                  {selectedAddress ? (
                    <div className="mt-4 rounded-chopdrop bg-[var(--gray-light)] p-4 text-sm leading-6">
                      <p className="font-extrabold text-[var(--dark)]">{selectedAddress.streetAddress}</p>
                      <p className="font-semibold text-[var(--text-secondary)]">{selectedAddress.phone}</p>
                    </div>
                  ) : null}
                </div>
              ) : null}

              <label className="mt-6 grid gap-2 text-sm font-bold text-[var(--dark)]">
                Order note
                <textarea
                  value={customerNote}
                  onChange={(event) => setCustomerNote(event.target.value)}
                  className="min-h-24 rounded-chopdrop border border-[var(--gray-border)] p-4 font-semibold outline-none focus:border-[var(--green-primary)] focus:ring-4 focus:ring-[var(--green-light)]"
                  placeholder="Extra pepper, call before arrival..."
                />
              </label>

              <button
                type="submit"
                disabled={isPlacingOrder || (fulfillmentType === "DELIVERY" && !addressId)}
                className="mt-6 inline-flex h-12 w-full items-center justify-center gap-2 rounded-chopdrop bg-[var(--green-primary)] px-5 text-sm font-extrabold text-white transition hover:bg-[var(--green-dark)] disabled:cursor-not-allowed disabled:bg-[var(--gray-border)] disabled:text-[var(--text-secondary)]"
              >
                {isPlacingOrder ? <Loader2 aria-hidden="true" className="animate-spin" size={18} /> : <Banknote aria-hidden="true" size={18} />}
                Place Order
              </button>
              {error ? <p className="mt-4 text-sm font-bold text-red-700">{error}</p> : null}
            </form>

            <aside className="h-fit rounded-chopdrop border border-[var(--gray-border)] bg-white p-5 shadow-sm">
              <h2 className="text-xl font-extrabold tracking-normal">Order Summary</h2>
              <p className="mt-2 text-sm font-semibold text-[var(--text-secondary)]">{restaurantName}</p>
              <div className="mt-5 grid gap-4">
                {items.map((item) => (
                  <div key={item.id} className="grid grid-cols-[1fr_auto] gap-3 border-b border-[var(--gray-border)] pb-3 text-sm">
                    <span className="font-bold text-[var(--dark)]">
                      {item.quantity} x {item.name}
                    </span>
                    <span className="font-extrabold text-[var(--green-primary)]">{formatXaf(item.priceXaf * item.quantity)}</span>
                  </div>
                ))}
              </div>
              <div className="mt-5 grid gap-3 text-sm">
                <SummaryRow label={`${itemCount} items`} value={formatXaf(subtotalXaf)} />
                <SummaryRow label="Delivery fee" value={formatXaf(deliveryFeeXaf)} />
                <SummaryRow label="Payment" value="Cash on Delivery" />
              </div>
              <div className="mt-5 flex items-center justify-between border-t border-[var(--gray-border)] pt-5 text-lg font-extrabold">
                <span>Total</span>
                <span className="text-[var(--green-primary)]">{formatXaf(totalXaf)}</span>
              </div>
            </aside>
          </>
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
