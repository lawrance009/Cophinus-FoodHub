/**
 * Reads and simple writes for a vendor's own restaurant. Every query takes the
 * restaurant id from the authenticated vendor (never from the request), so a
 * vendor can only ever see or change their own kitchen.
 */
import { getDatabasePool } from "../../shared/database/postgres";
import type { QueryExecutor } from "../../shared/database/query-executor";
import { AppError } from "../../shared/errors/app-error";
import type { OrderStatus } from "../orders/order-status";
import type { FulfillmentType } from "../orders/order.types";

export type VendorRestaurant = {
  id: string;
  name: string;
  slug: string;
  city: string;
  area: string;
  platformStatus: "PENDING_REVIEW" | "APPROVED" | "REJECTED" | "SUSPENDED";
  operationalStatus: "OPEN" | "CLOSED";
};

export type VendorOrderItem = { name: string; quantity: number; lineTotalXaf: number };

export type VendorOrder = {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  fulfillmentType: FulfillmentType;
  totalXaf: number;
  placedAt: string;
  customerName: string;
  customerPhone: string;
  customerNote: string | null;
  delivery: {
    area: string | null;
    streetAddress: string | null;
    landmark: string | null;
    instructions: string | null;
  } | null;
  items: VendorOrderItem[];
};

type RestaurantRow = {
  id: string;
  name: string;
  slug: string;
  city: string;
  area: string;
  platform_status: VendorRestaurant["platformStatus"];
  operational_status: VendorRestaurant["operationalStatus"];
};

export async function getVendorRestaurant(
  restaurantId: string,
  executor: QueryExecutor = getDatabasePool(),
): Promise<VendorRestaurant> {
  const result = await executor.query<RestaurantRow>(
    `select id, name, slug, city, area, platform_status, operational_status from restaurants where id = $1`,
    [restaurantId],
  );
  const row = result.rows[0];
  if (!row) {
    throw new AppError(404, "RESTAURANT_NOT_FOUND", "Restaurant was not found.");
  }
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    city: row.city,
    area: row.area,
    platformStatus: row.platform_status,
    operationalStatus: row.operational_status,
  };
}

type VendorOrderRow = {
  id: string;
  order_number: string;
  status: OrderStatus;
  fulfillment_type: FulfillmentType;
  total_xaf: number;
  placed_at: Date;
  customer_name: string;
  customer_phone: string;
  customer_note: string | null;
  delivery_area: string | null;
  delivery_street_address: string | null;
  delivery_landmark: string | null;
  delivery_instructions: string | null;
  items: VendorOrderItem[];
};

/** Everything still in motion, plus orders that finished in the last 24 hours. */
export async function listVendorOrders(restaurantId: string): Promise<VendorOrder[]> {
  const result = await getDatabasePool().query<VendorOrderRow>(
    `
      select
        o.id, o.order_number, o.status, o.fulfillment_type, o.total_xaf, o.placed_at,
        cp.first_name || ' ' || left(cp.last_name, 1) || '.' as customer_name,
        coalesce(o.delivery_phone, cp.phone) as customer_phone,
        o.customer_note,
        o.delivery_area, o.delivery_street_address, o.delivery_landmark, o.delivery_instructions,
        coalesce(
          (select json_agg(json_build_object('name', oi.item_name, 'quantity', oi.quantity, 'lineTotalXaf', oi.line_total_xaf)
                           order by oi.item_name)
           from order_items oi where oi.order_id = o.id),
          '[]'::json
        ) as items
      from orders o
      join customer_profiles cp on cp.id = o.customer_profile_id
      where o.restaurant_id = $1
        and (
          o.status not in ('COMPLETED', 'REJECTED', 'CANCELLED')
          or o.updated_at > now() - interval '24 hours'
        )
      order by o.placed_at asc
      limit 200
    `,
    [restaurantId],
  );

  return result.rows.map((row) => ({
    id: row.id,
    orderNumber: row.order_number,
    status: row.status,
    fulfillmentType: row.fulfillment_type,
    totalXaf: row.total_xaf,
    placedAt: row.placed_at.toISOString(),
    customerName: row.customer_name,
    customerPhone: row.customer_phone,
    customerNote: row.customer_note,
    delivery:
      row.fulfillment_type === "DELIVERY"
        ? {
            area: row.delivery_area,
            streetAddress: row.delivery_street_address,
            landmark: row.delivery_landmark,
            instructions: row.delivery_instructions,
          }
        : null,
    items: row.items,
  }));
}
