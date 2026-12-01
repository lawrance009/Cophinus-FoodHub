import type { ReactElement, ReactNode } from "react";
import { motion } from "framer-motion";
import { NavLink } from "react-router-dom";

import { useAuth } from "../../lib/auth/AuthContext";
import { customerRoutes } from "../../routes/routes";
import { PublicPageLayout } from "../layout/PublicPageLayout";
import { easeOutExpo, springPop } from "../motion/primitives";

const tabs = [
  { label: "Overview", to: customerRoutes.dashboard, end: true },
  { label: "Orders", to: customerRoutes.orders, end: false },
  { label: "Profile", to: customerRoutes.profile, end: true },
  { label: "Addresses", to: customerRoutes.addresses, end: true },
] as const;

/**
 * Frame for every customer account page: one title, one tab bar, the page's
 * content below. Pages behind it are already guarded by ProtectedRoute, so
 * they do not repeat signed-out or wrong-role checks.
 */
export function AccountLayout({ title, intro, children }: { title: string; intro?: string; children: ReactNode }): ReactElement {
  const { user } = useAuth();

  return (
    <PublicPageLayout>
      <div className="mx-auto max-w-6xl px-4 pb-24 pt-10 sm:px-6 lg:px-8">
        <motion.h1
          className="text-display-lg font-extrabold text-ink-900"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: easeOutExpo }}
        >
          {title}
        </motion.h1>
        {intro ? <p className="mt-3 max-w-2xl text-lg text-ink-600">{intro}</p> : null}

        <nav aria-label="Your account" className="rail mt-8 flex w-full gap-1 overflow-x-auto rounded-full bg-white p-1 shadow-lift sm:w-fit">
          {tabs.map((tab) => (
            <NavLink
              key={tab.to}
              to={tab.to}
              end={tab.end}
              className={({ isActive }) =>
                `relative shrink-0 rounded-full px-5 py-2.5 text-sm font-semibold transition-colors ${
                  isActive ? "text-leaf-50" : "text-ink-600 hover:text-ink-900"
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive ? <motion.span layoutId="account-tab" className="absolute inset-0 rounded-full bg-forest-800" transition={springPop} /> : null}
                  <span className="relative">{tab.label}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="mt-10">{children}</div>
        <p className="sr-only">Signed in as {user?.email}</p>
      </div>
    </PublicPageLayout>
  );
}

/** Shared input style for account forms. */
export const accountFieldClass =
  "h-12 w-full min-w-0 rounded-control border-2 border-line bg-leaf-50 px-4 text-base text-ink-900 outline-none transition placeholder:text-ink-400 focus:border-forest-800 focus:bg-white disabled:cursor-not-allowed disabled:text-ink-400";
