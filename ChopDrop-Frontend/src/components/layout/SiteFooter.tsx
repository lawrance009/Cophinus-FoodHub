import type { ReactElement } from "react";
import { Apple, Facebook, Globe2, Instagram, Play, Twitter } from "lucide-react";
import { Link } from "react-router-dom";

import { customerRoutes, publicRoutes, vendorRoutes } from "../../routes/routes";
import { Logo } from "../brand/Logo";

const socialLinks = [
  { label: "Facebook", icon: Facebook },
  { label: "Instagram", icon: Instagram },
  { label: "Twitter", icon: Twitter },
  { label: "Website", icon: Globe2 }
] as const;

export function SiteFooter(): ReactElement {
  return (
    <footer className="bg-[#052d18] text-white">
      <section className="border-b border-white/10 bg-[var(--green-primary)]">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-8 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
          <h2 className="max-w-xl text-2xl font-extrabold tracking-normal md:text-3xl">
            Good food is <span className="text-[var(--gold-primary)]">closer</span> than you think.
          </h2>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Link
              to={publicRoutes.restaurants}
              className="inline-flex h-12 items-center justify-center rounded-chopdrop bg-white px-6 text-sm font-extrabold text-[var(--green-primary)]"
            >
              Explore Restaurants
            </Link>
            <Link
              to={publicRoutes.vendorApply}
              className="inline-flex h-12 items-center justify-center rounded-chopdrop bg-[var(--gold-primary)] px-6 text-sm font-extrabold text-[var(--dark)]"
            >
              Join as a Vendor
            </Link>
          </div>
        </div>
      </section>

      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr_1fr_1.2fr] lg:px-8">
        <div>
          <Logo variant="light" />
          <p className="mt-4 max-w-xs text-sm leading-6 text-white/75">
            Cameroon&apos;s trusted food marketplace. Discover. Order. Enjoy.
          </p>
          <div className="mt-5 flex gap-3 text-white/75">
            {socialLinks.map((item) => (
              <span
                key={item.label}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15"
                aria-label={item.label}
              >
                <item.icon aria-hidden="true" size={15} />
              </span>
            ))}
          </div>
        </div>

        <FooterColumn
          title="Explore"
          links={[
            { label: "Restaurants", href: publicRoutes.restaurants },
            { label: "How It Works", href: `${publicRoutes.home}#how-it-works` },
            { label: "About Us", href: publicRoutes.about },
            { label: "Profile", href: customerRoutes.profile }
          ]}
        />
        <FooterColumn
          title="For Vendors"
          links={[
            { label: "Become a Vendor", href: publicRoutes.vendorApply },
            { label: "Vendor Login", href: publicRoutes.auth },
            { label: "Dashboard", href: vendorRoutes.dashboard }
          ]}
        />
        <FooterColumn
          title="Support"
          links={[
            { label: "Help Center", href: publicRoutes.about },
            { label: "FAQs", href: publicRoutes.about },
            { label: "Terms", href: publicRoutes.about },
            { label: "Privacy", href: publicRoutes.about }
          ]}
        />

        <div>
          <h3 className="text-sm font-extrabold">Mobile Apps</h3>
          <p className="mt-3 text-sm leading-6 text-white/70">Coming soon for Android and iOS.</p>
          <div className="mt-4 grid gap-3">
            <span className="inline-flex h-11 items-center gap-3 rounded-chopdrop border border-white/20 px-4 text-sm font-bold text-white/65">
              <Play aria-hidden="true" size={18} />
              Google Play
            </span>
            <span className="inline-flex h-11 items-center gap-3 rounded-chopdrop border border-white/20 px-4 text-sm font-bold text-white/65">
              <Apple aria-hidden="true" size={18} />
              App Store
            </span>
          </div>
        </div>
      </div>

      <div className="border-t border-white/10 px-4 py-5 text-center text-xs text-white/65">
        <p>Powered by NexSolveX Team. Copyright 2026 ChopDrop. All rights reserved.</p>
      </div>
    </footer>
  );
}

type FooterLink = {
  label: string;
  href: string;
};

function FooterColumn({ title, links }: { title: string; links: FooterLink[] }): ReactElement {
  return (
    <div>
      <h3 className="text-sm font-extrabold">{title}</h3>
      <ul className="mt-3 grid gap-2 text-sm text-white/75">
        {links.map((link) => (
          <li key={link.label}>
            <Link to={link.href} className="hover:text-white">
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
