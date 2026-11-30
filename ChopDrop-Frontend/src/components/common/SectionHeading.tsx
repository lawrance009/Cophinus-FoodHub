import type { ReactElement, ReactNode } from "react";

export function SectionHeading({
  title,
  action
}: {
  title: string;
  action?: ReactNode;
}): ReactElement {
  return (
    <div className="mb-4 flex items-center justify-between gap-4">
      <h2 className="text-2xl font-extrabold tracking-normal text-[var(--dark)]">{title}</h2>
      {action}
    </div>
  );
}
