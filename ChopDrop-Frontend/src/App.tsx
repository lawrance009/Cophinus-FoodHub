import type { ReactElement } from "react";
import { Toaster } from "sonner";

import { AuthProvider } from "./lib/auth/AuthContext";
import { GuestCartProvider } from "./lib/cart/GuestCartContext";
import { AppRouter } from "./routes/AppRouter";

export function App(): ReactElement {
  return (
    <AuthProvider>
      <GuestCartProvider>
        <AppRouter />
        <Toaster richColors closeButton position="top-right" />
      </GuestCartProvider>
    </AuthProvider>
  );
}
