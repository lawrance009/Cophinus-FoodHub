import type { ReactElement } from "react";
import { Clock3, MapPin } from "lucide-react";
import { Link } from "react-router-dom";

import { formatEta, formatXaf } from "../../lib/format";
import { publicRoutes } from "../../routes/routes";
import type { RestaurantSummary } from "../../types/discovery";
import { FoodImage } from "../common/FoodImage";

export function RestaurantCard({ restaurant }: { restaurant: RestaurantSummary }): ReactElement {
  const isOpen = restaurant.operationalStatus === "OPEN";

  return (
    <article className="group">
      <Link
        to={publicRoutes.restaurantDetail.replace(":slug", restaurant.slug)}
        className="block overflow-hidden rounded-card bg-white shadow-lift ring-1 ring-line transition-[transform,box-shadow] duration-500 ease-out-expo hover:-translate-y-1 hover:shadow-float"
      >
        <div className="relative aspect-[16/10] overflow-hidden bg-leaf-100">
          <FoodImage
            src={restaurant.heroImageUrl}
            alt=""
            className={`h-full w-full object-cover transition-transform duration-700 ease-out-expo group-hover:scale-105 ${
              isOpen ? "" : "grayscale-[60%]"
            }`}
          />
          {isOpen ? null : (
            <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink-900/80 to-transparent px-4 pb-3 pt-8 text-sm font-semibold text-leaf-50">
              Closed right now
            </span>
          )}
        </div>
        <div className="p-4">
          <h3 className="text-xl font-bold leading-tight text-ink-900">{restaurant.name}</h3>
          <p className="mt-1 text-sm text-ink-600">{restaurant.cuisineType ?? "Local kitchen"}</p>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-600">
            <span className="inline-flex items-center gap-1">
              <MapPin size={14} className="text-basket-500" aria-hidden="true" />
              {restaurant.area}
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock3 size={14} className="text-basket-500" aria-hidden="true" />
              {formatEta(restaurant.estimatedMinMinutes, restaurant.estimatedMaxMinutes)}
            </span>
            {restaurant.startingPriceXaf ? (
              <span className="ml-auto font-semibold text-ink-900">from {formatXaf(restaurant.startingPriceXaf)}</span>
            ) : null}
          </div>
        </div>
      </Link>
    </article>
  );
}
