export type CustomerProfile = {
  id: string;
  userId: string;
  email: string;
  firstName: string;
  lastName: string;
  fullName: string;
  phone: string;
  createdAt: string;
  updatedAt: string;
};

export type CustomerAddress = {
  id: string;
  customerProfileId: string;
  label: string;
  city: string;
  area: string;
  streetAddress: string;
  landmark: string | null;
  phone: string;
  deliveryInstructions: string | null;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
};

export type CustomerOrderSummary = {
  id: string;
  orderNumber: string;
  restaurantName: string;
  fulfillmentType: "DELIVERY" | "PICKUP";
  status: string;
  totalXaf: number;
  placedAt: string;
};

export type CustomerDashboard = {
  profile: CustomerProfile | null;
  defaultAddress: CustomerAddress | null;
  addressCount: number;
  activeOrderCount: number;
  recentOrders: CustomerOrderSummary[];
};

export type CustomerProfileInput = {
  firstName: string;
  lastName: string;
  phone: string;
};

export type CustomerAddressInput = {
  label: string;
  city: string;
  area: string;
  streetAddress: string;
  landmark: string;
  phone: string;
  deliveryInstructions: string;
  isDefault: boolean;
};
