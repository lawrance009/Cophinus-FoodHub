/**
 * "The basket opens": the first thing a visitor sees, once per browser session.
 *
 *  1. Weave  – basket-orange strips run across the screen, green strips run
 *              down and pass over/under them, weaving a basket out of the page.
 *  2. Drop   – the basket mark falls into the middle and the name drops in
 *              letter by letter, the way food drops into the basket.
 *  3. Unweave – the strips pull away in alternating directions like a market
 *              stall opening its blinds, and the page is underneath.
 *
 * Plays about 2.6s. Any key, click or tap skips it. With reduced motion it
 * never mounts. Purely decorative, so it is hidden from assistive tech.
 */
import type { CSSProperties, ReactElement } from "react";
import { useCallback, useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";

import brandMark from "../../assets/brand/cophinus-mark.webp";
import { easeOutExpo } from "../motion/primitives";

const STORAGE_KEY = "cophinus:opening-seen";
const ROWS = 7;
const COLUMNS = 9;
const NAME = "Cophinus";
/** When the strips start leaving. */
const UNWEAVE_AT_MS = 1900;
/** When the overlay unmounts. */
const DONE_AT_MS = 2700;

const rowColours = ["var(--basket-500)", "var(--basket-600)"];
const columnColours = ["var(--forest-800)", "var(--forest-700)"];
const easeInExpo = [0.7, 0, 0.84, 0] as const;

type Phase = "weave" | "unweave" | "done";

function shouldPlay(): boolean {
  try {
    return window.sessionStorage.getItem(STORAGE_KEY) !== "1";
  } catch {
    return false;
  }
}

export function OpeningScene(): ReactElement | null {
  const reduce = useReducedMotion();
  const [phase, setPhase] = useState<Phase>(() => (shouldPlay() ? "weave" : "done"));

  const finish = useCallback(() => setPhase((current) => (current === "done" ? current : "unweave")), []);

  useEffect(() => {
    if (phase === "done") return undefined;
    try {
      window.sessionStorage.setItem(STORAGE_KEY, "1");
    } catch {
      /* private mode: the scene simply plays again next time */
    }
    // Dev-only: ?hold-opening freezes the woven frame for design review.
    const hold = import.meta.env.DEV && new URLSearchParams(window.location.search).has("hold-opening");
    if (hold) return undefined;
    const unweave = window.setTimeout(finish, UNWEAVE_AT_MS);
    const done = window.setTimeout(() => setPhase("done"), DONE_AT_MS);
    window.addEventListener("keydown", finish);
    return () => {
      window.clearTimeout(unweave);
      window.clearTimeout(done);
      window.removeEventListener("keydown", finish);
    };
    // Runs once for the session's first paint; later phase changes are driven by the timers.
  }, []);

  // Lock page scroll only while the overlay is actually on screen. This component
  // stays mounted after the scene ends (it just renders null), so the lock must
  // follow the phase rather than the component's lifetime.
  const covering = !reduce && phase !== "done";
  useEffect(() => {
    if (!covering) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [covering]);

  useEffect(() => {
    if (phase !== "unweave") return undefined;
    const timer = window.setTimeout(() => setPhase("done"), DONE_AT_MS - UNWEAVE_AT_MS);
    return () => window.clearTimeout(timer);
  }, [phase]);

  if (reduce || phase === "done") return null;

  const leaving = phase === "unweave";
  const cell = `calc(100dvh / ${ROWS})`;

  return (
    <div
      className="fixed inset-0 z-[100] overflow-hidden bg-forest-950"
      aria-hidden="true"
      onPointerDown={finish}
      style={{ cursor: "pointer" }}
    >
      {/* Weft: orange strips across. */}
      {Array.from({ length: ROWS }, (_, row) => {
        const fromLeft = row % 2 === 0;
        return (
          <motion.div
            key={`row-${row}`}
            className="absolute inset-x-0"
            style={{
              top: `calc(${cell} * ${row})`,
              height: cell,
              background: `linear-gradient(to bottom, rgba(255,255,255,.14), transparent 35%, transparent 65%, rgba(0,0,0,.22)), ${rowColours[row % 2]}`,
              originX: fromLeft ? 0 : 1,
            }}
            initial={{ scaleX: 0, x: 0 }}
            animate={leaving ? { scaleX: 1, x: fromLeft ? "105%" : "-105%" } : { scaleX: 1, x: 0 }}
            transition={
              leaving
                ? { duration: 0.75, ease: easeInExpo, delay: Math.abs(row - (ROWS - 1) / 2) * 0.03 }
                : { duration: 0.7, ease: easeOutExpo, delay: row * 0.045 }
            }
          />
        );
      })}

      {/* Warp: green strips down, masked so they pass over every other row. */}
      {Array.from({ length: COLUMNS }, (_, column) => {
        const fromTop = column % 2 === 0;
        const over: CSSProperties = {
          maskImage: `repeating-linear-gradient(to bottom, #000 0, #000 ${cell}, transparent ${cell}, transparent calc(${cell} * 2))`,
          WebkitMaskImage: `repeating-linear-gradient(to bottom, #000 0, #000 ${cell}, transparent ${cell}, transparent calc(${cell} * 2))`,
          maskPosition: column % 2 === 0 ? "0 0" : `0 ${cell}`,
          WebkitMaskPosition: column % 2 === 0 ? "0 0" : `0 ${cell}`,
        };
        return (
          <motion.div
            key={`column-${column}`}
            className="absolute inset-y-0"
            style={{
              left: `calc(100% / ${COLUMNS} * ${column})`,
              width: `calc(100% / ${COLUMNS} + 1px)`,
              background: `linear-gradient(to right, rgba(255,255,255,.10), transparent 30%, transparent 70%, rgba(0,0,0,.28)), ${columnColours[column % 2]}`,
              ...over,
            }}
            // Clip rather than scale: scaling would stretch the over/under mask out of line with the rows.
            initial={{ clipPath: fromTop ? "inset(0% 0% 100% 0%)" : "inset(100% 0% 0% 0%)", y: 0 }}
            animate={leaving ? { clipPath: "inset(0% 0% 0% 0%)", y: fromTop ? "-105%" : "105%" } : { clipPath: "inset(0% 0% 0% 0%)", y: 0 }}
            transition={
              leaving
                ? { duration: 0.75, ease: easeInExpo, delay: Math.abs(column - (COLUMNS - 1) / 2) * 0.03 }
                : { duration: 0.75, ease: easeOutExpo, delay: 0.25 + column * 0.04 }
            }
          />
        );
      })}

      {/* The drop. */}
      <div className="absolute inset-0 flex items-center justify-center">
        <motion.div
          className="flex aspect-square w-[min(82vw,380px)] flex-col items-center justify-center rounded-full bg-forest-950 shadow-[0_0_0_10px_rgba(8,43,23,.35),0_40px_120px_rgba(0,0,0,.55)]"
          initial={{ scale: 0.6, opacity: 0 }}
          animate={leaving ? { scale: 1.15, opacity: 0 } : { scale: 1, opacity: 1 }}
          transition={leaving ? { duration: 0.35, ease: easeInExpo } : { duration: 0.6, ease: easeOutExpo, delay: 0.7 }}
        >
          <motion.img
            src={brandMark}
            alt=""
            className="h-24 w-28 object-contain sm:h-28 sm:w-32"
            initial={{ y: -260, rotate: -14 }}
            animate={{ y: 0, rotate: 0 }}
            transition={{ type: "spring", stiffness: 260, damping: 15, delay: 0.85 }}
          />
          <p
            className="mt-4 flex font-display text-5xl font-extrabold leading-none tracking-[-0.03em] text-leaf-50 sm:text-6xl"
            style={{ fontVariationSettings: '"wdth" 82' }}
          >
            {NAME.split("").map((letter, index) => (
              <motion.span
                key={`${letter}-${index}`}
                className="inline-block"
                initial={{ y: -120, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ type: "spring", stiffness: 420, damping: 17, delay: 1.05 + index * 0.055 }}
              >
                {letter}
              </motion.span>
            ))}
          </p>
          <motion.p
            className="mt-3 text-leaf-50/70"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5, delay: 1.55 }}
          >
            The market in one basket
          </motion.p>
        </motion.div>
      </div>
    </div>
  );
}

