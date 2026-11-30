import { getDatabasePool } from "../../shared/database/postgres";
import type { QueryExecutor } from "../../shared/database/query-executor";
import type { UserRole } from "../users/user.types";

type AuditLogInput = {
  actorUserId: string | null;
  actorRole: UserRole | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  metadata?: Record<string, unknown>;
};

export async function recordAuditLog(
  input: AuditLogInput,
  executor: QueryExecutor = getDatabasePool()
): Promise<void> {
  await executor.query(
    `
      insert into audit_logs (
        actor_user_id,
        actor_role,
        action,
        entity_type,
        entity_id,
        ip_address,
        user_agent,
        metadata
      )
      values ($1, $2, $3, $4, $5, $6, $7, $8::jsonb)
    `,
    [
      input.actorUserId,
      input.actorRole,
      input.action,
      input.entityType,
      input.entityId ?? null,
      input.ipAddress ?? null,
      input.userAgent ?? null,
      JSON.stringify(input.metadata ?? {})
    ]
  );
}
