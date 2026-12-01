/**
 * A vendor's own menu: sections (menu_categories) and dishes (menu_items).
 *
 * Rules every write follows:
 *   - the restaurant id comes from the vendor's token, never from the request,
 *     and every lookup is filtered by it, so another kitchen's section or dish
 *     is simply "not found";
 *   - each write runs in one transaction that first locks the restaurant row,
 *     so two edits at once cannot pick the same slug or sort position;
 *   - nothing is hard-deleted: removed dishes and sections are marked inactive,
 *     so past orders and carts keep pointing at real rows;
 *   - every change writes an audit record.
 */
import { randomUUID } from "node:crypto";

import type { PoolClient } from "pg";

import { invalidatePublicCache } from "../../shared/cache/public-cache";
import { getDatabasePool } from "../../shared/database/postgres";
import type { QueryExecutor } from "../../shared/database/query-executor";
import { withTransaction } from "../../shared/database/transaction";
import { AppError } from "../../shared/errors/app-error";
import { logger } from "../../shared/logging/logger";
import { toDishPhoto } from "../../shared/storage/image-processing";
import { getObjectStorage } from "../../shared/storage/object-storage";
import { pickUniqueSlug, slugify } from "../../shared/text/slug";
import { recordAuditLog } from "../audit/audit.service";
import type { UserRole } from "../users/user.types";
import type { CreateDishBody, UpdateDishBody } from "./vendor-menu.schemas";

export type MenuActor = {
  userId: string;
  role: UserRole;
  restaurantId: string;
  ipAddress?: string | null;
  userAgent?: string | null;
};

export type VendorMenuSection = {
  id: string;
  name: string;
  sortOrder: number;
  dishCount: number;
};

export type VendorMenuItem = {
  id: string;
  name: string;
  description: string | null;
  priceXaf: number;
  imageUrl: string | null;
  isAvailable: boolean;
  sectionId: string;
  /** Kept as `categoryName` for the R3 menu screen. */
  categoryName: string;
};

export type VendorMenu = { sections: VendorMenuSection[]; items: VendorMenuItem[] };

/* ---------------------------------- reads --------------------------------- */

export async function getVendorMenu(restaurantId: string): Promise<VendorMenu> {
  const pool = getDatabasePool();
  const [sections, items] = await Promise.all([
    pool.query<{ id: string; name: string; sort_order: number; dish_count: number }>(
      `
        select mc.id, mc.name, mc.sort_order,
               (select count(*)::int from menu_items mi where mi.category_id = mc.id and mi.is_active) as dish_count
        from menu_categories mc
        where mc.restaurant_id = $1 and mc.is_active
        order by mc.sort_order, mc.name
      `,
      [restaurantId],
    ),
    pool.query<{
      id: string;
      name: string;
      description: string | null;
      price_xaf: number;
      image_url: string | null;
      is_available: boolean;
      category_id: string;
      category_name: string;
    }>(
      `
        select mi.id, mi.name, mi.description, mi.price_xaf, mi.image_url, mi.is_available,
               mc.id as category_id, mc.name as category_name
        from menu_items mi
        join menu_categories mc on mc.id = mi.category_id
        where mi.restaurant_id = $1 and mi.is_active and mc.is_active
        order by mc.sort_order, mc.name, mi.name
      `,
      [restaurantId],
    ),
  ]);

  return {
    sections: sections.rows.map((row) => ({
      id: row.id,
      name: row.name,
      sortOrder: row.sort_order,
      dishCount: row.dish_count,
    })),
    items: items.rows.map((row) => ({
      id: row.id,
      name: row.name,
      description: row.description,
      priceXaf: row.price_xaf,
      imageUrl: row.image_url,
      isAvailable: row.is_available,
      sectionId: row.category_id,
      categoryName: row.category_name,
    })),
  };
}

/* -------------------------------- sections -------------------------------- */

