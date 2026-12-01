import type { ReactElement } from "react";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";

import { AdminShell, useAdmin } from "../../components/admin/AdminShell";
import { DayDial } from "../../components/admin/DayDial";
import { doualaDate, doualaToday, listOrders, type AdminOrder } from "../../lib/api/admin";
import { getApiErrorMessage } from "../../lib/api/errors";
import type { AdminOverview } from "../../lib/api/staff";
import { formatXaf } from "../../lib/format";
import { adminRoutes } from "../../routes/routes";

export function AdminTodayPage(): ReactElement {
  return (
    <AdminShell title="Today" wide>
      <TodayRoom />
    </AdminShell>
  );
}

/** Up to 500 of today's orders; a busier day than that still shows its totals in the centre. */
async function loadToday(token: string): Promise<AdminOrder[]> {
  const today = doualaToday();
  const all: AdminOrder[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < 5; page += 1) {
    const result = await listOrders(token, { from: today, to: today, limit: 100, cursor });
    all.push(...result.items);
    if (!result.nextCursor) break;
    cursor = result.nextCursor;
  }
  return all;
}

function TodayRoom(): ReactElement {
  const { accessToken, overview } = useAdmin();
  const navigate = useNavigate();
  const [orders, setOrders] = useState<AdminOrder[]>([]);

  useEffect(() => {
    if (!accessToken) return;
    loadToday(accessToken)
      .then(setOrders)
      .catch((error: unknown) => toast.error(getApiErrorMessage(error)));
  }, [accessToken]);

  const today = overview?.today;
  return (
    <div className="grid items-start gap-x-16 gap-y-12 pt-8 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
      <section aria-labelledby="dial-heading">
        <h1 id="dial-heading" className="sr-only">
          Today
        </h1>
        <p className="mb-2 font-display text-[clamp(2rem,3.6vw,3rem)] font-extrabold leading-none tracking-[-0.03em] [font-stretch:78%]">
          {doualaDate(new Date().toISOString(), "long")}
        </p>
        <p className="mb-6 max-w-md text-leaf-50/60">
          Every order today is a bead, placed at the time it came in. It moves outwards as the kitchen works on it. Choose one to open its
          ticket.
        </p>
        <DayDial
          orders={orders}
          summary={{
            count: today?.orders ?? orders.length,
            valueXaf: today?.orderValueXaf ?? 0,
            comparison: today ? compare(today.orders, today.yesterdayOrders) : null,
          }}
          onOpen={(order) => void navigate(`${adminRoutes.orders}?open=${order.id}`)}
        />
      </section>

      <div className="grid gap-12 lg:pt-24">
        <NeedsYou overview={overview} />
        {overview ? <Fortnight daily={overview.daily} /> : null}
        {overview ? <TopKitchens kitchens={overview.topRestaurants} /> : null}
      </div>
    </div>
  );
}

function compare(today: number, yesterday: number): string {
  if (today === yesterday) return "Same as yesterday";
  const difference = Math.abs(today - yesterday);
  return `${difference} ${today > yesterday ? "more" : "fewer"} than yesterday`;
}

