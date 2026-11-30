export type FulfillmentType = "DELIVERY" | "PICKUP";

export type CustomerOrderStatus =
  | "PLACED"
  | "ACCEPTED"
  | "PREPARING"
  | "READY_FOR_DELIVERY"
  | "OUT_FOR_DELIVERY"
  | "DELIVERED"
  | "READY_FOR_PICKUP"
  | "PICKED_UP"
  | "COMPLETED"
  | "REJECTED"
  | "CANCELLED";

export type CustomerOrderSummary = {
  id: string;
  orderNumber: string;
  restaurantName: string;
  fulfillmentType: FulfillmentType;
  status: CustomerOrderStatus;
  totalXaf: number;
  placedAt: string;
};

export type CustomerOrderItem = {
  id: string;
  menuItemId: string | null;
  itemName: string;
  unitPriceXaf: number;
  quantity: number;
  lineTotalXaf: number;
};

export type CustomerOrderStatusHistoryItem = {
  id: string;
  fromStatus: CustomerOrderStatus | null;
  toStatus: CustomerOrderStatus;
  note: string | null;
  createdAt: string;
};

export type CustomerOrderDetail = CustomerOrderSummary & {
  restaurantId: string;
  subtotalXaf: number;
  deliveryFeeXaf: number;
  deliveryName: string | null;
  deliveryPhone: string | null;
  deliveryCity: string | null;
  deliveryArea: string | null;
  deliveryStreetAddress: string | null;
  deliveryLandmark: string | null;
  deliveryInstructions: string | null;
  customerNote: string | null;
  items: CustomerOrderItem[];
  statusHistory: CustomerOrderStatusHistoryItem[];
};

export type CreateOrderInput = {
  fulfillmentType: FulfillmentType;
  addressId?: string;
  customerNote: string;
  items: Array<{
    menuItemId: string;
    quantity: number;
  }>;
};