export async function createSection(actor: MenuActor, name: string): Promise<VendorMenuSection> {
  return menuWrite(actor, async (client) => {
    await assertSectionNameFree(client, actor.restaurantId, name);
    const base = slugify(name, "section", 120);

    // A section removed earlier keeps its slug; bring it back instead of colliding with it.
    const removed = await client.query<{ id: string }>(
      `select id from menu_categories where restaurant_id = $1 and slug = $2 and not is_active`,
      [actor.restaurantId, base],
    );
    const nextOrder = await client.query<{ next: number }>(
      `select coalesce(max(sort_order), 0) + 1 as next from menu_categories where restaurant_id = $1 and is_active`,
      [actor.restaurantId],
    );
    const sortOrder = nextOrder.rows[0]?.next ?? 1;

    let id: string;
    if (removed.rows[0]) {
      id = removed.rows[0].id;
      await client.query(
        `update menu_categories set name = $2, sort_order = $3, is_active = true, updated_at = now() where id = $1`,
        [id, name, sortOrder],
      );
    } else {
      const slug = await uniqueSlug(client, "menu_categories", actor.restaurantId, base);
      const inserted = await client.query<{ id: string }>(
        `insert into menu_categories (restaurant_id, name, slug, sort_order) values ($1, $2, $3, $4) returning id`,
        [actor.restaurantId, name, slug, sortOrder],
      );
      id = inserted.rows[0]!.id;
    }

    await audit(client, actor, "MENU_SECTION_CREATED", "menu_categories", id, { name });
    return { id, name, sortOrder, dishCount: 0 };
  });
}

export async function renameSection(actor: MenuActor, sectionId: string, name: string): Promise<void> {
  await menuWrite(actor, async (client) => {
    await findSection(client, actor.restaurantId, sectionId);
    await assertSectionNameFree(client, actor.restaurantId, name, sectionId);
    await client.query(`update menu_categories set name = $2, updated_at = now() where id = $1`, [sectionId, name]);
    await audit(client, actor, "MENU_SECTION_RENAMED", "menu_categories", sectionId, { name });
  });
}

/** `sectionIds` must list every active section exactly once, in the new order. */
export async function reorderSections(actor: MenuActor, sectionIds: string[]): Promise<void> {
  await menuWrite(actor, async (client) => {
    const current = await client.query<{ id: string }>(
      `select id from menu_categories where restaurant_id = $1 and is_active`,
      [actor.restaurantId],
    );
    const known = new Set(current.rows.map((row) => row.id));
    if (known.size !== sectionIds.length || sectionIds.some((id) => !known.has(id))) {
      throw new AppError(
        409,
        "MENU_SECTIONS_CHANGED",
        "Your sections changed while you were reordering. Refresh and try again.",
      );
    }
    await client.query(
      `
        update menu_categories mc set sort_order = ordered.position, updated_at = now()
        from unnest($2::uuid[]) with ordinality as ordered(id, position)
        where mc.id = ordered.id and mc.restaurant_id = $1
      `,
      [actor.restaurantId, sectionIds],
    );
    await audit(client, actor, "MENU_SECTIONS_REORDERED", "restaurants", actor.restaurantId, { sectionIds });
  });
}

/** Only an empty section can go, so no live dish is ever hidden by accident. */
export async function removeSection(actor: MenuActor, sectionId: string): Promise<void> {
  await menuWrite(actor, async (client) => {
    const section = await findSection(client, actor.restaurantId, sectionId);
    const dishes = await client.query(
      `select 1 from menu_items where category_id = $1 and is_active limit 1`,
      [sectionId],
    );
    if (dishes.rowCount) {
      throw new AppError(
        409,
        "MENU_SECTION_NOT_EMPTY",
        `Move or remove the dishes in "${section.name}" before removing the section.`,
      );
    }
    await client.query(`update menu_categories set is_active = false, updated_at = now() where id = $1`, [sectionId]);
    await audit(client, actor, "MENU_SECTION_REMOVED", "menu_categories", sectionId, { name: section.name });
  });
}

/* --------------------------------- dishes --------------------------------- */

export async function createDish(actor: MenuActor, body: CreateDishBody): Promise<VendorMenuItem> {
  return menuWrite(actor, async (client) => {
    const section = await findSection(client, actor.restaurantId, body.sectionId);
    const slug = await uniqueSlug(client, "menu_items", actor.restaurantId, slugify(body.name, "dish", 160));
    const inserted = await client.query<{ id: string }>(
      `
        insert into menu_items (restaurant_id, category_id, name, slug, description, price_xaf, is_available)
        values ($1, $2, $3, $4, $5, $6, $7)
        returning id
      `,
      [actor.restaurantId, section.id, body.name, slug, body.description, body.priceXaf, body.isAvailable],
    );
    const id = inserted.rows[0]!.id;
    await audit(client, actor, "MENU_ITEM_CREATED", "menu_items", id, { name: body.name, priceXaf: body.priceXaf });
    return {
      id,
      name: body.name,
      description: body.description,
      priceXaf: body.priceXaf,
      imageUrl: null,
      isAvailable: body.isAvailable,
      sectionId: section.id,
      categoryName: section.name,
    };
  });
}

