/**
 * The day dial: today's market seen from above, like looking into a basket.
 *
 * A 24-hour clock (midnight at the top, Cameroon time). Every order placed
 * today is a bead: its angle is the minute it was placed, its ring is where it
 * stands now (dropped at the core, then waiting, in the kitchen, done at the
 * rim), and its size grows with the order value. The rings are woven bands.
 * Pointing at a bead shows that order in the centre; choosing it opens it.
 */
import type { ReactElement } from "react";
import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";

import { doualaMinuteOfDay, doualaTime, type AdminOrder } from "../../lib/api/admin";
import { formatXaf } from "../../lib/format";
import { groupOf, groupStyle, statusLabel, type StatusGroup } from "./status";

const SIZE = 640;
const C = SIZE / 2;
const ringRadius: Record<StatusGroup, number> = { dropped: 112, waiting: 158, cooking: 204, done: 250 };
const ringOrder: StatusGroup[] = ["dropped", "waiting", "cooking", "done"];

type Bead = { order: AdminOrder; group: StatusGroup; x: number; y: number; r: number; index: number };

function polar(radius: number, minute: number): { x: number; y: number } {
  const angle = (minute / 1440) * Math.PI * 2 - Math.PI / 2;
  return { x: C + radius * Math.cos(angle), y: C + radius * Math.sin(angle) };
}

