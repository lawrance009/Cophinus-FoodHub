import type { FormEvent, ReactElement } from "react";
import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Loader2, Search } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";

import { AdminShell, useAdmin } from "../../components/admin/AdminShell";
import { KitchenTicket } from "../../components/admin/KitchenTicket";
import { allStatuses, groupOf, groupStyle, statusLabel } from "../../components/admin/status";
import { easeOutExpo } from "../../components/motion/primitives";
import { doualaDate, doualaTime, doualaToday, listOrders, type AdminOrder, type OrderStatus } from "../../lib/api/admin";
import { getApiErrorMessage } from "../../lib/api/errors";
import { formatXaf } from "../../lib/format";

export function AdminOrdersPage(): ReactElement {
  return (
    <AdminShell title="Orders" intro="Every order on Cophinus, newest first. Open one to see its ticket: the dishes, the customer and each step it took.">
      <OrdersRoom />
    </AdminShell>
  );
}

export const fieldClass =
  "h-11 rounded-control border border-leaf-50/15 bg-leaf-50/[0.06] px-3.5 text-sm text-leaf-50 outline-none transition placeholder:text-leaf-50/40 focus:border-pepper-400/70 [color-scheme:dark]";

function OrdersRoom(): ReactElement {
  const { accessToken } = useAdmin();
  const [params, setParams] = useSearchParams();
  const [orders, setOrders] = useState<AdminOrder[] | null>(null);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [query, setQuery] = useState(params.get("q") ?? "");

  const status = (params.get("status") as OrderStatus | null) ?? undefined;
  const from = params.get("from") ?? undefined;
  const to = params.get("to") ?? undefined;
  const q = params.get("q") ?? undefined;
  const restaurantId = params.get("restaurantId") ?? undefined;
  const openId = params.get("open");

  const update = useCallback(
    (changes: Record<string, string | null>) => {
      setParams(
        (current) => {
          const next = new URLSearchParams(current);
          for (const [key, value] of Object.entries(changes)) {
            if (value) next.set(key, value);
            else next.delete(key);
          }
          return next;
        },
        { replace: true },
      );
    },
    [setParams],
  );

  useEffect(() => {
    if (!accessToken) return;
    let live = true;
    setOrders(null);
    listOrders(accessToken, { status, from, to, q, restaurantId, limit: 40 })
      .then((page) => {
        if (!live) return;
        setOrders(page.items);
        setNextCursor(page.nextCursor);
      })
      .catch((error: unknown) => toast.error(getApiErrorMessage(error)));
    return () => {
      live = false;
    };
  }, [accessToken, status, from, to, q, restaurantId]);

  async function loadMore(): Promise<void> {
    if (!nextCursor) return;
    setLoadingMore(true);
    try {
      const page = await listOrders(accessToken, { status, from, to, q, restaurantId, limit: 40, cursor: nextCursor });
      setOrders((current) => [...(current ?? []), ...page.items]);
      setNextCursor(page.nextCursor);
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    } finally {
      setLoadingMore(false);
    }
  }

  function search(event: FormEvent): void {
    event.preventDefault();
    update({ q: query.trim() || null });
  }

  const filtered = Boolean(status || from || to || q || restaurantId);

  return (
    <div className="grid items-start gap-8 xl:grid-cols-[minmax(0,1fr)_420px]">
      <section aria-label="Order list">
        <form onSubmit={search} className="flex flex-wrap items-end gap-3">
          <label className="grid gap-1 text-sm text-leaf-50/60">
            Find
            <span className="relative">
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-leaf-50/40" aria-hidden="true" />
              <input
                className={`${fieldClass} w-64 pl-9`}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Number, customer or kitchen"
              />
            </span>
          </label>
          <label className="grid gap-1 text-sm text-leaf-50/60">
            Stage
            <select className={fieldClass} value={status ?? ""} onChange={(event) => update({ status: event.target.value || null })}>
              <option value="">Any stage</option>
              {allStatuses.map((value) => (
                <option key={value} value={value}>
                  {statusLabel[value]}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-sm text-leaf-50/60">
            From
            <input type="date" className={fieldClass} value={from ?? ""} max={to ?? doualaToday()} onChange={(event) => update({ from: event.target.value || null })} />
          </label>
          <label className="grid gap-1 text-sm text-leaf-50/60">
            To
            <input type="date" className={fieldClass} value={to ?? ""} min={from} max={doualaToday()} onChange={(event) => update({ to: event.target.value || null })} />
          </label>
          <button type="submit" className="sr-only">
            Search
          </button>
          {filtered ? (
            <button
              type="button"
              className="h-11 px-2 text-sm font-semibold text-pepper-400 hover:underline"
              onClick={() => {
                setQuery("");
                setParams(openId ? { open: openId } : {}, { replace: true });
              }}
            >
              Clear filters
            </button>
          ) : null}
        </form>

        {orders === null ? (
          <div className="mt-16 flex justify-center text-leaf-50/50">
            <Loader2 className="animate-spin" aria-label="Loading orders" />
          </div>
        ) : orders.length === 0 ? (
          <p className="mt-12 max-w-md text-lg text-leaf-50/65">
            {filtered ? "No orders match these filters. Widen the dates or clear the filters." : "No orders yet. They appear here the moment a customer checks out."}
          </p>
        ) : (
          <>
            <ol className="mt-6 grid">
              {orders.map((order, index) => {
                const showDay = index === 0 || doualaDate(orders[index - 1].placedAt) !== doualaDate(order.placedAt);
                return (
                  <li key={order.id}>
                    {showDay ? (
                      <p className="mb-1 mt-6 font-display text-lg font-bold text-leaf-50/80 [font-stretch:85%] first:mt-0">{doualaDate(order.placedAt, "long")}</p>
                    ) : null}
                    <OrderLine order={order} selected={order.id === openId} onOpen={() => update({ open: order.id })} />
                  </li>
                );
              })}
            </ol>
            {nextCursor ? (
              <button
                type="button"
                onClick={() => void loadMore()}
                disabled={loadingMore}
                className="mt-6 flex items-center gap-2 rounded-full border border-leaf-50/20 px-5 py-2.5 text-sm font-semibold text-leaf-50/85 transition hover:bg-leaf-50/10"
              >
                {loadingMore ? <Loader2 size={15} className="animate-spin" aria-hidden="true" /> : null}
                Show older orders
              </button>
            ) : null}
          </>
        )}
      </section>

      <aside className="xl:sticky xl:top-24 xl:max-h-[calc(100vh-7rem)] xl:overflow-y-auto xl:[scrollbar-width:thin]" aria-label="Selected order">
        <AnimatePresence mode="wait">
          {openId ? (
            <motion.div
              key={openId}
              initial={{ opacity: 0, y: -24, rotate: -1.2 }}
              animate={{ opacity: 1, y: 0, rotate: 0 }}
              exit={{ opacity: 0, y: 16 }}
              transition={{ duration: 0.45, ease: easeOutExpo }}
            >
              <KitchenTicket token={accessToken} orderId={openId} onClose={() => update({ open: null })} />
            </motion.div>
          ) : (
            <motion.p key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="hidden rounded-card border border-dashed border-leaf-50/15 p-8 text-leaf-50/50 xl:block">
              Choose an order to print its ticket here.
            </motion.p>
          )}
        </AnimatePresence>
      </aside>
    </div>
  );
}

function OrderLine({ order, selected, onOpen }: { order: AdminOrder; selected: boolean; onOpen: () => void }): ReactElement {
  const group = groupOf[order.status];
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-current={selected ? "true" : undefined}
      className={`group grid w-full grid-cols-[3.5rem_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-0.5 border-b border-leaf-50/[0.08] py-3 pl-3 pr-2 text-left transition sm:grid-cols-[3.5rem_9rem_minmax(0,1fr)_10rem_7.5rem] ${
        selected ? "bg-leaf-50/[0.09] shadow-[inset_3px_0_0_var(--pepper-400)]" : "hover:bg-leaf-50/[0.05]"
      }`}
    >
      <span className="tnum font-display text-lg font-bold [font-stretch:80%]">{doualaTime(order.placedAt)}</span>
      <span className="tnum hidden text-sm text-leaf-50/60 sm:block">{order.orderNumber}</span>
      <span className="min-w-0">
        <span className="block truncate font-semibold">{order.restaurant.name}</span>
        <span className="block truncate text-sm text-leaf-50/55">
          {order.customer.name}
          {order.fulfillmentType === "DELIVERY" && order.deliveryArea ? `, to ${order.deliveryArea}` : order.fulfillmentType === "PICKUP" ? ", collecting" : ""}
        </span>
      </span>
      <span className={`col-start-2 row-start-2 flex items-center gap-2 text-sm sm:col-start-auto sm:row-start-auto ${groupStyle[group].text}`}>
        <span className={`h-2 w-2 shrink-0 rounded-full ${groupStyle[group].dot}`} aria-hidden="true" />
        {statusLabel[order.status]}
      </span>
      <span className="tnum row-span-2 text-right font-semibold sm:row-span-1">{formatXaf(order.totalXaf)}</span>
    </button>
  );
}
