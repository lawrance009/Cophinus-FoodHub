/**
 * Kitchen order board: tabs by stage, a compact list on the left, and the
 * selected order in full on the right with its one next action. On narrow
 * screens the list and the detail take turns.
 */
import type { ReactElement } from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, Bike, Loader2, MapPin, Phone, Search, ShoppingBag, StickyNote, X } from "lucide-react";
import { toast } from "sonner";

import { KitchenShell, useKitchen } from "../../components/vendor/KitchenShell";
import { easeOutExpo } from "../../components/motion/primitives";
import { Button } from "../../components/ui/Button";
import { getApiErrorMessage } from "../../lib/api/errors";
import { listKitchenOrders, runKitchenCommand, type KitchenCommand, type KitchenOrder, type KitchenOrderStatus } from "../../lib/api/staff";
import { formatLandmark, formatXaf } from "../../lib/format";

const REFRESH_MS = 15_000;
/** A new order older than this is shown as late. */
const LATE_AFTER_MINUTES = 10;

type TabKey = "new" | "preparing" | "ready" | "out" | "done";

const tabs: { key: TabKey; label: string; empty: string; statuses: KitchenOrderStatus[] }[] = [
  { key: "new", label: "New", empty: "No new orders. They appear here the moment a customer orders.", statuses: ["PLACED"] },
  { key: "preparing", label: "Preparing", empty: "Nothing being prepared.", statuses: ["ACCEPTED", "PREPARING"] },
  { key: "ready", label: "Ready", empty: "Nothing waiting to go out.", statuses: ["READY_FOR_DELIVERY", "READY_FOR_PICKUP"] },
  { key: "out", label: "Out", empty: "Nothing out the door.", statuses: ["OUT_FOR_DELIVERY", "DELIVERED", "PICKED_UP"] },
  { key: "done", label: "Done", empty: "No finished orders in the last 24 hours.", statuses: ["COMPLETED", "REJECTED", "CANCELLED"] },
];

/** The one next step for each status. Rejecting is offered separately on new orders. */
const nextStep: Partial<Record<KitchenOrderStatus, { command: KitchenCommand; label: string }>> = {
  PLACED: { command: "accept", label: "Accept order" },
  ACCEPTED: { command: "start-preparing", label: "Start preparing" },
  PREPARING: { command: "mark-ready", label: "Mark as ready" },
  READY_FOR_DELIVERY: { command: "dispatch", label: "Hand to rider" },
  OUT_FOR_DELIVERY: { command: "mark-delivered", label: "Delivered, cash received" },
  READY_FOR_PICKUP: { command: "mark-picked-up", label: "Collected, cash received" },
  DELIVERED: { command: "complete", label: "Close order" },
  PICKED_UP: { command: "complete", label: "Close order" },
};

const statusLabel: Record<KitchenOrderStatus, string> = {
  PLACED: "New",
  ACCEPTED: "Accepted",
  PREPARING: "Preparing",
  READY_FOR_DELIVERY: "Ready for rider",
  READY_FOR_PICKUP: "Ready for pickup",
  OUT_FOR_DELIVERY: "With rider",
  DELIVERED: "Delivered",
  PICKED_UP: "Collected",
  COMPLETED: "Completed",
  REJECTED: "Rejected",
  CANCELLED: "Cancelled",
};

const statusTone: Record<KitchenOrderStatus, string> = {
  PLACED: "bg-basket-100 text-basket-600",
  ACCEPTED: "bg-pepper-100 text-ink-900",
  PREPARING: "bg-pepper-100 text-ink-900",
  READY_FOR_DELIVERY: "bg-leaf-100 text-forest-800",
  READY_FOR_PICKUP: "bg-leaf-100 text-forest-800",
  OUT_FOR_DELIVERY: "bg-leaf-100 text-forest-800",
  DELIVERED: "bg-leaf-100 text-forest-800",
  PICKED_UP: "bg-leaf-100 text-forest-800",
  COMPLETED: "bg-ink-400/10 text-ink-600",
  REJECTED: "bg-tomato-100 text-tomato-600",
  CANCELLED: "bg-tomato-100 text-tomato-600",
};

export function VendorOrdersPage(): ReactElement {
  return (
    <KitchenShell>
      <OrderBoard />
    </KitchenShell>
  );
}

