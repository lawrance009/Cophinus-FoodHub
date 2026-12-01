/**
 * Admin oversight: every order, every customer and the audit trail.
 *
 * Reads only, apart from suspending and reactivating accounts. Lists use
 * keyset ("cursor") pagination on (time, id) so paging stays fast and stable
 * while new rows keep arriving. Dates are Cameroon days (Africa/Douala).
 */
import { getDatabasePool } from "../../shared/database/postgres";
import { withTransaction } from "../../shared/database/transaction";
import { AppError } from "../../shared/errors/app-error";
import { recordAuditLog } from "../audit/audit.service";
import type { AuthenticatedUser } from "../auth/auth.types";
import type { OrderStatus } from "../orders/order-status";
import type { UserRole } from "../users/user.types";

const TZ = "Africa/Douala";

type Actor = Pick<AuthenticatedUser, "id" | "role">;
type AuditContext = { ipAddress?: string | null; userAgent?: string | null };

export type Page<T> = { items: T[]; nextCursor: string | null };

/* --------------------------------- cursors -------------------------------- */

type Cursor = { t: string; id: string };

export function encodeCursor(time: Date, id: string): string {
  return Buffer.from(JSON.stringify({ t: time.toISOString(), id })).toString("base64url");
}

export function decodeCursor(cursor: string | undefined): Cursor | null {
  if (!cursor) return null;
  try {
    const value = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8")) as Partial<Cursor>;
    if (
      typeof value.t === "string" &&
      !Number.isNaN(Date.parse(value.t)) &&
      typeof value.id === "string" &&
      /^[0-9a-f-]{36}$/i.test(value.id)
    ) {
      return { t: value.t, id: value.id };
    }
  } catch {
    // fall through
  }
  throw new AppError(400, "INVALID_CURSOR", "That page link is no longer valid. Start from the first page.");
}

/** User text inside LIKE: % and _ are literal, not wildcards. */
function likePattern(text: string): string {
  return `%${text.replace(/[\\%_]/g, (match) => `\\${match}`)}%`;
}

class Where {
  readonly clauses: string[] = [];
  readonly params: unknown[] = [];

  add(sql: (placeholder: string) => string, value: unknown): void {
    this.params.push(value);
    this.clauses.push(sql(`$${this.params.length}`));
  }

  addTwo(sql: (a: string, b: string) => string, first: unknown, second: unknown): void {
    this.params.push(first, second);
    this.clauses.push(sql(`$${this.params.length - 1}`, `$${this.params.length}`));
  }

  toSql(): string {
    return this.clauses.length ? `where ${this.clauses.join(" and ")}` : "";
  }

  next(value: unknown): string {
    this.params.push(value);
    return `$${this.params.length}`;
  }
}

/* --------------------------------- orders --------------------------------- */

export type AdminOrderFilters = {
  /** Internal: one order, for the detail view. */
  id?: string;
  status?: OrderStatus;
  restaurantId?: string;
  from?: string;
  to?: string;
  q?: string;
  cursor?: string;
  limit: number;
};

export type AdminOrderRow = {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  fulfillmentType: "DELIVERY" | "PICKUP";
  totalXaf: number;
  paymentMethod: string | null;
  paymentStatus: string | null;
  restaurant: { id: string; name: string };
  customer: { userId: string; name: string; email: string };
  deliveryArea: string | null;
  placedAt: string;
};

