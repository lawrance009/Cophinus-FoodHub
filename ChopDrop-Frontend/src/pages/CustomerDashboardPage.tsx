import type { ReactElement } from "react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { AccountLayout } from "../components/account/AccountLayout";
import { OrderRow } from "../components/account/OrderRow";
import { Reveal } from "../components/motion/primitives";
import { ButtonLink } from "../components/ui/Button";
import { Skeleton } from "../components/ui/primitives";
import { getCustomerDashboard } from "../lib/api/customer";
import { getApiErrorMessage } from "../lib/api/errors";
import { useAuth } from "../lib/auth/AuthContext";
import { customerRoutes, publicRoutes } from "../routes/routes";
import type { CustomerDashboard } from "../types/customer";

export function CustomerDashboardPage(): ReactElement {
  const { accessToken } = useAuth();
  const [dashboard, setDashboard] = useState<CustomerDashboard | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!accessToken) return;
    let active = true;
    getCustomerDashboard(accessToken)
      .then((result) => active && setDashboard(result))
      .catch((loadError: unknown) => active && setError(getApiErrorMessage(loadError)));
    return () => {
      active = false;
    };
  }, [accessToken]);

  const firstName = dashboard?.profile?.firstName;

  return (
    <AccountLayout title={firstName ? `Hello, ${firstName}.` : "Your account"}>
      {error ? (
        <p className="text-tomato-600">{error}</p>
      ) : !dashboard ? (
        <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
          <Skeleton className="h-72 rounded-card" />
          <Skeleton className="h-72 rounded-card" />
        </div>
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[1.4fr_1fr]">
          <Reveal as="section" className="rounded-card bg-white p-6 shadow-lift">
            <div className="flex items-baseline justify-between gap-4">
              <h2 className="text-2xl font-bold text-ink-900">Recent orders</h2>
              {dashboard.recentOrders.length > 0 ? (
                <Link to={customerRoutes.orders} className="text-sm font-semibold text-forest-800 hover:underline">
                  See all
                </Link>
              ) : null}
            </div>
            {dashboard.activeOrderCount > 0 ? (
              <p className="mt-2 text-ink-600">
                {dashboard.activeOrderCount === 1 ? "One order is" : `${dashboard.activeOrderCount} orders are`} on the go right now.
              </p>
            ) : null}
            {dashboard.recentOrders.length > 0 ? (
              <ul className="mt-4 divide-y divide-line">
                {dashboard.recentOrders.map((order) => (
                  <OrderRow key={order.id} order={order} />
                ))}
              </ul>
            ) : (
              <div className="mt-6">
                <p className="text-ink-600">You haven't ordered yet. The kitchens near you are waiting.</p>
                <ButtonLink to={publicRoutes.restaurants} className="mt-4">
                  Find food near me
                </ButtonLink>
              </div>
            )}
          </Reveal>

          <div className="grid gap-6">
            <Reveal as="section" delay={0.06} className="rounded-card bg-forest-900 p-6 text-leaf-50 shadow-lift">
              <h2 className="text-xl font-bold">Delivering to</h2>
              {dashboard.defaultAddress ? (
                <>
                  <p className="mt-3 font-display text-2xl font-bold">{dashboard.defaultAddress.label}</p>
                  <p className="mt-1 text-leaf-50/80">
                    {dashboard.defaultAddress.streetAddress}, {dashboard.defaultAddress.area}, {dashboard.defaultAddress.city}
                  </p>
                </>
              ) : (
                <p className="mt-3 text-leaf-50/80">No address yet. Add one so riders know where to go.</p>
              )}
              <Link to={customerRoutes.addresses} className="mt-4 inline-block font-semibold text-pepper-400 hover:underline">
                {dashboard.addressCount > 0 ? `Manage ${dashboard.addressCount} saved ${dashboard.addressCount === 1 ? "address" : "addresses"}` : "Add an address"}
              </Link>
            </Reveal>

            <Reveal as="section" delay={0.12} className="rounded-card bg-white p-6 shadow-lift">
              <h2 className="text-xl font-bold text-ink-900">Your details</h2>
              {dashboard.profile ? (
                <p className="mt-3 text-ink-600">
                  {dashboard.profile.fullName}
                  <br />
                  {dashboard.profile.phone}
                </p>
              ) : (
                <p className="mt-3 text-ink-600">Add your name and phone so kitchens can reach you.</p>
              )}
              <Link to={customerRoutes.profile} className="mt-4 inline-block font-semibold text-forest-800 hover:underline">
                {dashboard.profile ? "Edit details" : "Add details"}
              </Link>
            </Reveal>
          </div>
        </div>
      )}
    </AccountLayout>
  );
}
