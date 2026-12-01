/**
 * Order tracking scene: a status timeline plus a *simulated* route map.
 *
 * V1 has no rider GPS, so the map is an honest illustration of progress through
 * the order's states, never a live location. The label on the map says so.
 */
import type { ReactElement } from "react";
import { useEffect, useRef, useState } from "react";
import { animate, motion, useMotionValue, useReducedMotion } from "framer-motion";
import { Check, Home, Store, X } from "lucide-react";

import brandMark from "../../assets/brand/cophinus-mark.webp";
import type { CustomerOrderDetail, CustomerOrderStatus } from "../../types/order";
import { easeOutExpo } from "../motion/primitives";

type Step = { status: CustomerOrderStatus; label: string; hint: string };

const deliverySteps: Step[] = [
  { status: "PLACED", label: "Order sent", hint: "Waiting for the kitchen to confirm." },
  { status: "ACCEPTED", label: "Kitchen confirmed", hint: "The restaurant has your order." },
  { status: "PREPARING", label: "Cooking", hint: "Your food is on the fire." },
  { status: "READY_FOR_DELIVERY", label: "Packed", hint: "Packed and waiting for the rider." },
  { status: "OUT_FOR_DELIVERY", label: "On the way", hint: "Have your cash ready." },
  { status: "DELIVERED", label: "Delivered", hint: "Enjoy your meal." },
];

const pickupSteps: Step[] = [
  { status: "PLACED", label: "Order sent", hint: "Waiting for the kitchen to confirm." },
  { status: "ACCEPTED", label: "Kitchen confirmed", hint: "The restaurant has your order." },
  { status: "PREPARING", label: "Cooking", hint: "Your food is on the fire." },
  { status: "READY_FOR_PICKUP", label: "Ready to collect", hint: "Head to the restaurant and pay at the counter." },
  { status: "PICKED_UP", label: "Collected", hint: "Enjoy your meal." },
];

export function getSteps(order: CustomerOrderDetail): Step[] {
  return order.fulfillmentType === "DELIVERY" ? deliverySteps : pickupSteps;
}

/** Index of the last reached step; COMPLETED counts as the final step. */
export function getProgressIndex(order: CustomerOrderDetail): number {
  const steps = getSteps(order);
  if (order.status === "COMPLETED") return steps.length - 1;
  return Math.max(
    0,
    steps.findIndex((step) => step.status === order.status),
  );
}

export function isOrderStopped(order: CustomerOrderDetail): boolean {
  return order.status === "CANCELLED" || order.status === "REJECTED";
}

