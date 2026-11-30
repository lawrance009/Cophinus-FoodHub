import { getDatabasePool } from "../../shared/database/postgres";
import type { QueryExecutor } from "../../shared/database/query-executor";
import type { AccountStatus, UserRole, VendorStatus } from "../users/user.types";
import type { AuthenticatedUser } from "./auth.types";

type AuthenticatedUserRow = {
  id: string;
  email: string;
  role: UserRole;
  status: AccountStatus;
  email_verified_at: Date | null;
  customer_profile_id: string | null;
  vendor_profile_id: string | null;
  vendor_status: VendorStatus | null;
  restaurant_id: string | null;
};

const authenticatedUserSelect = `
  select
    u.id,
    u.email::text as email,
    u.role,
    u.status,
    u.email_verified_at,
    cp.id as customer_profile_id,
    vp.id as vendor_profile_id,
    vp.status as vendor_status,
    r.id as restaurant_id
  from users u
  left join customer_profiles cp on cp.user_id = u.id
  left join vendor_profiles vp on vp.user_id = u.id
  left join restaurants r on r.vendor_profile_id = vp.id
`;

export async function findAuthenticatedUserById(
  userId: string,
  executor: QueryExecutor = getDatabasePool()
): Promise<AuthenticatedUser | null> {
  const result = await executor.query<AuthenticatedUserRow>(
    `${authenticatedUserSelect}
      where u.id = $1
      limit 1`,
    [userId]
  );

  return mapAuthenticatedUser(result.rows[0]);
}

export async function findAuthenticatedUserByEmail(
  email: string,
  executor: QueryExecutor = getDatabasePool()
): Promise<AuthenticatedUser | null> {
  const result = await executor.query<AuthenticatedUserRow>(
    `${authenticatedUserSelect}
      where u.email = $1
      limit 1`,
    [email]
  );

  return mapAuthenticatedUser(result.rows[0]);
}

function mapAuthenticatedUser(row: AuthenticatedUserRow | undefined): AuthenticatedUser | null {
  if (!row) {
    return null;
  }

  return {
    id: row.id,
    email: row.email,
    role: row.role,
    status: row.status,
    emailVerifiedAt: row.email_verified_at?.toISOString() ?? null,
    customerProfileId: row.customer_profile_id,
    vendorProfileId: row.vendor_profile_id,
    vendorStatus: row.vendor_status,
    restaurantId: row.restaurant_id
  };
}
