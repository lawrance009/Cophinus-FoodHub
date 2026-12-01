import { Router, type Request, type Response } from "express";
import { z } from "zod";

import { authenticateRequest } from "../../shared/middleware/authenticate";
import { requireRoles } from "../../shared/middleware/authorize";
import { invalidatePublicCache } from "../../shared/cache/public-cache";
import { notifyVendor } from "../../shared/email/email.service";
import { AppError } from "../../shared/errors/app-error";
import { successResponse } from "../../shared/responses/api-response";
import { validateRequest } from "../../shared/validation/validate";
import type { AuthenticatedUser } from "../auth/auth.types";
import {
  approveRestaurant,
  approveVendorApplication,
  listPendingRestaurants,
  listVendorApplications,
  rejectVendorApplication,
  type ApplicationStatus,
} from "./admin-review.service";
import {
  getAdminOrder,
  listAdminCustomers,
  listAdminOrders,
  listAuditActions,
  listAuditLog,
  setAccountSuspended,
} from "./admin-oversight.service";
import { getAdminOverview } from "./admin-overview.service";
import { orderStatuses } from "../orders/order-status";

const idParamsSchema = z.object({ id: z.string().uuid() }).strict();
const listQuerySchema = z
  .object({ status: z.enum(["PENDING", "APPROVED", "REJECTED"]).default("PENDING") })
  .strict();
const emptyBodySchema = z.preprocess((value) => value ?? {}, z.object({}).strict());
const rejectBodySchema = z
  .object({ reason: z.string().trim().min(3, "Tell the applicant why.").max(500) })
  .strict();

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a date like 2026-12-01.");
const search = z.string().trim().min(1).max(120);
const pageSize = z.coerce.number().int().min(1).max(100).default(30);
const cursor = z.string().max(400);

const ordersQuerySchema = z
  .object({
    status: z.enum(orderStatuses).optional(),
    restaurantId: z.string().uuid().optional(),
    from: day.optional(),
    to: day.optional(),
    q: search.optional(),
    cursor: cursor.optional(),
    limit: pageSize,
  })
  .strict();
const customersQuerySchema = z
  .object({
    status: z.enum(["ACTIVE", "SUSPENDED", "DEACTIVATED"]).optional(),
    q: search.optional(),
    cursor: cursor.optional(),
    limit: pageSize,
  })
  .strict();
const auditQuerySchema = z
  .object({
    action: z.string().trim().max(120).optional(),
    entityType: z.string().trim().max(120).optional(),
    entityId: z.string().uuid().optional(),
    actor: search.optional(),
    from: day.optional(),
    to: day.optional(),
    cursor: cursor.optional(),
    limit: pageSize,
  })
  .strict();
const suspendBodySchema = z
  .object({ reason: z.string().trim().min(3, "Write down why, for the record.").max(500) })
  .strict();

export const adminRouter = Router();

adminRouter.use(authenticateRequest, requireRoles(["ADMIN", "SUPER_ADMIN"]));

adminRouter.get("/overview", async (_request: Request, response: Response) => {
  response.status(200).json(successResponse(await getAdminOverview()));
});

adminRouter.get("/vendor-applications", validateRequest({ query: listQuerySchema }), async (request, response) => {
  const { status } = request.query as unknown as { status: ApplicationStatus };
  response.status(200).json(successResponse({ applications: await listVendorApplications(status) }));
});

adminRouter.post(
  "/vendor-applications/:id/approve",
  validateRequest({ params: idParamsSchema, body: emptyBodySchema }),
  async (request, response) => {
    const result = await approveVendorApplication(getId(request), getAdmin(request), auditOf(request));
    // Sent after the approval has committed; the outcome is reported, never rolled back.
    const emailStatus = await notifyVendor({
      kind: "APPROVED",
      email: result.application.email,
      contactName: result.application.contactName,
      businessName: result.application.businessName,
    });
    response.status(200).json(successResponse({ ...result, emailStatus }));
  },
);

