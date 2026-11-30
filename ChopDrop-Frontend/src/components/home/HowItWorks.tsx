import type { ReactElement } from "react";
import { useRef } from "react";
import { motion, useScroll, useTransform } from "framer-motion";
import { Banknote, ChefHat, MapPinned, ShoppingBasket } from "lucide-react";

import { Reveal } from "../motion/primitives";

// This content is a real sequence, so it is numbered and joined by a line that
// draws itself as the visitor scrolls through it.
const steps = [
  { icon: MapPinned, title: "Choose your area", body: "Pick your city and neighbourhood. We only show kitchens that can reach you." },
  { icon: ShoppingBasket, title: "Fill your basket", body: "Add dishes from one restaurant. Prices are checked again by our server before you order." },
  { icon: ChefHat, title: "The kitchen cooks", body: "The restaurant accepts and starts preparing. Each step shows up on your order page." },
  { icon: Banknote, title: "Pay when it arrives", body: "Cash on delivery or at pickup. You never enter card details on Cophinus." },
] as const;

export function HowItWorks(): ReactElement {
  const ref = useRef<HTMLOListElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 80%", "end 60%"] });
  const lineScale = useTransform(scrollYProgress, [0, 1], [0, 1]);

  return (
    <section id="how-it-works" className="scroll-mt-24 py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <Reveal>
          <h2 className="max-w-xl text-display-lg font-bold text-ink-900">From the pot to your door, in four steps.</h2>
        </Reveal>

        <ol ref={ref} className="relative mt-14 grid gap-10 md:grid-cols-4 md:gap-6">
          {/* Track + animated fill (horizontal on desktop, vertical on mobile). */}
          <span className="absolute left-7 top-0 h-full w-[3px] rounded-full bg-leaf-100 md:left-0 md:top-7 md:h-[3px] md:w-full" aria-hidden="true" />
          <motion.span
            className="absolute left-7 top-0 hidden h-[3px] w-full origin-left rounded-full bg-basket-500 md:top-7 md:block"
            style={{ scaleX: lineScale }}
            aria-hidden="true"
          />
          <motion.span
            className="absolute left-7 top-0 h-full w-[3px] origin-top rounded-full bg-basket-500 md:hidden"
            style={{ scaleY: lineScale }}
            aria-hidden="true"
          />

          {steps.map((step, index) => (
            <Reveal as="li" key={step.title} delay={index * 0.08} className="relative flex gap-5 md:block">
              <span className="relative z-10 flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-forest-800 text-leaf-50 ring-8 ring-leaf-50">
                <step.icon size={24} aria-hidden="true" />
                <span className="absolute -right-1 -top-1 flex h-6 w-6 items-center justify-center rounded-full bg-pepper-400 text-xs font-extrabold text-ink-900">
                  {index + 1}
                </span>
              </span>
              <div className="md:mt-6">
                <h3 className="text-2xl font-bold text-ink-900">{step.title}</h3>
                <p className="mt-2 max-w-xs leading-7 text-ink-600">{step.body}</p>
              </div>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}
