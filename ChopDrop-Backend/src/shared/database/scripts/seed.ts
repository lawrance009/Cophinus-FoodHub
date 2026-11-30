import path from "node:path";

import { closeDatabasePool, getDatabasePool } from "../postgres";
import { readSqlFiles } from "./sql-files";

async function seed(): Promise<void> {
  const pool = getDatabasePool();
  const client = await pool.connect();

  try {
    await client.query(`
      create table if not exists seed_history (
        name text primary key,
        applied_at timestamptz not null default now()
      )
    `);

    const seedsPath = path.resolve(process.cwd(), "database", "seeds");
    const seeds = await readSqlFiles(seedsPath);

    for (const seedFile of seeds) {
      const existing = await client.query<{ name: string }>("select name from seed_history where name = $1", [
        seedFile.name
      ]);

      if (existing.rowCount && existing.rowCount > 0) {
        console.log(`Skipping seed ${seedFile.name}`);
        continue;
      }

      await client.query("begin");

      try {
        await client.query(seedFile.sql);
        await client.query("insert into seed_history (name) values ($1)", [seedFile.name]);
        await client.query("commit");
        console.log(`Applied seed ${seedFile.name}`);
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

void seed().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
