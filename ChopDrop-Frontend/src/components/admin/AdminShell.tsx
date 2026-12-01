/**
 * The admin room: "the night market".
 *
 * A dark forest-green back-of-house with a faint basket weave in the ground,
 * one rail of rooms across the top (no sidebar) and a finder that jumps to any
 * order or customer. The shell loads the platform overview once and shares
 * it, so the rail's counts and the Today room read the same numbers.
 */
import type { FormEvent, ReactElement, ReactNode } from "react";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { LogOut, Search } from "lucide-react";
import { NavLink, useNavigate } from "react-router-dom";
import { toast } from "sonner";

import { getApiErrorMessage } from "../../lib/api/errors";
import { getAdminOverview, type AdminOverview } from "../../lib/api/staff";
import { useAuth } from "../../lib/auth/AuthContext";
import { adminRoutes, publicRoutes } from "../../routes/routes";
import { Logo } from "../brand/Logo";
import { springPop } from "../motion/primitives";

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

type Room = { label: string; to: string; count?: (overview: AdminOverview) => number };

const rooms: Room[] = [
  { label: "Today", to: adminRoutes.dashboard },
  { label: "Orders", to: adminRoutes.orders, count: (o) => o.lateOrders },
  { label: "Customers", to: adminRoutes.customers },
  { label: "Partners", to: adminRoutes.vendors, count: (o) => o.waiting.applications + o.waiting.restaurants },
  { label: "Record", to: adminRoutes.audit },
];

export function AdminShell({
  title,
  intro,
  actions,
  wide = false,
  children,
}: {
  title: string;
  intro?: ReactNode;
  actions?: ReactNode;
  /** Full-bleed rooms (Today) skip the page heading. */
  wide?: boolean;
  children: ReactNode;
}): ReactElement {
  const { accessToken, user, signOut } = useAuth();
  const navigate = useNavigate();
  const [overview, setOverview] = useState<AdminOverview | null>(null);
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

  useEffect(() => {
    document.title = `${title} · Cophinus admin`;
  }, [title]);

  async function handleSignOut(): Promise<void> {
    await signOut();
    void navigate(publicRoutes.staffLogin, { replace: true });
  }

  return (
    <AdminContext.Provider value={{ accessToken: token, overview, refreshOverview }}>
      <div className="admin-room min-h-screen text-leaf-50">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-control focus:bg-leaf-50 focus:px-4 focus:py-2 focus:text-forest-950"
        >
          Skip to content
        </a>

        <header className="sticky top-0 z-40 border-b border-leaf-50/10 bg-forest-950/85 backdrop-blur-md">
          <div className="mx-auto flex max-w-[1480px] flex-wrap items-center gap-x-8 gap-y-2 px-4 py-3 sm:px-8">
            <Logo variant="light" />
            <nav aria-label="Admin rooms" className="order-3 -mx-1 flex w-full gap-1 overflow-x-auto [scrollbar-width:none] lg:order-none lg:w-auto lg:overflow-visible">
              {rooms.map((room) => {
                const count = overview && room.count ? room.count(overview) : 0;
                return (
                  <NavLink
                    key={room.to}
                    to={room.to}
                    end
                    className={({ isActive }) =>
                      `relative shrink-0 px-3 py-2 font-display text-[1.05rem] font-bold tracking-[-0.01em] transition-colors [font-stretch:88%] ${
                        isActive ? "text-leaf-50" : "text-leaf-50/55 hover:text-leaf-50"
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        {room.label}
                        {count > 0 ? (
                          <span className="ml-1.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#e8892f] px-1.5 align-[2px] font-sans text-[0.7rem] font-bold text-forest-950">
                            {count}
                          </span>
                        ) : null}
                        {isActive ? (
                          <motion.span layoutId="admin-room" className="weave-strip absolute inset-x-3 -bottom-[13px] h-[5px]" transition={springPop} />
                        ) : null}
                      </>
                    )}
                  </NavLink>
                );
              })}
            </nav>

            <div className="ml-auto flex items-center gap-3">
              <Finder />
              <span className="hidden text-sm text-leaf-50/50 xl:inline">{user?.email}</span>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="flex h-10 w-10 items-center justify-center rounded-full text-leaf-50/60 transition hover:bg-leaf-50/10 hover:text-leaf-50"
                aria-label="Sign out"
              >
                <LogOut size={18} aria-hidden="true" />
              </button>
            </div>
          </div>
        </header>

        <main id="main" className="mx-auto max-w-[1480px] px-4 pb-24 sm:px-8">
          {wide ? null : (
            <div className="flex flex-wrap items-end justify-between gap-6 pb-8 pt-10">
              <div className="max-w-2xl">
                <h1 className="font-display text-[clamp(2.5rem,5vw,4.25rem)] font-extrabold leading-[0.92] tracking-[-0.035em] [font-stretch:78%]">
                  {title}
                </h1>
                {intro ? <div className="mt-3 text-[1.05rem] leading-relaxed text-leaf-50/65">{intro}</div> : null}
              </div>
              {actions}
            </div>
          )}
          {children}
        </main>
      </div>
    </AdminContext.Provider>
  );
}

/** Jump to an order number, an email or a name. "/" focuses it from anywhere. */
function Finder(): ReactElement {
  const navigate = useNavigate();
  const [value, setValue] = useState("");
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function onKey(event: KeyboardEvent): void {
      const target = event.target as HTMLElement | null;
      if (event.key === "/" && !(target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))) {
        event.preventDefault();
        input.current?.focus();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function submit(event: FormEvent): void {
    event.preventDefault();
    const q = value.trim();
    if (!q) return;
    // An email goes to customers; anything else (order number, name, kitchen) to orders.
    const target = q.includes("@") && !/^CD/i.test(q) ? adminRoutes.customers : adminRoutes.orders;
    void navigate(`${target}?q=${encodeURIComponent(q)}`);
    setValue("");
    input.current?.blur();
  }

  return (
    <form role="search" onSubmit={submit} className="relative hidden sm:block">
      <label htmlFor="admin-finder" className="sr-only">
        Find an order or customer
      </label>
      <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-leaf-50/45" aria-hidden="true" />
      <input
        id="admin-finder"
        ref={input}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder="Find an order or person"
        className="h-10 w-64 rounded-full border border-leaf-50/15 bg-leaf-50/[0.06] pl-10 pr-9 text-sm text-leaf-50 outline-none transition placeholder:text-leaf-50/40 focus:w-80 focus:border-pepper-400/70 focus:bg-leaf-50/10"
      />
      <kbd className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded border border-leaf-50/20 px-1.5 text-[0.7rem] text-leaf-50/45">
        /
      </kbd>
    </form>
  );
}
