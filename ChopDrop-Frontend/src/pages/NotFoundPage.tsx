import type { ReactElement } from "react";
import { motion } from "framer-motion";
import { ShoppingBasket } from "lucide-react";

import { PublicPageLayout } from "../components/layout/PublicPageLayout";
import { ButtonLink } from "../components/ui/Button";
import { publicRoutes } from "../routes/routes";

export function NotFoundPage(): ReactElement {
  return (
    <PublicPageLayout>
      <section className="mx-auto flex min-h-[60vh] max-w-2xl flex-col items-center justify-center px-4 py-20 text-center">
        <motion.span
          className="flex h-24 w-24 items-center justify-center rounded-full bg-leaf-100 text-forest-800"
          initial={{ y: -80, rotate: -25, opacity: 0 }}
          animate={{ y: 0, rotate: 12, opacity: 1 }}
          transition={{ type: "spring", stiffness: 220, damping: 9 }}
        >
          <ShoppingBasket size={44} aria-hidden="true" />
        </motion.span>
        <h1 className="mt-8 text-display-lg font-extrabold text-ink-900">This basket is empty.</h1>
        <p className="mt-4 text-lg text-ink-600">The page you were looking for isn't here. It may have moved, or the link is old.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <ButtonLink to={publicRoutes.restaurants}>Find food near me</ButtonLink>
          <ButtonLink to={publicRoutes.home} variant="ghost">
            Go to the homepage
          </ButtonLink>
        </div>
      </section>
    </PublicPageLayout>
  );
}
