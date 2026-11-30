import { randomInt } from "node:crypto";

import { getDatabasePool } from "../../shared/database/postgres";
import type { QueryExecutor } from "../../shared/database/query-executor";
import { AppError } from "../../shared/errors/app-error";
import type { CreateOrderBody } from "./order.schemas";
import type {
  CustomerOrderDetail,
  CustomerOrderItem,
  CustomerOrderStatus,
  CustomerOrderStatusHistoryItem,
  CustomerOrderSummary,
  FulfillmentType
} from "./order.types";

const deliveryFeeXaf = 500;

type CustomerProfileRow = {
  id: string;
  full_name: string;
  phone: string;
};

type AddressRow = {
  id: string;
  customer_profile_id: string;
  label: string;
  city: string;
  area: string;
  street_address: string;
  landmark: string | null;
  phone: string;
  delivery_instructions: string | null;
};

type MenuItemForOrderRow = {
  id: string;
  restaurant_id: string;
  restaurant_name: string;
  name: string;
  price_xaf: number;
};

type OrderSummaryRow = {
  id: string;
  order_number: string;
  restaurant_name: string;
  fulfillment_type: FulfillmentType;
  status: CustomerOrderStatus;
  total_xaf: number;
  placed_at: Date;
};

type OrderDetailRow = OrderSummaryRow & {
  restaurant_id: string;
  subtotal_xaf: number;
  delivery_fee_xaf: number;
  delivery_name: string | null;
  delivery_phone: string | null;
  delivery_city: string | null;
  delivery_area: string | null;
  delivery_street_address: string | null;
  delivery_landmark: string | null;
  delivery_instructions: string | null;
  customer_note: string | null;
};

type OrderItemRow = {
  id: string;
  menu_item_id: string | null;
  item_name: string;
  unit_price_xaf: number;
  quantity: number;
  line_total_xaf: number;
};

type OrderStatusHistoryRow = {
  id: string;
  from_status: CustomerOrderStatus | null;
  to_status: CustomerOrderStatus;
  note: string | null;
  created_at: Date;
};

export async function createCustomerOrder(userId: string, input: CreateOrderBody): Promise<CustomerOrderDetail> {
  const client = await getDatabasePool().connect();
  let completed = false;

  try {
    await client.query("begin");

    const profile = await getRequiredCustomerProfile(userId, client);
    const normalizedItems = normalizeOrderItems(input.items);
    const menuItems = await getAvailableMenuItems(normalizedItems, client);
    const restaurantId = getSingleRestaurantId(menuItems);
    const subtotalXaf = menuItems.reduce((sum, item) => sum + item.price_xaf * normalizedItems.get(item.id)!, 0);
    const finalDeliveryFeeXaf = input.fulfillmentType === "DELIVERY" ? deliveryFeeXaf : 0;
    const totalXaf = subtotalXaf + finalDeliveryFeeXaf;
    const address =
      input.fulfillmentType === "DELIVERY"
        ? await getRequiredDeliveryAddress(profile.id, input.addressId, client)
        : null;
    const orderNumber = generateOrderNumber();
    const orderResult = await client.query<{ id: string }>(
      `
        insert into orders (
          order_number,
          customer_profile_id,
          restaurant_id,
          fulfillment_type,
          status,
          subtotal_xaf,
          delivery_fee_xaf,
          total_xaf,
          delivery_name,
          delivery_phone,
          delivery_city,
          delivery_area,
          delivery_street_address,
          delivery_landmark,
          delivery_instructions,
          customer_note
        )
        values ($1, $2, $3, $4, 'PLACED', $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
        returning id
      `,
      [
        orderNumber,
        profile.id,
        restaurantId,
        input.fulfillmentType,
        subtotalXaf,
        finalDeliveryFeeXaf,
        totalXaf,
        address ? profile.full_name : null,
        address?.phone ?? null,
        address?.city ?? null,
        address?.area ?? null,
        address?.street_address ?? null,
        address?.landmark ?? null,
        address?.delivery_instructions ?? null,
        input.customerNote
      ]
    );
    const orderId = orderResult.rows[0]?.id;

    if (!orderId) {
      throw new AppError(500, "ORDER_NOT_CREATED", "Order could not be created.");
    }

    for (const item of menuItems) {
      const quantity = normalizedItems.get(item.id)!;

      await client.query(
        `
          insert into order_items (order_id, menu_item_id, item_name, unit_price_xaf, quantity, line_total_xaf)
          values ($1, $2, $3, $4, $5, $6)
        `,
        [orderId, item.id, item.name, item.price_xaf, quantity, item.price_xaf * quantity]
      );
    }

    await client.query(
      `
        insert into payments (order_id, method, status, amount_xaf)
        values ($1, 'CASH_ON_DELIVERY', 'PENDING_COLLECTION', $2)
      `,
      [orderId, totalXaf]
    );
    await client.query(
      `
        insert into order_status_history (order_id, from_status, to_status, changed_by_user_id, changed_by_role, note)
        values ($1, null, 'PLACED', $2, 'CUSTOMER', 'Order placed by authenticated customer.')
      `,
      [orderId, userId]
    );

    const order = await getCustomerOrderById(userId, orderId, client);

    await client.query("commit");
    completed = true;

    return order;
  } catch (error) {
    if (!completed) {
      await client.query("rollback");
    }

    throw error;
  } finally {
    client.release();
  }
}

