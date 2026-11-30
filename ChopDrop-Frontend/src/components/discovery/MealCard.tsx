import type { ReactElement } from "react";
import { useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Plus } from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";

import { useCartUi } from "../../lib/cart/CartUiContext";
import { useGuestCart } from "../../lib/cart/GuestCartContext";
import { formatXaf } from "../../lib/format";
import { getFoodImage } from "../../lib/images";
import { publicRoutes } from "../../routes/routes";
import type { MenuItemSummary } from "../../types/discovery";
import { FoodImage } from "../common/FoodImage";
import { springPop } from "../motion/primitives";

export function MealCard({ meal, showRestaurant = true }: { meal: MenuItemSummary; showRestaurant?: boolean }): ReactElement {
  const { addItem } = useGuestCart();
  const { flyToCart } = useCartUi();
  const imageRef = useRef<HTMLDivElement>(null);
  const [justAdded, setJustAdded] = useState(false);
  const detailHref = publicRoutes.foodDetail.replace(":id", meal.id);

  function handleAdd(): void {
    const result = addItem(meal);
    flyToCart(imageRef.current, getFoodImage(meal.imageUrl));
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1400);

    if (result === "replaced_restaurant") {
      toast(`New basket from ${meal.restaurantName}`, {
        description: "A basket holds dishes from one restaurant at a time, so your previous items were cleared.",
      });
    }
  }

  return (
    <article className="group relative flex flex-col">
      <div ref={imageRef} className="relative aspect-[4/3] overflow-hidden rounded-card bg-leaf-100">
        <Link to={detailHref} tabIndex={-1} aria-hidden="true">
          <FoodImage
            src={meal.imageUrl}
            alt=""
            className="h-full w-full object-cover transition-transform duration-700 ease-out-expo group-hover:scale-[1.06]"
          />
        </Link>
        {!meal.isAvailable ? (
          <span className="absolute inset-0 flex items-center justify-center bg-forest-950/55 font-semibold text-leaf-50">
            Sold out today
          </span>
        ) : null}
        <motion.button
          type="button"
          onClick={handleAdd}
          disabled={!meal.isAvailable}
          whileTap={{ scale: 0.85 }}
          className={`absolute bottom-3 right-3 flex h-12 items-center gap-1.5 rounded-full pl-3.5 pr-4 font-bold shadow-float transition-colors disabled:hidden ${
            justAdded ? "bg-leaf-500 text-white" : "bg-white text-forest-800 hover:bg-basket-500 hover:text-white"
          }`}
          aria-label={`Add ${meal.name} to basket`}
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={justAdded ? "done" : "add"}
              initial={{ scale: 0, rotate: -90 }}
              animate={{ scale: 1, rotate: 0 }}
              exit={{ scale: 0, rotate: 90 }}
              transition={springPop}
              className="flex"
            >
              {justAdded ? <Check size={18} aria-hidden="true" /> : <Plus size={18} aria-hidden="true" />}
            </motion.span>
          </AnimatePresence>
          {justAdded ? "Added" : "Add"}
        </motion.button>
      </div>
      <div className="mt-3 flex items-start justify-between gap-3 px-1">
        <div className="min-w-0">
          <Link to={detailHref} className="font-display text-xl font-bold leading-tight text-ink-900 hover:text-forest-800">
            {meal.name}
          </Link>
          {showRestaurant ? <p className="mt-0.5 truncate text-sm text-ink-600">{meal.restaurantName}</p> : null}
        </div>
        <p className="shrink-0 rounded-tag bg-pepper-100 px-2 py-1 text-sm font-bold tabular-nums text-ink-900">
          {formatXaf(meal.priceXaf)}
        </p>
      </div>
    </article>
  );
}
