import type { ReactElement } from "react";
import { Link } from "react-router-dom";

import brandMark from "../../assets/brand/cophinus-mark.webp";
import { publicRoutes } from "../../routes/routes";

/**
 * The basket mark is the client's artwork; the wordmark is set live in the
 * display face so it stays crisp at any size and can sit on dark surfaces.
 */
export function Logo({ variant = "default" }: { variant?: "default" | "light" }): ReactElement {
  return (
    <Link to={publicRoutes.home} className="group flex min-w-0 items-center gap-2.5" aria-label="Cophinus home">
      <span
        className={`flex h-11 w-14 shrink-0 items-center justify-center rounded-control transition-transform duration-500 ease-out-expo group-hover:-rotate-6 ${
          variant === "light" ? "bg-leaf-50 px-1" : ""
        }`}
      >
        <img src={brandMark} alt="" className="h-full w-full object-contain" width={56} height={44} />
      </span>
      <span
        className={`font-display text-[1.6rem] font-extrabold leading-none tracking-[-0.03em] ${
          variant === "light" ? "text-leaf-50" : "text-forest-800"
        }`}
        style={{ fontVariationSettings: '"wdth" 82' }}
      >
        Cophinus
      </span>
    </Link>
  );
}

/** Square brand mark alone, for tight spaces such as the order tracker. */
export function LogoMark({ className = "h-10 w-12" }: { className?: string }): ReactElement {
  return <img src={brandMark} alt="" aria-hidden="true" className={`object-contain ${className}`} />;
}
