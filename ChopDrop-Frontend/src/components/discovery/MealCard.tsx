import type { ReactElement } from "react";
import { useState } from "react";
import { Heart, Plus } from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";

import { useGuestCart } from "../../lib/cart/GuestCartContext";
import { formatXaf } from "../../lib/format";
import { publicRoutes } from "../../routes/routes";
import type { MenuItemSummary } from "../../types/discovery";
import { FoodImage } from "../common/FoodImage";

export function MealCard({ meal }: { meal: MenuItemSummary }): ReactElement {
  const { addItem } = useGuestCart();
  const [status, setStatus] = useState<"idle" | "added" | "replaced">("idle");

  function handleAdd(): void {
    const result = addItem(meal);

    setStatus(result === "replaced_restaurant" ? "replaced" : "added");
    toast.success(result === "replaced_restaurant" ? "Cart switched to this restaurant." : `${meal.name} added to cart.`);
    window.setTimeout(() => setStatus("idle"), 1200);
  }

  return (
    <article className="overflow-hidden rounded-chopdrop border border-[var(--gray-border)] bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-chopdrop">
      <div className="relative h-32 overflow-hidden bg-[var(--green-light)]">
        <Link to={publicRoutes.foodDetail.replace(":id", meal.id)} aria-label={`View ${meal.name}`}>
          <FoodImage src={meal.imageUrl} alt={meal.name} className="h-32 w-full object-cover" />
        </Link>
        <span className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur">
          <Heart aria-hidden="true" size={16} />
        </span>
      </div>
      <div className="p-4">
        <Link to={publicRoutes.foodDetail.replace(":id", meal.id)}>
          <h3 className="min-h-10 text-base font-extrabold leading-5 tracking-normal text-[var(--dark)]">{meal.name}</h3>
        </Link>
        <p className="mt-1 truncate text-xs font-semibold text-[var(--text-secondary)]">{meal.restaurantName}</p>
        <div className="mt-4 flex items-center justify-between gap-3">
          <span className="text-base font-extrabold text-[var(--green-primary)]">{formatXaf(meal.priceXaf)}</span>
          <button
            type="button"
            onClick={handleAdd}
            disabled={!meal.isAvailable}
            className="inline-flex h-9 min-w-20 items-center justify-center gap-1 rounded-chopdrop bg-[var(--green-primary)] px-3 text-xs font-extrabold text-white disabled:cursor-not-allowed disabled:bg-[var(--gray-border)] disabled:text-[var(--text-secondary)]"
          >
            <Plus aria-hidden="true" size={15} />
            {status === "idle" ? "Add" : status === "added" ? "Added" : "New Cart"}
          </button>
        </div>
      </div>
    </article>
  );
}
