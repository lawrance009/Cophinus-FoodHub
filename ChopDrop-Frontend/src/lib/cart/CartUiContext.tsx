/**
 * UI-only cart state: whether the drawer is open, and the "fly to basket"
 * animation. Kept separate from GuestCartContext on purpose — cart *data* and
 * cart *presentation* change for different reasons (single responsibility).
 */
import type { ReactElement, ReactNode, RefObject } from "react";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useAnimationControls, useReducedMotion } from "framer-motion";

type Flight = { id: number; src: string; from: DOMRect; to: DOMRect };

type CartUiValue = {
  isDrawerOpen: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
  /** Header basket registers itself here so flights know where to land. */
  cartTargetRef: RefObject<HTMLElement | null>;
  /** Animate an image from `source` into the header basket. */
  flyToCart: (source: HTMLElement | null, imageSrc: string) => void;
  /** Bumps every time a flight lands; the header uses it to wobble the basket. */
  landedCount: number;
};

const CartUiContext = createContext<CartUiValue | undefined>(undefined);

export function CartUiProvider({ children }: { children: ReactNode }): ReactElement {
  const [isDrawerOpen, setDrawerOpen] = useState(false);
  const [flights, setFlights] = useState<Flight[]>([]);
  const [landedCount, setLandedCount] = useState(0);
  const cartTargetRef = useRef<HTMLElement | null>(null);
  const nextId = useRef(0);
  const reduce = useReducedMotion();

  const flyToCart = useCallback(
    (source: HTMLElement | null, imageSrc: string) => {
      const target = cartTargetRef.current;
      if (!source || !target || reduce) {
        setLandedCount((count) => count + 1);
        return;
      }
      nextId.current += 1;
      setFlights((current) => [
        ...current,
        {
          id: nextId.current,
          src: imageSrc,
          from: source.getBoundingClientRect(),
          to: target.getBoundingClientRect(),
        },
      ]);
    },
    [reduce],
  );

  const land = useCallback((id: number) => {
    setFlights((current) => current.filter((flight) => flight.id !== id));
    setLandedCount((count) => count + 1);
  }, []);

  const value = useMemo<CartUiValue>(
    () => ({
      isDrawerOpen,
      openDrawer: () => setDrawerOpen(true),
      closeDrawer: () => setDrawerOpen(false),
      cartTargetRef,
      flyToCart,
      landedCount,
    }),
    [isDrawerOpen, flyToCart, landedCount],
  );

  return (
    <CartUiContext.Provider value={value}>
      {children}
      {createPortal(
        <AnimatePresence>
          {flights.map((flight) => (
            <FlyingDish key={flight.id} flight={flight} onLand={land} />
          ))}
        </AnimatePresence>,
        document.body,
      )}
    </CartUiContext.Provider>
  );
}

function FlyingDish({ flight, onLand }: { flight: Flight; onLand: (id: number) => void }): ReactElement {
  const controls = useAnimationControls();
  const size = 64;
  const startX = flight.from.left + flight.from.width / 2 - size / 2;
  const startY = flight.from.top + flight.from.height / 2 - size / 2;
  const endX = flight.to.left + flight.to.width / 2 - size / 2;
  const endY = flight.to.top + flight.to.height / 2 - size / 2;
  // Arc: rise above the higher of the two points before dropping into the basket.
  const peakY = Math.min(startY, endY) - 120;

  useEffect(() => {
    void controls.start({
      x: [startX, (startX + endX) / 2, endX],
      y: [startY, peakY, endY],
      scale: [1.3, 1, 0.35],
      opacity: [0, 1, 0.9],
      rotate: [0, -25, 15],
      transition: { duration: 0.85, ease: [0.45, 0, 0.2, 1], times: [0, 0.45, 1] },
    });
    // Positions are captured once at launch; the flight never re-targets.
  }, []);

  return (
    <motion.img
      src={flight.src}
      alt=""
      aria-hidden="true"
      className="pointer-events-none fixed left-0 top-0 z-[60] rounded-full object-cover shadow-float ring-4 ring-white"
      style={{ width: size, height: size }}
      initial={{ x: startX, y: startY, scale: 1.3, opacity: 0 }}
      animate={controls}
      onAnimationComplete={() => onLand(flight.id)}
    />
  );
}

export function useCartUi(): CartUiValue {
  const value = useContext(CartUiContext);
  if (!value) {
    throw new Error("useCartUi must be used inside CartUiProvider.");
  }
  return value;
}
