/**
 * Admin review of new vendors and their restaurants.
 *
 * Approving an application is the only way a VENDOR user comes into
 * existence. In one transaction it:
 *   - locks the application row (two admins clicking at once cannot both win),
 *   - requires PENDING status and a verified applicant email,
 *   - refuses if the email already belongs to any account,
 *   - creates the user, an APPROVED vendor profile and a restaurant that is
 *     PENDING_REVIEW and CLOSED (it is not public until an admin approves it
 *     and the vendor opens it),
 *   - marks the application APPROVED and writes an audit record.
 */
import type { PoolClient } from "pg";

import { getDatabasePool } from "../../shared/database/postgres";
import { withTransaction } from "../../shared/database/transaction";
import { AppError } from "../../shared/errors/app-error";
import { pickUniqueSlug, slugify } from "../../shared/text/slug";
import { recordAuditLog } from "../audit/audit.service";
import type { AuthenticatedUser } from "../auth/auth.types";

type Actor = Pick<AuthenticatedUser, "id" | "role">;
type AuditContext = { ipAddress?: string | null; userAgent?: string | null };

export type ApplicationStatus = "PENDING" | "APPROVED" | "REJECTED";

export type VendorApplicationSummary = {
  id: string;
  email: string;
  businessName: string;
  contactName: string;
  phone: string;
  city: string;
  area: string;
  note: string | null;
  status: ApplicationStatus;
  emailVerified: boolean;
  submittedAt: string;
  reviewedAt: string | null;
  rejectionReason: string | null;
};

export type PendingRestaurant = {
  id: string;
  name: string;
  slug: string;
  city: string;
  area: string;
  vendorEmail: string;
  menuItemCount: number;
  createdAt: string;
};

type ApplicationRow = {
  id: string;
  email: string;
  business_name: string;
  contact_name: string;
  phone: string;
  city: string;
  area: string;
  application_note: string | null;
  status: ApplicationStatus;
  email_verified_at: Date | null;
  created_at: Date;
  reviewed_at: Date | null;
  rejection_reason: string | null;
};

const applicationColumns = `
  id, email::text as email, business_name, contact_name, phone, city, area, application_note,
  status, email_verified_at, created_at, reviewed_at, rejection_reason
`;

function mapApplication(row: ApplicationRow): VendorApplicationSummary {
  return {
    id: row.id,
    email: row.email,
    businessName: row.business_name,
    contactName: row.contact_name,
    phone: row.phone,
    city: row.city,
    area: row.area,
    note: row.application_note,
    status: row.status,
    emailVerified: row.email_verified_at !== null,
    submittedAt: row.created_at.toISOString(),
    reviewedAt: row.reviewed_at?.toISOString() ?? null,
    rejectionReason: row.rejection_reason,
  };
}

export async function listVendorApplications(status: ApplicationStatus): Promise<VendorApplicationSummary[]> {
  const result = await getDatabasePool().query<ApplicationRow>(
    `select ${applicationColumns} from vendor_applications where status = $1
     order by ${status === "PENDING" ? "created_at asc" : "reviewed_at desc nulls last"} limit 200`,
    [status],
  );
  return result.rows.map(mapApplication);
}

async function lockPendingApplication(client: PoolClient, applicationId: string): Promise<ApplicationRow> {
  const result = await client.query<ApplicationRow>(
    `select ${applicationColumns} from vendor_applications where id = $1 for update`,
    [applicationId],
  );
  const application = result.rows[0];
  if (!application) {
    throw new AppError(404, "VENDOR_APPLICATION_NOT_FOUND", "Vendor application was not found.");
  }
  if (application.status !== "PENDING") {
    throw new AppError(
      409,
      "VENDOR_APPLICATION_ALREADY_REVIEWED",
      `This application was already ${application.status.toLowerCase()}.`,
    );
  }
  return application;
}

export async function approveVendorApplication(
  applicationId: string,
  actor: Actor,
  audit: AuditContext,
): Promise<{ application: VendorApplicationSummary; restaurantId: string; vendorUserId: string }> {
  return withTransaction(async (client) => {
    const application = await lockPendingApplication(client, applicationId);

    if (!application.email_verified_at) {
      throw new AppError(
        409,
        "APPLICATION_EMAIL_NOT_VERIFIED",
        "The applicant has not verified their email yet, so it cannot be approved.",
      );
    }

    const existing = await client.query(`select 1 from users where email = $1`, [application.email]);
    if (existing.rowCount) {
      throw new AppError(409, "EMAIL_ALREADY_IN_USE", "This email already belongs to a Cophinus account.");
    }

    const user = await client.query<{ id: string }>(
      `insert into users (email, role, status, email_verified_at) values ($1, 'VENDOR', 'ACTIVE', $2) returning id`,
      [application.email, application.email_verified_at],
    );
    const vendorUserId = user.rows[0]!.id;

    const profile = await client.query<{ id: string }>(
      `
        insert into vendor_profiles
          (user_id, status, business_name, contact_name, phone, application_note, reviewed_by_user_id, reviewed_at)
        values ($1, 'APPROVED', $2, $3, $4, $5, $6, now())
        returning id
      `,
      [vendorUserId, application.business_name, application.contact_name, application.phone, application.application_note, actor.id],
    );
    const vendorProfileId = profile.rows[0]!.id;

    const slug = await uniqueRestaurantSlug(client, application.business_name);
    const restaurant = await client.query<{ id: string }>(
      `
        insert into restaurants (vendor_profile_id, name, slug, city, area, phone, platform_status, operational_status)
        values ($1, $2, $3, $4, $5, $6, 'PENDING_REVIEW', 'CLOSED')
        returning id
      `,
      [vendorProfileId, application.business_name, slug, application.city, application.area, application.phone],
    );
    const restaurantId = restaurant.rows[0]!.id;

    const updated = await client.query<ApplicationRow>(
      `
        update vendor_applications
        set status = 'APPROVED', reviewed_by_user_id = $2, reviewed_at = now(), vendor_profile_id = $3, updated_at = now()
        where id = $1
        returning ${applicationColumns}
      `,
      [application.id, actor.id, vendorProfileId],
    );

    await recordAuditLog(
      {
        actorUserId: actor.id,
        actorRole: actor.role,
        action: "VENDOR_APPLICATION_APPROVED",
        entityType: "vendor_applications",
        entityId: application.id,
        ipAddress: audit.ipAddress,
        userAgent: audit.userAgent,
        metadata: { vendorUserId, vendorProfileId, restaurantId },
      },
      client,
    );

    return { application: mapApplication(updated.rows[0]!), restaurantId, vendorUserId };
  });
}