function NeedsYou({ overview }: { overview: AdminOverview | null }): ReactElement {
  const items = overview
    ? [
        overview.lateOrders > 0 && {
          to: `${adminRoutes.orders}?status=PLACED`,
          text: `${overview.lateOrders} ${overview.lateOrders === 1 ? "order has" : "orders have"} waited over 10 minutes for a kitchen`,
          urgent: true,
        },
        overview.waiting.applications > 0 && {
          to: adminRoutes.vendors,
          text: `${overview.waiting.applications} ${overview.waiting.applications === 1 ? "kitchen wants" : "kitchens want"} to join`,
          urgent: false,
        },
        overview.waiting.restaurants > 0 && {
          to: adminRoutes.vendors,
          text: `${overview.waiting.restaurants} ${overview.waiting.restaurants === 1 ? "kitchen is" : "kitchens are"} ready to go live`,
          urgent: false,
        },
      ].filter((item): item is { to: string; text: string; urgent: boolean } => Boolean(item))
    : [];

  return (
    <section aria-labelledby="needs-heading">
      <h2 id="needs-heading" className="font-display text-2xl font-bold [font-stretch:85%]">
        Needs you
      </h2>
      {!overview ? (
        <p className="mt-3 text-leaf-50/50">Checking the market…</p>
      ) : items.length === 0 ? (
        <p className="mt-3 text-leaf-50/60">Nothing is waiting on you. Kitchens are keeping up.</p>
      ) : (
        <ul className="mt-4 grid gap-2">
          {items.map((item) => (
            <li key={item.text}>
              <Link
                to={item.to}
                className={`group flex items-center gap-4 rounded-control border px-4 py-3.5 text-[1.02rem] font-semibold transition ${
                  item.urgent
                    ? "border-[#e8892f]/60 bg-[#e8892f]/10 text-leaf-50 hover:bg-[#e8892f]/20"
                    : "border-leaf-50/15 text-leaf-50/90 hover:border-leaf-50/35 hover:bg-leaf-50/5"
                }`}
              >
                <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${item.urgent ? "animate-pulse bg-[#e8892f]" : "bg-leaf-50/50"}`} aria-hidden="true" />
                <span className="flex-1">{item.text}</span>
                <span className="text-sm text-leaf-50/50 transition group-hover:text-leaf-50">Open</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {overview ? (
        <p className="tnum mt-5 text-sm text-leaf-50/55">
          {overview.activeOrders} orders moving now, {formatXaf(overview.today.cashCollectedXaf)} cash collected today,{" "}
          {overview.platform.liveRestaurants} kitchens open.
        </p>
      ) : null}
    </section>
  );
}

/** The last 14 days as woven strands: taller strand, more orders. */
function Fortnight({ daily }: { daily: AdminOverview["daily"] }): ReactElement {
  const max = Math.max(1, ...daily.map((day) => day.orders));
  const total = daily.reduce((sum, day) => sum + day.orders, 0);
  return (
    <section aria-labelledby="fortnight-heading">
      <h2 id="fortnight-heading" className="font-display text-2xl font-bold [font-stretch:85%]">
        Two weeks
      </h2>
      <p className="mt-1 text-sm text-leaf-50/55">
        {total} orders, {formatXaf(daily.reduce((sum, day) => sum + day.orderValueXaf, 0))}
      </p>
      <ol className="mt-5 flex h-36 items-end gap-[6px]" aria-label="Orders per day, oldest first">
        {daily.map((day, index) => {
          const isToday = index === daily.length - 1;
          return (
            <li key={day.date} className="group relative flex h-full flex-1 flex-col justify-end">
              <span className="sr-only">
                {day.date}: {day.orders} orders
              </span>
              <span
                aria-hidden="true"
                className="block w-full rounded-t-[3px]"
                style={{
                  height: `${Math.max(4, (day.orders / max) * 100)}%`,
                  background: isToday
                    ? "repeating-linear-gradient(0deg, var(--pepper-400) 0 6px, var(--basket-500) 6px 8px)"
                    : "repeating-linear-gradient(0deg, rgb(243 248 238 / 42%) 0 6px, rgb(243 248 238 / 18%) 6px 8px)",
                }}
              />
              <span
                aria-hidden="true"
                className="tnum pointer-events-none absolute -top-7 left-1/2 -translate-x-1/2 rounded bg-leaf-50 px-1.5 py-0.5 text-xs font-bold text-forest-950 opacity-0 transition group-hover:opacity-100"
              >
                {day.orders}
              </span>
            </li>
          );
        })}
      </ol>
      <div className="mt-2 flex justify-between text-xs text-leaf-50/45">
        <span>{daily[0] ? doualaDate(`${daily[0].date}T12:00:00Z`) : ""}</span>
        <span>Today</span>
      </div>
    </section>
  );
}

function TopKitchens({ kitchens }: { kitchens: AdminOverview["topRestaurants"] }): ReactElement {
  const max = Math.max(1, ...kitchens.map((kitchen) => kitchen.orderValueXaf));
  return (
    <section aria-labelledby="kitchens-heading">
      <h2 id="kitchens-heading" className="font-display text-2xl font-bold [font-stretch:85%]">
        Busiest kitchens
      </h2>
      {kitchens.length === 0 ? (
        <p className="mt-3 text-leaf-50/60">No orders in the last two weeks yet.</p>
      ) : (
        <ol className="mt-4 grid gap-3.5">
          {kitchens.map((kitchen) => (
            <li key={kitchen.id}>
              <Link to={`${adminRoutes.orders}?restaurantId=${kitchen.id}`} className="group block">
                <span className="flex items-baseline justify-between gap-4">
                  <span className="font-semibold group-hover:underline">{kitchen.name}</span>
                  <span className="tnum text-sm text-leaf-50/60">
                    {kitchen.orders} orders, {formatXaf(kitchen.orderValueXaf)}
                  </span>
                </span>
                <span className="mt-1.5 block h-[3px] rounded-full bg-leaf-50/10">
                  <span className="block h-full rounded-full bg-leaf-50/60" style={{ width: `${(kitchen.orderValueXaf / max) * 100}%` }} />
                </span>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
