import type { ReactElement } from "react";
import { useEffect, useMemo, useState } from "react";

import { AccountLayout } from "../components/account/AccountLayout";
import { OrderRow } from "../components/account/OrderRow";
import { Reveal } from "../components/motion/primitives";
import { ButtonLink } from "../components/ui/Button";
import { Skeleton } from "../components/ui/primitives";
import { getApiErrorMessage } from "../lib/api/errors";
import { listOrders } from "../lib/api/orders";
import { useAuth } from "../lib/auth/AuthContext";
import { isOrderActive } from "../lib/orderStatus";
import { publicRoutes } from "../routes/routes";
import type { CustomerOrderSummary } from "../types/order";

export function OrdersPage(): ReactElement {
  const { accessToken } = useAuth();
  const [orders, setOrders] = useState<CustomerOrderSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!accessToken) return;
    let active = true;
    listOrders(accessToken)
      .then((result) => active && setOrders(result))
      .catch((loadError: unknown) => active && setError(getApiErrorMessage(loadError)));
    return () => {
      active = false;
    };
  }, [accessToken]);

  const [onTheGo, past] = useMemo(() => {
    const list = orders ?? [];
    return [list.filter((order) => isOrderActive(order.status)), list.filter((order) => !isOrderActive(order.status))];
  }, [orders]);

  return (
    <AccountLayout title="Your orders">
      {error ? (
        <p className="text-tomato-600">{error}</p>
      ) : orders === null ? (
        <Skeleton className="h-80 rounded-card" />
      ) : orders.length === 0 ? (
        <div className="rounded-card bg-white p-8 shadow-lift">
          <p className="text-lg text-ink-600">No orders yet. Your first one is a few taps away.</p>
          <ButtonLink to={publicRoutes.restaurants} className="mt-5">
            Find food near me
          </ButtonLink>
        </div>
      ) : (
        <div className="grid gap-8">
          {onTheGo.length > 0 ? (
            <Reveal as="section" className="rounded-card bg-white p-6 shadow-lift">
              <h2 className="text-2xl font-bold text-ink-900">On the go</h2>
              <ul className="mt-2 divide-y divide-line">
                {onTheGo.map((order) => (
                  <OrderRow key={order.id} order={order} />
                ))}
              </ul>
            </Reveal>
          ) : null}
          {past.length > 0 ? (
            <Reveal as="section" delay={0.06} className="rounded-card bg-white p-6 shadow-lift">
              <h2 className="text-2xl font-bold text-ink-900">Earlier</h2>
              <ul className="mt-2 divide-y divide-line">
                {past.map((order) => (
                  <OrderRow key={order.id} order={order} />
                ))}
              </ul>
            </Reveal>
          ) : null}
        </div>
      )}
    </AccountLayout>
  );
}
