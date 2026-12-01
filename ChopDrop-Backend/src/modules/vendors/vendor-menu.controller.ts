import type { Request, Response } from "express";

import { AppError } from "../../shared/errors/app-error";
import { successResponse } from "../../shared/responses/api-response";
import type {
  CreateDishBody,
  CreateSectionBody,
  MenuIdParams,
  MenuItemAvailabilityBody,
  RenameSectionBody,
  ReorderSectionsBody,
  UpdateDishBody,
} from "./vendor-menu.schemas";
import {
  createDish,
  createSection,
  getVendorMenu,
  removeDish,
  removeSection,
  renameSection,
  reorderSections,
  setDishAvailability,
  updateDish,
  type MenuActor,
} from "./vendor-menu.service";

export async function getMenuController(request: Request, response: Response): Promise<void> {
  const actor = menuActor(request);
  response.status(200).json(successResponse(await getVendorMenu(actor.restaurantId)));
}

export async function createSectionController(request: Request, response: Response): Promise<void> {
  const { name } = request.body as CreateSectionBody;
  const section = await createSection(menuActor(request), name);
  response.status(201).json(successResponse({ section }));
}

export async function renameSectionController(request: Request, response: Response): Promise<void> {
  const { id } = request.params as MenuIdParams;
  const { name } = request.body as RenameSectionBody;
  await renameSection(menuActor(request), id, name);
  response.status(200).json(successResponse({ section: { id, name } }));
}

export async function reorderSectionsController(request: Request, response: Response): Promise<void> {
  const { sectionIds } = request.body as ReorderSectionsBody;
  await reorderSections(menuActor(request), sectionIds);
  response.status(200).json(successResponse({ sectionIds }));
}

export async function removeSectionController(request: Request, response: Response): Promise<void> {
  const { id } = request.params as MenuIdParams;
  await removeSection(menuActor(request), id);
  response.status(204).end();
}

export async function createDishController(request: Request, response: Response): Promise<void> {
  const item = await createDish(menuActor(request), request.body as CreateDishBody);
  response.status(201).json(successResponse({ item }));
}

export async function updateDishController(request: Request, response: Response): Promise<void> {
  const { id } = request.params as MenuIdParams;
  await updateDish(menuActor(request), id, request.body as UpdateDishBody);
  response.status(200).json(successResponse({ item: { id } }));
}

export async function removeDishController(request: Request, response: Response): Promise<void> {
  const { id } = request.params as MenuIdParams;
  await removeDish(menuActor(request), id);
  response.status(204).end();
}

export async function setDishAvailabilityController(request: Request, response: Response): Promise<void> {
  const { id } = request.params as MenuIdParams;
  const { isAvailable } = request.body as MenuItemAvailabilityBody;
  await setDishAvailability(menuActor(request), id, isAvailable);
  response.status(200).json(successResponse({ item: { id, isAvailable } }));
}

function menuActor(request: Request): MenuActor {
  const user = request.auth;
  if (!user) {
    throw new AppError(401, "AUTHENTICATION_REQUIRED", "Authentication is required.");
  }
  if (!user.restaurantId) {
    throw new AppError(404, "RESTAURANT_NOT_FOUND", "No restaurant is linked to this vendor account.");
  }
  return {
    userId: user.id,
    role: user.role,
    restaurantId: user.restaurantId,
    ipAddress: request.ip ?? null,
    userAgent: request.get("user-agent") ?? null,
  };
}
