/**
 * Platform numbers for the admin dashboard. Read-only, admins only.
 *
 * Days are counted in Cameroon time (Africa/Douala) so "today" matches the
 * team's working day. "Order value" excludes rejected and cancelled orders;
 * "cash collected" counts only payments the kitchen marked as collected.
 */
import { getDatabasePool } from "../../shared/database/postgres";
import type { OrderStatus } from "../orders/order-status";

const TZ = "Africa/Douala";
const CHART_DAYS = 14;

export type AdminOverview = {
  generatedAt: string;
  today: {
    orders: number;
    orderValueXaf: number;
    cashCollectedXaf: number;
    /** Same numbers for yesterday, for the comparison under each figure. */
    yesterdayOrders: number;
    yesterdayOrderValueXaf: number;
  };
  activeOrders: number;
  /** New orders nobody has accepted for 10+ minutes. */
  lateOrders: number;
  waiting: { applications: number; unverifiedApplications: number; restaurants: number };
  platform: { customers: number; newCustomers7d: number; liveRestaurants: number; approvedRestaurants: number };
  daily: { date: string; orders: number; orderValueXaf: number }[];
  byStatus: { status: OrderStatus; count: number }[];
  recentOrders: {
    id: string;
    orderNumber: string;
    restaurantName: string;
    customerName: string;
    totalXaf: number;
    status: OrderStatus;
    fulfillmentType: "DELIVERY" | "PICKUP";
    placedAt: string;
  }[];
  topRestaurants: { id: string; name: string; orders: number; orderValueXaf: number }[];
};

