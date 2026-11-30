import type { Request, Response } from "express";

import { AppError } from "../../shared/errors/app-error";
import { successResponse } from "../../shared/responses/api-response";
import type { AuthenticatedUser } from "../auth/auth.types";
import type { CustomerAddressBody, CustomerAddressParams, CustomerProfileBody } from "./customer.schemas";
import {
  createCustomerAddress,
  deleteCustomerAddress,
  getCustomerDashboard,
  getCustomerProfileByUserId,
  listCustomerAddresses,
  setDefaultCustomerAddress,
  upsertCustomerProfile
} from "./customer.repository";

export async function getCustomerDashboardController(request: Request, response: Response): Promise<void> {
  const user = getCustomerUser(request);
  const dashboard = await getCustomerDashboard(user.id);

  response.status(200).json(successResponse({ dashboard }));
}

export async function getCustomerProfileController(request: Request, response: Response): Promise<void> {
  const user = getCustomerUser(request);
  const profile = await getCustomerProfileByUserId(user.id);

  response.status(200).json(successResponse({ profile }));
}

export async function upsertCustomerProfileController(request: Request, response: Response): Promise<void> {
  const user = getCustomerUser(request);
  const body = request.body as CustomerProfileBody;
  const profile = await upsertCustomerProfile(user.id, body);

  response.status(200).json(successResponse({ profile }));
}

export async function listCustomerAddressesController(request: Request, response: Response): Promise<void> {
  const user = getCustomerUser(request);
  const addresses = await listCustomerAddresses(user.id);

  response.status(200).json(
    successResponse({
      addresses,
      count: addresses.length
    })
  );
}

export async function createCustomerAddressController(request: Request, response: Response): Promise<void> {
  const user = getCustomerUser(request);
  const body = request.body as CustomerAddressBody;
  const address = await createCustomerAddress(user.id, body);

  response.status(201).json(successResponse({ address }));
}

export async function setDefaultCustomerAddressController(request: Request, response: Response): Promise<void> {
  const user = getCustomerUser(request);
  const params = request.params as CustomerAddressParams;
  const address = await setDefaultCustomerAddress(user.id, params.id);

  response.status(200).json(successResponse({ address }));
}

export async function deleteCustomerAddressController(request: Request, response: Response): Promise<void> {
  const user = getCustomerUser(request);
  const params = request.params as CustomerAddressParams;

  await deleteCustomerAddress(user.id, params.id);
  response.status(200).json(successResponse({ deleted: true }));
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
