import assert from "node:assert/strict";
import { after, describe, it } from "node:test";

import { closeDatabasePool, getDatabasePool } from "../src/shared/database/postgres";
import { config } from "../src/shared/config/env";

const skipDatabaseTests = !config.databaseUrl;

async function countRows(tableName: string): Promise<number> {
  const result = await getDatabasePool().query<{ count: string }>(`select count(*)::text as count from ${tableName}`);
  const count = result.rows[0]?.count;

  return Number(count ?? 0);
}

async function countSeedCustomerProfiles(): Promise<number> {
  const result = await getDatabasePool().query<{ count: string }>(`
    select count(*)::text as count
    from customer_profiles
    where user_id::text like 'c0000000-0000-4000-8000-%'
  `);
  const count = result.rows[0]?.count;

  return Number(count ?? 0);
}

async function countSeedOrders(): Promise<number> {
  const result = await getDatabasePool().query<{ count: string }>(`
    select count(*)::text as count
    from orders
    where order_number between 'CD-2048' and 'CD-2065'
  `);
  const count = result.rows[0]?.count;

  return Number(count ?? 0);
}

void describe("database schema", { skip: skipDatabaseTests }, () => {
  after(async () => {
    await closeDatabasePool();
  });

  void it("contains the core ChopDrop V1 tables", async () => {
    const expectedTables = [
      "users",
      "customer_profiles",
      "vendor_profiles",
      "restaurants",
      "menu_categories",
      "menu_items",
      "addresses",
      "carts",
      "cart_items",
      "orders",
      "order_items",
      "order_status_history",
      "payments",
      "otp_challenges",
      "pending_customer_registrations",
      "auth_sessions",
      "notifications",
      "audit_logs"
    ];

    const result = await getDatabasePool().query<{ table_name: string }>(
      `
        select table_name
        from information_schema.tables
        where table_schema = 'public'
          and table_name = any($1)
      `,
      [expectedTables]
    );

    const tableNames = new Set(result.rows.map((row) => row.table_name));

    for (const tableName of expectedTables) {
      assert.equal(tableNames.has(tableName), true, `${tableName} should exist`);
    }
  });

  void it("defines required domain enum values", async () => {
    const result = await getDatabasePool().query<{ enum_name: string; enum_values: string }>(`
      select t.typname as enum_name, string_agg(e.enumlabel, ',' order by e.enumsortorder) as enum_values
      from pg_type t
      join pg_enum e on e.enumtypid = t.oid
      where t.typname in ('user_role', 'vendor_status', 'order_status', 'payment_method', 'payment_status', 'otp_purpose')
      group by t.typname
    `);

    const enums = new Map(result.rows.map((row) => [row.enum_name, row.enum_values.split(",")]));

    assert.deepEqual(enums.get("user_role"), ["CUSTOMER", "VENDOR", "ADMIN", "SUPER_ADMIN"]);
    assert.deepEqual(enums.get("vendor_status"), ["PENDING", "APPROVED", "REJECTED", "SUSPENDED"]);
    assert.equal(enums.get("order_status")?.includes("OUT_FOR_DELIVERY"), true);
    assert.deepEqual(enums.get("payment_method"), ["CASH_ON_DELIVERY"]);
    assert.deepEqual(enums.get("payment_status"), ["PENDING_COLLECTION", "COLLECTED", "NOT_COLLECTED"]);
    assert.equal(enums.get("otp_purpose")?.includes("REGISTRATION_VERIFY"), true);
  });

  void it("stores customer profile names as first and last name", async () => {
    const result = await getDatabasePool().query<{ column_name: string; is_nullable: string }>(
      `
        select column_name, is_nullable
        from information_schema.columns
        where table_schema = 'public'
          and table_name = 'customer_profiles'
          and column_name = any($1)
      `,
      [["first_name", "last_name", "full_name", "phone"]]
    );
    const columns = new Map(result.rows.map((row) => [row.column_name, row.is_nullable]));

    assert.equal(columns.get("first_name"), "NO");
    assert.equal(columns.get("last_name"), "NO");
    assert.equal(columns.get("full_name"), "NO");
    assert.equal(columns.get("phone"), "NO");
  });

  void it("creates ownership and lookup indexes needed by later sprints", async () => {
    const expectedIndexes = [
      "idx_carts_one_active_per_customer",
      "idx_restaurants_city_area",
      "idx_orders_customer_created",
      "idx_orders_restaurant_status",
      "idx_auth_sessions_user_active",
      "idx_pending_customer_registrations_challenge"
    ];

    const result = await getDatabasePool().query<{ indexname: string }>(
      `
        select indexname
        from pg_indexes
        where schemaname = 'public'
          and indexname = any($1)
      `,
      [expectedIndexes]
    );

    const indexNames = new Set(result.rows.map((row) => row.indexname));

    for (const indexName of expectedIndexes) {
      assert.equal(indexNames.has(indexName), true, `${indexName} should exist`);
    }
  });
});

void describe("demo seed data", { skip: skipDatabaseTests }, () => {
  after(async () => {
    await closeDatabasePool();
  });

  void it("loads realistic V1 demo data volumes", async () => {
    assert.equal(await countSeedCustomerProfiles(), 10);
    assert.equal(await countRows("restaurants"), 10);
    assert.equal(await countRows("vendor_profiles"), 10);

    const menuItemCount = await countRows("menu_items");
    const orderCount = await countSeedOrders();

    assert.equal(menuItemCount >= 40 && menuItemCount <= 60, true);
    assert.equal(orderCount >= 15 && orderCount <= 20, true);
  });
});
