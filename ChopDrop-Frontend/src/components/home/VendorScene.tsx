import type { ReactElement } from "react";
import { useRef } from "react";
import { motion, useScroll, useTransform } from "framer-motion";

import tote from "../../assets/images/cophinus-tote.webp";
import { publicRoutes } from "../../routes/routes";
import { Magnetic, Reveal } from "../motion/primitives";
import { ButtonLink } from "../ui/Button";

const promises = [
  "No signup fee while we launch in your city",
  "Orders arrive on a live board you control",
  "You set your menu, prices and opening hours",
];

export function VendorScene(): ReactElement {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const toteY = useTransform(scrollYProgress, [0, 1], [80, -80]);
  const toteRotate = useTransform(scrollYProgress, [0, 1], [-10, 6]);

  return (
    <section ref={ref} className="px-4 pb-20 sm:px-6 sm:pb-28 lg:px-8">
      <div className="weave relative mx-auto grid max-w-7xl items-center gap-10 overflow-hidden rounded-stage bg-forest-800 px-6 py-14 text-leaf-50 sm:px-12 lg:grid-cols-[1.1fr_0.9fr] lg:py-20">
        <div className="relative z-10">
          <Reveal>
            <h2 className="max-w-lg text-display-lg font-bold">Cook for the whole city.</h2>
            <p className="mt-5 max-w-md text-lg leading-8 text-leaf-50/80">
              Bring your kitchen to customers across your neighbourhood. We review every restaurant before it goes live, so
              customers trust what they order.
            </p>
          </Reveal>
          <ul className="mt-8 grid gap-3">
            {promises.map((line, index) => (
              <Reveal as="li" key={line} delay={0.1 + index * 0.08} className="flex items-center gap-3 text-leaf-50/90">
                <span className="h-2.5 w-2.5 rotate-45 bg-pepper-400" aria-hidden="true" />
                {line}
              </Reveal>
            ))}
          </ul>
          <Magnetic className="mt-10 inline-flex">
            <ButtonLink to={publicRoutes.vendorApply} variant="warm" size="lg">
              Apply to sell
            </ButtonLink>
          </Magnetic>
        </div>
        <motion.img
          src={tote}
          alt="Cophinus delivery tote filled with fresh produce"
          className="relative mx-auto w-full max-w-sm rounded-card shadow-float"
          style={{ y: toteY, rotate: toteRotate }}
          loading="lazy"
        />
      </div>
    </section>
  );
}
