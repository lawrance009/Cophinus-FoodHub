import type { ReactElement } from "react";
import { Link } from "react-router-dom";

import { publicRoutes } from "../routes/routes";

export function NotFoundPage(): ReactElement {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[var(--gray-light)] px-5 text-[var(--dark)]">
      <section className="max-w-md rounded-chopdrop border border-[var(--gray-border)] bg-[var(--white)] p-8 text-center shadow-chopdrop">
        <p className="text-sm font-bold uppercase tracking-normal text-[var(--green-primary)]">404</p>
        <h1 className="mt-3 text-3xl font-extrabold tracking-normal">Page not found</h1>
        <p className="mt-4 leading-7 text-[var(--text-secondary)]">This page is not available in Cophinus.</p>
        <Link
          to={publicRoutes.home}
          className="mt-6 inline-flex rounded-chopdrop bg-[var(--green-primary)] px-5 py-3 text-sm font-bold text-[var(--white)]"
        >
          Return Home
        </Link>
      </section>
    </main>
  );
}
