import type { ReactElement, ReactNode } from "react";

import { PageTransition } from "../motion/primitives";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";

export function PublicPageLayout({
  children,
  mainClassName = "",
}: {
  children: ReactNode;
  mainClassName?: string;
}): ReactElement {
  return (
    <div className="flex min-h-screen flex-col bg-leaf-50 text-ink-900">
      <a
        href="#main"
        className="sr-only z-50 rounded-control bg-forest-800 px-4 py-2 text-leaf-50 focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to content
      </a>
      <SiteHeader />
      <main id="main" className={`flex-1 ${mainClassName}`}>
        <PageTransition>{children}</PageTransition>
      </main>
      <SiteFooter />
    </div>
  );
}
