import type { ReactElement } from "react";
import type { LucideIcon } from "lucide-react";
import { ArrowRight, Banknote, MapPinCheck, ShieldCheck, Store, Truck } from "lucide-react";
import { Link } from "react-router-dom";

import { PublicPageLayout } from "../components/layout/PublicPageLayout";
import { publicRoutes } from "../routes/routes";

const scopeItems = [
  {
    icon: MapPinCheck,
    title: "Cameroon-first discovery",
    text: "Customers browse approved restaurants by city and area."
  },
  {
    icon: Store,
    title: "Managed vendors",
    text: "Restaurants are reviewed before marketplace listing."
  },
  {
    icon: Banknote,
    title: "Cash on Delivery",
    text: "V1 keeps payments simple with COD collection."
  },
  {
    icon: Truck,
    title: "Order status tracking",
    text: "Customers follow preparation and delivery status without live GPS claims."
  },
  {
    icon: ShieldCheck,
    title: "Secure access",
    text: "Email OTP and session controls protect customer, vendor, and admin accounts."
  }
] satisfies Array<{
  icon: LucideIcon;
  title: string;
  text: string;
}>;

export function AboutPage(): ReactElement {
  return (
    <PublicPageLayout mainClassName="bg-white">
      <section className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:px-6 lg:grid-cols-[0.9fr_1.1fr] lg:px-8 lg:py-14">
        <div>
          <p className="inline-flex rounded-chopdrop bg-[var(--gold-light)] px-3 py-2 text-sm font-extrabold text-[var(--gold-secondary)]">
            Built by NexSolveX Team
          </p>
          <h1 className="mt-5 text-4xl font-extrabold leading-tight tracking-normal md:text-6xl">
            Cophinus connects local food with everyday ordering.
          </h1>
          <p className="mt-5 max-w-xl text-base leading-7 text-[var(--text-secondary)]">
            The marketplace focuses on trusted restaurant discovery, clear menus, single-restaurant carts, and managed
            order fulfillment for Cameroon customers.
          </p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <Link
              to={publicRoutes.restaurants}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-chopdrop bg-[var(--green-primary)] px-6 text-sm font-extrabold text-white"
            >
              Explore Restaurants
              <ArrowRight aria-hidden="true" size={17} />
            </Link>
            <Link
              to={publicRoutes.vendorApply}
              className="inline-flex h-12 items-center justify-center rounded-chopdrop border border-[var(--green-primary)] px-6 text-sm font-extrabold text-[var(--green-primary)]"
            >
              Become a Vendor
            </Link>
          </div>
        </div>

        <div className="grid gap-4">
          {scopeItems.map((item) => {
            const Icon = item.icon;

            return (
              <article key={item.title} className="grid grid-cols-[48px_1fr] gap-4 rounded-chopdrop border border-[var(--gray-border)] bg-white p-5 shadow-sm">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--green-light)] text-[var(--green-primary)]">
                  <Icon aria-hidden="true" size={22} />
                </span>
                <span>
                  <h2 className="text-lg font-extrabold tracking-normal">{item.title}</h2>
                  <p className="mt-1 text-sm leading-6 text-[var(--text-secondary)]">{item.text}</p>
                </span>
              </article>
            );
          })}
        </div>
      </section>
    </PublicPageLayout>
  );
}
