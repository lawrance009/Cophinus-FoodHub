import { Router } from "express";

import { authenticateRequest } from "../../shared/middleware/authenticate";
import { requireRoles } from "../../shared/middleware/authorize";
import { validateRequest } from "../../shared/validation/validate";
import {
  cancelCustomerOrderController,
  createCustomerOrderController,
  getCustomerOrderController,
  listCustomerOrdersController
} from "./order.controller";
import { cancelOrderBodySchema, createOrderBodySchema, orderParamsSchema } from "./order.schemas";

export const orderRouter = Router();

orderRouter.use(authenticateRequest, requireRoles(["CUSTOMER"]));

orderRouter.get("/", listCustomerOrdersController);
orderRouter.post("/", validateRequest({ body: createOrderBodySchema }), createCustomerOrderController);
orderRouter.get("/:id", validateRequest({ params: orderParamsSchema }), getCustomerOrderController);
orderRouter.post(
  "/:id/cancel",
  validateRequest({ params: orderParamsSchema, body: cancelOrderBodySchema }),
  cancelCustomerOrderController
);