adminRouter.post(
  "/vendor-applications/:id/reject",
  validateRequest({ params: idParamsSchema, body: rejectBodySchema }),
  async (request, response) => {
    const { reason } = request.body as z.infer<typeof rejectBodySchema>;
    const application = await rejectVendorApplication(getId(request), reason, getAdmin(request), auditOf(request));
    const emailStatus = await notifyVendor({
      kind: "REJECTED",
      email: application.email,
      contactName: application.contactName,
      businessName: application.businessName,
      reason,
    });
    response.status(200).json(successResponse({ application, emailStatus }));
  },
);

adminRouter.get("/restaurants/pending", async (_request: Request, response: Response) => {
  response.status(200).json(successResponse({ restaurants: await listPendingRestaurants() }));
});

adminRouter.post(
  "/restaurants/:id/approve",
  validateRequest({ params: idParamsSchema, body: emptyBodySchema }),
  async (request, response) => {
    const restaurant = await approveRestaurant(getId(request), getAdmin(request), auditOf(request));
    await invalidatePublicCache();
    const emailStatus = await notifyVendor({
      kind: "RESTAURANT_LIVE",
      email: restaurant.vendorEmail,
      contactName: restaurant.contactName,
      businessName: restaurant.name,
    });
    response.status(200).json(successResponse({ restaurant: { id: restaurant.id, platformStatus: "APPROVED" }, emailStatus }));
  },
);

function getId(request: Request): string {
  return (request.params as z.infer<typeof idParamsSchema>).id;
}

function getAdmin(request: Request): AuthenticatedUser {
  if (!request.auth) {
    throw new AppError(401, "AUTHENTICATION_REQUIRED", "Authentication is required.");
  }
  return request.auth;
}

function auditOf(request: Request): { ipAddress: string | null; userAgent: string | null } {
  return { ipAddress: request.ip ?? null, userAgent: request.get("user-agent") ?? null };
}

/* ---------------------------- oversight (R4 step 5) ---------------------------- */

adminRouter.get("/orders", validateRequest({ query: ordersQuerySchema }), async (request, response) => {
  const page = await listAdminOrders(request.query as unknown as z.infer<typeof ordersQuerySchema>);
  response.status(200).json(successResponse(page));
});

adminRouter.get("/orders/:id", validateRequest({ params: idParamsSchema }), async (request, response) => {
  response.status(200).json(successResponse({ order: await getAdminOrder(getId(request)) }));
});

adminRouter.get("/customers", validateRequest({ query: customersQuerySchema }), async (request, response) => {
  const page = await listAdminCustomers(request.query as unknown as z.infer<typeof customersQuerySchema>);
  response.status(200).json(successResponse(page));
});

adminRouter.post(
  "/users/:id/suspend",
  validateRequest({ params: idParamsSchema, body: suspendBodySchema }),
  async (request, response) => {
    const { reason } = request.body as z.infer<typeof suspendBodySchema>;
    const result = await setAccountSuspended(getId(request), true, reason, getAdmin(request), auditOf(request));
    await invalidatePublicCache(); // a suspended vendor's kitchen may have just closed
    response.status(200).json(successResponse({ account: result }));
  },
);

adminRouter.post(
  "/users/:id/reactivate",
  validateRequest({ params: idParamsSchema, body: emptyBodySchema }),
  async (request, response) => {
    const result = await setAccountSuspended(getId(request), false, null, getAdmin(request), auditOf(request));
    response.status(200).json(successResponse({ account: result }));
  },
);

adminRouter.get("/audit-logs", validateRequest({ query: auditQuerySchema }), async (request, response) => {
  const page = await listAuditLog(request.query as unknown as z.infer<typeof auditQuerySchema>);
  response.status(200).json(successResponse(page));
});

adminRouter.get("/audit-logs/actions", async (_request: Request, response: Response) => {
  response.status(200).json(successResponse({ actions: await listAuditActions() }));
});
