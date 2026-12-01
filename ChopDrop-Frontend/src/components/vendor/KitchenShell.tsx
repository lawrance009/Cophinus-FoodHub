import type { ReactElement, ReactNode } from "react";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { toast } from "sonner";

import { getApiErrorMessage } from "../../lib/api/errors";
import { getKitchen, setKitchenOpen, type KitchenRestaurant } from "../../lib/api/staff";
import { useAuth } from "../../lib/auth/AuthContext";
import { vendorRoutes } from "../../routes/routes";
import { StaffLayout } from "../layout/StaffLayout";
import { springPop } from "../motion/primitives";

type KitchenContextValue = { restaurant: KitchenRestaurant | null; accessToken: string };

const KitchenContext = createContext<KitchenContextValue | undefined>(undefined);

export function useKitchen(): KitchenContextValue {
  const value = useContext(KitchenContext);
  if (!value) throw new Error("useKitchen must be used inside KitchenShell");
  return value;
}

const nav = [
  { label: "Orders", to: vendorRoutes.orders },
  { label: "Menu", to: vendorRoutes.menu },
];

/** Workspace frame for vendors: loads their restaurant once and owns the open/closed switch. */
export function KitchenShell({ children }: { children: ReactNode }): ReactElement {
  const { accessToken } = useAuth();
  const [restaurant, setRestaurant] = useState<KitchenRestaurant | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!accessToken) return;
    getKitchen(accessToken)
      .then(setRestaurant)
      .catch((error: unknown) => toast.error(getApiErrorMessage(error)));
  }, [accessToken]);

  const toggle = useCallback(async () => {
    if (!accessToken || !restaurant) return;
    const nextOpen = restaurant.operationalStatus !== "OPEN";
    setSaving(true);
    try {
      setRestaurant(await setKitchenOpen(accessToken, nextOpen));
      toast.success(nextOpen ? "You're open. New orders can come in." : "You're closed. Customers can't order for now.");
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }, [accessToken, restaurant]);

  const isOpen = restaurant?.operationalStatus === "OPEN";

  return (
    <KitchenContext.Provider value={{ restaurant, accessToken: accessToken ?? "" }}>
      <StaffLayout
        nav={nav}
        aside={
          restaurant ? (
            <button
              type="button"
              role="switch"
              aria-checked={isOpen}
              onClick={() => void toggle()}
              disabled={saving}
              className="flex items-center gap-3 rounded-full py-1 pl-4 pr-1 text-sm font-semibold transition hover:bg-white/10 disabled:opacity-60"
            >
              <span>{isOpen ? "Open" : "Closed"}</span>
              <span className={`relative flex h-8 w-14 items-center rounded-full p-1 transition-colors ${isOpen ? "bg-leaf-500" : "bg-white/20"}`}>
                <motion.span
                  className="h-6 w-6 rounded-full bg-white shadow"
                  animate={{ x: isOpen ? 24 : 0 }}
                  transition={springPop}
                />
              </span>
              <span className="sr-only">Take orders at {restaurant.name}</span>
            </button>
          ) : null
        }
      >
        {children}
      </StaffLayout>
    </KitchenContext.Provider>
  );
}
