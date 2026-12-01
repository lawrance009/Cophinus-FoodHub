export const publicRoutes = {
  home: "/",
  restaurants: "/restaurants",
  restaurantDetail: "/restaurants/:slug",
  foodDetail: "/food/:id",
  cart: "/cart",
  checkout: "/checkout",
  auth: "/auth",
  about: "/about",
  vendorApply: "/vendor/apply",
  staffLogin: "/staff/login"
} as const;

export const customerRoutes = {
  dashboard: "/account",
  orders: "/account/orders",
  orderDetail: "/account/orders/:id",
  profile: "/account/profile",
  addresses: "/account/addresses"
} as const;

export const vendorRoutes = {
  dashboard: "/vendor/dashboard",
  orders: "/vendor/orders",
  orderDetail: "/vendor/orders/:id",
  menu: "/vendor/menu",
  restaurant: "/vendor/restaurant",
  profile: "/vendor/profile"
} as const;

export const adminRoutes = {
  dashboard: "/admin/dashboard",
  vendors: "/admin/vendors",
  customers: "/admin/customers",
  restaurants: "/admin/restaurants",
  orders: "/admin/orders",
  categories: "/admin/categories",
  audit: "/admin/audit"
} as const;
