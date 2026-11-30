import type { ReactElement } from "react";

export function StatusBadge({ status }: { status: "OPEN" | "CLOSED" }): ReactElement {
  const isOpen = status === "OPEN";

  return (
    <span
      className={
        isOpen
          ? "inline-flex items-center gap-1 text-xs font-extrabold text-[var(--green-primary)]"
          : "inline-flex items-center gap-1 text-xs font-extrabold text-[var(--orange)]"
      }
    >
      <span className={isOpen ? "h-2 w-2 rounded-full bg-[var(--green-accent)]" : "h-2 w-2 rounded-full bg-[var(--orange)]"} />
      {isOpen ? "Open" : "Closed"}
    </span>
  );
}
