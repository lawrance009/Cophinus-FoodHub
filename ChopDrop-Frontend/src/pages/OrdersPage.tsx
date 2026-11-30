import type { ReactElement } from "react";
import { useEffect, useState } from "react";
import { ArrowRight, ClipboardList, ShoppingBag, UserRound } from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";

import { EmptyState } from "../components/common/EmptyState";
import { LoadingPanel } from "../components/common/LoadingPanel";
import { PublicPageLayout } from "../components/layout/PublicPageLayout";
import { getApiErrorMessage } from "../lib/api/errors";
import { listOrders } from "../lib/api/orders";
import { useAuth } from "../lib/auth/AuthContext";
import { formatXaf } from "../lib/format";
import { customerRoutes, publicRoutes } from "../routes/routes";
import type { CustomerOrderSummary } from "../types/order";

type OrdersLoadState = "idle" | "loading" | "ready" | "error";

export function OrdersPage(): ReactElement {
  const { accessToken, status, user } = useAuth();
  const [orders, setOrders] = useState<CustomerOrderSummary[]>([]);
  const [loadState, setLoadState] = useState<OrdersLoadState>("idle");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!accessToken || user?.role !== "CUSTOMER") {
      return undefined;
    }

    const token: string = accessToken;
    let isMounted = true;

    async function loadOrders(): Promise<void> {
      setLoadState("loading");
      setError(null);

      try {
        const result = await listOrders(token);

        if (isMounted) {
          setOrders(result);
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

    void loadOrders();

    return () => {
      isMounted = false;
    };
  }, [accessToken, user?.role]);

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
          <EmptyState title="Login required" message="Login or create a customer account to view orders." icon={UserRound} />
          <Link
            to={`${publicRoutes.auth}?redirectTo=${encodeURIComponent(customerRoutes.orders)}`}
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
          <EmptyState title="Customer account required" message="Order history is reserved for customer accounts." icon={UserRound} />
        </section>
      </PublicPageLayout>
    );
  }

  return (
    <PublicPageLayout mainClassName="bg-[var(--gray-light)]">
      <section className="bg-white">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <p className="inline-flex items-center gap-2 rounded-chopdrop bg-[var(--green-light)] px-3 py-2 text-sm font-extrabold text-[var(--green-primary)]">
            <ClipboardList aria-hidden="true" size={16} />
            Customer Orders
          </p>
          <h1 className="mt-4 text-3xl font-extrabold tracking-normal md:text-5xl">Order history</h1>
          <p className="mt-3 max-w-2xl text-base leading-7 text-[var(--text-secondary)]">
            Track active orders and review previous ChopDrop meals tied to your customer account.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {loadState === "loading" ? <LoadingPanel label="Loading orders" /> : null}
        {loadState === "error" && error ? <EmptyState title="Orders unavailable" message={error} icon={ClipboardList} /> : null}
        {loadState === "ready" && orders.length === 0 ? (
          <EmptyState title="No orders yet" message="Discover restaurants and place your first ChopDrop order." icon={ShoppingBag} />
        ) : null}
        {loadState === "ready" && orders.length > 0 ? (
          <div className="grid gap-4">
            {orders.map((order) => (
              <article key={order.id} className="grid gap-4 rounded-chopdrop border border-[var(--gray-border)] bg-white p-5 shadow-sm md:grid-cols-[1fr_auto] md:items-center">
                <div>
                  <h2 className="text-lg font-extrabold tracking-normal">{order.orderNumber}</h2>
                  <p className="mt-1 text-sm font-semibold text-[var(--text-secondary)]">{order.restaurantName}</p>
                  <p className="mt-2 text-xs font-extrabold uppercase tracking-normal text-[var(--green-primary)]">
                    {order.status.replaceAll("_", " ")} - {order.fulfillmentType}
                  </p>
                </div>
                <div className="flex flex-col gap-3 md:items-end">
                  <span className="text-lg font-extrabold text-[var(--green-primary)]">{formatXaf(order.totalXaf)}</span>
                  <Link
                    to={customerRoutes.orderDetail.replace(":id", order.id)}
                    className="inline-flex h-10 items-center justify-center gap-2 rounded-chopdrop border border-[var(--gray-border)] px-4 text-sm font-extrabold text-[var(--dark)]"
                  >
                    View Details
                    <ArrowRight aria-hidden="true" size={16} />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        ) : null}
      </section>
    </PublicPageLayout>
  );
}
