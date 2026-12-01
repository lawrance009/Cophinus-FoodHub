/**
 * The admin workspace: a fixed sidebar on wide screens (a drawer on phones),
 * a slim top bar with the page title, and the page itself. The shell loads the
 * platform overview once and shares it, so the sidebar badges and the
 * dashboard read the same numbers.
 */
import type { ReactElement, ReactNode } from "react";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ClipboardList,
  FileClock,
  LayoutDashboard,
  LogOut,
  Menu,
  ScrollText,
  Store,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { NavLink, useNavigate } from "react-router-dom";
import { toast } from "sonner";

import { getApiErrorMessage } from "../../lib/api/errors";
import { getAdminOverview, type AdminOverview } from "../../lib/api/staff";
import { useAuth } from "../../lib/auth/AuthContext";
import { adminRoutes, publicRoutes } from "../../routes/routes";
import { Logo } from "../brand/Logo";
import { easeOutExpo } from "../motion/primitives";

type AdminContextValue = {
  accessToken: string;
  overview: AdminOverview | null;
  refreshOverview: () => Promise<void>;
};

const AdminContext = createContext<AdminContextValue | undefined>(undefined);

export function useAdmin(): AdminContextValue {
  const value = useContext(AdminContext);
  if (!value) throw new Error("useAdmin must be used inside AdminShell");
  return value;
}

type NavItem = { label: string; to: string; icon: LucideIcon; badge?: (overview: AdminOverview) => number; soon?: boolean };

const navGroups: { title: string; items: NavItem[] }[] = [
  {
    title: "Platform",
    items: [{ label: "Overview", to: adminRoutes.dashboard, icon: LayoutDashboard }],
  },
  {
    title: "Partners",
    items: [
      { label: "Applications", to: adminRoutes.vendors, icon: FileClock, badge: (o) => o.waiting.applications },
      { label: "Restaurants", to: adminRoutes.restaurants, icon: Store, badge: (o) => o.waiting.restaurants },
    ],
  },
  {
    title: "Operations",
    items: [
      { label: "Orders", to: adminRoutes.orders, icon: ClipboardList, soon: true },
      { label: "Customers", to: adminRoutes.customers, icon: Users, soon: true },
      { label: "Audit log", to: adminRoutes.audit, icon: ScrollText, soon: true },
    ],
  },
];

