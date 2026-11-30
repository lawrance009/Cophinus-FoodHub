import { config } from "../../../shared/config/env";
import { getDatabasePool, closeDatabasePool } from "../../../shared/database/postgres";
import { recordAuditLog } from "../../audit/audit.service";
import { normalizeEmail } from "../auth.crypto";

async function bootstrapSuperAdmin(): Promise<void> {
  if (!config.bootstrapSuperAdminEmail) {
    throw new Error("BOOTSTRAP_SUPER_ADMIN_EMAIL must be configured before running admin bootstrap.");
  }

  const email = normalizeEmail(config.bootstrapSuperAdminEmail);
  const result = await getDatabasePool().query<{ id: string }>(
    `
      insert into users (email, role, status, email_verified_at)
      values ($1, 'SUPER_ADMIN', 'ACTIVE', now())
      on conflict (email) do update
      set role = 'SUPER_ADMIN',
          status = 'ACTIVE',
          email_verified_at = coalesce(users.email_verified_at, excluded.email_verified_at),
          updated_at = now()
      returning id
    `,
    [email]
  );
  const userId = result.rows[0]?.id;

  if (!userId) {
    throw new Error("Super admin bootstrap did not return a user id.");
  }

  await recordAuditLog({
    actorUserId: userId,
    actorRole: "SUPER_ADMIN",
    action: "SUPER_ADMIN_BOOTSTRAPPED",
    entityType: "users",
    entityId: userId,
    metadata: {
      source: "script"
    }
  });

  console.log(`Super admin is ready: ${email}`);
}

void bootstrapSuperAdmin()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => {
    void closeDatabasePool();
  });
