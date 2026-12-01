import type { PoolClient } from "pg";

import { getDatabasePool } from "./postgres";

/**
 * Runs `work` inside a single PostgreSQL transaction on one pooled client.
 * Commits if `work` resolves, rolls back if it throws, and always releases
 * the client back to the pool. Every multi-statement write should use this so
 * a half-finished change can never be left behind.
 */
export async function withTransaction<T>(work: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await getDatabasePool().connect();

  try {
    await client.query("begin");
    const result = await work(client);
    await client.query("commit");
    return result;
  } catch (error) {
    await client.query("rollback").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}