export async function listCustomerOrders(userId: string): Promise<CustomerOrderSummary[]> {
  const result = await getDatabasePool().query<OrderSummaryRow>(
    `
      select
        o.id,
        o.order_number,
        r.name as restaurant_name,
        o.fulfillment_type,
        o.status,
        o.total_xaf,
        o.placed_at
      from orders o
      join customer_profiles cp on cp.id = o.customer_profile_id
      join restaurants r on r.id = o.restaurant_id
      where cp.user_id = $1
      order by o.placed_at desc
      limit 50
    `,
    [userId]
  );

  return result.rows.map(mapOrderSummary);
}

export async function getCustomerOrderById(
  userId: string,
  orderId: string,
  executor: QueryExecutor = getDatabasePool()
): Promise<CustomerOrderDetail> {
  const orderResult = await executor.query<OrderDetailRow>(
    `
      select
        o.id,
        o.order_number,
        o.restaurant_id,
        r.name as restaurant_name,
        o.fulfillment_type,
        o.status,
        o.subtotal_xaf,
        o.delivery_fee_xaf,
        o.total_xaf,
        o.delivery_name,
        o.delivery_phone,
        o.delivery_city,
        o.delivery_area,
        o.delivery_street_address,
        o.delivery_landmark,
        o.delivery_instructions,
        o.customer_note,
        o.placed_at
      from orders o
      join customer_profiles cp on cp.id = o.customer_profile_id
      join restaurants r on r.id = o.restaurant_id
      where cp.user_id = $1
        and o.id = $2
      limit 1
    `,
    [userId, orderId]
  );
  const order = orderResult.rows[0];

  if (!order) {
    throw new AppError(404, "ORDER_NOT_FOUND", "Order was not found.");
  }

  const [itemsResult, historyResult] = await Promise.all([
    executor.query<OrderItemRow>(
      `
        select id, menu_item_id, item_name, unit_price_xaf, quantity, line_total_xaf
        from order_items
        where order_id = $1
        order by created_at, item_name
      `,
      [order.id]
    ),
    executor.query<OrderStatusHistoryRow>(
      `
        select id, from_status, to_status, note, created_at
        from order_status_history
        where order_id = $1
        order by created_at
      `,
      [order.id]
    )
  ]);

  return {
    ...mapOrderSummary(order),
    restaurantId: order.restaurant_id,
    subtotalXaf: order.subtotal_xaf,
    deliveryFeeXaf: order.delivery_fee_xaf,
    deliveryName: order.delivery_name,
    deliveryPhone: order.delivery_phone,
    deliveryCity: order.delivery_city,
    deliveryArea: order.delivery_area,
    deliveryStreetAddress: order.delivery_street_address,
    deliveryLandmark: order.delivery_landmark,
    deliveryInstructions: order.delivery_instructions,
    customerNote: order.customer_note,
    items: itemsResult.rows.map(mapOrderItem),
    statusHistory: historyResult.rows.map(mapOrderStatusHistoryItem)
  };
}

