import type { ReactElement } from "react";
import { useEffect, useState } from "react";
import { ArrowLeft, ClipboardList, MapPin, ReceiptText, UserRound } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { toast } from "sonner";

import { EmptyState } from "../components/common/EmptyState";
import { LoadingPanel } from "../components/common/LoadingPanel";
import { PublicPageLayout } from "../components/layout/PublicPageLayout";
import { getApiErrorMessage } from "../lib/api/errors";
import { getOrder } from "../lib/api/orders";
import { useAuth } from "../lib/auth/AuthContext";
import { formatXaf } from "../lib/format";
import { customerRoutes, publicRoutes } from "../routes/routes";
import type { CustomerOrderDetail } from "../types/order";

type OrderLoadState = "idle" | "loading" | "ready" | "error";

export function OrderDetailPage(): ReactElement {
  const { id } = useParams();
  const { accessToken, status, user } = useAuth();
  const [order, setOrder] = useState<CustomerOrderDetail | null>(null);
  const [loadState, setLoadState] = useState<OrderLoadState>("idle");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!accessToken || user?.role !== "CUSTOMER" || !id) {
      return undefined;
    }

    const token: string = accessToken;
    const orderId: string = id;
    let isMounted = true;

    async function loadOrder(): Promise<void> {
      setLoadState("loading");
      setError(null);

      try {
        const result = await getOrder(token, orderId);

        if (isMounted) {
          setOrder(result);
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

    void loadOrder();

    return () => {
      isMounted = false;
    };
  }, [accessToken, id, user?.role]);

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
          <EmptyState title="Login required" message="Login or create a customer account to view this order." icon={UserRound} />
          <Link
            to={`${publicRoutes.auth}?redirectTo=${encodeURIComponent(id ? customerRoutes.orderDetail.replace(":id", id) : customerRoutes.orders)}`}
            className="mx-auto mt-5 inline-flex h-12 items-center justify-center gap-2 rounded-chopdrop bg-[var(--green-primary)] px-5 text-sm font-extrabold text-white"
          >
            Login or Create Account
          </Link>
        </section>
      </PublicPageLayout>
    );
  }

  if (user?.role !== "CUSTOMER") {
    return (
      <PublicPageLayout mainClassName="bg-[var(--gray-light)]">
        <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <EmptyState title="Customer account required" message="Order details are reserved for customer accounts." icon={UserRound} />
        </section>
      </PublicPageLayout>
    );
  }

  return (
    <PublicPageLayout mainClassName="bg-[var(--gray-light)]">
      <section className="bg-white">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <Link to={customerRoutes.orders} className="inline-flex items-center gap-2 text-sm font-extrabold text-[var(--green-primary)]">
            <ArrowLeft aria-hidden="true" size={16} />
            Orders
          </Link>
          <p className="mt-5 inline-flex items-center gap-2 rounded-chopdrop bg-[var(--green-light)] px-3 py-2 text-sm font-extrabold text-[var(--green-primary)]">
            <ReceiptText aria-hidden="true" size={16} />
            Order Details
          </p>
          <h1 className="mt-4 text-3xl font-extrabold tracking-normal md:text-5xl">
            {order?.orderNumber ?? "Order"}
          </h1>
          {order ? (
            <p className="mt-3 max-w-2xl text-base leading-7 text-[var(--text-secondary)]">
              {order.restaurantName} - {order.status.replaceAll("_", " ")}
            </p>
          ) : null}
        </div>
      </section>

      <section className="mx-auto grid max-w-7xl gap-6 px-4 py-8 sm:px-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:px-8">
        {loadState === "loading" ? <LoadingPanel label="Loading order" /> : null}
        {loadState === "error" && error ? <EmptyState title="Order unavailable" message={error} icon={ClipboardList} /> : null}
        {loadState === "ready" && order ? (
          <>
            <div className="grid gap-6">
              <section className="rounded-chopdrop border border-[var(--gray-border)] bg-white p-5 shadow-sm">
                <h2 className="text-xl font-extrabold tracking-normal">Items</h2>
                <div className="mt-5 grid gap-3">
                  {order.items.map((item) => (
                    <div key={item.id} className="grid grid-cols-[1fr_auto] gap-3 border-b border-[var(--gray-border)] pb-3 text-sm">
                      <div>
                        <p className="font-extrabold text-[var(--dark)]">{item.itemName}</p>
                        <p className="mt-1 font-semibold text-[var(--text-secondary)]">
                          {item.quantity} x {formatXaf(item.unitPriceXaf)}
                        </p>
                      </div>
                      <p className="font-extrabold text-[var(--green-primary)]">{formatXaf(item.lineTotalXaf)}</p>
                    </div>
                  ))}
                </div>
              </section>

              <section className="rounded-chopdrop border border-[var(--gray-border)] bg-white p-5 shadow-sm">
                <h2 className="text-xl font-extrabold tracking-normal">Status history</h2>
                <div className="mt-5 grid gap-3">
                  {order.statusHistory.map((item) => (
                    <div key={item.id} className="rounded-chopdrop bg-[var(--gray-light)] p-4">
                      <p className="text-sm font-extrabold text-[var(--dark)]">{item.toStatus.replaceAll("_", " ")}</p>
                      {item.note ? <p className="mt-1 text-sm font-semibold text-[var(--text-secondary)]">{item.note}</p> : null}
                    </div>
                  ))}
                </div>
              </section>
            </div>

            <aside className="h-fit rounded-chopdrop border border-[var(--gray-border)] bg-white p-5 shadow-sm">
              <h2 className="text-xl font-extrabold tracking-normal">Receipt</h2>
              <div className="mt-5 grid gap-3 text-sm">
                <SummaryRow label="Subtotal" value={formatXaf(order.subtotalXaf)} />
                <SummaryRow label="Delivery fee" value={formatXaf(order.deliveryFeeXaf)} />
                <SummaryRow label="Payment" value="Cash on Delivery" />
                <SummaryRow label="Total" value={formatXaf(order.totalXaf)} strong />
              </div>
              {order.fulfillmentType === "DELIVERY" ? (
                <div className="mt-6 rounded-chopdrop bg-[var(--gray-light)] p-4">
                  <p className="flex items-center gap-2 text-sm font-extrabold text-[var(--dark)]">
                    <MapPin aria-hidden="true" size={16} />
                    Delivery
                  </p>
                  <p className="mt-2 text-sm font-semibold leading-6 text-[var(--text-secondary)]">
                    {order.deliveryArea}, {order.deliveryCity}
                    <br />
                    {order.deliveryStreetAddress}
                    <br />
                    {order.deliveryPhone}
                  </p>
                </div>
              ) : null}
            </aside>
          </>
        ) : null}
      </section>
    </PublicPageLayout>
  );
}

function SummaryRow({ label, strong = false, value }: { label: string; strong?: boolean; value: string }): ReactElement {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-[var(--gray-border)] pb-3">
      <span className="font-bold text-[var(--text-secondary)]">{label}</span>
      <span className={strong ? "text-right text-lg font-extrabold text-[var(--green-primary)]" : "text-right font-extrabold text-[var(--dark)]"}>
        {value}
      </span>
    </div>
  );
}
