import type { ButtonHTMLAttributes, ReactElement, ReactNode } from "react";
import { Link, type LinkProps } from "react-router-dom";

type Variant = "primary" | "warm" | "outline" | "ghost" | "light";
type Size = "sm" | "md" | "lg";

const base =
  "group/btn relative inline-flex select-none items-center justify-center gap-2 whitespace-nowrap font-bold " +
  "transition-[transform,background-color,color,box-shadow] duration-300 ease-out-expo " +
  "active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50";

const variants: Record<Variant, string> = {
  primary: "bg-forest-800 text-leaf-50 shadow-lift hover:bg-forest-900 hover:-translate-y-0.5",
  warm: "bg-basket-500 text-white shadow-lift hover:bg-basket-600 hover:-translate-y-0.5",
  outline: "border-2 border-forest-800 text-forest-800 hover:bg-forest-800 hover:text-leaf-50",
  ghost: "text-ink-900 hover:bg-leaf-100",
  light: "bg-leaf-50 text-forest-900 hover:bg-white hover:-translate-y-0.5",
};

const sizes: Record<Size, string> = {
  sm: "h-9 rounded-control px-3.5 text-sm",
  md: "h-11 rounded-control px-5 text-[0.95rem]",
  lg: "h-14 rounded-[14px] px-7 text-base",
};

export function buttonClasses(variant: Variant = "primary", size: Size = "md", extra = ""): string {
  return `${base} ${variants[variant]} ${sizes[size]} ${extra}`;
}

export function Button({
  variant = "primary",
  size = "md",
  className = "",
  children,
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: Size;
  children: ReactNode;
}): ReactElement {
  return (
    <button type={type} className={buttonClasses(variant, size, className)} {...props}>
      {children}
    </button>
  );
}

export function ButtonLink({
  variant = "primary",
  size = "md",
  className = "",
  children,
  ...props
}: LinkProps & { variant?: Variant; size?: Size; children: ReactNode }): ReactElement {
  return (
    <Link className={buttonClasses(variant, size, className)} {...props}>
      {children}
    </Link>
  );
}