async function getRequiredCustomerProfile(userId: string, executor: QueryExecutor): Promise<CustomerProfileRow> {
  const result = await executor.query<CustomerProfileRow>(
    `
      select id, full_name, phone
      from customer_profiles
      where user_id = $1
      limit 1
    `,
    [userId]
  );
  const profile = result.rows[0];

  if (!profile) {
    throw new AppError(409, "CUSTOMER_PROFILE_REQUIRED", "Complete your customer profile before placing an order.");
  }

  return profile;
}

function normalizeOrderItems(items: CreateOrderBody["items"]): Map<string, number> {
  const itemMap = new Map<string, number>();

  for (const item of items) {
    itemMap.set(item.menuItemId, (itemMap.get(item.menuItemId) ?? 0) + item.quantity);
  }

  return itemMap;
}

async function getAvailableMenuItems(
  items: Map<string, number>,
  executor: QueryExecutor
): Promise<MenuItemForOrderRow[]> {
  const itemIds = [...items.keys()];
  const result = await executor.query<MenuItemForOrderRow>(
    `
      select
        mi.id,
        mi.restaurant_id,
        r.name as restaurant_name,
        mi.name,
        mi.price_xaf
      from menu_items mi
      join restaurants r on r.id = mi.restaurant_id
      where mi.id = any($1::uuid[])
        and mi.is_active = true
        and mi.is_available = true
        and r.platform_status = 'APPROVED'
        and r.operational_status = 'OPEN'
    `,
    [itemIds]
  );

  if (result.rows.length !== itemIds.length) {
    throw new AppError(409, "MENU_ITEM_UNAVAILABLE", "One or more menu items are unavailable.");
  }

  return result.rows;
}

function getSingleRestaurantId(items: MenuItemForOrderRow[]): string {
  const restaurantIds = new Set(items.map((item) => item.restaurant_id));
  const restaurantId = items[0]?.restaurant_id;

  if (!restaurantId || restaurantIds.size !== 1) {
    throw new AppError(409, "CART_RESTAURANT_MISMATCH", "An order can only contain items from one restaurant.");
  }

  return restaurantId;
}

async function getRequiredDeliveryAddress(
  customerProfileId: string,
  addressId: string | undefined,
  executor: QueryExecutor
): Promise<AddressRow> {
  if (!addressId) {
    throw new AppError(422, "DELIVERY_ADDRESS_REQUIRED", "Delivery address is required.");
  }

  const result = await executor.query<AddressRow>(
    `
      select *
      from addresses
      where id = $1
        and customer_profile_id = $2
      limit 1
    `,
    [addressId, customerProfileId]
  );
  const address = result.rows[0];

  if (!address) {
    throw new AppError(404, "DELIVERY_ADDRESS_NOT_FOUND", "Delivery address was not found.");
  }

  return address;
}

function generateOrderNumber(): string {
  return `CD-${Date.now().toString(36).toUpperCase()}-${randomInt(1000, 10000)}`;
}

function mapOrderSummary(row: OrderSummaryRow): CustomerOrderSummary {
  return {
    id: row.id,
    orderNumber: row.order_number,
    restaurantName: row.restaurant_name,
    fulfillmentType: row.fulfillment_type,
    status: row.status,
    totalXaf: row.total_xaf,
    placedAt: row.placed_at.toISOString()
  };
}

function mapOrderItem(row: OrderItemRow): CustomerOrderItem {
  return {
    id: row.id,
    menuItemId: row.menu_item_id,
    itemName: row.item_name,
    unitPriceXaf: row.unit_price_xaf,
    quantity: row.quantity,
    lineTotalXaf: row.line_total_xaf
  };
}

function mapOrderStatusHistoryItem(row: OrderStatusHistoryRow): CustomerOrderStatusHistoryItem {
  return {
    id: row.id,
    fromStatus: row.from_status,
    toStatus: row.to_status,
    note: row.note,
    createdAt: row.created_at.toISOString()
  };
}
