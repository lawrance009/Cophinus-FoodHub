import type { ReactElement } from "react";
import { Link } from "react-router-dom";

import brandLogo from "./Cophinus Local Food Delivery Logo.png";
import { publicRoutes } from "../../routes/routes";

export function Logo({
  variant = "default",
}: {
  variant?: "default" | "light";
}): ReactElement {
  return (
    <Link
      to={publicRoutes.home}
      className="flex min-w-0 items-center"
      aria-label="Cophinus home"
    >
      <img
        src={brandLogo}
        alt="Cophinus brand logo"
        className={
          variant === "light"
            ? "h-20 w-auto max-w-[320px] object-contain drop-shadow-sm md:h-14"
            : "h-20 w-auto max-w-[320px] object-contain drop-shadow-sm md:h-14"
        }
      />
    </Link>
  );
}
