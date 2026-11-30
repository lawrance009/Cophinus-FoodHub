import type { ReactElement } from "react";
import { Clock3, Heart, MapPin, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";

import { formatEta } from "../../lib/format";
import { getFoodImage } from "../../lib/images";
import { publicRoutes } from "../../routes/routes";
import type { RestaurantSummary } from "../../types/discovery";
import { FoodImage } from "../common/FoodImage";
import { StatusBadge } from "../common/StatusBadge";

export function RestaurantCard({ restaurant }: { restaurant: RestaurantSummary }): ReactElement {
  return (
    <article className="overflow-hidden rounded-chopdrop border border-[var(--gray-border)] bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-chopdrop">
      <Link to={publicRoutes.restaurantDetail.replace(":slug", restaurant.slug)} className="block">
        <div className="relative h-32 overflow-hidden bg-[var(--green-light)]">
          <FoodImage
            src={getFoodImage(restaurant.heroImageUrl)}
            alt={`${restaurant.name} food`}
            className="h-full w-full object-cover"
          />
          <span className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur">
            <Heart aria-hidden="true" size={17} />
          </span>
        </div>
        <div className="p-4">
          <div className="flex items-start justify-between gap-3">
            <h3 className="min-h-10 text-base font-extrabold leading-5 tracking-normal text-[var(--dark)]">
              {restaurant.name}
            </h3>
            <StatusBadge status={restaurant.operationalStatus} />
          </div>
          <p className="mt-1 flex items-center gap-1 text-xs font-semibold text-[var(--text-secondary)]">
            <MapPin aria-hidden="true" size={13} />
            {restaurant.area}, {restaurant.city}
          </p>
          <p className="mt-2 flex items-center gap-1 text-xs font-semibold text-[var(--text-secondary)]">
            <Clock3 aria-hidden="true" size={13} />
            {formatEta(restaurant.estimatedMinMinutes, restaurant.estimatedMaxMinutes)}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {restaurant.cuisineType ? (
              <span className="rounded-full bg-[var(--gray-light)] px-3 py-1 text-xs font-bold text-[var(--text-secondary)]">
                {restaurant.cuisineType}
              </span>
            ) : null}
            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--green-light)] px-3 py-1 text-xs font-bold text-[var(--green-primary)]">
              <ShieldCheck aria-hidden="true" size={12} />
              Verified
            </span>
          </div>
        </div>
      </Link>
    </article>
  );
}
