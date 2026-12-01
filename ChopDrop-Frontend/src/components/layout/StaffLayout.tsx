import type { ReactElement, ReactNode } from "react";
import { motion } from "framer-motion";
import { LogOut } from "lucide-react";
import { NavLink, useNavigate } from "react-router-dom";

import { useAuth } from "../../lib/auth/AuthContext";
import { publicRoutes } from "../../routes/routes";
import { Logo } from "../brand/Logo";
import { springPop } from "../motion/primitives";

export type StaffNavItem = { label: string; to: string };

/** The partner workspace: a dark "back of house" bar over a calm working surface. */
export function StaffLayout({
  nav,
  aside,
  children,
}: {
  nav: StaffNavItem[];
  /** Right side of the bar, e.g. the kitchen's open/closed switch. */
  aside?: ReactNode;
  children: ReactNode;
}): ReactElement {
  const { signOut, user } = useAuth();
  const navigate = useNavigate();

  async function handleSignOut(): Promise<void> {
    await signOut();
    void navigate(publicRoutes.staffLogin, { replace: true });
  }

  return (
    <div className="flex min-h-screen flex-col bg-leaf-50">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-control focus:bg-white focus:px-4 focus:py-2">
        Skip to content
      </a>
      <header className="sticky top-0 z-40 bg-forest-950 text-leaf-50">
        <div className="mx-auto flex max-w-[1500px] flex-wrap items-center gap-x-8 gap-y-3 px-4 py-3 sm:px-6">
          <Logo variant="light" />
          <nav aria-label="Workspace" className="flex gap-1">
            {nav.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `relative rounded-full px-4 py-2 text-sm font-semibold transition-colors ${isActive ? "text-forest-950" : "text-leaf-50/75 hover:text-white"}`
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive ? <motion.span layoutId="staff-nav" className="absolute inset-0 rounded-full bg-leaf-50" transition={springPop} /> : null}
                    <span className="relative">{item.label}</span>
                  </>
                )}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-4">
            {aside}
            <span className="hidden text-sm text-leaf-50/60 md:inline">{user?.email}</span>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="flex h-10 w-10 items-center justify-center rounded-full text-leaf-50/75 transition hover:bg-white/10 hover:text-white"
              aria-label="Sign out"
            >
              <LogOut size={18} aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>
      <main id="main" className="flex-1">
        {children}
      </main>
    </div>
  );
}
