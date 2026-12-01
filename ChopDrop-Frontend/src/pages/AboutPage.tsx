import type { ReactElement } from "react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";

import { ToghuBand } from "../components/brand/ToghuBand";
import { PublicPageLayout } from "../components/layout/PublicPageLayout";
import { easeOutExpo, Reveal, Stagger, StaggerItem } from "../components/motion/primitives";
import { ButtonLink } from "../components/ui/Button";
import { useLocations } from "../lib/hooks/useLocations";
import { publicRoutes } from "../routes/routes";
import tote from "../assets/images/cophinus-tote.webp";

const beliefs = [
  {
    title: "Your neighbourhood already cooks the best food.",
    body: "Mama's ndolé down the road, the soya spot everyone argues about, the fish grilled by the beach. Cophinus puts those kitchens on your phone instead of chasing a franchise menu.",
  },
  {
    title: "Paying should be the easy part.",
    body: "No card, no wallet to top up. You pay cash when the food reaches you, or when you collect it.",
  },
  {
    title: "You should know where your food is.",
    body: "Every order shows each step as the kitchen works: confirmed, cooking, ready, on its way. No guessing, no calling to ask.",
  },
  {
    title: "Kitchens should be able to trust us too.",
    body: "Every restaurant is reviewed before it goes live, runs its own order board, and decides when it is open.",
  },
] as const;

export function AboutPage(): ReactElement {
  const locations = useLocations();

  return (
    <PublicPageLayout>
      {/* The name, explained. */}
      <section className="mx-auto grid max-w-7xl items-center gap-10 px-4 pb-16 pt-12 sm:px-6 lg:grid-cols-[1.2fr_1fr] lg:px-8 lg:pt-20">
        <div>
          <motion.h1
            className="text-display-xl font-extrabold text-ink-900"
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, ease: easeOutExpo }}
          >
            A basket for the whole market.
          </motion.h1>
          <motion.p
            className="mt-6 max-w-xl text-xl leading-9 text-ink-600"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, ease: easeOutExpo, delay: 0.12 }}
          >
            <em className="font-display not-italic text-forest-800">Cophinus</em> is the old word for a woven basket, the kind
            carried home from the market full of everything good. We are building that basket for Cameroon, filled by the
            kitchens in your own neighbourhood.
          </motion.p>
        </div>
        <motion.img
          src={tote}
          alt="A Cophinus tote bag full of fresh food"
          className="mx-auto w-full max-w-sm rounded-stage shadow-float"
          initial={{ y: -60, rotate: -8, opacity: 0 }}
          animate={{ y: 0, rotate: -3, opacity: 1 }}
          transition={{ type: "spring", stiffness: 120, damping: 13, delay: 0.2 }}
        />
      </section>

      {/* What we believe. */}
      <section className="bg-forest-950 text-leaf-50">
        <ToghuBand height={20} />
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <Reveal>
            <h2 className="max-w-2xl text-display-lg font-bold">Why we are building it.</h2>
          </Reveal>
          <div className="mt-14 grid gap-x-16 gap-y-12 md:grid-cols-2">
            {beliefs.map((belief, index) => (
              <Reveal key={belief.title} delay={index * 0.06}>
                <h3 className="text-2xl font-bold leading-snug">{belief.title}</h3>
                <p className="mt-3 max-w-lg text-lg leading-8 text-leaf-50/75">{belief.body}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Where we are. */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <Reveal>
          <h2 className="max-w-2xl text-display-lg font-bold text-ink-900">From Douala to Maroua.</h2>
          <p className="mt-4 max-w-xl text-lg text-ink-600">
            {locations.length > 0 ? `${locations.length} cities and counting.` : "Cities across Cameroon."} Pick yours when you
            search and we only show kitchens that can reach you.
          </p>
        </Reveal>
        <Stagger className="mt-12 flex flex-wrap gap-x-10 gap-y-4">
          {locations.map((location) => (
            <StaggerItem key={location.city}>
              <Link
                to={`${publicRoutes.restaurants}?city=${encodeURIComponent(location.city)}`}
                className="group block font-display text-[clamp(2rem,5vw,3.75rem)] font-extrabold leading-none text-forest-800 transition-colors hover:text-basket-500"
                style={{ fontVariationSettings: '"wdth" 82' }}
              >
                {location.city}
                <span className="mt-1 block font-sans text-sm font-normal text-ink-400 transition-colors group-hover:text-ink-600">
                  {location.areas.slice(0, 3).join(", ")}
                  {location.areas.length > 3 ? " and more" : ""}
                </span>
              </Link>
            </StaggerItem>
          ))}
        </Stagger>
      </section>

      {/* Who builds it, and what to do next. */}
      <section className="mx-auto max-w-7xl px-4 pb-24 sm:px-6 lg:px-8">
        <div className="grid gap-10 rounded-stage bg-leaf-100 p-8 sm:p-12 lg:grid-cols-[1.4fr_1fr] lg:items-end">
          <Reveal>
            <h2 className="text-display-md font-bold text-ink-900">Hungry, or cooking?</h2>
            <p className="mt-3 max-w-xl text-lg text-ink-600">
              Cophinus is built in Cameroon by the NexSolveX team. Order from a kitchen near you, or put your own kitchen on
              every phone in the city.
            </p>
          </Reveal>
          <div className="flex flex-col gap-3 sm:flex-row lg:justify-end">
            <ButtonLink to={publicRoutes.restaurants} size="lg">
              Find food near me
            </ButtonLink>
            <ButtonLink to={publicRoutes.vendorApply} variant="outline" size="lg">
              Sell on Cophinus
            </ButtonLink>
          </div>
        </div>
      </section>
    </PublicPageLayout>
  );
}
