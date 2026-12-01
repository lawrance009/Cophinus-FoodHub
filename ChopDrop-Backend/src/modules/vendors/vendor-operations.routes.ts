import express, { Router } from "express";

import { config } from "../../shared/config/env";

import { authenticateRequest } from "../../shared/middleware/authenticate";
import { requireApprovedVendor } from "../../shared/middleware/authorize";
import { validateRequest } from "../../shared/validation/validate";
import {
  createDishController,
  createSectionController,
  getMenuController,
  removeDishController,
  removeDishPhotoController,
  removeSectionController,
  renameSectionController,
  reorderSectionsController,
  setDishAvailabilityController,
  setDishPhotoController,
  updateDishController,
} from "./vendor-menu.controller";
import {
  createDishBodySchema,
  createSectionBodySchema,
  menuIdParamsSchema,
  menuItemAvailabilityBodySchema,
  renameSectionBodySchema,
  reorderSectionsBodySchema,
  updateDishBodySchema,
} from "./vendor-menu.schemas";
import {
  getVendorOverviewController,
  listVendorOrdersController,
  setRestaurantStatusController,
  vendorOrderCommandController,
  vendorOrderCommands,
  type VendorOrderCommand,
} from "./vendor-operations.controller";
import {
  emptyBodySchema,
  rejectOrderBodySchema,
  restaurantStatusBodySchema,
  vendorOrderParamsSchema,
} from "./vendor-operations.schemas";

export const vendorOperationsRouter = Router();

// Approved vendors only. Admins use their own routes; they do not borrow a kitchen's.
vendorOperationsRouter.use(authenticateRequest, requireApprovedVendor());

vendorOperationsRouter.get("/restaurant", getVendorOverviewController);
vendorOperationsRouter.patch(
  "/restaurant/status",
  validateRequest({ body: restaurantStatusBodySchema }),
  setRestaurantStatusController,
);

vendorOperationsRouter.get("/orders", listVendorOrdersController);
for (const command of Object.keys(vendorOrderCommands) as VendorOrderCommand[]) {
  vendorOperationsRouter.post(
    `/orders/:id/${command}`,
    validateRequest({
      params: vendorOrderParamsSchema,
      body: command === "reject" ? rejectOrderBodySchema : emptyBodySchema,
    }),
    vendorOrderCommandController(command),
  );
}

/* Menu editor. */
vendorOperationsRouter.get("/menu", getMenuController);

vendorOperationsRouter.post("/menu/sections", validateRequest({ body: createSectionBodySchema }), createSectionController);
vendorOperationsRouter.put(
  "/menu/sections/order",
  validateRequest({ body: reorderSectionsBodySchema }),
  reorderSectionsController,
);
vendorOperationsRouter.patch(
  "/menu/sections/:id",
  validateRequest({ params: menuIdParamsSchema, body: renameSectionBodySchema }),
  renameSectionController,
);
vendorOperationsRouter.delete(
  "/menu/sections/:id",
  validateRequest({ params: menuIdParamsSchema }),
  removeSectionController,
);

vendorOperationsRouter.post("/menu/items", validateRequest({ body: createDishBodySchema }), createDishController);
vendorOperationsRouter.patch(
  "/menu/items/:id",
  validateRequest({ params: menuIdParamsSchema, body: updateDishBodySchema }),
  updateDishController,
);
vendorOperationsRouter.delete("/menu/items/:id", validateRequest({ params: menuIdParamsSchema }), removeDishController);
vendorOperationsRouter.patch(
  "/menu/items/:id/availability",
  validateRequest({ params: menuIdParamsSchema, body: menuItemAvailabilityBodySchema }),
  setDishAvailabilityController,
);

/* Dish photo: the request body is the image itself. The declared type only decides whether
   the body is read; the real format is checked from the bytes. */
vendorOperationsRouter.put(
  "/menu/items/:id/photo",
  express.raw({ type: ["image/jpeg", "image/png", "image/webp"], limit: config.uploadMaxBytes }),
  validateRequest({ params: menuIdParamsSchema }),
  setDishPhotoController,
);
vendorOperationsRouter.delete(
  "/menu/items/:id/photo",
  validateRequest({ params: menuIdParamsSchema }),
  removeDishPhotoController,
);
