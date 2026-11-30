import { Router } from "express";

import { validateRequest } from "../../shared/validation/validate";
import {
  submitVendorApplicationController,
  verifyVendorApplicationEmailController,
} from "./vendor-application.controller";
import {
  vendorApplicationBodySchema,
  verifyVendorApplicationEmailBodySchema,
} from "./vendor-application.schemas";

export const vendorApplicationRouter = Router();

vendorApplicationRouter.post(
  "/",
  validateRequest({ body: vendorApplicationBodySchema }),
  submitVendorApplicationController,
);
vendorApplicationRouter.post(
  "/verify-email",
  validateRequest({ body: verifyVendorApplicationEmailBodySchema }),
  verifyVendorApplicationEmailController,
);
