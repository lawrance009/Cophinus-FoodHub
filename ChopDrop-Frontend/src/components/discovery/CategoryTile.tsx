import type { ReactElement } from "react";
import { Link } from "react-router-dom";

import { buildRestaurantsUrl } from "../../lib/discovery-urls";
import type { DiscoveryCategory } from "../../types/discovery";
import { FoodImage } from "../common/FoodImage";

/** A category served as a plate: round photo, rim, and the name underneath. */
export function CategoryTile({ category }: { category: DiscoveryCategory }): ReactElement {
  return (
    <Link to={buildRestaurantsUrl({ search: category.name })} className="group flex w-32 shrink-0 flex-col items-center gap-3 sm:w-36">
      <span className="relative block aspect-square w-full rounded-full bg-white p-2 shadow-lift ring-1 ring-line transition-transform duration-500 ease-out-expo group-hover:-translate-y-1.5 group-hover:rotate-6">
        <FoodImage src={category.imageUrl} alt="" className="h-full w-full rounded-full object-cover" />
      </span>
      <span className="text-center">
        <span className="block font-display text-lg font-bold leading-tight text-ink-900 group-hover:text-forest-800">{category.name}</span>
        <span className="text-sm text-ink-400">{category.itemCount} dishes</span>
      </span>
    </Link>
  );
}