export async function listAdminOrders(filters: AdminOrderFilters): Promise<Page<AdminOrderRow>> {
  const where = new Where();
  if (filters.id) where.add((p) => `o.id = ${p}::uuid`, filters.id);
  if (filters.status) where.add((p) => `o.status = ${p}::order_status`, filters.status);
  if (filters.restaurantId) where.add((p) => `o.restaurant_id = ${p}`, filters.restaurantId);
  if (filters.from) where.add((p) => `o.placed_at >= (${p}::date)::timestamp at time zone '${TZ}'`, filters.from);
  if (filters.to) where.add((p) => `o.placed_at < ((${p}::date) + 1)::timestamp at time zone '${TZ}'`, filters.to);
  if (filters.q) {
    where.add(
      (p) => `(o.order_number ilike ${p} or u.email::text ilike ${p} or cp.full_name ilike ${p} or r.name ilike ${p})`,
      likePattern(filters.q),
    );
  }
  const cursor = decodeCursor(filters.cursor);
  if (cursor) where.addTwo((t, id) => `(o.placed_at, o.id) < (${t}::timestamptz, ${id}::uuid)`, cursor.t, cursor.id);

  const limit = where.next(filters.limit + 1);
  const result = await getDatabasePool().query<{
    id: string;
    order_number: string;
    status: OrderStatus;
    fulfillment_type: "DELIVERY" | "PICKUP";
    total_xaf: number;
    payment_method: string | null;
    payment_status: string | null;
    restaurant_id: string;
    restaurant_name: string;
    customer_user_id: string;
    customer_name: string;
    customer_email: string;
    delivery_area: string | null;
    placed_at: Date;
  }>(
    `
      select o.id, o.order_number, o.status, o.fulfillment_type, o.total_xaf,
             pay.method::text as payment_method, pay.status::text as payment_status,
             r.id as restaurant_id, r.name as restaurant_name,
             u.id as customer_user_id, cp.full_name as customer_name, u.email::text as customer_email,
             o.delivery_area, o.placed_at
      from orders o
      join restaurants r on r.id = o.restaurant_id
      join customer_profiles cp on cp.id = o.customer_profile_id
      join users u on u.id = cp.user_id
      left join payments pay on pay.order_id = o.id
      ${where.toSql()}
      order by o.placed_at desc, o.id desc
      limit ${limit}
    `,
    where.params,
  );

  return paginate(result.rows, filters.limit, (row) => encodeCursor(row.placed_at, row.id), (row) => ({
    id: row.id,
    orderNumber: row.order_number,
    status: row.status,
    fulfillmentType: row.fulfillment_type,
    totalXaf: row.total_xaf,
    paymentMethod: row.payment_method,
    paymentStatus: row.payment_status,
    restaurant: { id: row.restaurant_id, name: row.restaurant_name },
    customer: { userId: row.customer_user_id, name: row.customer_name, email: row.customer_email },
    deliveryArea: row.delivery_area,
    placedAt: row.placed_at.toISOString(),
  }));
}

export type AdminOrderDetail = AdminOrderRow & {
  subtotalXaf: number;
  deliveryFeeXaf: number;
  customer: AdminOrderRow["customer"] & { phone: string | null };
  delivery: { city: string | null; area: string | null; street: string | null; landmark: string | null } | null;
  rejectionReason: string | null;
  items: { name: string; quantity: number; unitPriceXaf: number; lineTotalXaf: number }[];
  history: { from: OrderStatus | null; to: OrderStatus; byRole: UserRole | null; note: string | null; at: string }[];
};

export async function getAdminOrder(orderId: string): Promise<AdminOrderDetail> {
  const pool = getDatabasePool();
  const [base, extra, items, history] = await Promise.all([
    listAdminOrders({ id: orderId, limit: 1 }).then((result) => result.items[0]),
    pool.query<{
      subtotal_xaf: number;
      delivery_fee_xaf: number;
      delivery_phone: string | null;
      delivery_city: string | null;
      delivery_area: string | null;
      delivery_street_address: string | null;
      delivery_landmark: string | null;
      rejection_reason: string | null;
      fulfillment_type: string;
      phone: string | null;
    }>(
      `select o.subtotal_xaf, o.delivery_fee_xaf, o.delivery_phone, o.delivery_city, o.delivery_area,
              o.delivery_street_address, o.delivery_landmark, o.rejection_reason, o.fulfillment_type, cp.phone
       from orders o join customer_profiles cp on cp.id = o.customer_profile_id where o.id = $1`,
      [orderId],
    ),
    pool.query<{ item_name: string; quantity: number; unit_price_xaf: number; line_total_xaf: number }>(
      `select item_name, quantity, unit_price_xaf, line_total_xaf from order_items where order_id = $1 order by created_at, item_name`,
      [orderId],
    ),
    pool.query<{ from_status: OrderStatus | null; to_status: OrderStatus; changed_by_role: UserRole | null; note: string | null; created_at: Date }>(
      `select from_status, to_status, changed_by_role, note, created_at from order_status_history where order_id = $1 order by created_at`,
      [orderId],
    ),
  ]);

  const row = extra.rows[0];
  if (!base || !row) {
    throw new AppError(404, "ORDER_NOT_FOUND", "Order was not found.");
  }
  return {
    ...base,
    subtotalXaf: row.subtotal_xaf,
    deliveryFeeXaf: row.delivery_fee_xaf,
    customer: { ...base.customer, phone: row.delivery_phone ?? row.phone },
    delivery:
      row.fulfillment_type === "DELIVERY"
        ? { city: row.delivery_city, area: row.delivery_area, street: row.delivery_street_address, landmark: row.delivery_landmark }
        : null,
    rejectionReason: row.rejection_reason,
    items: items.rows.map((item) => ({
      name: item.item_name,
      quantity: item.quantity,
      unitPriceXaf: item.unit_price_xaf,
      lineTotalXaf: item.line_total_xaf,
    })),
    history: history.rows.map((entry) => ({
      from: entry.from_status,
      to: entry.to_status,
      byRole: entry.changed_by_role,
      note: entry.note,
      at: entry.created_at.toISOString(),
    })),
  };
}

/* -------------------------------- customers ------------------------------- */

