import type { ReactElement, ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { SearchX } from "lucide-react";

export function EmptyState({
  title,
  message,
  icon: Icon = SearchX,
  action,
}: {
  title: string;
  message: string;
  icon?: LucideIcon;
  action?: ReactNode;
}): ReactElement {
  return (
    <section className="rounded-card border-2 border-dashed border-line bg-white/60 p-10 text-center">
      <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-leaf-100 text-forest-800">
        <Icon aria-hidden="true" size={26} />
      </span>
      <h2 className="mt-4 text-2xl font-bold text-ink-900">{title}</h2>
      <p className="mx-auto mt-2 max-w-md leading-7 text-ink-600">{message}</p>
      {action ? <div className="mt-6 flex justify-center">{action}</div> : null}
    </section>
  );
}
