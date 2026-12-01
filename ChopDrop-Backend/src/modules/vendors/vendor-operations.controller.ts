import type { Request, Response } from "express";
import { invalidatePublicCache } from "../../shared/cache/public-cache";

import { withTransaction } from "../../shared/database/transaction";
import { AppError } from "../../shared/errors/app-error";
import { successResponse } from "../../shared/responses/api-response";
import { recordAuditLog } from "../audit/audit.service";
import type { AuthenticatedUser } from "../auth/auth.types";
import { transitionOrder, type FulfillmentTarget } from "../orders/order-transition.service";
import type { OrderStatus } from "../orders/order-status";
import { getVendorRestaurant, listVendorOrders } from "./vendor-operations.repository";
import type {
  RejectOrderBody,
  RestaurantStatusBody,
  VendorOrderParams,
} from "./vendor-operations.schemas";

/**
 * Each command names one step in the kitchen's day. The state machine in
 * order-status.ts still decides whether the step is allowed from the
 * order's current status; these names just keep the API readable.
 */
export const vendorOrderCommands = {
  accept: "ACCEPTED",
  reject: "REJECTED",
  "start-preparing": "PREPARING",
  "mark-ready": { DELIVERY: "READY_FOR_DELIVERY", PICKUP: "READY_FOR_PICKUP" },
  dispatch: "OUT_FOR_DELIVERY",
  "mark-delivered": "DELIVERED",
  "mark-picked-up": "PICKED_UP",
  complete: "COMPLETED",
} as const satisfies Record<string, OrderStatus | FulfillmentTarget>;

export type VendorOrderCommand = keyof typeof vendorOrderCommands;

export async function getVendorOverviewController(request: Request, response: Response): Promise<void> {
  const { restaurantId } = getVendor(request);
  const restaurant = await getVendorRestaurant(restaurantId);
  response.status(200).json(successResponse({ restaurant }));
}

export async function listVendorOrdersController(request: Request, response: Response): Promise<void> {
  const { restaurantId } = getVendor(request);
  const orders = await listVendorOrders(restaurantId);
  response.status(200).json(successResponse({ orders }));
}

export function vendorOrderCommandController(command: VendorOrderCommand) {
  return async (request: Request, response: Response): Promise<void> => {
    const { user, restaurantId } = getVendor(request);
    const params = request.params as VendorOrderParams;
    const reason = command === "reject" ? (request.body as RejectOrderBody).reason : null;

    const result = await withTransaction((client) =>
      transitionOrder(client, {
        orderId: params.id,
        toStatus: vendorOrderCommands[command],
        // Scope comes from the token: another restaurant's order is a 404.
        scope: { kind: "restaurant", restaurantId },
        actor: { userId: user.id, role: user.role },
        reason,
        audit: { ipAddress: request.ip, userAgent: request.get("user-agent") ?? null },
      }),
    );

    response.status(200).json(successResponse({ order: { id: result.orderId, status: result.toStatus } }));
  };
}

export async function setRestaurantStatusController(request: Request, response: Response): Promise<void> {
  const { user, restaurantId } = getVendor(request);
  const body = request.body as RestaurantStatusBody;

  const restaurant = await withTransaction(async (client) => {
    const current = await getVendorRestaurant(restaurantId, client);
    if (body.operationalStatus === "OPEN" && current.platformStatus !== "APPROVED") {
      throw new AppError(
        409,
        "RESTAURANT_NOT_APPROVED",
        "Your restaurant is still being reviewed. You can open it once Cophinus approves it.",
      );
    }
    await client.query(`update restaurants set operational_status = $2, updated_at = now() where id = $1`, [
      restaurantId,
      body.operationalStatus,
    ]);
    await recordAuditLog(
      {
        actorUserId: user.id,
        actorRole: user.role,
        action: body.operationalStatus === "OPEN" ? "RESTAURANT_OPENED" : "RESTAURANT_CLOSED",
        entityType: "restaurants",
        entityId: restaurantId,
        ipAddress: request.ip,
        userAgent: request.get("user-agent") ?? null,
      },
      client,
    );
    return { ...current, operationalStatus: body.operationalStatus };
  });
  await invalidatePublicCache();

  response.status(200).json(successResponse({ restaurant }));
}

function getVendor(request: Request): { user: AuthenticatedUser; restaurantId: string } {
  const user = request.auth;
  if (!user) {
    throw new AppError(401, "AUTHENTICATION_REQUIRED", "Authentication is required.");
  }
  if (!user.restaurantId) {
    throw new AppError(404, "RESTAURANT_NOT_FOUND", "No restaurant is linked to this vendor account.");
  }
  return { user, restaurantId: user.restaurantId };
}
