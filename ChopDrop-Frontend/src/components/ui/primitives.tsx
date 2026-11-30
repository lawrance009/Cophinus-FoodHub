import type { ReactElement, ReactNode } from "react";
import { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";

import { easeOutExpo } from "../motion/primitives";

type Tone = "forest" | "leaf" | "basket" | "pepper" | "tomato" | "neutral";

const tones: Record<Tone, string> = {
  forest: "bg-forest-800 text-leaf-50",
  leaf: "bg-leaf-100 text-forest-800",
  basket: "bg-basket-100 text-basket-600",
  pepper: "bg-pepper-100 text-ink-900",
  tomato: "bg-tomato-100 text-tomato-600",
  neutral: "bg-white/80 text-ink-600 ring-1 ring-line",
};

export function Badge({
  tone = "leaf",
  children,
  className = "",
}: {
  tone?: Tone;
  children: ReactNode;
  className?: string;
}): ReactElement {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-tag px-2 py-0.5 text-xs font-semibold ${tones[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

/** Shimmering placeholder in the brand's leaf tint. */
export function Skeleton({ className = "" }: { className?: string }): ReactElement {
  return (
    <div
      className={`relative overflow-hidden bg-leaf-100 ${className}`}
      aria-hidden="true"
    >
      <motion.div
        className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/60 to-transparent"
        animate={{ x: ["-100%", "100%"] }}
        transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }}
      />
    </div>
  );
}

/** Right-side drawer. Closes on Escape and backdrop click; locks page scroll while open. */
export function Sheet({
  open,
  onClose,
  title,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
}): ReactElement {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === "Escape") onClose();
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open ? (
        <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={title}>
          <motion.button
            type="button"
            aria-label="Close"
            className="absolute inset-0 h-full w-full cursor-default bg-forest-950/45 backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.aside
            className="absolute inset-y-0 right-0 flex w-full max-w-md flex-col bg-leaf-50 shadow-float"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ duration: 0.55, ease: easeOutExpo }}
          >
            <header className="flex items-center justify-between border-b border-line px-6 py-5">
              <h2 className="text-2xl font-bold text-ink-900">{title}</h2>
              <button
                type="button"
                onClick={onClose}
                className="flex h-10 w-10 items-center justify-center rounded-full text-ink-600 transition hover:bg-leaf-100 hover:text-ink-900"
                aria-label="Close"
              >
                <X size={20} aria-hidden="true" />
              </button>
            </header>
            <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
            {footer ? <footer className="border-t border-line bg-white px-6 py-5">{footer}</footer> : null}
          </motion.aside>
        </div>
      ) : null}
    </AnimatePresence>
  );
}
