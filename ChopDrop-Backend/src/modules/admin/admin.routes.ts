import { Router, type Request, type Response } from "express";
import { z } from "zod";

import { authenticateRequest } from "../../shared/middleware/authenticate";
import { requireRoles } from "../../shared/middleware/authorize";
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
import { getAdminOverview } from "./admin-overview.service";

const idParamsSchema = z.object({ id: z.string().uuid() }).strict();
const listQuerySchema = z
  .object({ status: z.enum(["PENDING", "APPROVED", "REJECTED"]).default("PENDING") })
  .strict();
const emptyBodySchema = z.preprocess((value) => value ?? {}, z.object({}).strict());
const rejectBodySchema = z
  .object({ reason: z.string().trim().min(3, "Tell the applicant why.").max(500) })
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
