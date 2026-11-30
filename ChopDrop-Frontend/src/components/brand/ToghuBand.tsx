import type { ReactElement } from "react";
import { useId } from "react";

/**
 * A woven band of stepped diamonds and triangles in the brand's food colours,
 * after the geometric embroidery of Cameroon's toghu cloth. It marks the seam
 * between scenes; it is the one decorative signature of the site, so it is used
 * sparingly (hero → content, content → footer).
 */
export function ToghuBand({ className = "", height = 28 }: { className?: string; height?: number }): ReactElement {
  const id = useId().replace(/:/g, "");

  return (
    <svg
      className={`block w-full ${className}`}
      height={height}
      aria-hidden="true"
      focusable="false"
      preserveAspectRatio="none"
    >
      <defs>
        <pattern id={`toghu-${id}`} width={56} height={28} patternUnits="userSpaceOnUse">
          <rect width="56" height="28" fill="var(--forest-900)" />
          <path d="M0 28 L14 14 L28 28 Z" fill="var(--basket-500)" />
          <path d="M28 28 L42 14 L56 28 Z" fill="var(--tomato-600)" />
          <path d="M28 0 L36 8 L28 16 L20 8 Z" fill="var(--pepper-400)" />
          <path d="M0 0 L6 6 L0 12 Z M56 0 L50 6 L56 12 Z" fill="var(--leaf-500)" />
          <path d="M14 20 L17 23 L14 26 L11 23 Z M42 20 L45 23 L42 26 L39 23 Z" fill="var(--leaf-50)" />
        </pattern>
      </defs>
      <rect width="100%" height={height} fill={`url(#toghu-${id})`} />
    </svg>
  );
}
