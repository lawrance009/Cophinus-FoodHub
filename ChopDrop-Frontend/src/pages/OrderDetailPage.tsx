import type { ReactElement } from "react";
import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, Banknote, ClipboardList, MapPin } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { toast } from "sonner";

import { EmptyState } from "../components/common/EmptyState";
import { PublicPageLayout } from "../components/layout/PublicPageLayout";
import { easeOutExpo } from "../components/motion/primitives";
import { isOrderStopped, SimulatedRouteMap, StatusTimeline } from "../components/orders/OrderTracker";
import { Button } from "../components/ui/Button";
import { Skeleton } from "../components/ui/primitives";
import { getApiErrorMessage } from "../lib/api/errors";
import { cancelOrder, getOrder } from "../lib/api/orders";
import { useAuth } from "../lib/auth/AuthContext";
import { formatXaf, formatLandmark } from "../lib/format";
import { customerRoutes } from "../routes/routes";
import { customerStatusText } from "../lib/orderStatus";
import type { CustomerOrderDetail } from "../types/order";

const REFRESH_MS = 20_000;
const finishedStatuses = new Set(["COMPLETED", "CANCELLED", "REJECTED", "DELIVERED", "PICKED_UP"]);

export function OrderDetailPage(): ReactElement {
  const { id } = useParams();
  const { accessToken } = useAuth();
  const [order, setOrder] = useState<CustomerOrderDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!accessToken || !id) return;
    try {
      setOrder(await getOrder(accessToken, id));
      setError(null);
    } catch (loadError) {
      setError(getApiErrorMessage(loadError));
    }
  }, [accessToken, id]);

  useEffect(() => {
    void load();
  }, [load]);

  // Poll while the order is still moving so kitchen updates appear on their own.
  // Paused when the tab is hidden to save the customer's mobile data.
  useEffect(() => {
    if (!order || finishedStatuses.has(order.status)) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [order, load]);

  return (
    <PublicPageLayout>
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <Link to={customerRoutes.orders} className="inline-flex items-center gap-2 text-sm font-semibold text-forest-800 hover:underline">
          <ArrowLeft size={16} aria-hidden="true" />
          Your orders
        </Link>

        {error && !order ? (
          <div className="mt-10">
            <EmptyState title="We couldn't open this order" message={error} icon={ClipboardList} />
          </div>
        ) : !order ? (
          <div className="mt-8 grid gap-6 lg:grid-cols-[1.3fr_1fr]">
            <Skeleton className="aspect-[16/10] rounded-card" />
            <Skeleton className="h-96 rounded-card" />
          </div>
        ) : (
          <OrderScene order={order} onChange={setOrder} accessToken={accessToken!} />
        )}
      </div>
    </PublicPageLayout>
  );
}

