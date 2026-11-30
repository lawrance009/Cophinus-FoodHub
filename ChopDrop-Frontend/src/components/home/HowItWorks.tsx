import type { ReactElement } from "react";
import type { LucideIcon } from "lucide-react";
import { ClipboardList, MapPinned, Search, Timer } from "lucide-react";

const steps = [
  {
    icon: Search,
    title: "Discover",
    text: "Find restaurants and authentic meals across Cameroon."
  },
  {
    icon: ClipboardList,
    title: "Order",
    text: "Add favourites, choose delivery or pickup, and confirm."
  },
  {
    icon: Timer,
    title: "Track",
    text: "Follow your order from preparation to delivery status."
  }
] satisfies Array<{
  icon: LucideIcon;
  title: string;
  text: string;
}>;

export function HowItWorks(): ReactElement {
  return (
    <section id="how-it-works" className="rounded-chopdrop border border-[var(--gray-border)] bg-white p-5 shadow-sm">
      <h2 className="mb-5 text-xl font-extrabold tracking-normal">How It Works</h2>
      <div className="grid gap-4 md:grid-cols-3">
        {steps.map((step, index) => {
          const Icon = step.icon;

          return (
            <article key={step.title} className="relative min-h-36 rounded-chopdrop bg-[var(--gray-light)] p-4">
              <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[var(--green-light)] text-[var(--green-primary)]">
                <Icon aria-hidden="true" size={22} />
              </span>
              <h3 className="text-base font-extrabold tracking-normal text-[var(--green-primary)]">
                {index + 1} {step.title}
              </h3>
              <p className="mt-2 text-sm leading-6 text-[var(--text-secondary)]">{step.text}</p>
              {index < steps.length - 1 ? (
                <MapPinned
                  aria-hidden="true"
                  className="absolute right-4 top-5 hidden text-[var(--gold-primary)] md:block"
                  size={18}
                />
              ) : null}
            </article>
          );
        })}
      </div>
    </section>
  );
}