export function DayDial({
  orders,
  summary,
  onOpen,
}: {
  orders: AdminOrder[];
  summary: { count: number; valueXaf: number; comparison: string | null };
  onOpen: (order: AdminOrder) => void;
}): ReactElement {
  const [focused, setFocused] = useState<Bead | null>(null);
  const [now, setNow] = useState(() => doualaMinuteOfDay(new Date().toISOString()));

  useEffect(() => {
    const timer = window.setInterval(() => setNow(doualaMinuteOfDay(new Date().toISOString())), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const beads = useMemo<Bead[]>(() => {
    const sorted = [...orders].sort((a, b) => a.placedAt.localeCompare(b.placedAt));
    // A rush (many orders in the same few minutes) becomes a cluster: three lanes across the band,
    // then each further row of three steps a little clockwise, so no bead hides another.
    const cluster: Partial<Record<StatusGroup, { start: number; size: number }>> = {};
    return sorted.map((order, index) => {
      const group = groupOf[order.status];
      const minute = doualaMinuteOfDay(order.placedAt);
      const current = cluster[group];
      const joins = current && minute - current.start < 8 + Math.floor(current.size / 3) * 3.2;
      const slot = joins ? current.size : 0;
      cluster[group] = joins ? { start: current.start, size: current.size + 1 } : { start: minute, size: 1 };
      const lane = slot % 3;
      const step = Math.floor(slot / 3);
      const placedMinute = (joins ? current.start : minute) + step * 3.2;
      const { x, y } = polar(ringRadius[group] + [0, 12, -12][lane], placedMinute % 1440);
      const r = Math.min(10, 4 + Math.sqrt(order.totalXaf / 1000) * 1.4);
      return { order, group, x, y, r, index };
    });
  }, [orders]);

  const counts = useMemo(() => {
    const result: Record<StatusGroup, number> = { dropped: 0, waiting: 0, cooking: 0, done: 0 };
    for (const bead of beads) result[bead.group] += 1;
    return result;
  }, [beads]);

  const hand = polar(276, now);
  const handStart = polar(72, now);

  return (
    <figure className="m-0">
      <div className="relative mx-auto aspect-square w-full max-w-[640px]">
        <svg
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          className="h-full w-full overflow-visible"
          role="group"
          aria-label={`Today's orders by time and stage: ${counts.waiting} waiting, ${counts.cooking} in the kitchen, ${counts.done} done, ${counts.dropped} rejected or cancelled.`}
        >
          {/* Woven rings: two dashed strands per band, offset so they read over-under. */}
          {ringOrder.map((group) => (
            <g key={group} aria-hidden="true">
              <circle cx={C} cy={C} r={ringRadius[group]} fill="none" stroke="rgb(243 248 238 / 7%)" strokeWidth={26} />
              <circle
                cx={C}
                cy={C}
                r={ringRadius[group] - 5}
                fill="none"
                stroke="rgb(243 248 238 / 9%)"
                strokeWidth={5}
                strokeDasharray="16 8"
              />
              <circle
                cx={C}
                cy={C}
                r={ringRadius[group] + 5}
                fill="none"
                stroke="rgb(243 248 238 / 9%)"
                strokeWidth={5}
                strokeDasharray="16 8"
                strokeDashoffset={12}
              />
            </g>
          ))}

          {/* Hour ticks and labels. */}
          <g aria-hidden="true">
            {Array.from({ length: 24 }, (_, hour) => {
              const outer = polar(292, hour * 60);
              const inner = polar(hour % 6 === 0 ? 278 : 284, hour * 60);
              return <line key={hour} x1={inner.x} y1={inner.y} x2={outer.x} y2={outer.y} stroke="rgb(243 248 238 / 35%)" strokeWidth={hour % 6 === 0 ? 2 : 1} />;
            })}
            {[0, 6, 12, 18].map((hour) => {
              const point = polar(310, hour * 60);
              return (
                <text
                  key={hour}
                  x={point.x}
                  y={point.y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  className="fill-leaf-50/55 font-display text-[15px] font-bold [font-stretch:80%]"
                >
                  {hour === 0 ? "midnight" : hour === 12 ? "noon" : `${String(hour).padStart(2, "0")}:00`}
                </text>
              );
            })}
          </g>

          {/* The time now: a single warm hand. */}
          <g aria-hidden="true">
            <line x1={handStart.x} y1={handStart.y} x2={hand.x} y2={hand.y} stroke="var(--pepper-400)" strokeWidth={2} strokeLinecap="round" opacity={0.85} />
            <circle cx={hand.x} cy={hand.y} r={5} fill="var(--pepper-400)" />
          </g>

          {/* Beads. */}
          {beads.map((bead) => {
            const active = focused?.order.id === bead.order.id;
            const color = groupStyle[bead.group].color;
            return (
              <motion.g
                key={bead.order.id}
                role="link"
                tabIndex={0}
                aria-label={`${bead.order.orderNumber}, ${bead.order.restaurant.name}, ${formatXaf(bead.order.totalXaf)}, ${statusLabel[bead.order.status]} (placed ${doualaTime(bead.order.placedAt)})`}
                className="cursor-pointer outline-none"
                initial={{ opacity: 0, scale: 0 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: Math.min(bead.index * 0.018, 1.4), type: "spring", stiffness: 420, damping: 22 }}
                style={{ transformOrigin: `${bead.x}px ${bead.y}px` }}
                onMouseEnter={() => setFocused(bead)}
                onMouseLeave={() => setFocused(null)}
                onFocus={() => setFocused(bead)}
                onBlur={() => setFocused(null)}
                onClick={() => onOpen(bead.order)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    onOpen(bead.order);
                  }
                }}
              >
                {active ? <circle cx={bead.x} cy={bead.y} r={bead.r + 7} fill="none" stroke={color} strokeWidth={2} /> : null}
                <circle cx={bead.x} cy={bead.y} r={Math.max(bead.r, 9)} fill="transparent" />
                <circle cx={bead.x} cy={bead.y} r={bead.r} fill={color} stroke="var(--forest-950)" strokeWidth={2} />
              </motion.g>
            );
          })}
        </svg>

        {/* Centre: today's totals, or the order being pointed at. */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center" aria-live="polite">
          <div className="w-[34%] text-center">
            {focused ? (
              <>
                <p className={`text-sm font-semibold ${groupStyle[focused.group].text}`}>{statusLabel[focused.order.status]}</p>
                <p className="mt-1 font-display text-[clamp(1.4rem,3.2vw,2.1rem)] font-extrabold leading-none tracking-[-0.02em] [font-stretch:80%]">
                  {formatXaf(focused.order.totalXaf)}
                </p>
                <p className="mt-2 truncate text-sm text-leaf-50/75">{focused.order.restaurant.name}</p>
                <p className="tnum text-sm text-leaf-50/50">
                  {focused.order.orderNumber}, {doualaTime(focused.order.placedAt)}
                </p>
              </>
            ) : (
              <>
                <p className="tnum font-display text-[clamp(3.5rem,9vw,6.5rem)] font-extrabold leading-[0.82] tracking-[-0.05em] [font-stretch:75%]">
                  {summary.count}
                </p>
                <p className="mt-1 text-[0.95rem] text-leaf-50/70">{summary.count === 1 ? "order today" : "orders today"}</p>
                <p className="tnum mt-2 font-semibold text-leaf-50">{formatXaf(summary.valueXaf)}</p>
                {summary.comparison ? <p className="mt-1 text-xs text-leaf-50/50">{summary.comparison}</p> : null}
              </>
            )}
          </div>
        </div>
      </div>

      <figcaption className="mt-4 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-leaf-50/70">
        {(["waiting", "cooking", "done", "dropped"] as StatusGroup[]).map((group) => (
          <span key={group} className="flex items-center gap-2">
            <span className={`h-2.5 w-2.5 rounded-full ${groupStyle[group].dot}`} aria-hidden="true" />
            {groupStyle[group].label}
            <span className="tnum font-semibold text-leaf-50">{counts[group]}</span>
          </span>
        ))}
      </figcaption>
    </figure>
  );
}
