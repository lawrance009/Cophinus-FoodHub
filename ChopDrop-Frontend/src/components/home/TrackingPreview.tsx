import type { ReactElement } from "react";
import { Bike, CheckCircle2, Circle, MapPin } from "lucide-react";

const steps = [
  { label: "Order Accepted", time: "10:30 AM", done: true },
  { label: "Preparing", time: "10:35 AM", done: true },
  { label: "Ready for Delivery", time: "10:56 AM", done: true },
  { label: "Out for Delivery", time: "11:10 AM", done: true },
  { label: "Delivered", time: "--", done: false }
] as const;

export function TrackingPreview(): ReactElement {
  return (
    <section className="grid gap-4 lg:grid-cols-[0.8fr_1.2fr]">
      <div className="rounded-chopdrop border border-[var(--gray-border)] bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-extrabold tracking-normal">Track Your Order</h2>
          <span className="text-xs font-bold text-[var(--text-secondary)]">Order #CD-2048</span>
        </div>
        <ol className="grid gap-3">
          {steps.map((step) => (
            <li key={step.label} className="grid grid-cols-[24px_1fr_auto] items-center gap-2 text-sm">
              {step.done ? (
                <CheckCircle2 aria-hidden="true" className="text-[var(--green-primary)]" size={17} />
              ) : (
                <Circle aria-hidden="true" className="text-[var(--gray-muted)]" size={17} />
              )}
              <span className={step.done ? "font-extrabold text-[var(--dark)]" : "font-bold text-[var(--text-secondary)]"}>
                {step.label}
              </span>
              <span className="text-xs font-semibold text-[var(--text-secondary)]">{step.time}</span>
            </li>
          ))}
        </ol>
      </div>

      <div className="relative min-h-64 overflow-hidden rounded-chopdrop border border-[var(--gray-border)] bg-[#edf6f0] shadow-sm">
        <div className="absolute inset-0 opacity-80 [background-image:linear-gradient(90deg,rgba(27,94,32,.08)_1px,transparent_1px),linear-gradient(rgba(27,94,32,.08)_1px,transparent_1px)] [background-size:34px_34px]" />
        <svg
          className="absolute inset-0 h-full w-full"
          viewBox="0 0 560 260"
          role="img"
          aria-label="Simulated delivery route visualization"
        >
          <path
            d="M72 203 C 142 138, 179 169, 234 115 S 337 56, 402 89 S 486 106, 511 45"
            fill="none"
            stroke="#1b5e20"
            strokeDasharray="10 8"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <circle cx="72" cy="203" r="10" fill="#f9a825" />
          <circle cx="511" cy="45" r="10" fill="#1b5e20" />
        </svg>
        <div className="absolute left-10 top-12 flex h-11 w-11 items-center justify-center rounded-full bg-[var(--green-primary)] text-white shadow-chopdrop">
          <MapPin aria-hidden="true" size={21} />
        </div>
        <div className="absolute bottom-8 right-8 max-w-64 rounded-chopdrop border border-[var(--gray-border)] bg-white p-4 shadow-chopdrop">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--gold-light)] text-[var(--gold-secondary)]">
              <Bike aria-hidden="true" size={20} />
            </span>
            <div>
              <p className="text-sm font-extrabold text-[var(--dark)]">Your order is on the way</p>
              <p className="mt-1 text-xs font-semibold text-[var(--text-secondary)]">Estimated arrival: 15-20 min</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
