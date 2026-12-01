/**
 * One order, printed as the kitchen ticket it really is: paper with torn
 * edges on the dark room, the dishes and totals, who ordered and where to,
 * then every status change stamped with its time.
 */
import type { ReactElement } from "react";
import { useEffect, useState } from "react";
import { Loader2, X } from "lucide-react";
import { Link } from "react-router-dom";

import { getApiErrorMessage } from "../../lib/api/errors";
import { doualaDate, doualaTime, getOrder, type AdminOrderDetail } from "../../lib/api/admin";
import { formatXaf } from "../../lib/format";
import { adminRoutes } from "../../routes/routes";
import { groupOf, groupStyle, statusLabel } from "./status";

const paymentWords: Record<string, string> = {
  CASH_ON_DELIVERY: "Cash on delivery",
  PENDING_COLLECTION: "not collected yet",
  COLLECTED: "collected",
  NOT_COLLECTED: "not collected",
};

const roleWords: Record<string, string> = {
  CUSTOMER: "customer",
  VENDOR: "kitchen",
  ADMIN: "admin",
  SUPER_ADMIN: "admin",
};

export function KitchenTicket({ token, orderId, onClose }: { token: string; orderId: string; onClose: () => void }): ReactElement {
  const [order, setOrder] = useState<AdminOrderDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    setOrder(null);
    setError(null);
    getOrder(token, orderId)
      .then((value) => live && setOrder(value))
      .catch((reason: unknown) => live && setError(getApiErrorMessage(reason)));
    return () => {
      live = false;
    };
  }, [token, orderId]);

  return (
    <article className="kitchen-ticket px-6 pb-10 pt-9 sm:px-8" aria-label="Order ticket">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="tnum font-display text-[1.9rem] font-extrabold leading-none tracking-[-0.02em] [font-stretch:78%]">
            {order?.orderNumber ?? " "}
          </p>
          {order ? (
            <p className="mt-1 text-sm text-ink-600">
              {doualaDate(order.placedAt, "long")}, {doualaTime(order.placedAt)}
            </p>
          ) : null}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="-mr-2 flex h-9 w-9 items-center justify-center rounded-full text-ink-600 transition hover:bg-ink-900/10 hover:text-ink-900"
          aria-label="Close ticket"
        >
          <X size={18} aria-hidden="true" />
        </button>
      </div>

      {error ? <p className="mt-6 text-tomato-600">{error}</p> : null}
      {!order && !error ? (
        <div className="flex justify-center py-16 text-ink-400">
          <Loader2 className="animate-spin" aria-label="Loading order" />
        </div>
      ) : null}

      {order ? (
        <>
          <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-forest-950 px-3 py-1 text-sm font-semibold text-leaf-50">
            <span className="h-2 w-2 rounded-full" style={{ background: groupStyle[groupOf[order.status]].color }} aria-hidden="true" />
            {statusLabel[order.status]}
          </p>
          {order.rejectionReason ? <p className="mt-3 text-sm text-tomato-600">Kitchen's reason: {order.rejectionReason}</p> : null}

          <div className="ticket-rule mt-5" />
          <p className="mt-4 font-display text-lg font-bold [font-stretch:85%]">{order.restaurant.name}</p>
          <ul className="mt-2 grid gap-1.5">
            {order.items.map((item, index) => (
              <li key={`${item.name}-${index}`} className="tnum flex gap-3 text-[0.95rem]">
                <span className="w-7 shrink-0 font-bold">{item.quantity}×</span>
                <span className="flex-1">{item.name}</span>
                <span>{formatXaf(item.lineTotalXaf)}</span>
              </li>
            ))}
          </ul>
          <dl className="tnum mt-4 grid gap-1 text-sm text-ink-600">
            <div className="flex justify-between">
              <dt>Food</dt>
              <dd>{formatXaf(order.subtotalXaf)}</dd>
            </div>
            {order.fulfillmentType === "DELIVERY" ? (
              <div className="flex justify-between">
                <dt>Delivery</dt>
                <dd>{formatXaf(order.deliveryFeeXaf)}</dd>
              </div>
            ) : null}
            <div className="mt-1 flex justify-between text-lg font-extrabold text-ink-900">
              <dt>Total</dt>
              <dd>{formatXaf(order.totalXaf)}</dd>
            </div>
          </dl>
          {order.paymentMethod ? (
            <p className="mt-1 text-sm text-ink-600">
              {paymentWords[order.paymentMethod] ?? order.paymentMethod}
              {order.paymentStatus ? `, ${paymentWords[order.paymentStatus] ?? order.paymentStatus.toLowerCase()}` : ""}
            </p>
          ) : null}

          <div className="ticket-rule mt-5" />
          <div className="mt-4 text-[0.95rem]">
            <p className="font-semibold">{order.customer.name}</p>
            <p className="text-ink-600">
              <Link to={`${adminRoutes.customers}?q=${encodeURIComponent(order.customer.email)}`} className="underline decoration-ink-400 underline-offset-2 hover:text-ink-900">
                {order.customer.email}
              </Link>
              {order.customer.phone ? `, ${order.customer.phone}` : ""}
            </p>
            <p className="mt-2 text-ink-600">
              {order.delivery
                ? [order.delivery.street, order.delivery.area, order.delivery.city].filter(Boolean).join(", ") +
                  (order.delivery.landmark ? ` (${order.delivery.landmark})` : "")
                : "Collecting from the kitchen"}
            </p>
          </div>

          <div className="ticket-rule mt-5" />
          <ol className="mt-4 grid gap-2.5" aria-label="What happened">
            {order.history.map((entry, index) => (
              <li key={`${entry.at}-${index}`} className="tnum grid grid-cols-[3.25rem_1fr] gap-3 text-sm">
                <span className="font-bold">{doualaTime(entry.at)}</span>
                <span>
                  {statusLabel[entry.to]}
                  {entry.byRole && index > 0 ? <span className="text-ink-600">, by the {roleWords[entry.byRole] ?? entry.byRole.toLowerCase()}</span> : null}
                  {entry.note ? <span className="block text-ink-600">{entry.note}</span> : null}
                </span>
              </li>
            ))}
          </ol>
          <p className="mt-6 text-center text-xs text-ink-400">Times are Cameroon time.</p>
        </>
      ) : null}
    </article>
  );
}