export async function rejectVendorApplication(
  applicationId: string,
  reason: string,
  actor: Actor,
  audit: AuditContext,
): Promise<VendorApplicationSummary> {
  return withTransaction(async (client) => {
    const application = await lockPendingApplication(client, applicationId);
    const updated = await client.query<ApplicationRow>(
      `
        update vendor_applications
        set status = 'REJECTED', reviewed_by_user_id = $2, reviewed_at = now(), rejection_reason = $3, updated_at = now()
        where id = $1
        returning ${applicationColumns}
      `,
      [application.id, actor.id, reason],
    );
    await recordAuditLog(
      {
        actorUserId: actor.id,
        actorRole: actor.role,
        action: "VENDOR_APPLICATION_REJECTED",
        entityType: "vendor_applications",
        entityId: application.id,
        ipAddress: audit.ipAddress,
        userAgent: audit.userAgent,
        metadata: { reason },
      },
      client,
    );
    return mapApplication(updated.rows[0]!);
  });
}

export async function listPendingRestaurants(): Promise<PendingRestaurant[]> {
  const result = await getDatabasePool().query<{
    id: string;
    name: string;
    slug: string;
    city: string;
    area: string;
    vendor_email: string;
    menu_item_count: string;
    created_at: Date;
  }>(
    `
      select r.id, r.name, r.slug, r.city, r.area, u.email::text as vendor_email, r.created_at,
             (select count(*) from menu_items mi where mi.restaurant_id = r.id and mi.is_active) as menu_item_count
      from restaurants r
      join vendor_profiles vp on vp.id = r.vendor_profile_id
      join users u on u.id = vp.user_id
      where r.platform_status = 'PENDING_REVIEW'
      order by r.created_at asc
    `,
  );
  return result.rows.map((row) => ({
    id: row.id,
    name: row.name,
    slug: row.slug,
    city: row.city,
    area: row.area,
    vendorEmail: row.vendor_email,
    menuItemCount: Number(row.menu_item_count),
    createdAt: row.created_at.toISOString(),
  }));
}

export type ApprovedRestaurant = { id: string; name: string; vendorEmail: string; contactName: string };

export async function approveRestaurant(
  restaurantId: string,
  actor: Actor,
  audit: AuditContext,
): Promise<ApprovedRestaurant> {
  return withTransaction(async (client) => {
    const result = await client.query<{ platform_status: string; name: string; vendor_email: string; contact_name: string }>(
      `
        select r.platform_status, r.name, u.email::text as vendor_email, vp.contact_name
        from restaurants r
        join vendor_profiles vp on vp.id = r.vendor_profile_id
        join users u on u.id = vp.user_id
        where r.id = $1
        for update of r
      `,
      [restaurantId],
    );
    const restaurant = result.rows[0];
    if (!restaurant) {
      throw new AppError(404, "RESTAURANT_NOT_FOUND", "Restaurant was not found.");
    }
    if (restaurant.platform_status !== "PENDING_REVIEW") {
      throw new AppError(409, "RESTAURANT_NOT_PENDING", "This restaurant is not waiting for review.");
    }
    await client.query(`update restaurants set platform_status = 'APPROVED', updated_at = now() where id = $1`, [restaurantId]);
    await recordAuditLog(
      {
        actorUserId: actor.id,
        actorRole: actor.role,
        action: "RESTAURANT_APPROVED",
        entityType: "restaurants",
        entityId: restaurantId,
        ipAddress: audit.ipAddress,
        userAgent: audit.userAgent,
      },
      client,
    );
    return { id: restaurantId, name: restaurant.name, vendorEmail: restaurant.vendor_email, contactName: restaurant.contact_name };
  });
}

async function uniqueRestaurantSlug(client: PoolClient, name: string): Promise<string> {
  const base = slugify(name, "restaurant", 180);
  const taken = await client.query<{ slug: string }>(`select slug from restaurants where slug = $1 or slug like $1 || '-%'`, [base]);
  return pickUniqueSlug(base, taken.rows.map((row) => row.slug));
}
