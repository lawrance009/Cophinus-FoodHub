import type { Request, Response } from "express";

import { AppError } from "../../shared/errors/app-error";
import { successResponse } from "../../shared/responses/api-response";
import type { AuthenticatedUser } from "../auth/auth.types";
import { withTransaction } from "../../shared/database/transaction";
import { transitionOrder } from "./order-transition.service";
import type { CancelOrderBody, CreateOrderBody, OrderParams } from "./order.schemas";
import { createCustomerOrder, getCustomerOrderById, listCustomerOrders } from "./order.repository";

export async function createCustomerOrderController(request: Request, response: Response): Promise<void> {
  const user = getCustomerUser(request);
  const body = request.body as CreateOrderBody;
  const order = await createCustomerOrder(user.id, body);

  response.status(201).json(successResponse({ order }));
}

export async function listCustomerOrdersController(request: Request, response: Response): Promise<void> {
  const user = getCustomerUser(request);
  const orders = await listCustomerOrders(user.id);

  response.status(200).json(
    successResponse({
      orders,
      count: orders.length
    })
  );
}

export async function getCustomerOrderController(request: Request, response: Response): Promise<void> {
  const user = getCustomerUser(request);
  const params = request.params as OrderParams;
  const order = await getCustomerOrderById(user.id, params.id);

  response.status(200).json(successResponse({ order }));
}

export async function cancelCustomerOrderController(request: Request, response: Response): Promise<void> {
  const user = getCustomerUser(request);
  const params = request.params as OrderParams;
  const body = request.body as CancelOrderBody;

  const order = await withTransaction(async (client) => {
    await transitionOrder(client, {
      orderId: params.id,
      toStatus: "CANCELLED",
      // Scope is derived from the token, never from the request body.
      scope: { kind: "customer", userId: user.id },
      actor: { userId: user.id, role: user.role },
      reason: body.reason ?? "Cancelled by customer.",
      audit: { ipAddress: request.ip, userAgent: request.get("user-agent") ?? null }
    });

    return getCustomerOrderById(user.id, params.id, client);
  });

  response.status(200).json(successResponse({ order }));
}

function getCustomerUser(request: Request): AuthenticatedUser {
  if (!request.auth) {
    throw new AppError(401, "AUTHENTICATION_REQUIRED", "Authentication is required.");
  }

  if (request.auth.role !== "CUSTOMER") {
    throw new AppError(403, "CUSTOMER_ROLE_REQUIRED", "Customer access is required.");
  }

  return request.auth;
}
