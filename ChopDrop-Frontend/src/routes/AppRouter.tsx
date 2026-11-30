import type { ReactElement } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";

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
import { ProtectedRoute } from "./ProtectedRoute";
import { customerRoutes, publicRoutes } from "./routes";

export function AppRouter(): ReactElement {
  return (
    <BrowserRouter>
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
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  );
}
