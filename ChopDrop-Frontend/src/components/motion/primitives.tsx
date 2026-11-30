/**
 * Cophinus motion kit.
 *
 * Every animation in the app is built from these primitives so timing feels
 * like one film instead of a collection of effects. Two rules:
 *  1. Entrances use the same "expo-out" curve and short distances (≤ 28px).
 *  2. Anything continuous (marquee, count-up) stops when the user prefers
 *     reduced motion. MotionConfig reducedMotion="user" handles the rest.
 */
import type { ReactElement, ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import {
  animate,
  motion,
  MotionConfig,
  useInView,
  useMotionValue,
  useReducedMotion,
  useSpring,
  type Variants,
} from "framer-motion";

export const easeOutExpo = [0.16, 1, 0.3, 1] as const;

export const springPop = { type: "spring", stiffness: 520, damping: 28, mass: 0.7 } as const;
export const springSoft = { type: "spring", stiffness: 180, damping: 24 } as const;

export function MotionProvider({ children }: { children: ReactNode }): ReactElement {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

/** Fades and lifts content the first time it scrolls into view. */
export function Reveal({
  children,
  className,
  delay = 0,
  y = 24,
  as = "div",
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  y?: number;
  as?: "div" | "section" | "li" | "article";
}): ReactElement {
  const Component = motion[as];

  return (
    <Component
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -12% 0px" }}
      transition={{ duration: 0.7, ease: easeOutExpo, delay }}
    >
      {children}
    </Component>
  );
}

const staggerParent: Variants = {
  hidden: {},
  shown: { transition: { staggerChildren: 0.07, delayChildren: 0.05 } },
};

export const staggerChild: Variants = {
  hidden: { opacity: 0, y: 22, scale: 0.98 },
  shown: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.6, ease: easeOutExpo } },
};

/** Parent that cascades its <StaggerItem> children in when scrolled into view. */
export function Stagger({
  children,
  className,
  as = "div",
}: {
  children: ReactNode;
  className?: string;
  as?: "div" | "ul";
}): ReactElement {
  const Component = motion[as];

  return (
    <Component
      className={className}
      variants={staggerParent}
      initial="hidden"
      whileInView="shown"
      viewport={{ once: true, margin: "0px 0px -10% 0px" }}
    >
      {children}
    </Component>
  );
}

export function StaggerItem({
  children,
  className,
  as = "div",
}: {
  children: ReactNode;
  className?: string;
  as?: "div" | "li";
}): ReactElement {
  const Component = motion[as];

  return (
    <Component className={className} variants={staggerChild}>
      {children}
    </Component>
  );
}

/** Wraps each routed page: a short lift-in so navigation reads as a scene change. */
export function PageTransition({ children }: { children: ReactNode }): ReactElement {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.45, ease: easeOutExpo }}
    >
      {children}
    </motion.div>
  );
}

/** Pulls its child slightly toward the pointer. Pointer devices only. */
export function Magnetic({
  children,
  strength = 0.25,
  className,
}: {
  children: ReactNode;
  strength?: number;
  className?: string;
}): ReactElement {
  const x = useSpring(useMotionValue(0), springSoft);
  const y = useSpring(useMotionValue(0), springSoft);
  const reduce = useReducedMotion();

  return (
    <motion.div
      className={className ?? "inline-flex"}
      style={{ x, y }}
      onPointerMove={(event) => {
        if (reduce || event.pointerType !== "mouse") return;
        const rect = event.currentTarget.getBoundingClientRect();
        x.set((event.clientX - rect.left - rect.width / 2) * strength);
        y.set((event.clientY - rect.top - rect.height / 2) * strength);
      }}
      onPointerLeave={() => {
        x.set(0);
        y.set(0);
      }}
    >
      {children}
    </motion.div>
  );
}

/** Counts up to `value` once visible. Renders the final value immediately with reduced motion. */
export function CountUp({
  value,
  format = (n) => Math.round(n).toLocaleString("en-US"),
  className,
}: {
  value: number;
  format?: (value: number) => string;
  className?: string;
}): ReactElement {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const reduce = useReducedMotion();
  const [display, setDisplay] = useState(() => format(reduce ? value : 0));

  useEffect(() => {
    if (!inView) return;
    if (reduce) {
      setDisplay(format(value));
      return;
    }
    const controls = animate(0, value, {
      duration: 1.4,
      ease: easeOutExpo,
      onUpdate: (latest) => setDisplay(format(latest)),
    });
    return () => controls.stop();
  }, [inView, value, reduce, format]);

  return (
    <span ref={ref} className={className}>
      {display}
    </span>
  );
}

/** Infinite horizontal ticker. Static row when reduced motion is on. */
export function Marquee({
  children,
  className,
  seconds = 40,
}: {
  children: ReactNode;
  className?: string;
  seconds?: number;
}): ReactElement {
  const reduce = useReducedMotion();

  return (
    <div className={`overflow-hidden ${className ?? ""}`}>
      <motion.div
        className="flex w-max"
        animate={reduce ? undefined : { x: ["0%", "-50%"] }}
        transition={{ duration: seconds, ease: "linear", repeat: Infinity }}
      >
        <div className="flex shrink-0">{children}</div>
        <div className="flex shrink-0" aria-hidden="true">
          {children}
        </div>
      </motion.div>
    </div>
  );
}
