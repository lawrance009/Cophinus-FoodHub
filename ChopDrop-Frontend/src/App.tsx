import type { ReactElement } from "react";
import { Toaster } from "sonner";

import { OpeningScene } from "./components/brand/OpeningScene";
import { MotionProvider } from "./components/motion/primitives";
import { AuthProvider } from "./lib/auth/AuthContext";
import { GuestCartProvider } from "./lib/cart/GuestCartContext";
import { AppRouter } from "./routes/AppRouter";

export function App(): ReactElement {
  return (
    <MotionProvider>
      <AuthProvider>
        <GuestCartProvider>
          <AppRouter />
          <OpeningScene />
          <Toaster
            position="bottom-center"
            toastOptions={{
              classNames: {
                toast: "!rounded-card !bg-forest-900 !text-leaf-50 !border-0 !shadow-float !font-sans",
                description: "!text-leaf-50/75",
              },
            }}
          />
        </GuestCartProvider>
      </AuthProvider>
    </MotionProvider>
  );
}
