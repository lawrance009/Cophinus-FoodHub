import type { ReactElement } from "react";
import { Link } from "react-router-dom";

import { customerRoutes, publicRoutes } from "../../routes/routes";
import { Logo } from "../brand/Logo";
import { ToghuBand } from "../brand/ToghuBand";

const columns = [
  {
    title: "Eat",
    links: [
      { label: "Find restaurants", href: publicRoutes.restaurants },
      { label: "How ordering works", href: `${publicRoutes.home}#how-it-works` },
      { label: "Your orders", href: customerRoutes.orders },
    ],
  },
  {
    title: "Sell",
    links: [
      { label: "Apply as a restaurant", href: publicRoutes.vendorApply },
      { label: "Restaurant sign in", href: publicRoutes.staffLogin },
    ],
  },
  {
    title: "Cophinus",
    links: [
      { label: "About us", href: publicRoutes.about },
      { label: "Help and contact", href: publicRoutes.about },
    ],
  },
] as const;

export function SiteFooter(): ReactElement {
  return (
    <footer className="bg-forest-950 text-leaf-50">
      <ToghuBand />
      <div className="weave">
        <div className="mx-auto grid max-w-7xl gap-12 px-4 py-14 sm:px-6 md:grid-cols-[1.5fr_repeat(3,1fr)] lg:px-8">
          <div>
            <Logo variant="light" />
            <p className="mt-5 max-w-xs text-[0.95rem] leading-7 text-leaf-50/70">
              Local restaurants across Cameroon, one basket away. Pay cash when your food arrives.
            </p>
          </div>
          {columns.map((column) => (
            <nav key={column.title} aria-label={column.title}>
              <h2 className="font-display text-lg font-bold text-leaf-50">{column.title}</h2>
              <ul className="mt-4 grid gap-2.5">
                {column.links.map((link) => (
                  <li key={link.label}>
                    <Link to={link.href} className="text-[0.95rem] text-leaf-50/75 transition-colors hover:text-white">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <div className="mx-auto flex max-w-7xl flex-col gap-2 border-t border-white/10 px-4 py-6 text-sm text-leaf-50/55 sm:flex-row sm:justify-between sm:px-6 lg:px-8">
          <p>© {new Date().getFullYear()} Cophinus. Douala, Yaoundé, Buea, Bamenda and growing.</p>
          <p>Built by NexSolveX</p>
        </div>
      </div>
    </footer>
  );
}