export async function getAdminOverview(): Promise<AdminOverview> {
  const pool = getDatabasePool();

  const [today, active, waiting, platform, daily, byStatus, recent, top] = await Promise.all([
    pool.query<{
      orders: number;
      order_value: number;
      cash: number;
      y_orders: number;
      y_order_value: number;
    }>(
      `
        with days as (
          select (now() at time zone $1)::date as today, (now() at time zone $1)::date - 1 as yesterday
        )
        select
          count(*) filter (where d = days.today)::int as orders,
          coalesce(sum(o.total_xaf) filter (where d = days.today and o.status not in ('REJECTED', 'CANCELLED')), 0)::int as order_value,
          coalesce((
            select sum(p.amount_xaf) from payments p
            where p.status = 'COLLECTED' and (p.collected_at at time zone $1)::date = (select today from days)
          ), 0)::int as cash,
          count(*) filter (where d = days.yesterday)::int as y_orders,
          coalesce(sum(o.total_xaf) filter (where d = days.yesterday and o.status not in ('REJECTED', 'CANCELLED')), 0)::int as y_order_value
        from days
        left join lateral (
          select o.*, (o.placed_at at time zone $1)::date as d from orders o
          where o.placed_at >= now() - interval '3 days'
        ) o on true
        group by days.today, days.yesterday
      `,
      [TZ],
    ),
    pool.query<{ active: number; late: number }>(
      `
        select
          count(*) filter (where status not in ('COMPLETED', 'REJECTED', 'CANCELLED'))::int as active,
          count(*) filter (where status = 'PLACED' and placed_at < now() - interval '10 minutes')::int as late
        from orders
      `,
    ),
    pool.query<{ applications: number; unverified: number; restaurants: number }>(
      `
        select
          (select count(*) from vendor_applications where status = 'PENDING' and email_verified_at is not null)::int as applications,
          (select count(*) from vendor_applications where status = 'PENDING' and email_verified_at is null)::int as unverified,
          (select count(*) from restaurants where platform_status = 'PENDING_REVIEW')::int as restaurants
      `,
    ),
    pool.query<{ customers: number; new_customers: number; live: number; approved: number }>(
      `
        select
          (select count(*) from users where role = 'CUSTOMER')::int as customers,
          (select count(*) from users where role = 'CUSTOMER' and created_at > now() - interval '7 days')::int as new_customers,
          (select count(*) from restaurants where platform_status = 'APPROVED' and operational_status = 'OPEN')::int as live,
          (select count(*) from restaurants where platform_status = 'APPROVED')::int as approved
      `,
    ),
    pool.query<{ day: string; orders: number; order_value: number }>(
      `
        select to_char(day, 'YYYY-MM-DD') as day,
               count(o.id)::int as orders,
               coalesce(sum(o.total_xaf) filter (where o.status not in ('REJECTED', 'CANCELLED')), 0)::int as order_value
        from generate_series((now() at time zone $1)::date - ($2::int - 1), (now() at time zone $1)::date, interval '1 day') as day
        left join orders o on (o.placed_at at time zone $1)::date = day::date
        group by day
        order by day
      `,
      [TZ, CHART_DAYS],
    ),
    pool.query<{ status: OrderStatus; count: number }>(
      `select status, count(*)::int as count from orders where status not in ('COMPLETED', 'REJECTED', 'CANCELLED') group by status`,
    ),
    pool.query<{
      id: string;
      order_number: string;
      restaurant_name: string;
      customer_name: string;
      total_xaf: number;
      status: OrderStatus;
      fulfillment_type: "DELIVERY" | "PICKUP";
      placed_at: Date;
    }>(
      `
        select o.id, o.order_number, r.name as restaurant_name,
               cp.first_name || ' ' || left(cp.last_name, 1) || '.' as customer_name,
               o.total_xaf, o.status, o.fulfillment_type, o.placed_at
        from orders o
        join restaurants r on r.id = o.restaurant_id
        join customer_profiles cp on cp.id = o.customer_profile_id
        order by o.placed_at desc
        limit 8
      `,
    ),
    pool.query<{ id: string; name: string; orders: number; order_value: number }>(
      `
        select r.id, r.name, count(o.id)::int as orders, coalesce(sum(o.total_xaf), 0)::int as order_value
        from orders o join restaurants r on r.id = o.restaurant_id
        where o.placed_at > now() - interval '30 days' and o.status not in ('REJECTED', 'CANCELLED')
        group by r.id, r.name
        order by order_value desc
        limit 5
      `,
    ),
  ]);

  const t = today.rows[0] ?? { orders: 0, order_value: 0, cash: 0, y_orders: 0, y_order_value: 0 };
  const w = waiting.rows[0] ?? { applications: 0, unverified: 0, restaurants: 0 };
  const p = platform.rows[0] ?? { customers: 0, new_customers: 0, live: 0, approved: 0 };

  return {
    generatedAt: new Date().toISOString(),
    today: {
      orders: t.orders,
      orderValueXaf: t.order_value,
      cashCollectedXaf: t.cash,
      yesterdayOrders: t.y_orders,
      yesterdayOrderValueXaf: t.y_order_value,
    },
    activeOrders: active.rows[0]?.active ?? 0,
    lateOrders: active.rows[0]?.late ?? 0,
    waiting: { applications: w.applications, unverifiedApplications: w.unverified, restaurants: w.restaurants },
    platform: { customers: p.customers, newCustomers7d: p.new_customers, liveRestaurants: p.live, approvedRestaurants: p.approved },
    daily: daily.rows.map((row) => ({ date: row.day, orders: row.orders, orderValueXaf: row.order_value })),
    byStatus: byStatus.rows,
    recentOrders: recent.rows.map((row) => ({
      id: row.id,
      orderNumber: row.order_number,
      restaurantName: row.restaurant_name,
      customerName: row.customer_name,
      totalXaf: row.total_xaf,
      status: row.status,
      fulfillmentType: row.fulfillment_type,
      placedAt: row.placed_at.toISOString(),
    })),
    topRestaurants: top.rows.map((row) => ({ id: row.id, name: row.name, orders: row.orders, orderValueXaf: row.order_value })),
  };
}
