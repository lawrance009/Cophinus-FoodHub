import type { Request, Response } from "express";

import { successResponse } from "../../shared/responses/api-response";
import type {
  VendorApplicationBody,
  VerifyVendorApplicationEmailBody,
} from "./vendor-application.schemas";
import {
  submitVendorApplication,
  verifyVendorApplicationEmail,
} from "./vendor-application.service";

export async function submitVendorApplicationController(
  request: Request,
  response: Response,
): Promise<void> {
  const result = await submitVendorApplication(
    request.body as VendorApplicationBody,
  );

  response.status(202).json(successResponse(result));
}

export async function verifyVendorApplicationEmailController(
  request: Request,
  response: Response,
): Promise<void> {
  const body = request.body as VerifyVendorApplicationEmailBody;

  await verifyVendorApplicationEmail(body.email, body.otp);

  response.status(200).json(
    successResponse({
      emailVerified: true,
      applicationStatus: "PENDING",
      message:
        "Email verified. Your vendor application is waiting for admin review.",
    }),
  );
}