export type AccountStatus = "ACTIVE" | "SUSPENDED" | "DEACTIVATED";

export type AdminCustomerRow = {
  userId: string;
  name: string;
  email: string;
  phone: string;
  status: AccountStatus;
  orders: number;
  spentXaf: number;
  lastOrderAt: string | null;
  joinedAt: string;
};

export async function listAdminCustomers(filters: {
  status?: AccountStatus;
  q?: string;
  cursor?: string;
  limit: number;
}): Promise<Page<AdminCustomerRow>> {
  const where = new Where();
  where.clauses.push(`u.role = 'CUSTOMER'`);
  if (filters.status) where.add((p) => `u.status = ${p}::account_status`, filters.status);
  if (filters.q) {
    where.add((p) => `(u.email::text ilike ${p} or cp.full_name ilike ${p} or cp.phone ilike ${p})`, likePattern(filters.q));
  }
  const cursor = decodeCursor(filters.cursor);
  if (cursor) where.addTwo((t, id) => `(u.created_at, u.id) < (${t}::timestamptz, ${id}::uuid)`, cursor.t, cursor.id);
  const limit = where.next(filters.limit + 1);

  const result = await getDatabasePool().query<{
    id: string;
    full_name: string;
    email: string;
    phone: string;
    status: AccountStatus;
    orders: number;
    spent: number;
    last_order_at: Date | null;
    created_at: Date;
  }>(
    `
      select u.id, cp.full_name, u.email::text as email, cp.phone, u.status, u.created_at,
             coalesce(stats.orders, 0)::int as orders, coalesce(stats.spent, 0)::int as spent, stats.last_order_at
      from users u
      join customer_profiles cp on cp.user_id = u.id
      left join lateral (
        select count(*) as orders,
               sum(o.total_xaf) filter (where o.status not in ('REJECTED', 'CANCELLED')) as spent,
               max(o.placed_at) as last_order_at
        from orders o where o.customer_profile_id = cp.id
      ) stats on true
      ${where.toSql()}
      order by u.created_at desc, u.id desc
      limit ${limit}
    `,
    where.params,
  );

  return paginate(result.rows, filters.limit, (row) => encodeCursor(row.created_at, row.id), (row) => ({
    userId: row.id,
    name: row.full_name,
    email: row.email,
    phone: row.phone,
    status: row.status,
    orders: row.orders,
    spentXaf: row.spent,
    lastOrderAt: row.last_order_at?.toISOString() ?? null,
    joinedAt: row.created_at.toISOString(),
  }));
}

/* ------------------------------ suspensions ------------------------------- */

/**
 * Suspending signs the person out everywhere at once: every refresh session is
 * revoked, and access tokens stop working on their next request because each
 * request re-reads the account status. A suspended kitchen is also closed so
 * customers cannot order from a kitchen nobody can run.
 *
 * Admins can suspend customers and vendors. Only a super admin can suspend
 * another admin, and nobody can suspend themselves.
 */
export async function setAccountSuspended(
  targetUserId: string,
  suspend: boolean,
  reason: string | null,
  actor: Actor,
  audit: AuditContext,
): Promise<{ userId: string; status: AccountStatus; sessionsRevoked: number }> {
  if (targetUserId === actor.id) {
    throw new AppError(409, "CANNOT_SUSPEND_SELF", "You cannot change your own account status.");
  }

  return withTransaction(async (client) => {
    const found = await client.query<{ role: UserRole; status: AccountStatus }>(
      `select role, status from users where id = $1 for update`,
      [targetUserId],
    );
    const target = found.rows[0];
    if (!target) {
      throw new AppError(404, "USER_NOT_FOUND", "That account was not found.");
    }
    if ((target.role === "ADMIN" || target.role === "SUPER_ADMIN") && actor.role !== "SUPER_ADMIN") {
      throw new AppError(403, "ROLE_FORBIDDEN", "Only a super admin can change another admin's account.");
    }
    if (target.status === "DEACTIVATED") {
      throw new AppError(409, "ACCOUNT_DEACTIVATED", "This account was closed and cannot be changed here.");
    }

    const nextStatus: AccountStatus = suspend ? "SUSPENDED" : "ACTIVE";
    if (target.status === nextStatus) {
      throw new AppError(
        409,
        suspend ? "ACCOUNT_ALREADY_SUSPENDED" : "ACCOUNT_ALREADY_ACTIVE",
        suspend ? "This account is already suspended." : "This account is already active.",
      );
    }

    await client.query(`update users set status = $2::account_status, updated_at = now() where id = $1`, [targetUserId, nextStatus]);

    let sessionsRevoked = 0;
    let closedRestaurantId: string | null = null;
    if (suspend) {
      const revoked = await client.query(
        `update auth_sessions set revoked_at = now() where user_id = $1 and revoked_at is null`,
        [targetUserId],
      );
      sessionsRevoked = revoked.rowCount ?? 0;

      if (target.role === "VENDOR") {
        const closed = await client.query<{ id: string }>(
          `
            update restaurants r set operational_status = 'CLOSED', updated_at = now()
            from vendor_profiles vp
            where vp.id = r.vendor_profile_id and vp.user_id = $1 and r.operational_status = 'OPEN'
            returning r.id
          `,
          [targetUserId],
        );
        closedRestaurantId = closed.rows[0]?.id ?? null;
      }
    }

    await recordAuditLog(
      {
        actorUserId: actor.id,
        actorRole: actor.role,
        action: suspend ? "ACCOUNT_SUSPENDED" : "ACCOUNT_REACTIVATED",
        entityType: "users",
        entityId: targetUserId,
        ipAddress: audit.ipAddress,
        userAgent: audit.userAgent,
        metadata: {
          targetRole: target.role,
          ...(reason ? { reason } : {}),
          ...(suspend ? { sessionsRevoked } : {}),
          ...(closedRestaurantId ? { closedRestaurantId } : {}),
        },
      },
      client,
    );

    return { userId: targetUserId, status: nextStatus, sessionsRevoked };
  });
}

