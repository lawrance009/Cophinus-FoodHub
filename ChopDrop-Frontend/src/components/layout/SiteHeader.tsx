import type { ReactElement } from "react";
import { useState } from "react";
import { Menu, ShoppingBag, X } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import { useAuth } from "../../lib/auth/AuthContext";
import { useGuestCart } from "../../lib/cart/GuestCartContext";
import { publicRoutes } from "../../routes/routes";
import { Logo } from "../brand/Logo";

const navLinks = [
  { label: "Home", href: publicRoutes.home },
  { label: "Restaurants", href: publicRoutes.restaurants },
  { label: "How It Works", href: `${publicRoutes.home}#how-it-works` },
  { label: "About", href: publicRoutes.about },
] as const;

export function SiteHeader(): ReactElement {
  const [isOpen, setIsOpen] = useState(false);
  const { isAuthenticated, signOut } = useAuth();
  const { itemCount } = useGuestCart();
  const location = useLocation();
  const navigate = useNavigate();

  async function handleSignOut(): Promise<void> {
    await signOut();
    setIsOpen(false);
    void navigate(publicRoutes.home, { replace: true });
  }

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--gray-border)] bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
        <Logo />

        <nav
          className="hidden items-center gap-8 text-sm font-extrabold text-[var(--dark)] lg:flex"
          aria-label="Primary"
        >
          {navLinks.map((link) => (
            <Link
              key={link.label}
              to={link.href}
              className={
                link.href === location.pathname
                  ? "text-[var(--green-primary)]"
                  : "hover:text-[var(--green-primary)]"
              }
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-3 lg:flex">
          <Link
            to={publicRoutes.vendorApply}
            className="inline-flex h-11 items-center justify-center rounded-chopdrop border border-[var(--green-primary)] px-5 text-sm font-extrabold text-[var(--green-primary)]"
          >
            Become a Vendor
          </Link>
          {isAuthenticated ? (
            <button
              type="button"
              onClick={() => {
                void handleSignOut();
              }}
              className="inline-flex h-11 items-center justify-center rounded-chopdrop px-4 text-sm font-extrabold text-[var(--dark)]"
            >
              Sign Out
            </button>
          ) : (
            <Link
              to={publicRoutes.auth}
              className="inline-flex h-11 items-center justify-center rounded-chopdrop px-4 text-sm font-extrabold text-[var(--dark)]"
            >
              Sign In
            </Link>
          )}
          <Link
            to={publicRoutes.cart}
            className="relative inline-flex h-11 items-center justify-center gap-2 rounded-chopdrop bg-[var(--green-primary)] px-5 text-sm font-extrabold text-white"
          >
            <ShoppingBag aria-hidden="true" size={17} />
            Order Food
            {itemCount > 0 ? (
              <span className="absolute -right-2 -top-2 flex h-6 min-w-6 items-center justify-center rounded-full bg-[var(--gold-primary)] px-1 text-xs text-[var(--dark)]">
                {itemCount}
              </span>
            ) : null}
          </Link>
        </div>

        <button
          type="button"
          className="inline-flex h-11 w-11 items-center justify-center rounded-chopdrop border border-[var(--gray-border)] text-[var(--dark)] lg:hidden"
          onClick={() => setIsOpen((value) => !value)}
          aria-label={isOpen ? "Close navigation" : "Open navigation"}
          aria-expanded={isOpen}
        >
          {isOpen ? (
            <X aria-hidden="true" size={22} />
          ) : (
            <Menu aria-hidden="true" size={22} />
          )}
        </button>
      </div>

      {isOpen ? (
        <div className="border-t border-[var(--gray-border)] bg-white px-4 py-4 shadow-chopdrop lg:hidden">
          <nav
            className="mx-auto grid max-w-7xl gap-2 text-sm font-extrabold"
            aria-label="Mobile"
          >
            {navLinks.map((link) => (
              <Link
                key={link.label}
                to={link.href}
                className="rounded-chopdrop px-3 py-3 hover:bg-[var(--green-light)]"
                onClick={() => setIsOpen(false)}
              >
                {link.label}
              </Link>
            ))}
            {isAuthenticated ? (
              <button
                type="button"
                onClick={() => {
                  void handleSignOut();
                }}
                className="rounded-chopdrop px-3 py-3 text-left font-extrabold hover:bg-[var(--green-light)]"
              >
                Sign Out
              </button>
            ) : (
              <Link
                to={publicRoutes.auth}
                className="rounded-chopdrop px-3 py-3 hover:bg-[var(--green-light)]"
                onClick={() => setIsOpen(false)}
              >
                Sign In
              </Link>
            )}
            <Link
              to={publicRoutes.vendorApply}
              className="rounded-chopdrop px-3 py-3 hover:bg-[var(--green-light)]"
            >
              Become a Vendor
            </Link>
            <Link
              to={publicRoutes.cart}
              className="mt-2 inline-flex h-11 items-center justify-center gap-2 rounded-chopdrop bg-[var(--green-primary)] px-4 text-white"
            >
              <ShoppingBag aria-hidden="true" size={17} />
              Cart {itemCount > 0 ? `(${itemCount})` : ""}
            </Link>
          </nav>
        </div>
      ) : null}
    </header>
  );
}
