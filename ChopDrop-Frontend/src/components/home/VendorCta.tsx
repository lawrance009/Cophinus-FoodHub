import type { ReactElement } from "react";
import { ArrowRight, BarChart3, CheckCircle2, ClipboardList, Store } from "lucide-react";
import { Link } from "react-router-dom";

import { publicRoutes } from "../../routes/routes";

const benefits = [
  "Reach more customers",
  "Publish and manage your menu",
  "Receive and manage orders",
  "Track restaurant performance"
] as const;

export function VendorCta(): ReactElement {
  return (
    <section className="grid overflow-hidden rounded-chopdrop border border-[var(--gray-border)] bg-white shadow-sm md:grid-cols-[0.95fr_1.05fr]">
      <div className="p-5 md:p-7">
        <h2 className="text-2xl font-extrabold leading-tight tracking-normal">
          Grow your restaurant with <span className="text-[var(--green-primary)]">ChopDrop.</span>
        </h2>
        <ul className="mt-5 grid gap-2">
          {benefits.map((benefit) => (
            <li key={benefit} className="flex items-center gap-2 text-sm font-semibold text-[var(--text-secondary)]">
              <CheckCircle2 aria-hidden="true" size={16} className="text-[var(--gold-secondary)]" />
              {benefit}
            </li>
          ))}
        </ul>
        <Link
          to={publicRoutes.vendorApply}
          className="mt-6 inline-flex h-11 items-center gap-2 rounded-chopdrop bg-[var(--green-primary)] px-5 text-sm font-extrabold text-white"
        >
          Become a Vendor
          <ArrowRight aria-hidden="true" size={17} />
        </Link>
      </div>

      <div className="min-h-72 bg-[var(--green-light)] p-5">
        <div className="h-full rounded-chopdrop border border-white/70 bg-white p-4 shadow-chopdrop">
          <div className="flex h-full overflow-hidden rounded-chopdrop border border-[var(--gray-border)]">
            <aside className="hidden w-24 bg-[#083d21] p-3 text-white sm:block">
              <Store aria-hidden="true" size={24} />
              <div className="mt-6 grid gap-3 text-xs font-bold text-white/70">
                <span>Orders</span>
                <span>Menu</span>
                <span>Sales</span>
              </div>
            </aside>
            <div className="flex-1 bg-[var(--gray-light)] p-4">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-[var(--text-secondary)]">Today</p>
                  <h3 className="text-lg font-extrabold tracking-normal">Dashboard</h3>
                </div>
                <BarChart3 aria-hidden="true" className="text-[var(--green-primary)]" size={22} />
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                {[
                  ["New Orders", "24"],
                  ["Sales", "125,000 XAF"],
                  ["Items", "1,430"]
                ].map(([label, value]) => (
                  <div key={label} className="rounded-chopdrop bg-white p-3">
                    <p className="text-xs font-bold text-[var(--text-secondary)]">{label}</p>
                    <p className="mt-2 text-sm font-extrabold text-[var(--green-primary)]">{value}</p>
                  </div>
                ))}
              </div>
              <div className="mt-4 grid gap-2">
                {[1, 2, 3].map((item) => (
                  <div key={item} className="flex items-center justify-between rounded-chopdrop bg-white p-3">
                    <span className="flex items-center gap-2 text-xs font-bold text-[var(--dark)]">
                      <ClipboardList aria-hidden="true" size={14} />
                      Order CD-20{item + 60}
                    </span>
                    <span className="text-xs font-extrabold text-[var(--green-primary)]">Preparing</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
