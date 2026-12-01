import type { ReactElement } from "react";
import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";
import { useEffect } from "react";

import { CartDrawer } from "../components/cart/CartDrawer";
import { CartUiProvider } from "../lib/cart/CartUiContext";

import { AboutPage } from "../pages/AboutPage";
import { AddressesPage } from "../pages/AddressesPage";
import { AuthPage } from "../pages/AuthPage";
import { CartPage } from "../pages/CartPage";
import { CheckoutPage } from "../pages/CheckoutPage";
import { CustomerDashboardPage } from "../pages/CustomerDashboardPage";
import { FoodDetailPage } from "../pages/FoodDetailPage";
import { HomePage } from "../pages/HomePage";
import { NotFoundPage } from "../pages/NotFoundPage";
import { OrderDetailPage } from "../pages/OrderDetailPage";
import { OrdersPage } from "../pages/OrdersPage";
import { ProfilePage } from "../pages/ProfilePage";
import { RestaurantDetailPage } from "../pages/RestaurantDetailPage";
import { RestaurantsPage } from "../pages/RestaurantsPage";
import { VendorApplyPage } from "../pages/VendorApplyPage";
import { StaffLoginPage } from "../pages/StaffLoginPage";
import { AdminCustomersPage } from "../pages/admin/AdminCustomersPage";
import { AdminOrdersPage } from "../pages/admin/AdminOrdersPage";
import { AdminRecordPage } from "../pages/admin/AdminRecordPage";
import { AdminReviewPage } from "../pages/admin/AdminReviewPage";
import { AdminTodayPage } from "../pages/admin/AdminTodayPage";
import { VendorMenuPage } from "../pages/vendor/VendorMenuPage";
import { VendorOrdersPage } from "../pages/vendor/VendorOrdersPage";
import { ProtectedRoute } from "./ProtectedRoute";
import { adminRoutes, customerRoutes, publicRoutes, vendorRoutes } from "./routes";

export function AppRouter(): ReactElement {
  return (
    <BrowserRouter>
      <CartUiProvider>
        <ScrollToTop />
        <AppRoutes />
        <CartDrawer />
      </CartUiProvider>
    </BrowserRouter>
  );
}

/** New page = new scene: start at the top unless the URL targets an anchor. */
function ScrollToTop(): null {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (hash) {
      document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: "smooth" });
      return;
    }
    window.scrollTo({ top: 0 });
  }, [pathname, hash]);

  return null;
}

function AppRoutes(): ReactElement {
  return (
      <Routes>
        <Route path={publicRoutes.home} element={<HomePage />} />
        <Route path={publicRoutes.restaurants} element={<RestaurantsPage />} />
        <Route
          path={publicRoutes.restaurantDetail}
          element={<RestaurantDetailPage />}
        />
        <Route path={publicRoutes.foodDetail} element={<FoodDetailPage />} />
        <Route path={publicRoutes.cart} element={<CartPage />} />
        <Route
          path={publicRoutes.checkout}
          element={
            <ProtectedRoute allowedRoles={["CUSTOMER"]}>
              <CheckoutPage />
            </ProtectedRoute>
          }
        />
        <Route path={publicRoutes.auth} element={<AuthPage />} />
        <Route path={publicRoutes.about} element={<AboutPage />} />
        <Route path={publicRoutes.vendorApply} element={<VendorApplyPage />} />
        <Route
          path={customerRoutes.dashboard}
          element={
            <ProtectedRoute allowedRoles={["CUSTOMER"]}>
              <CustomerDashboardPage />
            </ProtectedRoute>
          }
        />
        <Route
          path={customerRoutes.profile}
          element={
            <ProtectedRoute allowedRoles={["CUSTOMER"]}>
              <ProfilePage />
            </ProtectedRoute>
          }
        />
        <Route
          path={customerRoutes.orders}
          element={
            <ProtectedRoute allowedRoles={["CUSTOMER"]}>
              <OrdersPage />
            </ProtectedRoute>
          }
        />
        <Route
          path={customerRoutes.orderDetail}
          element={
            <ProtectedRoute allowedRoles={["CUSTOMER"]}>
              <OrderDetailPage />
            </ProtectedRoute>
          }
        />
        <Route
          path={customerRoutes.addresses}
          element={
            <ProtectedRoute allowedRoles={["CUSTOMER"]}>
              <AddressesPage />
            </ProtectedRoute>
          }
        />
        <Route path={publicRoutes.staffLogin} element={<StaffLoginPage />} />
        <Route
          path={vendorRoutes.orders}
          element={
            <ProtectedRoute allowedRoles={["VENDOR"]} signInPath={publicRoutes.staffLogin}>
              <VendorOrdersPage />
            </ProtectedRoute>
          }
        />
        <Route
          path={vendorRoutes.menu}
          element={
            <ProtectedRoute allowedRoles={["VENDOR"]} signInPath={publicRoutes.staffLogin}>
              <VendorMenuPage />
            </ProtectedRoute>
          }
        />
        <Route
          path={adminRoutes.dashboard}
          element={
            <ProtectedRoute allowedRoles={["ADMIN", "SUPER_ADMIN"]} signInPath={publicRoutes.staffLogin}>
              <AdminTodayPage />
            </ProtectedRoute>
          }
        />
        <Route
          path={"/admin"}
          element={
            <ProtectedRoute allowedRoles={["ADMIN", "SUPER_ADMIN"]} signInPath={publicRoutes.staffLogin}>
              <AdminTodayPage />
            </ProtectedRoute>
          }
        />
        <Route
          path={adminRoutes.orders}
          element={
            <ProtectedRoute allowedRoles={["ADMIN", "SUPER_ADMIN"]} signInPath={publicRoutes.staffLogin}>
              <AdminOrdersPage />
            </ProtectedRoute>
          }
        />
        <Route
          path={adminRoutes.customers}
          element={
            <ProtectedRoute allowedRoles={["ADMIN", "SUPER_ADMIN"]} signInPath={publicRoutes.staffLogin}>
              <AdminCustomersPage />
            </ProtectedRoute>
          }
        />
        <Route
          path={adminRoutes.vendors}
          element={
            <ProtectedRoute allowedRoles={["ADMIN", "SUPER_ADMIN"]} signInPath={publicRoutes.staffLogin}>
              <AdminReviewPage />
            </ProtectedRoute>
          }
        />
        <Route
          path={adminRoutes.restaurants}
          element={
            <ProtectedRoute allowedRoles={["ADMIN", "SUPER_ADMIN"]} signInPath={publicRoutes.staffLogin}>
              <AdminReviewPage />
            </ProtectedRoute>
          }
        />
        <Route
          path={adminRoutes.audit}
          element={
            <ProtectedRoute allowedRoles={["ADMIN", "SUPER_ADMIN"]} signInPath={publicRoutes.staffLogin}>
              <AdminRecordPage />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
  );
}
