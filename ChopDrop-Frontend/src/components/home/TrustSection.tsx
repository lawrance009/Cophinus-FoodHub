import type { ReactElement } from "react";
import type { LucideIcon } from "lucide-react";
import { BadgeCheck, Banknote, Headphones, LockKeyhole, MapPinCheck, RefreshCw } from "lucide-react";

const trustItems = [
  {
    icon: BadgeCheck,
    title: "Verified Vendors",
    text: "Restaurants are approved before they appear on ChopDrop."
  },
  {
    icon: MapPinCheck,
    title: "Local City Filters",
    text: "Browse by Cameroon city and neighbourhood."
  },
  {
    icon: LockKeyhole,
    title: "Secure Sign In",
    text: "Customers sign in with email OTP."
  },
  {
    icon: Banknote,
    title: "Cash on Delivery",
    text: "V1 orders are designed around COD collection."
  },
  {
    icon: Headphones,
    title: "Reliable Support",
    text: "Marketplace support is built into the managed flow."
  },
  {
    icon: RefreshCw,
    title: "Continuous Improvement",
    text: "Each release expands the approved ordering experience."
  }
] satisfies Array<{
  icon: LucideIcon;
  title: string;
  text: string;
}>;

export function TrustSection(): ReactElement {
  return (
    <section className="rounded-chopdrop border border-[var(--gray-border)] bg-white p-5 shadow-sm md:p-7">
      <h2 className="text-2xl font-extrabold tracking-normal">
        Why choose <span className="text-[var(--green-primary)]">ChopDrop?</span>
      </h2>
      <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {trustItems.map((item) => {
          const Icon = item.icon;

          return (
            <article key={item.title} className="grid grid-cols-[44px_1fr] gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--green-light)] text-[var(--green-primary)]">
                <Icon aria-hidden="true" size={20} />
              </span>
              <span>
                <h3 className="text-sm font-extrabold tracking-normal text-[var(--dark)]">{item.title}</h3>
                <p className="mt-1 text-sm leading-6 text-[var(--text-secondary)]">{item.text}</p>
              </span>
            </article>
          );
        })}
      </div>
    </section>
  );
}
