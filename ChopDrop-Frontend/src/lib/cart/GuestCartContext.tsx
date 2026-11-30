import type { ReactElement, ReactNode } from "react";
import { createContext, useContext, useMemo, useState } from "react";

import type { MenuItemSummary } from "../../types/discovery";

const guestCartStorageKey = "chopdrop_guest_cart_v1";

export type GuestCartItem = {
  id: string;
  restaurantId: string;
  restaurantSlug: string;
  restaurantName: string;
  name: string;
  priceXaf: number;
  imageUrl: string | null;
  quantity: number;
};

type AddItemResult = "added" | "updated" | "replaced_restaurant";

type GuestCartContextValue = {
  items: GuestCartItem[];
  restaurantId: string | null;
  restaurantName: string | null;
  subtotalXaf: number;
  itemCount: number;
  addItem: (item: MenuItemSummary, quantity?: number) => AddItemResult;
  updateQuantity: (itemId: string, quantity: number) => void;
  removeItem: (itemId: string) => void;
  clearCart: () => void;
};

const GuestCartContext = createContext<GuestCartContextValue | undefined>(undefined);

export function GuestCartProvider({ children }: { children: ReactNode }): ReactElement {
  const [items, setItems] = useState<GuestCartItem[]>(() => readStoredCart());

  const value = useMemo<GuestCartContextValue>(() => {
    const subtotalXaf = items.reduce((sum, item) => sum + item.priceXaf * item.quantity, 0);
    const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
    const firstItem = items[0];

    function persist(nextItems: GuestCartItem[]): void {
      setItems(nextItems);
      window.localStorage.setItem(guestCartStorageKey, JSON.stringify(nextItems));
    }

    return {
      items,
      restaurantId: firstItem?.restaurantId ?? null,
      restaurantName: firstItem?.restaurantName ?? null,
      subtotalXaf,
      itemCount,
      addItem: (item, quantity = 1) => {
        const safeQuantity = Math.max(1, Math.floor(quantity));
        const existingRestaurantId = firstItem?.restaurantId;
        const nextItem: GuestCartItem = {
          id: item.id,
          restaurantId: item.restaurantId,
          restaurantSlug: item.restaurantSlug,
          restaurantName: item.restaurantName,
          name: item.name,
          priceXaf: item.priceXaf,
          imageUrl: item.imageUrl,
          quantity: safeQuantity
        };

        if (existingRestaurantId && existingRestaurantId !== item.restaurantId) {
          persist([nextItem]);
          return "replaced_restaurant";
        }

        const existingItem = items.find((cartItem) => cartItem.id === item.id);

        if (existingItem) {
          persist(
            items.map((cartItem) =>
              cartItem.id === item.id
                ? {
                    ...cartItem,
                    quantity: cartItem.quantity + safeQuantity
                  }
                : cartItem
            )
          );
          return "updated";
        }

        persist([...items, nextItem]);
        return "added";
      },
      updateQuantity: (itemId, quantity) => {
        const safeQuantity = Math.max(0, Math.floor(quantity));
        const nextItems =
          safeQuantity === 0
            ? items.filter((item) => item.id !== itemId)
            : items.map((item) =>
                item.id === itemId
                  ? {
                      ...item,
                      quantity: safeQuantity
                    }
                  : item
              );

        persist(nextItems);
      },
      removeItem: (itemId) => {
        persist(items.filter((item) => item.id !== itemId));
      },
      clearCart: () => {
        persist([]);
      }
    };
  }, [items]);

  return <GuestCartContext.Provider value={value}>{children}</GuestCartContext.Provider>;
}

export function useGuestCart(): GuestCartContextValue {
  const context = useContext(GuestCartContext);

  if (!context) {
    throw new Error("useGuestCart must be used within GuestCartProvider.");
  }

  return context;
}

function readStoredCart(): GuestCartItem[] {
  const storedValue = window.localStorage.getItem(guestCartStorageKey);

  if (!storedValue) {
    return [];
  }

  try {
    const parsed = JSON.parse(storedValue) as unknown;

    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed.filter(isGuestCartItem);
  } catch {
    return [];
  }
}

function isGuestCartItem(value: unknown): value is GuestCartItem {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const record = value as Record<string, unknown>;

  return (
    typeof record.id === "string" &&
    typeof record.restaurantId === "string" &&
    typeof record.restaurantSlug === "string" &&
    typeof record.restaurantName === "string" &&
    typeof record.name === "string" &&
    typeof record.priceXaf === "number" &&
    (typeof record.imageUrl === "string" || record.imageUrl === null) &&
    typeof record.quantity === "number"
  );
}