export function AdminShell({
  title,
  description,
  actions,
  children,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
}): ReactElement {
  const { accessToken, user, signOut } = useAuth();
  const navigate = useNavigate();
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const token = accessToken ?? "";

  const refreshOverview = useCallback(async () => {
    if (!token) return;
    try {
      setOverview(await getAdminOverview(token));
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    }
  }, [token]);

  useEffect(() => {
    void refreshOverview();
  }, [refreshOverview]);

  async function handleSignOut(): Promise<void> {
    await signOut();
    void navigate(publicRoutes.staffLogin, { replace: true });
  }

  const sidebar = (
    <div className="flex h-full flex-col bg-forest-950 text-leaf-50">
      <div className="flex h-16 items-center px-5">
        <Logo variant="light" />
      </div>
      <nav aria-label="Admin" className="flex-1 overflow-y-auto px-3 pb-4">
        {navGroups.map((group) => (
          <div key={group.title} className="mt-5">
            <p className="px-3 pb-2 text-[0.7rem] font-semibold uppercase tracking-wider text-leaf-50/40">{group.title}</p>
            <ul className="grid gap-0.5">
              {group.items.map((item) => (
                <li key={item.to}>
                  <SidebarLink item={item} overview={overview} onNavigate={() => setDrawerOpen(false)} />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      <div className="border-t border-white/10 p-3">
        <div className="flex items-center gap-3 rounded-control px-3 py-2">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-leaf-50/10 text-sm font-bold uppercase">
            {user?.email.charAt(0) ?? "A"}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold">{user?.email}</span>
            <span className="block text-xs text-leaf-50/50">{user?.role === "SUPER_ADMIN" ? "Super admin" : "Admin"}</span>
          </span>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="flex h-9 w-9 items-center justify-center rounded-full text-leaf-50/60 transition hover:bg-white/10 hover:text-white"
            aria-label="Sign out"
          >
            <LogOut size={17} aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <AdminContext.Provider value={{ accessToken: token, overview, refreshOverview }}>
      <div className="min-h-screen bg-[#f4f6f1]">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-control focus:bg-white focus:px-4 focus:py-2">
          Skip to content
        </a>

        {/* Sidebar: fixed on wide screens. */}
        <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">{sidebar}</aside>

        {/* Sidebar: drawer on phones and tablets. */}
        <AnimatePresence>
          {drawerOpen ? (
            <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Admin menu">
              <motion.button
                type="button"
                aria-label="Close menu"
                className="absolute inset-0 bg-forest-950/50"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setDrawerOpen(false)}
              />
              <motion.aside
                className="absolute inset-y-0 left-0 w-72"
                initial={{ x: "-100%" }}
                animate={{ x: 0 }}
                exit={{ x: "-100%" }}
                transition={{ duration: 0.4, ease: easeOutExpo }}
              >
                {sidebar}
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="absolute right-3 top-4 flex h-9 w-9 items-center justify-center rounded-full text-leaf-50/70 hover:bg-white/10"
                  aria-label="Close menu"
                >
                  <X size={18} aria-hidden="true" />
                </button>
              </motion.aside>
            </div>
          ) : null}
        </AnimatePresence>

        <div className="lg:pl-64">
          <header className="sticky top-0 z-20 border-b border-line bg-white/85 backdrop-blur">
            <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:px-8">
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                className="-ml-2 flex h-10 w-10 items-center justify-center rounded-full text-ink-900 hover:bg-leaf-100 lg:hidden"
                aria-label="Open menu"
              >
                <Menu size={20} aria-hidden="true" />
              </button>
              <h1 className="min-w-0 flex-1 truncate text-lg font-bold text-ink-900">{title}</h1>
              {actions}
            </div>
          </header>
          <main id="main" className="mx-auto max-w-7xl px-4 py-6 sm:px-8 sm:py-8">
            {description ? <p className="mb-6 max-w-3xl text-sm text-ink-600">{description}</p> : null}
            {children}
          </main>
        </div>
      </div>
    </AdminContext.Provider>
  );
}

function SidebarLink({ item, overview, onNavigate }: { item: NavItem; overview: AdminOverview | null; onNavigate: () => void }): ReactElement {
  const Icon = item.icon;
  if (item.soon) {
    return (
      <span className="flex items-center gap-3 rounded-control px-3 py-2 text-sm font-medium text-leaf-50/35" aria-disabled="true">
        <Icon size={18} aria-hidden="true" />
        <span className="flex-1">{item.label}</span>
        <span className="rounded-full bg-white/5 px-2 py-0.5 text-[0.65rem] font-semibold uppercase tracking-wide">Soon</span>
      </span>
    );
  }
  const count = overview && item.badge ? item.badge(overview) : 0;
  return (
    <NavLink
      to={item.to}
      onClick={onNavigate}
      className={({ isActive }) =>
        `flex items-center gap-3 rounded-control px-3 py-2 text-sm font-medium transition-colors ${
          isActive ? "bg-leaf-50 text-forest-950" : "text-leaf-50/75 hover:bg-white/5 hover:text-white"
        }`
      }
    >
      <Icon size={18} aria-hidden="true" />
      <span className="flex-1">{item.label}</span>
      {count > 0 ? (
        <span className="min-w-5 rounded-full bg-basket-500 px-1.5 text-center text-xs font-bold tabular-nums text-white">{count}</span>
      ) : null}
    </NavLink>
  );
}
