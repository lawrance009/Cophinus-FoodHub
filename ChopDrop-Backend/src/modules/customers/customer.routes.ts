import { Router } from "express";

import { authenticateRequest } from "../../shared/middleware/authenticate";
import { requireRoles } from "../../shared/middleware/authorize";
import { validateRequest } from "../../shared/validation/validate";
import {
  createCustomerAddressController,
  deleteCustomerAddressController,
  getCustomerDashboardController,
  getCustomerProfileController,
  listCustomerAddressesController,
  setDefaultCustomerAddressController,
  upsertCustomerProfileController
} from "./customer.controller";
import {
  customerAddressBodySchema,
  customerAddressParamsSchema,
  customerProfileBodySchema
} from "./customer.schemas";

export const customerRouter = Router();

customerRouter.use(authenticateRequest, requireRoles(["CUSTOMER"]));

customerRouter.get("/me/dashboard", getCustomerDashboardController);
customerRouter.get("/me/profile", getCustomerProfileController);
customerRouter.put(
  "/me/profile",
  validateRequest({
    body: customerProfileBodySchema
  }),
  upsertCustomerProfileController
);
customerRouter.get("/me/addresses", listCustomerAddressesController);
customerRouter.post(
  "/me/addresses",
  validateRequest({
    body: customerAddressBodySchema
  }),
  createCustomerAddressController
);
customerRouter.patch(
  "/me/addresses/:id/default",
  validateRequest({
    params: customerAddressParamsSchema
  }),
  setDefaultCustomerAddressController
);
customerRouter.delete(
  "/me/addresses/:id",
  validateRequest({
    params: customerAddressParamsSchema
  }),
  deleteCustomerAddressController
);
