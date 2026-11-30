import type { ReactElement } from "react";
import { Loader2 } from "lucide-react";

export function LoadingPanel({ label = "Loading" }: { label?: string }): ReactElement {
  return (
    <section className="flex min-h-64 items-center justify-center rounded-chopdrop border border-[var(--gray-border)] bg-white">
      <span className="inline-flex items-center gap-3 text-sm font-extrabold text-[var(--green-primary)]">
        <Loader2 aria-hidden="true" className="animate-spin" size={20} />
        {label}
      </span>
    </section>
  );
}