function OrderScene({
  order,
  onChange,
  accessToken,
}: {
  order: CustomerOrderDetail;
  onChange: (order: CustomerOrderDetail) => void;
  accessToken: string;
}): ReactElement {
  const stopped = isOrderStopped(order);

  return (
    <>
      <header className="mt-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <motion.h1
            className="text-display-lg font-extrabold text-forest-900"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: easeOutExpo }}
          >
            {customerStatusText(order.status)}
          </motion.h1>
          <p className="mt-2 text-ink-600">
            Order {order.orderNumber} from <span className="font-semibold text-ink-900">{order.restaurantName}</span>, placed{" "}
            {new Date(order.placedAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}
          </p>
        </div>
        {order.status === "PLACED" ? <CancelControl order={order} onCancelled={onChange} accessToken={accessToken} /> : null}
      </header>

      <div className="mt-8 grid items-start gap-6 lg:grid-cols-[1.3fr_1fr]">
        <div className="grid gap-6">
          <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.7, ease: easeOutExpo }}>
            <SimulatedRouteMap order={order} />
          </motion.div>
          <section className="rounded-card bg-white p-6 shadow-lift">
            <h2 className="text-2xl font-bold text-ink-900">What you ordered</h2>
            <ul className="mt-4 divide-y divide-line">
              {order.items.map((item) => (
                <li key={item.id} className="flex justify-between gap-4 py-3">
                  <span>
                    <span className="font-semibold text-ink-900">{item.quantity}×</span> {item.itemName}
                  </span>
                  <span className="tabular-nums text-ink-600">{formatXaf(item.lineTotalXaf)}</span>
                </li>
              ))}
            </ul>
            <dl className="mt-4 grid gap-2 border-t-2 border-dashed border-line pt-4 text-ink-600">
              <Row label="Food" value={formatXaf(order.subtotalXaf)} />
              {order.fulfillmentType === "DELIVERY" ? <Row label="Delivery" value={formatXaf(order.deliveryFeeXaf)} /> : null}
              <div className="flex justify-between pt-2 text-ink-900">
                <dt className="font-semibold">{stopped ? "Total (not charged)" : "Pay in cash"}</dt>
                <dd className={`font-display text-2xl font-bold ${stopped ? "text-ink-400 line-through" : ""}`}>{formatXaf(order.totalXaf)}</dd>
              </div>
            </dl>
          </section>
        </div>

        <aside className="grid gap-6 lg:sticky lg:top-24">
          <section className="rounded-card bg-white p-6 shadow-lift">
            <h2 className="mb-5 text-2xl font-bold text-ink-900">Progress</h2>
            <StatusTimeline order={order} />
          </section>
          <section className="rounded-card bg-white p-6 shadow-lift">
            {order.fulfillmentType === "DELIVERY" ? (
              <p className="flex gap-3 text-ink-600">
                <MapPin className="mt-0.5 shrink-0 text-basket-500" size={18} aria-hidden="true" />
                <span>
                  <span className="block font-semibold text-ink-900">
                    {stopped ? "Was going to" : "Delivering to"} {order.deliveryName}
                  </span>
                  {order.deliveryStreetAddress}, {order.deliveryArea}, {order.deliveryCity}
                  {order.deliveryLandmark ? ` (${formatLandmark(order.deliveryLandmark)})` : ""}
                </span>
              </p>
            ) : (
              <p className="flex gap-3 text-ink-600">
                <MapPin className="mt-0.5 shrink-0 text-basket-500" size={18} aria-hidden="true" />
                <span>
                  <span className="block font-semibold text-ink-900">Pickup at {order.restaurantName}</span>
                  {stopped ? "No need to go: this order won't be prepared." : `We'll show "Ready to collect" here when it's time to go.`}
                </span>
              </p>
            )}
            {stopped ? null : (
              <p className="mt-4 flex gap-3 text-ink-600">
                <Banknote className="mt-0.5 shrink-0 text-basket-500" size={18} aria-hidden="true" />
                Cash on {order.fulfillmentType === "DELIVERY" ? "delivery" : "pickup"}. Exact change helps.
              </p>
            )}
          </section>
        </aside>
      </div>
    </>
  );
}

/** Two-step cancel: the first tap asks, the second confirms. No modal needed. */
function CancelControl({
  order,
  onCancelled,
  accessToken,
}: {
  order: CustomerOrderDetail;
  onCancelled: (order: CustomerOrderDetail) => void;
  accessToken: string;
}): ReactElement {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  async function confirm(): Promise<void> {
    setBusy(true);
    try {
      onCancelled(await cancelOrder(accessToken, order.id));
      toast.success("Order cancelled", { description: "The restaurant has been told. Nothing to pay." });
    } catch (error) {
      toast.error(getApiErrorMessage(error));
      setConfirming(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AnimatePresence mode="wait" initial={false}>
      {confirming ? (
        <motion.div
          key="confirm"
          className="flex items-center gap-2"
          initial={{ opacity: 0, x: 16 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: 16 }}
        >
          <span className="text-sm text-ink-600">Cancel this order?</span>
          <Button variant="ghost" size="sm" onClick={() => setConfirming(false)} disabled={busy}>
            Keep it
          </Button>
          <Button size="sm" className="!bg-tomato-600 hover:!bg-tomato-600/90" onClick={() => void confirm()} disabled={busy}>
            {busy ? "Cancelling…" : "Yes, cancel"}
          </Button>
        </motion.div>
      ) : (
        <motion.div key="ask" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <Button variant="outline" size="sm" onClick={() => setConfirming(true)}>
            Cancel order
          </Button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Row({ label, value }: { label: string; value: string }): ReactElement {
  return (
    <div className="flex justify-between">
      <dt>{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
}
