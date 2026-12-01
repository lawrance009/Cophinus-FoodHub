import type { ReactElement } from "react";
import { useEffect, useState } from "react";
import { AnimatePresence, motion, useAnimationControls, useMotionValueEvent, useScroll } from "framer-motion";
import { Menu, ShoppingBasket, X } from "lucide-react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";

import { useAuth } from "../../lib/auth/AuthContext";
import { useCartUi } from "../../lib/cart/CartUiContext";
import { useGuestCart } from "../../lib/cart/GuestCartContext";
import { adminRoutes, customerRoutes, publicRoutes, vendorRoutes } from "../../routes/routes";
import { Logo } from "../brand/Logo";
import { easeOutExpo, springPop } from "../motion/primitives";
import { ButtonLink } from "../ui/Button";

const navLinks = [
  { label: "Restaurants", href: publicRoutes.restaurants },
  { label: "How it works", href: `${publicRoutes.home}#how-it-works` },
  { label: "Sell on Cophinus", href: publicRoutes.vendorApply },
  { label: "About", href: publicRoutes.about },
] as const;

export function SiteHeader(): ReactElement {
  const [isOpen, setIsOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const { isAuthenticated, signOut, user } = useAuth();
  // Partners land in their own workspace, not the customer account pages.
  const accountHref =
    user?.role === "VENDOR" ? vendorRoutes.orders : user?.role === "ADMIN" || user?.role === "SUPER_ADMIN" ? adminRoutes.dashboard : customerRoutes.dashboard;
  const accountLabel = user && user.role !== "CUSTOMER" ? "Workspace" : "My account";
  const { itemCount } = useGuestCart();
  const { openDrawer, cartTargetRef, landedCount } = useCartUi();
  const basketControls = useAnimationControls();
  const location = useLocation();
  const navigate = useNavigate();
  const { scrollY } = useScroll();

  useMotionValueEvent(scrollY, "change", (latest) => setIsScrolled(latest > 12));

  useEffect(() => setIsOpen(false), [location.pathname]);

  // Wobble the basket each time a dish lands in it.
  useEffect(() => {
    if (landedCount === 0) return;
    void basketControls.start({
      rotate: [0, -14, 10, -6, 0],
      scale: [1, 1.18, 1],
      transition: { duration: 0.6 },
    });
  }, [landedCount, basketControls]);

  async function handleSignOut(): Promise<void> {
    await signOut();
    void navigate(publicRoutes.home, { replace: true });
  }

  return (
    <header
      className={`sticky top-0 z-40 transition-[background-color,box-shadow,backdrop-filter] duration-500 ${
        isScrolled || isOpen ? "bg-leaf-50/85 shadow-[0_1px_0_var(--line)] backdrop-blur-xl" : "bg-transparent"
      }`}
    >
      <div className="mx-auto flex h-[var(--header-height)] max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Logo />

        <nav className="hidden items-center gap-1 lg:flex" aria-label="Primary">
          {navLinks.map((link) => (
            <NavLink
              key={link.label}
              to={link.href}
              className={({ isActive }) =>
                `relative rounded-control px-3.5 py-2 text-[0.95rem] font-semibold transition-colors ${
                  isActive && !link.href.includes("#") ? "text-forest-800" : "text-ink-600 hover:text-ink-900"
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {link.label}
                  {isActive && !link.href.includes("#") ? (
                    <motion.span
                      layoutId="nav-underline"
                      className="absolute inset-x-3.5 -bottom-0.5 h-[3px] rounded-full bg-basket-500"
                      transition={springPop}
                    />
                  ) : null}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <div className="hidden items-center gap-2 lg:flex">
            {isAuthenticated ? (
              <>
                <ButtonLink to={accountHref} variant="ghost" size="sm">
                  {accountLabel}
                </ButtonLink>
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="rounded-control px-3 py-2 text-sm font-semibold text-ink-600 hover:text-ink-900"
                >
                  Sign out
                </button>
              </>
            ) : (
              <ButtonLink to={publicRoutes.auth} variant="ghost" size="sm">
                Sign in
              </ButtonLink>
            )}
          </div>

          <button
            type="button"
            ref={(node) => {
              cartTargetRef.current = node;
            }}
            onClick={openDrawer}
            className="relative flex h-11 items-center gap-2 rounded-control bg-forest-800 pl-3 pr-4 text-sm font-bold text-leaf-50 shadow-lift transition hover:bg-forest-900"
            aria-label={`Open basket, ${itemCount} item${itemCount === 1 ? "" : "s"}`}
          >
            <motion.span animate={basketControls} className="flex">
              <ShoppingBasket size={19} aria-hidden="true" />
            </motion.span>
            <span className="hidden sm:inline">Basket</span>
            <AnimatePresence>
              {itemCount > 0 ? (
                <motion.span
                  key={itemCount}
                  initial={{ scale: 0.3, y: -6, opacity: 0 }}
                  animate={{ scale: 1, y: 0, opacity: 1 }}
                  exit={{ scale: 0, opacity: 0 }}
                  transition={springPop}
                  className="absolute -right-2 -top-2 flex h-6 min-w-6 items-center justify-center rounded-full bg-pepper-400 px-1.5 text-xs font-extrabold text-ink-900 ring-2 ring-leaf-50"
                >
                  {itemCount}
                </motion.span>
              ) : null}
            </AnimatePresence>
          </button>

          <button
            type="button"
            className="flex h-11 w-11 items-center justify-center rounded-control text-ink-900 hover:bg-leaf-100 lg:hidden"
            onClick={() => setIsOpen((value) => !value)}
            aria-label={isOpen ? "Close menu" : "Open menu"}
            aria-expanded={isOpen}
          >
            {isOpen ? <X aria-hidden="true" size={22} /> : <Menu aria-hidden="true" size={22} />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {isOpen ? (
          <motion.nav
            className="overflow-hidden border-t border-line lg:hidden"
            aria-label="Mobile"
            initial={{ height: 0 }}
            animate={{ height: "auto" }}
            exit={{ height: 0 }}
            transition={{ duration: 0.45, ease: easeOutExpo }}
          >
            <ul className="mx-auto grid max-w-7xl gap-1 px-4 py-4">
              {[...navLinks, isAuthenticated ? { label: accountLabel, href: accountHref } : { label: "Sign in", href: publicRoutes.auth }].map(
                (link, index) => (
                  <motion.li
                    key={link.label}
                    initial={{ opacity: 0, x: -16 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.05 + index * 0.05, duration: 0.4, ease: easeOutExpo }}
                  >
                    <Link
                      to={link.href}
                      className="block rounded-control px-3 py-3 font-display text-2xl font-bold text-ink-900 hover:bg-leaf-100"
                    >
                      {link.label}
                    </Link>
                  </motion.li>
                ),
              )}
              {isAuthenticated ? (
                <li>
                  <button
                    type="button"
                    onClick={() => void handleSignOut()}
                    className="w-full rounded-control px-3 py-3 text-left font-semibold text-ink-600 hover:bg-leaf-100"
                  >
                    Sign out
                  </button>
                </li>
              ) : null}
            </ul>
          </motion.nav>
        ) : null}
      </AnimatePresence>
    </header>
  );
}
