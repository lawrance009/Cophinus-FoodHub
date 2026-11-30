import type { ReactElement } from "react";
import type { LucideIcon } from "lucide-react";
import { SearchX } from "lucide-react";

export function EmptyState({
  title,
  message,
  icon: Icon = SearchX
}: {
  title: string;
  message: string;
  icon?: LucideIcon;
}): ReactElement {
  return (
    <section className="rounded-chopdrop border border-dashed border-[var(--gray-border)] bg-white p-8 text-center">
      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--green-light)] text-[var(--green-primary)]">
        <Icon aria-hidden="true" size={24} />
      </span>
      <h2 className="mt-4 text-xl font-extrabold tracking-normal">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[var(--text-secondary)]">{message}</p>
    </section>
  );
}