export async function updateDish(actor: MenuActor, dishId: string, body: UpdateDishBody): Promise<void> {
  await menuWrite(actor, async (client) => {
    const before = await findDish(client, actor.restaurantId, dishId);
    if (body.sectionId) {
      await findSection(client, actor.restaurantId, body.sectionId);
    }
    // Slug stays as it was: links customers already shared keep working after a rename.
    await client.query(
      `
        update menu_items set
          category_id = coalesce($3, category_id),
          name = coalesce($4, name),
          description = case when $5::boolean then $6 else description end,
          price_xaf = coalesce($7, price_xaf),
          updated_at = now()
        where id = $1 and restaurant_id = $2
      `,
      [
        dishId,
        actor.restaurantId,
        body.sectionId ?? null,
        body.name ?? null,
        body.description !== undefined,
        body.description ?? null,
        body.priceXaf ?? null,
      ],
    );
    await audit(client, actor, "MENU_ITEM_UPDATED", "menu_items", dishId, {
      changed: Object.keys(body),
      ...(body.priceXaf !== undefined && body.priceXaf !== before.priceXaf
        ? { priceXaf: { from: before.priceXaf, to: body.priceXaf } }
        : {}),
    });
  });
}

/**
 * Soft delete. The dish leaves the public menu and checkout at once (both
 * filter on is_active); orders keep their own copy of its name and price.
 */
export async function removeDish(actor: MenuActor, dishId: string): Promise<void> {
  await menuWrite(actor, async (client) => {
    const dish = await findDish(client, actor.restaurantId, dishId);
    await client.query(
      `update menu_items set is_active = false, is_available = false, updated_at = now() where id = $1`,
      [dishId],
    );
    await audit(client, actor, "MENU_ITEM_REMOVED", "menu_items", dishId, { name: dish.name });
  });
}

export async function setDishAvailability(actor: MenuActor, dishId: string, isAvailable: boolean): Promise<void> {
  await menuWrite(actor, async (client) => {
    await findDish(client, actor.restaurantId, dishId);
    await client.query(`update menu_items set is_available = $2, updated_at = now() where id = $1`, [dishId, isAvailable]);
    await audit(client, actor, isAvailable ? "MENU_ITEM_AVAILABLE" : "MENU_ITEM_UNAVAILABLE", "menu_items", dishId);
  });
}

/* --------------------------------- photos --------------------------------- */

/**
 * Replaces a dish photo. The image is checked and re-encoded before anything
 * is stored, gets a new random name (so browsers and CDNs never show a stale
 * copy), and the old file is deleted only after the database points at the new one.
 */
export async function setDishPhoto(actor: MenuActor, dishId: string, upload: Buffer): Promise<{ imageUrl: string }> {
  // Fail fast on someone else's dish before spending time on the image.
  await findDish(getDatabasePool(), actor.restaurantId, dishId);
  const photo = await toDishPhoto(upload);

  const storage = getObjectStorage();
  const key = `menu-items/${actor.restaurantId}/${randomUUID()}.webp`;
  const imageUrl = await storage.put(key, photo.body, photo.contentType);

  let previousUrl: string | null;
  try {
    previousUrl = await menuWrite(actor, async (client) => {
      await findDish(client, actor.restaurantId, dishId);
      const before = await client.query<{ image_url: string | null }>(
        `select image_url from menu_items where id = $1 for update`,
        [dishId],
      );
      await client.query(`update menu_items set image_url = $2, updated_at = now() where id = $1`, [dishId, imageUrl]);
      await audit(client, actor, "MENU_ITEM_PHOTO_SET", "menu_items", dishId, {
        width: photo.width,
        height: photo.height,
        bytes: photo.body.length,
      });
      return before.rows[0]?.image_url ?? null;
    });
  } catch (error) {
    await removeStoredFile(imageUrl);
    throw error;
  }

  await removeStoredFile(previousUrl);
  return { imageUrl };
}