function OrderBoard(): ReactElement {
  const { accessToken, restaurant } = useKitchen();
  const [orders, setOrders] = useState<KitchenOrder[] | null>(null);
  const [tab, setTab] = useState<TabKey | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  const seen = useRef<Set<string> | null>(null);
  const isWide = useMediaQuery("(min-width: 1024px)");
  const [showDetailOnNarrow, setShowDetailOnNarrow] = useState(false);
  const now = useNow(30_000);

  const load = useCallback(async () => {
    if (!accessToken) return;
    try {
      const next = await listKitchenOrders(accessToken);
      // Announce orders we have not seen before (but not on the first load).
      if (seen.current) {
        const known = seen.current;
        const arrivals = next.filter((order) => order.status === "PLACED" && !known.has(order.id));
        if (arrivals.length > 0) {
          toast.success(arrivals.length === 1 ? `New order ${arrivals[0].orderNumber}` : `${arrivals.length} new orders`);
          setFresh((current) => new Set([...current, ...arrivals.map((order) => order.id)]));
        }
      }
      seen.current = new Set(next.map((order) => order.id));
      setOrders(next);
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    }
  }, [accessToken]);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(), REFRESH_MS);
    const onFocus = (): void => void load();
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [load]);

  const byTab = useMemo(() => {
    const groups = new Map<TabKey, KitchenOrder[]>(tabs.map((t) => [t.key, []]));
    for (const order of orders ?? []) {
      const owner = tabs.find((t) => t.statuses.includes(order.status));
      if (owner) groups.get(owner.key)!.push(order);
    }
    // Oldest first while work is open (first in, first out); newest first once done.
    groups.get("done")!.reverse();
    return groups;
  }, [orders]);

  // Open on the first tab that has work, once the orders arrive.
  const activeTab: TabKey = tab ?? tabs.find((t) => t.key !== "done" && (byTab.get(t.key)?.length ?? 0) > 0)?.key ?? "new";

  const visible = useMemo(() => {
    const list = byTab.get(activeTab) ?? [];
    const needle = query.trim().toLowerCase();
    if (!needle) return list;
    return list.filter(
      (order) => order.orderNumber.toLowerCase().includes(needle) || order.customerName.toLowerCase().includes(needle),
    );
  }, [byTab, activeTab, query]);

  const selected = visible.find((order) => order.id === selectedId) ?? (isWide ? visible[0] : undefined) ?? null;

  const act = useCallback(
    async (order: KitchenOrder, command: KitchenCommand, reason?: string) => {
      // Pick the next order in this list now, so the cook never lands on an empty panel.
      const index = visible.findIndex((item) => item.id === order.id);
      const following = visible[index + 1] ?? visible[index - 1] ?? null;
      const status = await runKitchenCommand(accessToken, order.id, command, reason);
      setOrders((current) => current?.map((item) => (item.id === order.id ? { ...item, status } : item)) ?? null);
      setFresh((current) => {
        const next = new Set(current);
        next.delete(order.id);
        return next;
      });
      setSelectedId(following?.id ?? null);
      if (!following) setShowDetailOnNarrow(false);
      toast.success(`${order.orderNumber}: ${statusLabel[status].toLowerCase()}`);
    },
    [accessToken, visible],
  );

  function choose(order: KitchenOrder): void {
    setSelectedId(order.id);
    setShowDetailOnNarrow(true);
  }

  const lateCount = (byTab.get("new") ?? []).filter((order) => ageMinutes(order.placedAt, now) >= LATE_AFTER_MINUTES).length;

  const list = (
    <OrderList
      orders={visible}
      selectedId={selected?.id ?? null}
      fresh={fresh}
      now={now}
      query={query}
      onQuery={setQuery}
      empty={tabs.find((t) => t.key === activeTab)!.empty}
      onChoose={choose}
    />
  );
  const detail = selected ? (
    <OrderDetail key={selected.id} order={selected} now={now} onAct={act} onBack={isWide ? undefined : () => setShowDetailOnNarrow(false)} />
  ) : (
    <div className="flex h-full min-h-[320px] items-center justify-center rounded-card border-2 border-dashed border-line p-8 text-center text-ink-400">
      Select an order to see it here.
    </div>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-ink-900 sm:text-3xl">Orders</h1>
          <p className="mt-1 text-sm text-ink-600">
            {restaurant?.name ?? "Your kitchen"} · updates every 15 seconds
            {lateCount > 0 ? <span className="font-semibold text-tomato-600"> · {lateCount} waiting over {LATE_AFTER_MINUTES} min</span> : null}
          </p>
        </div>
      </header>

      {restaurant && restaurant.platformStatus !== "APPROVED" ? (
        <p className="mt-4 rounded-card bg-pepper-100 px-5 py-3 text-sm text-ink-900">
          Cophinus is reviewing your restaurant. Add your dishes now; you can open for orders once it is approved.
        </p>
      ) : null}

      <nav aria-label="Order stages" className="mt-5 flex gap-1 overflow-x-auto rounded-control bg-white p-1 shadow-lift [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {tabs.map((t) => {
          const count = byTab.get(t.key)?.length ?? 0;
          const active = t.key === activeTab;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => {
                setTab(t.key);
                setSelectedId(null);
                setShowDetailOnNarrow(false);
              }}
              aria-current={active ? "page" : undefined}
              className={`relative flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-[10px] px-4 py-2.5 text-sm font-semibold transition-colors ${
                active ? "text-leaf-50" : "text-ink-600 hover:bg-leaf-50 hover:text-ink-900"
              }`}
            >
              {active ? (
                <motion.span layoutId="order-tab" className="absolute inset-0 rounded-[10px] bg-forest-800" transition={{ duration: 0.35, ease: easeOutExpo }} />
              ) : null}
              <span className="relative">{t.label}</span>
              <span
                className={`relative min-w-6 rounded-full px-1.5 text-xs tabular-nums ${
                  active ? "bg-white/15 text-leaf-50" : t.key === "new" && count > 0 ? "bg-basket-500 text-white" : "bg-ink-400/10 text-ink-600"
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </nav>

      {orders === null ? (
        <div className="mt-16 flex justify-center text-ink-400">
          <Loader2 className="animate-spin" aria-label="Loading orders" />
        </div>
      ) : isWide ? (
        <div className="mt-5 grid grid-cols-[minmax(320px,400px)_1fr] items-start gap-5">
          {list}
          <div className="sticky top-24">{detail}</div>
        </div>
      ) : (
        <div className="mt-5">{showDetailOnNarrow && selected ? detail : list}</div>
      )}
    </div>
  );
}

/* ---------------------------------- list ---------------------------------- */

function OrderList({
  orders,
  selectedId,
  fresh,
  now,
  query,
  onQuery,
  empty,
  onChoose,
}: {
  orders: KitchenOrder[];
  selectedId: string | null;
  fresh: Set<string>;
  now: number;
  query: string;
  onQuery: (value: string) => void;
  empty: string;
  onChoose: (order: KitchenOrder) => void;
}): ReactElement {
  return (
    <section aria-label="Orders" className="overflow-hidden rounded-card bg-white shadow-lift">
      <div className="border-b border-line p-3">
        <label className="flex h-10 items-center gap-2 rounded-control bg-leaf-50 px-3 text-ink-400 focus-within:ring-2 focus-within:ring-forest-800">
          <Search size={16} aria-hidden="true" />
          <span className="sr-only">Search orders</span>
          <input
            value={query}
            onChange={(event) => onQuery(event.target.value)}
            placeholder="Order number or customer"
            className="min-w-0 flex-1 bg-transparent text-sm text-ink-900 outline-none placeholder:text-ink-400"
          />
          {query ? (
            <button type="button" onClick={() => onQuery("")} aria-label="Clear search" className="text-ink-400 hover:text-ink-900">
              <X size={16} aria-hidden="true" />
            </button>
          ) : null}
        </label>
      </div>

      {orders.length === 0 ? (
        <p className="px-6 py-14 text-center text-sm text-ink-400">{query ? "No orders match your search." : empty}</p>
      ) : (
        <ul className="max-h-[calc(100vh-17rem)] divide-y divide-line overflow-y-auto">
          {orders.map((order) => {
            const active = order.id === selectedId;
            const minutes = ageMinutes(order.placedAt, now);
            const late = order.status === "PLACED" && minutes >= LATE_AFTER_MINUTES;
            const itemCount = order.items.reduce((sum, item) => sum + item.quantity, 0);
            return (
              <li key={order.id}>
                <button
                  type="button"
                  onClick={() => onChoose(order)}
                  aria-current={active ? "true" : undefined}
                  className={`relative flex w-full items-center gap-3 px-4 py-3 text-left transition-colors ${
                    active ? "bg-leaf-100" : "hover:bg-leaf-50"
                  }`}
                >
                  {active ? <span className="absolute inset-y-0 left-0 w-1 bg-forest-800" aria-hidden="true" /> : null}
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                      order.fulfillmentType === "DELIVERY" ? "bg-leaf-100 text-forest-800" : "bg-basket-100 text-basket-600"
                    }`}
                    title={order.fulfillmentType === "DELIVERY" ? "Delivery" : "Pickup"}
                  >
                    {order.fulfillmentType === "DELIVERY" ? <Bike size={16} aria-hidden="true" /> : <ShoppingBag size={16} aria-hidden="true" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="truncate text-sm font-bold text-ink-900">{order.orderNumber}</span>
                      {fresh.has(order.id) ? <span className="h-2 w-2 shrink-0 rounded-full bg-basket-500" aria-label="New" /> : null}
                    </span>
                    <span className="block truncate text-xs text-ink-600">
                      {order.customerName} · {itemCount} {itemCount === 1 ? "item" : "items"}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block text-sm font-bold tabular-nums text-ink-900">{formatXaf(order.totalXaf)}</span>
                    <span className={`block text-xs ${late ? "font-semibold text-tomato-600" : "text-ink-400"}`}>{shortAge(minutes)}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/* --------------------------------- detail --------------------------------- */

function OrderDetail({
  order,
  now,
  onAct,
  onBack,
}: {
  order: KitchenOrder;
  now: number;
  onAct: (order: KitchenOrder, command: KitchenCommand, reason?: string) => Promise<void>;
  onBack?: () => void;
}): ReactElement {
  const [busy, setBusy] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const step = nextStep[order.status];
  const isDelivery = order.fulfillmentType === "DELIVERY";

  async function run(command: KitchenCommand, rejectReason?: string): Promise<void> {
    setBusy(true);
    try {
      await onAct(order, command, rejectReason);
    } catch (error) {
      toast.error(getApiErrorMessage(error));
      setBusy(false);
    }
  }

  return (
    <motion.article
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: easeOutExpo }}
      className="overflow-hidden rounded-card bg-white shadow-lift"
      aria-label={`Order ${order.orderNumber}`}
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-6 py-5">
        <div className="min-w-0">
          {onBack ? (
            <button type="button" onClick={onBack} className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-forest-800">
              <ArrowLeft size={16} aria-hidden="true" /> All orders
            </button>
          ) : null}
          <h2 className="text-xl font-bold text-ink-900">{order.orderNumber}</h2>
          <p className="mt-1 text-sm text-ink-600">
            Placed {formatClock(order.placedAt)} · {longAge(ageMinutes(order.placedAt, now))}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-leaf-50 px-3 py-1 text-xs font-semibold text-ink-600 ring-1 ring-line">
            {isDelivery ? <Bike size={14} aria-hidden="true" /> : <ShoppingBag size={14} aria-hidden="true" />}
            {isDelivery ? "Delivery" : "Pickup"}
          </span>
          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${statusTone[order.status]}`}>{statusLabel[order.status]}</span>
        </div>
      </div>

      <div className="grid gap-6 px-6 py-5 md:grid-cols-[1fr_minmax(220px,280px)]">
        {/* Items */}
        <section aria-label="Items">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-400">Items</h3>
          <ul className="mt-2 divide-y divide-line">
            {order.items.map((item) => (
              <li key={item.name} className="flex items-baseline gap-3 py-2.5">
                <span className="w-8 shrink-0 font-bold tabular-nums text-ink-900">{item.quantity}×</span>
                <span className="flex-1 text-ink-900">{item.name}</span>
                <span className="tabular-nums text-ink-600">{formatXaf(item.lineTotalXaf)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-2 flex items-baseline justify-between border-t-2 border-ink-900/80 pt-3">
            <span className="font-semibold text-ink-900">Total · cash</span>
            <span className="text-xl font-bold tabular-nums text-ink-900">{formatXaf(order.totalXaf)}</span>
          </div>
          {order.customerNote ? (
            <p className="mt-4 flex gap-2 rounded-control bg-pepper-100 px-4 py-3 text-sm text-ink-900">
              <StickyNote size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
              <span>
                <span className="font-semibold">Note from customer: </span>
                {order.customerNote}
              </span>
            </p>
          ) : null}
        </section>

        {/* Customer */}
        <section aria-label="Customer" className="rounded-control bg-leaf-50 p-4 text-sm">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-400">Customer</h3>
          <p className="mt-2 font-semibold text-ink-900">{order.customerName}</p>
          <a className="mt-1 inline-flex items-center gap-2 font-semibold text-forest-800 hover:underline" href={`tel:${order.customerPhone}`}>
            <Phone size={14} aria-hidden="true" />
            {order.customerPhone}
          </a>
          {order.delivery ? (
            <>
              <h3 className="mt-4 text-xs font-semibold uppercase tracking-wide text-ink-400">Deliver to</h3>
              <p className="mt-2 flex gap-2 text-ink-900">
                <MapPin size={14} className="mt-0.5 shrink-0 text-ink-400" aria-hidden="true" />
                <span>
                  {[order.delivery.streetAddress, order.delivery.area].filter(Boolean).join(", ")}
                  {order.delivery.landmark ? <span className="block text-ink-600">{formatLandmark(order.delivery.landmark)}</span> : null}
                  {order.delivery.instructions ? <span className="mt-1 block text-ink-600">{order.delivery.instructions}</span> : null}
                </span>
              </p>
            </>
          ) : (
            <p className="mt-4 text-ink-600">The customer collects from your kitchen.</p>
          )}
        </section>
      </div>

      {/* Actions */}
      <AnimatePresence mode="wait" initial={false}>
        {rejecting ? (
          <motion.form
            key="reject"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="grid gap-2 border-t border-line bg-tomato-100/40 px-6 py-4"
            onSubmit={(event) => {
              event.preventDefault();
              void run("reject", reason);
            }}
          >
            <label htmlFor={`reason-${order.id}`} className="text-sm font-semibold text-ink-900">
              Why can't you take this order? The customer will see your reason.
            </label>
            <div className="flex flex-wrap gap-2">
              <input
                id={`reason-${order.id}`}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                autoFocus
                maxLength={300}
                placeholder="e.g. We have run out of ndolé today"
                className="h-11 min-w-0 flex-1 basis-64 rounded-control border-2 border-line bg-white px-3 outline-none focus:border-forest-800"
              />
              <Button type="button" variant="ghost" onClick={() => setRejecting(false)}>
                Keep order
              </Button>
              <Button type="submit" className="!bg-tomato-600" disabled={busy || reason.trim().length < 3}>
                Reject order
              </Button>
            </div>
          </motion.form>
        ) : step ? (
          <motion.div key="actions" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex gap-2 border-t border-line px-6 py-4">
            {order.status === "PLACED" ? (
              <Button variant="ghost" className="text-tomato-600" onClick={() => setRejecting(true)} disabled={busy}>
                Reject
              </Button>
            ) : null}
            <Button variant={order.status === "PLACED" ? "warm" : "primary"} className="ml-auto min-w-48" onClick={() => void run(step.command)} disabled={busy}>
              {busy ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : null}
              {step.label}
            </Button>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </motion.article>
  );
}

/* --------------------------------- helpers -------------------------------- */

function useNow(intervalMs: number): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(timer);
  }, [intervalMs]);
  return now;
}

function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const media = window.matchMedia(query);
    const onChange = (): void => setMatches(media.matches);
    onChange();
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [query]);
  return matches;
}

function ageMinutes(iso: string, now: number): number {
  return Math.max(0, Math.round((now - new Date(iso).getTime()) / 60_000));
}

/** Compact age for the list: "now", "8m", "2h", "3d". */
function shortAge(minutes: number): string {
  if (minutes < 1) return "now";
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  return `${Math.floor(hours / 24)}d`;
}

function longAge(minutes: number): string {
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ${minutes % 60} min ago`;
  const days = Math.floor(hours / 24);
  return days === 1 ? "yesterday" : `${days} days ago`;
}

function formatClock(iso: string): string {
  const date = new Date(iso);
  const sameDay = date.toDateString() === new Date().toDateString();
  return sameDay
    ? `at ${date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
    : `on ${date.toLocaleDateString([], { day: "numeric", month: "short" })}, ${date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;
}