export function StatusTimeline({ order }: { order: CustomerOrderDetail }): ReactElement {
  const steps = getSteps(order);
  const progress = getProgressIndex(order);
  const stopped = isOrderStopped(order);
  const reachedAt = new Map(order.statusHistory.map((h) => [h.toStatus, h.createdAt]));

  return (
    <ol className="relative grid gap-0">
      {steps.map((step, index) => {
        // The last step is "done" the moment it is reached; earlier steps are done once passed.
        const isFinal = progress === steps.length - 1;
        const done = !stopped && (index < progress || (isFinal && index === progress));
        const current = !stopped && index === progress && !isFinal;
        const at = reachedAt.get(step.status);

        return (
          <li key={step.status} className="relative flex gap-4 pb-7 last:pb-0">
            {index < steps.length - 1 ? (
              <span className="absolute left-[15px] top-8 h-[calc(100%-2rem)] w-[3px] overflow-hidden rounded-full bg-line" aria-hidden="true">
                <motion.span
                  className="block h-full w-full origin-top bg-leaf-500"
                  initial={{ scaleY: 0 }}
                  animate={{ scaleY: !stopped && index < progress ? 1 : 0 }}
                  transition={{ duration: 0.6, ease: easeOutExpo, delay: index * 0.12 }}
                />
              </span>
            ) : null}
            <motion.span
              className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                done ? "bg-leaf-500 text-white" : current ? "bg-basket-500 text-white" : "bg-white text-ink-400 ring-2 ring-line"
              }`}
              initial={{ scale: 0.6 }}
              animate={{ scale: 1 }}
              transition={{ type: "spring", stiffness: 400, damping: 18, delay: index * 0.12 }}
            >
              {done ? <Check size={16} aria-hidden="true" /> : <span className="text-xs font-bold">{index + 1}</span>}
              {current ? <span className="absolute inset-0 animate-ping rounded-full bg-basket-500/50" aria-hidden="true" /> : null}
            </motion.span>
            <div className="pt-0.5">
              <p className={`font-semibold ${done || current ? "text-ink-900" : "text-ink-400"}`}>
                {step.label}
                {current ? <span className="sr-only"> (current step)</span> : null}
              </p>
              {current ? <p className="text-sm text-ink-600">{step.hint}</p> : null}
              {at ? (
                <p className="text-xs text-ink-400">
                  {new Date(at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                </p>
              ) : null}
            </div>
          </li>
        );
      })}
      {stopped ? (
        <li className="mt-4 flex items-center gap-3 rounded-control bg-tomato-100 px-4 py-3 font-semibold text-tomato-600">
          <X size={18} aria-hidden="true" />
          <span>
            {order.status === "CANCELLED" ? "You cancelled this order. Nothing to pay." : "The restaurant couldn't take this order. Nothing to pay."}
            {order.status === "REJECTED" && rejectionNote(order) ? (
              <span className="mt-1 block font-normal text-ink-900">“{rejectionNote(order)}”</span>
            ) : null}
          </span>
        </li>
      ) : null}
    </ol>
  );
}

// The route is a hand-drawn bezier across a stylised street grid.
const ROUTE = "M 70 250 C 120 250 130 160 200 160 S 260 90 330 80 S 420 60 450 120";

export function SimulatedRouteMap({ order }: { order: CustomerOrderDetail }): ReactElement {
  const pathRef = useRef<SVGPathElement>(null);
  const reduce = useReducedMotion();
  const steps = getSteps(order);
  const stopped = isOrderStopped(order);
  const isDelivery = order.fulfillmentType === "DELIVERY";
  // Fraction of the route covered: 0 until it leaves the kitchen, then full on hand-over.
  const fraction = stopped
    ? 0
    : !isDelivery
      ? 0
      : order.status === "OUT_FOR_DELIVERY"
        ? 0.62
        : getProgressIndex(order) >= steps.length - 1
          ? 1
          : 0;
  const progress = useMotionValue(0);
  const [marker, setMarker] = useState({ x: 70, y: 250 });

  useEffect(() => {
    const path = pathRef.current;
    if (!path) return;
    const length = path.getTotalLength();
    const place = (value: number): void => {
      const point = path.getPointAtLength(length * value);
      setMarker({ x: point.x, y: point.y });
    };
    if (reduce) {
      progress.set(fraction);
      place(fraction);
      return;
    }
    const controls = animate(progress, fraction, { duration: 1.6, ease: easeOutExpo, onUpdate: place });
    return () => controls.stop();
  }, [fraction, progress, reduce]);

  return (
    <figure className="relative overflow-hidden rounded-card bg-forest-900">
      <svg viewBox="0 0 520 320" className="block h-auto w-full" role="img" aria-label="Simulated route from the restaurant to you">
        <defs>
          <pattern id="streets" width="40" height="40" patternUnits="userSpaceOnUse">
            <path d="M 40 0 L 0 0 0 40" fill="none" stroke="var(--forest-700)" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="520" height="320" fill="url(#streets)" />
        <path d="M0 200 C 140 190 220 260 520 230" stroke="var(--forest-800)" strokeWidth="18" fill="none" />
        <path d={ROUTE} stroke="var(--forest-700)" strokeWidth="10" fill="none" strokeLinecap="round" />
        <path ref={pathRef} d={ROUTE} fill="none" stroke="none" />
        {isDelivery ? (
          <motion.path
            d={ROUTE}
            stroke="var(--pepper-400)"
            strokeWidth="6"
            strokeDasharray="1 0"
            fill="none"
            strokeLinecap="round"
            style={{ pathLength: progress }}
          />
        ) : null}
        <Pin x={70} y={250} tone="var(--basket-500)" label="Kitchen" />
        {isDelivery ? <Pin x={450} y={120} tone="var(--leaf-500)" label="You" /> : null}
        {isDelivery && !stopped ? (
          <g transform={`translate(${marker.x - 22} ${marker.y - 34})`}>
            <circle cx="22" cy="22" r="22" fill="white" />
            <image href={brandMark} x="4" y="8" width="36" height="28" />
          </g>
        ) : null}
      </svg>
      <figcaption className="absolute bottom-3 left-3 flex items-center gap-3 rounded-full bg-forest-950/80 px-3 py-1.5 text-xs font-semibold text-leaf-50 backdrop-blur">
        <span className="flex items-center gap-1">
          <Store size={13} aria-hidden="true" /> {order.restaurantName}
        </span>
        {isDelivery ? (
          <span className="flex items-center gap-1">
            <Home size={13} aria-hidden="true" /> {order.deliveryArea}
          </span>
        ) : null}
      </figcaption>
      <span className="absolute right-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-[0.7rem] font-semibold text-ink-600">
        Simulated view, not live GPS
      </span>
    </figure>
  );
}

function Pin({ x, y, tone, label }: { x: number; y: number; tone: string; label: string }): ReactElement {
  return (
    <g>
      <motion.circle
        cx={x}
        cy={y}
        r={18}
        fill={tone}
        opacity={0.25}
        animate={{ r: [14, 26, 14], opacity: [0.35, 0, 0.35] }}
        transition={{ duration: 2.4, repeat: Infinity }}
      />
      <circle cx={x} cy={y} r={9} fill={tone} stroke="white" strokeWidth={3} />
      <text x={x} y={y + 28} textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--leaf-50)">
        {label}
      </text>
    </g>
  );
}

/** The reason the kitchen gave when it rejected the order, if any. */
function rejectionNote(order: CustomerOrderDetail): string | null {
  return order.statusHistory.find((entry) => entry.toStatus === "REJECTED")?.note ?? null;
}