export async function removeDishPhoto(actor: MenuActor, dishId: string): Promise<void> {
  const previousUrl = await menuWrite(actor, async (client) => {
    await findDish(client, actor.restaurantId, dishId);
    const before = await client.query<{ image_url: string | null }>(
      `select image_url from menu_items where id = $1 for update`,
      [dishId],
    );
    await client.query(`update menu_items set image_url = null, updated_at = now() where id = $1`, [dishId]);
    await audit(client, actor, "MENU_ITEM_PHOTO_REMOVED", "menu_items", dishId);
    return before.rows[0]?.image_url ?? null;
  });
  await removeStoredFile(previousUrl);
}

/** Best effort: a leftover file costs a little storage; a failed request would cost the vendor their edit. */
async function removeStoredFile(url: string | null): Promise<void> {
  if (!url) return;
  const storage = getObjectStorage();
  const key = storage.keyFromUrl(url);
  if (!key) return; // e.g. a seed photo hosted elsewhere
  try {
    await storage.remove(key);
  } catch (error) {
    logger.warn({ error, key }, "Could not remove a replaced dish photo");
  }
}

/* -------------------------------- helpers --------------------------------- */

async function menuWrite<T>(actor: MenuActor, work: (client: PoolClient) => Promise<T>): Promise<T> {
  const result = await withTransaction(async (client) => {
    const locked = await client.query(`select 1 from restaurants where id = $1 for update`, [actor.restaurantId]);
    if (!locked.rowCount) {
      throw new AppError(404, "RESTAURANT_NOT_FOUND", "Restaurant was not found.");
    }
    return work(client);
  });
  // After commit, so the next customer request reads the change.
  await invalidatePublicCache();
  return result;
}

async function findSection(
  client: PoolClient,
  restaurantId: string,
  sectionId: string,
): Promise<{ id: string; name: string }> {
  const result = await client.query<{ id: string; name: string }>(
    `select id, name from menu_categories where id = $1 and restaurant_id = $2 and is_active`,
    [sectionId, restaurantId],
  );
  const row = result.rows[0];
  if (!row) {
    throw new AppError(404, "MENU_SECTION_NOT_FOUND", "That section is not on your menu.");
  }
  return row;
}

async function findDish(
  client: QueryExecutor,
  restaurantId: string,
  dishId: string,
): Promise<{ id: string; name: string; priceXaf: number }> {
  const result = await client.query<{ id: string; name: string; price_xaf: number }>(
    `select id, name, price_xaf from menu_items where id = $1 and restaurant_id = $2 and is_active`,
    [dishId, restaurantId],
  );
  const row = result.rows[0];
  if (!row) {
    throw new AppError(404, "MENU_ITEM_NOT_FOUND", "That dish is not on your menu.");
  }
  return { id: row.id, name: row.name, priceXaf: row.price_xaf };
}

async function assertSectionNameFree(
  client: PoolClient,
  restaurantId: string,
  name: string,
  exceptId?: string,
): Promise<void> {
  const clash = await client.query(
    `
      select 1 from menu_categories
      where restaurant_id = $1 and is_active and lower(name) = lower($2) and ($3::uuid is null or id <> $3)
      limit 1
    `,
    [restaurantId, name, exceptId ?? null],
  );
  if (clash.rowCount) {
    throw new AppError(409, "MENU_SECTION_EXISTS", `You already have a section called "${name}".`);
  }
}

async function uniqueSlug(
  client: PoolClient,
  table: "menu_categories" | "menu_items",
  restaurantId: string,
  base: string,
): Promise<string> {
  // Removed rows still hold their slug (unique per restaurant), so they count as taken.
  const taken = await client.query<{ slug: string }>(
    `select slug from ${table} where restaurant_id = $1 and (slug = $2 or slug like $2 || '-%')`,
    [restaurantId, base],
  );
  return pickUniqueSlug(base, taken.rows.map((row) => row.slug));
}

async function audit(
  client: PoolClient,
  actor: MenuActor,
  action: string,
  entityType: string,
  entityId: string,
  metadata?: Record<string, unknown>,
): Promise<void> {
  await recordAuditLog(
    {
      actorUserId: actor.userId,
      actorRole: actor.role,
      action,
      entityType,
      entityId,
      ipAddress: actor.ipAddress ?? null,
      userAgent: actor.userAgent ?? null,
      metadata,
    },
    client,
  );
}