/* -------------------------------- audit log ------------------------------- */

export type AdminAuditRow = {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  actor: { userId: string | null; email: string | null; role: UserRole | null };
  metadata: Record<string, unknown>;
  ipAddress: string | null;
  at: string;
};

export async function listAuditLog(filters: {
  action?: string;
  entityType?: string;
  entityId?: string;
  actor?: string;
  from?: string;
  to?: string;
  cursor?: string;
  limit: number;
}): Promise<Page<AdminAuditRow>> {
  const where = new Where();
  if (filters.action) where.add((p) => `a.action = ${p}`, filters.action);
  if (filters.entityType) where.add((p) => `a.entity_type = ${p}`, filters.entityType);
  if (filters.entityId) where.add((p) => `a.entity_id = ${p}::uuid`, filters.entityId);
  if (filters.actor) {
    // A user id, or part of an email address.
    if (/^[0-9a-f-]{36}$/i.test(filters.actor)) where.add((p) => `a.actor_user_id = ${p}::uuid`, filters.actor);
    else where.add((p) => `u.email::text ilike ${p}`, likePattern(filters.actor));
  }
  if (filters.from) where.add((p) => `a.created_at >= (${p}::date)::timestamp at time zone '${TZ}'`, filters.from);
  if (filters.to) where.add((p) => `a.created_at < ((${p}::date) + 1)::timestamp at time zone '${TZ}'`, filters.to);
  const cursor = decodeCursor(filters.cursor);
  if (cursor) where.addTwo((t, id) => `(a.created_at, a.id) < (${t}::timestamptz, ${id}::uuid)`, cursor.t, cursor.id);
  const limit = where.next(filters.limit + 1);

  const result = await getDatabasePool().query<{
    id: string;
    action: string;
    entity_type: string;
    entity_id: string | null;
    actor_user_id: string | null;
    actor_email: string | null;
    actor_role: UserRole | null;
    metadata: Record<string, unknown>;
    ip_address: string | null;
    created_at: Date;
  }>(
    `
      select a.id, a.action, a.entity_type, a.entity_id, a.actor_user_id, u.email::text as actor_email, a.actor_role,
             a.metadata, host(a.ip_address) as ip_address, a.created_at
      from audit_logs a
      left join users u on u.id = a.actor_user_id
      ${where.toSql()}
      order by a.created_at desc, a.id desc
      limit ${limit}
    `,
    where.params,
  );

  return paginate(result.rows, filters.limit, (row) => encodeCursor(row.created_at, row.id), (row) => ({
    id: row.id,
    action: row.action,
    entityType: row.entity_type,
    entityId: row.entity_id,
    actor: { userId: row.actor_user_id, email: row.actor_email, role: row.actor_role },
    metadata: row.metadata,
    ipAddress: row.ip_address,
    at: row.created_at.toISOString(),
  }));
}

export async function listAuditActions(): Promise<string[]> {
  const result = await getDatabasePool().query<{ action: string }>(`select distinct action from audit_logs order by action`);
  return result.rows.map((row) => row.action);
}

/* --------------------------------- helpers -------------------------------- */

function paginate<Row, Item>(
  rows: Row[],
  limit: number,
  cursorOf: (row: Row) => string,
  map: (row: Row) => Item,
): Page<Item> {
  const hasMore = rows.length > limit;
  const pageRows = hasMore ? rows.slice(0, limit) : rows;
  const last = pageRows[pageRows.length - 1];
  return { items: pageRows.map(map), nextCursor: hasMore && last ? cursorOf(last) : null };
}
