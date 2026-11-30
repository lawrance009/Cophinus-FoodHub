/**
 * The signature scene: real dishes from the marketplace drop, one after another,
 * into the Cophinus basket. It is the brand promise ("the market, in one
 * basket") played out as motion, so it is the only looping animation on the page.
 */
import type { ReactElement } from "react";
import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Link } from "react-router-dom";

import brandMark from "../../assets/brand/cophinus-mark.webp";
import { formatXaf } from "../../lib/format";
import { getFoodImage } from "../../lib/images";
import { publicRoutes } from "../../routes/routes";
import type { MenuItemSummary } from "../../types/discovery";

const DROP_INTERVAL_MS = 3400;

export function HeroStage({ meals }: { meals: MenuItemSummary[] }): ReactElement {
  const reduce = useReducedMotion();
  const [index, setIndex] = useState(0);
  const playable = meals.filter((meal) => meal.imageUrl);

  useEffect(() => {
    if (reduce || playable.length < 2) return;
    const timer = window.setInterval(() => setIndex((value) => (value + 1) % playable.length), DROP_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [reduce, playable.length]);

  const current = playable[index % Math.max(playable.length, 1)];

  return (
    <div className="relative mx-auto aspect-square w-full max-w-[560px]">
      {/* The stage: a forest disc with woven texture and a slow-turning ring of leaf dots. */}
      <div className="weave absolute inset-[6%] rounded-full bg-forest-800 shadow-float" />
      <motion.svg
        viewBox="0 0 100 100"
        className="absolute inset-[2%]"
        aria-hidden="true"
        animate={reduce ? undefined : { rotate: 360 }}
        transition={{ duration: 80, repeat: Infinity, ease: "linear" }}
      >
        <circle
          cx="50"
          cy="50"
          r="48"
          fill="none"
          stroke="var(--leaf-300)"
          strokeWidth="0.6"
          strokeDasharray="0.1 3.2"
          strokeLinecap="round"
        />
      </motion.svg>

      {/* Basket — sits at the bottom of the stage and bounces when a dish lands. */}
      {/* Centering lives on plain wrappers: Framer Motion owns `transform` on motion elements. */}
      <div className="absolute inset-x-0 bottom-[3%] flex justify-center">
        <motion.img
          key={`basket-${index}`}
          src={brandMark}
          alt=""
          aria-hidden="true"
          className="w-[62%] drop-shadow-[0_24px_30px_rgb(8_43_23/0.45)]"
          initial={false}
          animate={reduce ? undefined : { scaleY: [1, 0.92, 1.03, 1], y: [0, 6, -2, 0] }}
          transition={{ duration: 0.6, delay: 1.05 }}
          style={{ originY: 1 }}
        />
      </div>

      <div className="absolute inset-x-0 top-[13%] flex justify-center">
        <AnimatePresence mode="wait">
          {current ? (
            <motion.div
              key={current.id}
              className="relative w-[44%]"
              initial={reduce ? { opacity: 0 } : { y: "-130%", rotate: -18, opacity: 0 }}
              animate={reduce ? { opacity: 1 } : { y: "0%", rotate: 0, opacity: 1 }}
              exit={
                reduce
                  ? { opacity: 0 }
                  : { y: "75%", scale: 0.3, opacity: 0, transition: { duration: 0.5, ease: [0.5, 0, 0.75, 0] } }
              }
              transition={{ type: "spring", stiffness: 140, damping: 13, mass: 0.9 }}
            >
              <Link
                to={publicRoutes.foodDetail.replace(":id", current.id)}
                className="block focus-visible:outline-offset-8"
                aria-label={`${current.name}, ${formatXaf(current.priceXaf)}, from ${current.restaurantName}`}
              >
                <img
                  src={getFoodImage(current.imageUrl)}
                  alt=""
                  className="aspect-square w-full rounded-full object-cover shadow-float ring-[10px] ring-leaf-50"
                  width={260}
                  height={260}
                />
                <motion.span
                  className="absolute -right-[18%] -top-[6%] block w-max max-w-[160px] sm:-right-[38%] sm:top-[8%] sm:max-w-[220px] origin-left rounded-control bg-pepper-400 px-3.5 py-2 text-left text-ink-900 shadow-lift"
                  initial={{ scale: 0, rotate: -12 }}
                  animate={{ scale: 1, rotate: 4 }}
                  transition={{ type: "spring", stiffness: 420, damping: 16, delay: 0.55 }}
                >
                  <span className="block font-display text-lg font-bold leading-tight">{current.name}</span>
                  <span className="block text-sm font-semibold">{formatXaf(current.priceXaf)}</span>
                </motion.span>
                <motion.span
                  className="absolute -left-[16%] bottom-[2%] block w-max max-w-[170px] sm:-left-[30%] sm:max-w-[200px] rounded-control bg-white px-3 py-1.5 text-sm font-semibold text-ink-600 shadow-lift"
                  initial={{ opacity: 0, x: -14 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.75, duration: 0.5 }}
                >
                  {current.restaurantName}
                </motion.span>
              </Link>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </div>
  );
}
