import type { ReactElement, ReactNode } from "react";

import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";

export function PublicPageLayout({
  children,
  mainClassName = "bg-white"
}: {
  children: ReactNode;
  mainClassName?: string;
}): ReactElement {
  return (
    <div className="flex min-h-screen flex-col bg-white text-[var(--dark)]">
      <SiteHeader />
      <main className={`flex-1 ${mainClassName}`}>{children}</main>
      <SiteFooter />
    </div>
  );
}
