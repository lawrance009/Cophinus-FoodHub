import type { ReactElement } from "react";
import { useEffect, useState } from "react";
import type { LucideIcon } from "lucide-react";
import { ArrowRight, ClipboardList, MapPin, ShoppingBag, UserRound } from "lucide-react";
import { Link } from "react-router-dom";

import { EmptyState } from "../components/common/EmptyState";
import { LoadingPanel } from "../components/common/LoadingPanel";
import { PublicPageLayout } from "../components/layout/PublicPageLayout";
import { getCustomerDashboard } from "../lib/api/customer";
import { getApiErrorMessage } from "../lib/api/errors";
import { useAuth } from "../lib/auth/AuthContext";
import { formatXaf } from "../lib/format";
import { customerRoutes, publicRoutes } from "../routes/routes";
import type { CustomerDashboard } from "../types/customer";

type DashboardLoadState = "idle" | "loading" | "ready" | "error";

export function CustomerDashboardPage(): ReactElement {
  const { accessToken, status, user } = useAuth();
  const [dashboard, setDashboard] = useState<CustomerDashboard | null>(null);
  const [loadState, setLoadState] = useState<DashboardLoadState>("idle");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!accessToken || user?.role !== "CUSTOMER") {
      return undefined;
    }

    const token: string = accessToken;
    let isMounted = true;

    async function loadDashboard(): Promise<void> {
      setLoadState("loading");
      setError(null);

      try {
        const result = await getCustomerDashboard(token);

        if (isMounted) {
          setDashboard(result);
          setLoadState("ready");
        }
      } catch (loadError) {
        if (isMounted) {
          setError(getApiErrorMessage(loadError));
          setLoadState("error");
        }
      }
    }

    void loadDashboard();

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
          <EmptyState title="Sign in to view your account" message="Login or create a customer account first." icon={UserRound} />
          <Link
            to={`${publicRoutes.auth}?redirectTo=${encodeURIComponent(customerRoutes.dashboard)}`}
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
          <EmptyState title="Customer account required" message="This dashboard is reserved for customer accounts." icon={UserRound} />
        </section>
      </PublicPageLayout>
    );
  }

  return (
    <PublicPageLayout mainClassName="bg-[var(--gray-light)]">
      <section className="bg-white">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <p className="inline-flex items-center gap-2 rounded-chopdrop bg-[var(--green-light)] px-3 py-2 text-sm font-extrabold text-[var(--green-primary)]">
            <UserRound aria-hidden="true" size={16} />
            Customer Account
          </p>
          <h1 className="mt-4 text-3xl font-extrabold tracking-normal md:text-5xl">
            {dashboard?.profile ? `Welcome, ${dashboard.profile.fullName}` : "Complete your customer profile"}
          </h1>
          <p className="mt-3 max-w-2xl text-base leading-7 text-[var(--text-secondary)]">
            Manage your ChopDrop ordering profile, delivery addresses, and order history.
          </p>
        </div>
      </section>

      <section className="mx-auto grid max-w-7xl gap-6 px-4 py-8 sm:px-6 lg:px-8">
        {loadState === "loading" ? <LoadingPanel label="Loading dashboard" /> : null}
        {loadState === "error" && error ? <EmptyState title="Account data unavailable" message={error} /> : null}

        {loadState === "ready" && dashboard ? (
          <>
            <div className="grid gap-4 md:grid-cols-3">
              <DashboardStat
                icon={UserRound}
                label="Profile"
                value={dashboard.profile ? "Complete" : "Required"}
                actionLabel={dashboard.profile ? "Edit Profile" : "Complete Profile"}
                actionHref={customerRoutes.profile}
              />
              <DashboardStat
                icon={MapPin}
                label="Addresses"
                value={dashboard.addressCount.toString()}
                actionLabel="Manage Addresses"
                actionHref={customerRoutes.addresses}
              />
              <DashboardStat
                icon={ShoppingBag}
                label="Active Orders"
                value={dashboard.activeOrderCount.toString()}
                actionLabel="View Orders"
                actionHref={customerRoutes.orders}
              />
            </div>

            <div className="grid gap-6 lg:grid-cols-[0.85fr_1.15fr]">
              <section className="rounded-chopdrop border border-[var(--gray-border)] bg-white p-5 shadow-sm">
                <h2 className="text-xl font-extrabold tracking-normal">Default delivery address</h2>
                {dashboard.defaultAddress ? (
                  <div className="mt-5 rounded-chopdrop bg-[var(--gray-light)] p-4">
                    <p className="text-lg font-extrabold tracking-normal">{dashboard.defaultAddress.label}</p>
                    <p className="mt-2 text-sm font-bold text-[var(--text-secondary)]">
                      {dashboard.defaultAddress.area}, {dashboard.defaultAddress.city}
                    </p>
                    <p className="mt-3 text-sm leading-6 text-[var(--dark)]">{dashboard.defaultAddress.streetAddress}</p>
                    <p className="mt-2 text-sm font-bold text-[var(--text-secondary)]">{dashboard.defaultAddress.phone}</p>
                  </div>
                ) : (
                  <EmptyState title="No default address" message="Add a delivery address before checkout." icon={MapPin} />
                )}
              </section>

              <section className="rounded-chopdrop border border-[var(--gray-border)] bg-white p-5 shadow-sm">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <h2 className="text-xl font-extrabold tracking-normal">Recent orders</h2>
                  <span className="inline-flex items-center gap-2 text-sm font-extrabold text-[var(--green-primary)]">
                    <ClipboardList aria-hidden="true" size={17} />
                    {dashboard.recentOrders.length} shown
                  </span>
                </div>
                {dashboard.recentOrders.length > 0 ? (
                  <div className="mt-5 grid gap-3">
                    {dashboard.recentOrders.map((order) => (
                      <article key={order.id} className="grid gap-3 rounded-chopdrop border border-[var(--gray-border)] p-4 sm:grid-cols-[1fr_auto]">
                        <div>
                          <h3 className="text-base font-extrabold tracking-normal">{order.orderNumber}</h3>
                          <p className="mt-1 text-sm font-semibold text-[var(--text-secondary)]">{order.restaurantName}</p>
                          <Link
                            to={customerRoutes.orderDetail.replace(":id", order.id)}
                            className="mt-2 inline-flex text-sm font-extrabold text-[var(--green-primary)]"
                          >
                            View details
                          </Link>
                        </div>
                        <div className="text-left sm:text-right">
                          <p className="text-sm font-extrabold text-[var(--green-primary)]">{formatXaf(order.totalXaf)}</p>
                          <p className="mt-1 text-xs font-bold text-[var(--text-secondary)]">{order.status}</p>
                        </div>
                      </article>
                    ))}
                  </div>
                ) : (
                  <EmptyState title="No orders yet" message="Your placed orders will appear here." icon={ClipboardList} />
                )}
              </section>
            </div>
          </>
        ) : null}
      </section>
    </PublicPageLayout>
  );
}

function DashboardStat({
  actionHref,
  actionLabel,
  icon: Icon,
  label,
  value
}: {
  actionHref?: string;
  actionLabel?: string;
  icon: LucideIcon;
  label: string;
  value: string;
}): ReactElement {
  return (
    <article className="rounded-chopdrop border border-[var(--gray-border)] bg-white p-5 shadow-sm">
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--green-light)] text-[var(--green-primary)]">
          <Icon aria-hidden="true" size={20} />
        </span>
        <span>
          <span className="block text-sm font-bold text-[var(--text-secondary)]">{label}</span>
          <span className="mt-1 block text-2xl font-extrabold tracking-normal text-[var(--dark)]">{value}</span>
        </span>
      </div>
      {actionHref && actionLabel ? (
        <Link
          to={actionHref}
          className="mt-5 inline-flex h-10 items-center justify-center gap-2 rounded-chopdrop border border-[var(--gray-border)] px-4 text-sm font-extrabold text-[var(--dark)]"
        >
          {actionLabel}
          <ArrowRight aria-hidden="true" size={16} />
        </Link>
      ) : null}
    </article>
  );
}
