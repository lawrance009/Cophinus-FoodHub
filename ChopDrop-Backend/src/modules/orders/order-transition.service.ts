/**
 * The single place where an order's status changes after it is placed.
 *
 * Customer cancellation and every vendor/admin command go through
 * `transitionOrder`, so the security and integrity rules are written once:
 *
 *  1. Scope first: the order is loaded *only* through the actor's scope
 *     (their customer profile, or their restaurant). An order outside scope
 *     returns 404, not 403, so callers can't probe which IDs exist.
 *  2. Lock: `SELECT … FOR UPDATE` holds the row until commit. Two concurrent
 *     requests (vendor accepts while the customer cancels) are serialised; the
 *     second one sees the new status and fails the state-machine check.
 *  3. State machine: `canTransitionOrder` decides; invalid moves return 409.
 *  4. Side effects in the same transaction: timestamps, status history,
 *     cash-on-delivery payment state, and an audit record. All or nothing.
 */
import type { PoolClient } from "pg";

import { AppError } from "../../shared/errors/app-error";
import { recordAuditLog } from "../audit/audit.service";
import type { UserRole } from "../users/user.types";
import { canTransitionOrder, type OrderStatus } from "./order-status";
import type { FulfillmentType } from "./order.types";

export type OrderScope =
  | { kind: "customer"; userId: string }
  | { kind: "restaurant"; restaurantId: string }
  | { kind: "admin" };

/** A target that depends on how the order is fulfilled: "ready" means ready for delivery or for pickup. */
export type FulfillmentTarget = Record<FulfillmentType, OrderStatus>;

export type TransitionInput = {
  orderId: string;
  toStatus: OrderStatus | FulfillmentTarget;
  scope: OrderScope;
  actor: { userId: string; role: UserRole };
  reason?: string | null;
  audit?: { ipAddress?: string | null; userAgent?: string | null };
};

export type TransitionResult = {
  orderId: string;
  orderNumber: string;
  restaurantId: string;
  fromStatus: OrderStatus;
  toStatus: OrderStatus;
};

type LockedOrderRow = {
  id: string;
  order_number: string;
  restaurant_id: string;
  status: OrderStatus;
  fulfillment_type: FulfillmentType;
};

/** Statuses that hand the food (and the cash) over to the customer. */
const handOverStatuses: readonly OrderStatus[] = ["DELIVERED", "PICKED_UP"];
const terminalFailureStatuses: readonly OrderStatus[] = ["CANCELLED", "REJECTED"];

export async function transitionOrder(client: PoolClient, input: TransitionInput): Promise<TransitionResult> {
  const order = await lockOrderInScope(client, input.orderId, input.scope);
  const toStatus = typeof input.toStatus === "string" ? input.toStatus : input.toStatus[order.fulfillment_type];

  if (
    !canTransitionOrder(order.status, toStatus, {
      actorRole: input.actor.role,
      fulfillmentType: order.fulfillment_type,
    })
  ) {
    throw new AppError(409, "ORDER_TRANSITION_NOT_ALLOWED", describeRejectedTransition(order.status, toStatus), {
      fromStatus: order.status,
      toStatus: toStatus,
    });
  }

  if (toStatus === "REJECTED" && !input.reason) {
    throw new AppError(422, "REJECTION_REASON_REQUIRED", "Tell the customer why the order was rejected.");
  }

  await client.query(
    `
      update orders
      set status = $2::order_status,
          accepted_at = case when $2::order_status = 'ACCEPTED' then now() else accepted_at end,
          completed_at = case when $2::order_status = 'COMPLETED' then now() else completed_at end,
          cancelled_at = case when $2::order_status = 'CANCELLED' then now() else cancelled_at end,
          cancellation_reason = case when $2::order_status = 'CANCELLED' then $3::text else cancellation_reason end,
          rejection_reason = case when $2::order_status = 'REJECTED' then $3::text else rejection_reason end,
          updated_at = now()
      where id = $1
    `,
    [order.id, toStatus, input.reason ?? null],
  );

  await client.query(
    `
      insert into order_status_history (order_id, from_status, to_status, changed_by_user_id, changed_by_role, note)
      values ($1, $2, $3, $4, $5, $6)
    `,
    [order.id, order.status, toStatus, input.actor.userId, input.actor.role, input.reason ?? null],
  );

  if (handOverStatuses.includes(toStatus)) {
    await client.query(
      `update payments set status = 'COLLECTED', collected_at = now(), updated_at = now()
       where order_id = $1 and status = 'PENDING_COLLECTION'`,
      [order.id],
    );
  } else if (terminalFailureStatuses.includes(toStatus)) {
    await client.query(
      `update payments set status = 'NOT_COLLECTED', updated_at = now()
       where order_id = $1 and status = 'PENDING_COLLECTION'`,
      [order.id],
    );
  }

  await recordAuditLog(
    {
      actorUserId: input.actor.userId,
      actorRole: input.actor.role,
      action: `ORDER_${toStatus}`,
      entityType: "orders",
      entityId: order.id,
      ipAddress: input.audit?.ipAddress,
      userAgent: input.audit?.userAgent,
      metadata: { fromStatus: order.status, toStatus: toStatus, orderNumber: order.order_number },
    },
    client,
  );

  return {
    orderId: order.id,
    orderNumber: order.order_number,
    restaurantId: order.restaurant_id,
    fromStatus: order.status,
    toStatus: toStatus,
  };
}

async function lockOrderInScope(client: PoolClient, orderId: string, scope: OrderScope): Promise<LockedOrderRow> {
  const base = `
    select o.id, o.order_number, o.restaurant_id, o.status, o.fulfillment_type
    from orders o
  `;
  // `for update of o` locks only the order row, not the joined profile.
  const query =
    scope.kind === "customer"
      ? {
          text: `${base} join customer_profiles cp on cp.id = o.customer_profile_id
                 where o.id = $1 and cp.user_id = $2 for update of o`,
          values: [orderId, scope.userId],
        }
      : scope.kind === "restaurant"
        ? { text: `${base} where o.id = $1 and o.restaurant_id = $2 for update of o`, values: [orderId, scope.restaurantId] }
        : { text: `${base} where o.id = $1 for update of o`, values: [orderId] };

  const result = await client.query<LockedOrderRow>(query.text, query.values);
  const order = result.rows[0];

  if (!order) {
    throw new AppError(404, "ORDER_NOT_FOUND", "Order was not found.");
  }

  return order;
}

function describeRejectedTransition(from: OrderStatus, to: OrderStatus): string {
  if (to === "CANCELLED") {
    return "This order can no longer be cancelled because the restaurant has already accepted it.";
  }
  return `An order that is ${humanise(from)} cannot be moved to ${humanise(to)}.`;
}

function humanise(status: OrderStatus): string {
  return status.toLowerCase().replaceAll("_", " ");
}
