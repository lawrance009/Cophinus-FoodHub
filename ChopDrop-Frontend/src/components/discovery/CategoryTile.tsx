import type { ReactElement } from "react";
import { Link } from "react-router-dom";

import { publicRoutes } from "../../routes/routes";
import type { DiscoveryCategory } from "../../types/discovery";
import { FoodImage } from "../common/FoodImage";

export function CategoryTile({ category }: { category: DiscoveryCategory }): ReactElement {
  return (
    <Link
      to={`${publicRoutes.restaurants}?search=${encodeURIComponent(category.name)}`}
      className="group overflow-hidden rounded-chopdrop border border-[var(--gray-border)] bg-white text-center shadow-sm transition hover:-translate-y-0.5 hover:shadow-chopdrop"
    >
      <div className="h-20 overflow-hidden">
        <FoodImage
          src={category.imageUrl}
          alt={`${category.name} meals`}
          className="h-full w-full object-cover transition group-hover:scale-105"
        />
      </div>
      <p className="bg-[var(--green-light)] px-3 py-3 text-sm font-extrabold text-[var(--green-primary)]">
        {category.name}
      </p>
    </Link>
  );
}
