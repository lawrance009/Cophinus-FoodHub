import type { ReactElement } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Minus, Plus, ShoppingBasket, Trash2 } from "lucide-react";
import { useNavigate } from "react-router-dom";

import { useCartUi } from "../../lib/cart/CartUiContext";
import { useGuestCart } from "../../lib/cart/GuestCartContext";
import { formatXaf } from "../../lib/format";
import { getFoodImage } from "../../lib/images";
import { publicRoutes } from "../../routes/routes";
import { easeOutExpo } from "../motion/primitives";
import { Button } from "../ui/Button";
import { Sheet } from "../ui/primitives";

export function CartDrawer(): ReactElement {
  const { isDrawerOpen, closeDrawer } = useCartUi();
  const { items, restaurantName, subtotalXaf, itemCount, updateQuantity, removeItem } = useGuestCart();
  const navigate = useNavigate();

  function go(path: string): void {
    closeDrawer();
    void navigate(path);
  }

  return (
    <Sheet
      open={isDrawerOpen}
      onClose={closeDrawer}
      title="Your basket"
      footer={
        itemCount > 0 ? (
          <div className="grid gap-4">
            <div className="flex items-baseline justify-between">
              <span className="text-ink-600">Subtotal</span>
              <span className="font-display text-2xl font-bold text-ink-900">{formatXaf(subtotalXaf)}</span>
            </div>
            <p className="-mt-2 text-sm text-ink-400">Delivery fee is confirmed at checkout. You pay cash on arrival.</p>
            <div className="grid grid-cols-2 gap-3">
              <Button variant="outline" onClick={() => go(publicRoutes.cart)}>
                View basket
              </Button>
              <Button variant="warm" onClick={() => go(publicRoutes.checkout)}>
                Checkout
              </Button>
            </div>
          </div>
        ) : null
      }
    >
      {itemCount === 0 ? (
        <div className="flex h-full flex-col items-center justify-center text-center">
          <motion.div
            initial={{ y: -20, rotate: -10, opacity: 0 }}
            animate={{ y: 0, rotate: 0, opacity: 1 }}
            transition={{ type: "spring", stiffness: 260, damping: 14 }}
            className="flex h-20 w-20 items-center justify-center rounded-full bg-leaf-100 text-forest-800"
          >
            <ShoppingBasket size={36} aria-hidden="true" />
          </motion.div>
          <p className="mt-5 font-display text-2xl font-bold text-ink-900">Your basket is empty</p>
          <p className="mt-2 max-w-xs text-ink-600">Pick a restaurant and add a dish. It lands right here.</p>
          <Button className="mt-6" onClick={() => go(publicRoutes.restaurants)}>
            Find restaurants
          </Button>
        </div>
      ) : (
        <>
          <p className="text-sm text-ink-600">
            From <span className="font-semibold text-ink-900">{restaurantName}</span>
          </p>
          <ul className="mt-4 grid gap-3">
            <AnimatePresence initial={false}>
              {items.map((item) => (
                <motion.li
                  key={item.id}
                  layout
                  initial={{ opacity: 0, x: 40 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 60, height: 0, marginTop: 0 }}
                  transition={{ duration: 0.4, ease: easeOutExpo }}
                  className="flex gap-3 rounded-card bg-white p-3 shadow-lift"
                >
                  <img
                    src={getFoodImage(item.imageUrl)}
                    alt=""
                    className="h-16 w-16 shrink-0 rounded-control object-cover"
                    loading="lazy"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-ink-900">{item.name}</p>
                    <p className="text-sm text-ink-600">{formatXaf(item.priceXaf * item.quantity)}</p>
                    <div className="mt-2 flex items-center gap-2">
                      <QtyButton
                        label={`Remove one ${item.name}`}
                        onClick={() =>
                          item.quantity > 1 ? updateQuantity(item.id, item.quantity - 1) : removeItem(item.id)
                        }
                      >
                        <Minus size={14} aria-hidden="true" />
                      </QtyButton>
                      <motion.span
                        key={item.quantity}
                        initial={{ y: -8, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        className="w-6 text-center font-semibold tabular-nums"
                        aria-live="polite"
                      >
                        {item.quantity}
                      </motion.span>
                      <QtyButton label={`Add one ${item.name}`} onClick={() => updateQuantity(item.id, item.quantity + 1)}>
                        <Plus size={14} aria-hidden="true" />
                      </QtyButton>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeItem(item.id)}
                    className="self-start rounded-full p-2 text-ink-400 transition hover:bg-tomato-100 hover:text-tomato-600"
                    aria-label={`Remove ${item.name}`}
                  >
                    <Trash2 size={16} aria-hidden="true" />
                  </button>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        </>
      )}
    </Sheet>
  );
}

function QtyButton({
  children,
  onClick,
  label,
}: {
  children: ReactElement;
  onClick: () => void;
  label: string;
}): ReactElement {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="flex h-8 w-8 items-center justify-center rounded-full bg-leaf-100 text-forest-800 transition hover:bg-forest-800 hover:text-leaf-50 active:scale-90"
    >
      {children}
    </button>
  );
}
