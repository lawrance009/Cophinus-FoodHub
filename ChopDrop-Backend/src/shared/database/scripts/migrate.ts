import path from "node:path";

import { getDatabasePool, closeDatabasePool } from "../postgres";
import { readSqlFiles } from "./sql-files";

async function migrate(): Promise<void> {
  const pool = getDatabasePool();
  const client = await pool.connect();

  try {
    await client.query(`
      create table if not exists schema_migrations (
        name text primary key,
        applied_at timestamptz not null default now()
      )
    `);

    const migrationsPath = path.resolve(process.cwd(), "database", "migrations");
    const migrations = await readSqlFiles(migrationsPath);

    for (const migration of migrations) {
      const existing = await client.query<{ name: string }>("select name from schema_migrations where name = $1", [
        migration.name
      ]);

      if (existing.rowCount && existing.rowCount > 0) {
        console.log(`Skipping migration ${migration.name}`);
        continue;
      }

      await client.query("begin");

      try {
        await client.query(migration.sql);
        await client.query("insert into schema_migrations (name) values ($1)", [migration.name]);
        await client.query("commit");
        console.log(`Applied migration ${migration.name}`);
      } catch (error) {
        await client.query("rollback");
        throw error;
      }
    }
  } finally {
    client.release();
    await closeDatabasePool();
  }
}

void migrate().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
