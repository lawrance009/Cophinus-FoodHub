import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, it } from "node:test";

import request from "supertest";
import { z } from "zod";

import { createApp } from "../src/app";
import { config } from "../src/shared/config/env";
import { closeDatabasePool, getDatabasePool } from "../src/shared/database/postgres";
import { errorCode, parseJson, registerCustomer, staffLogin, vendorEmailFor } from "./helpers/fixtures";

const skipDatabaseTests = !config.databaseUrl;

const menuSchema = z.object({
  data: z.object({
    sections: z.array(z.object({ id: z.string().uuid(), name: z.string(), sortOrder: z.number(), dishCount: z.number() })),
    items: z.array(
      z.object({
        id: z.string().uuid(),
        name: z.string(),
        description: z.string().nullable(),
        priceXaf: z.number(),
        isAvailable: z.boolean(),
        sectionId: z.string().uuid(),
        categoryName: z.string(),
      }),
    ),
  }),
});
const sectionSchema = z.object({ data: z.object({ section: z.object({ id: z.string().uuid(), name: z.string() }) }) });
const itemSchema = z.object({ data: z.object({ item: z.object({ id: z.string().uuid() }) }) });
const publicMenuSchema = z.object({
  data: z.object({
    restaurant: z.object({
      menuCategories: z.array(z.object({ name: z.string(), items: z.array(z.object({ id: z.string(), name: z.string() })) })),
    }),
  }),
});

void describe("vendor menu editor", { skip: skipDatabaseTests }, () => {
  const app = createApp();
  const tag = randomUUID().slice(0, 8);
  const createdSections: string[] = [];
  const createdDishes: string[] = [];
  let vendor: string;
  let otherVendor: string;

  const as = (token: string) => ({ Authorization: `Bearer ${token}` });

  async function addSection(token: string, name: string): Promise<string> {
    const response = await request(app).post("/api/v1/vendor/menu/sections").set(as(token)).send({ name }).expect(201);
    const id = sectionSchema.parse(parseJson(response.text)).data.section.id;
    createdSections.push(id);
    return id;
  }

  async function addDish(token: string, sectionId: string, name: string, priceXaf = 2500): Promise<string> {
    const response = await request(app)
      .post("/api/v1/vendor/menu/items")
      .set(as(token))
      .send({ sectionId, name, description: "Test dish", priceXaf })
      .expect(201);
    const id = itemSchema.parse(parseJson(response.text)).data.item.id;
    createdDishes.push(id);
    return id;
  }

  async function publicDishNames(): Promise<string[]> {
    const response = await request(app).get("/api/v1/restaurants/mama-rose-kitchen").expect(200);
    return publicMenuSchema
      .parse(parseJson(response.text))
      .data.restaurant.menuCategories.flatMap((category) => category.items.map((item) => item.name));
  }

  before(async () => {
    vendor = (await staffLogin(app, (await vendorEmailFor("mama-rose-kitchen")).email)).accessToken;
    otherVendor = (await staffLogin(app, (await vendorEmailFor("soya-palace")).email)).accessToken;
  });

  after(async () => {
    const pool = getDatabasePool();
    await pool.query(`delete from menu_items where id = any($1::uuid[])`, [createdDishes]);
    await pool.query(`delete from menu_categories where id = any($1::uuid[])`, [createdSections]);
    await closeDatabasePool();
  });

  void it("adds a section and a dish that customers can see, then removes the dish from the public menu", async () => {
    const sectionId = await addSection(vendor, `Specials ${tag}`);
    const dishName = `Ndole ${tag}`;
    const dishId = await addDish(vendor, sectionId, dishName, 3500);

    const menu = menuSchema.parse(parseJson((await request(app).get("/api/v1/vendor/menu").set(as(vendor)).expect(200)).text));
    const dish = menu.data.items.find((item) => item.id === dishId);
    assert.ok(dish);
    assert.equal(dish.priceXaf, 3500);
    assert.equal(dish.sectionId, sectionId);
    assert.equal(menu.data.sections.find((section) => section.id === sectionId)?.dishCount, 1);
    assert.ok((await publicDishNames()).includes(dishName));

    await request(app).delete(`/api/v1/vendor/menu/items/${dishId}`).set(as(vendor)).expect(204);
    assert.ok(!(await publicDishNames()).includes(dishName));
    const after = menuSchema.parse(parseJson((await request(app).get("/api/v1/vendor/menu").set(as(vendor)).expect(200)).text));
    assert.ok(!after.data.items.some((item) => item.id === dishId));
  });

  void it("edits a dish and records the price change in the audit log", async () => {
    const sectionId = await addSection(vendor, `Grills ${tag}`);
    const dishId = await addDish(vendor, sectionId, `Soya ${tag}`, 1500);

    await request(app)
      .patch(`/api/v1/vendor/menu/items/${dishId}`)
      .set(as(vendor))
      .send({ name: `Soya beef ${tag}`, priceXaf: 2000, description: "" })
      .expect(200);

    const row = await getDatabasePool().query<{ name: string; price_xaf: number; description: string | null }>(
      `select name, price_xaf, description from menu_items where id = $1`,
      [dishId],
    );
    assert.deepEqual(row.rows[0], { name: `Soya beef ${tag}`, price_xaf: 2000, description: null });

    const audit = await getDatabasePool().query<{ metadata: { priceXaf?: { from: number; to: number } } }>(
      `select metadata from audit_logs where entity_id = $1 and action = 'MENU_ITEM_UPDATED' order by created_at desc limit 1`,
      [dishId],
    );
    assert.deepEqual(audit.rows[0]?.metadata.priceXaf, { from: 1500, to: 2000 });
  });

  void it("rejects prices that are not whole francs within limits", async () => {
    const sectionId = await addSection(vendor, `Drinks ${tag}`);
    for (const priceXaf of [0, 12.5, 2_000_000]) {
      const response = await request(app)
        .post("/api/v1/vendor/menu/items")
        .set(as(vendor))
        .send({ sectionId, name: "Bad price", priceXaf })
        .expect(422);
      assert.equal(errorCode(response.text), "VALIDATION_FAILED");
    }
  });

  void it("rejects fields a vendor must not set, such as another restaurant id", async () => {
    const sectionId = await addSection(vendor, `Strict ${tag}`);
    await request(app)
      .post("/api/v1/vendor/menu/items")
      .set(as(vendor))
      .send({ sectionId, name: "Sneaky", priceXaf: 1000, restaurantId: randomUUID() })
      .expect(422);
  });

  void it("treats another kitchen's sections and dishes as not found", async () => {
    const sectionId = await addSection(vendor, `Private ${tag}`);
    const dishId = await addDish(vendor, sectionId, `Private dish ${tag}`);

    const edit = await request(app).patch(`/api/v1/vendor/menu/items/${dishId}`).set(as(otherVendor)).send({ priceXaf: 50 }).expect(404);
    assert.equal(errorCode(edit.text), "MENU_ITEM_NOT_FOUND");
    await request(app).delete(`/api/v1/vendor/menu/items/${dishId}`).set(as(otherVendor)).expect(404);
    await request(app)
      .patch(`/api/v1/vendor/menu/items/${dishId}/availability`)
      .set(as(otherVendor))
      .send({ isAvailable: false })
      .expect(404);

    const borrow = await request(app)
      .post("/api/v1/vendor/menu/items")
      .set(as(otherVendor))
      .send({ sectionId, name: "Borrowed section", priceXaf: 1000 })
      .expect(404);
    assert.equal(errorCode(borrow.text), "MENU_SECTION_NOT_FOUND");
    await request(app).patch(`/api/v1/vendor/menu/sections/${sectionId}`).set(as(otherVendor)).send({ name: "Mine now" }).expect(404);

    const untouched = await getDatabasePool().query<{ price_xaf: number; is_active: boolean }>(
      `select price_xaf, is_active from menu_items where id = $1`,
      [dishId],
    );
    assert.deepEqual(untouched.rows[0], { price_xaf: 2500, is_active: true });
  });

  void it("only removes a section once it is empty", async () => {
    const full = await addSection(vendor, `Full ${tag}`);
    const spare = await addSection(vendor, `Spare ${tag}`);
    const dishId = await addDish(vendor, full, `Mover ${tag}`);

    const blocked = await request(app).delete(`/api/v1/vendor/menu/sections/${full}`).set(as(vendor)).expect(409);
    assert.equal(errorCode(blocked.text), "MENU_SECTION_NOT_EMPTY");

    await request(app).patch(`/api/v1/vendor/menu/items/${dishId}`).set(as(vendor)).send({ sectionId: spare }).expect(200);
    await request(app).delete(`/api/v1/vendor/menu/sections/${full}`).set(as(vendor)).expect(204);

    // The same name can be used again later.
    const again = await request(app).post("/api/v1/vendor/menu/sections").set(as(vendor)).send({ name: `Full ${tag}` }).expect(201);
    assert.equal(sectionSchema.parse(parseJson(again.text)).data.section.id, full);
  });

  void it("refuses a second section with the same name, ignoring case", async () => {
    await addSection(vendor, `Soups ${tag}`);
    const response = await request(app)
      .post("/api/v1/vendor/menu/sections")
      .set(as(vendor))
      .send({ name: `SOUPS ${tag}` })
      .expect(409);
    assert.equal(errorCode(response.text), "MENU_SECTION_EXISTS");
  });

  void it("reorders sections only when every section is listed", async () => {
    const menu = menuSchema.parse(parseJson((await request(app).get("/api/v1/vendor/menu").set(as(vendor)).expect(200)).text));
    const ids = menu.data.sections.map((section) => section.id);
    assert.ok(ids.length >= 2);

    const partial = await request(app).put("/api/v1/vendor/menu/sections/order").set(as(vendor)).send({ sectionIds: ids.slice(1) }).expect(409);
    assert.equal(errorCode(partial.text), "MENU_SECTIONS_CHANGED");

    const reversed = [...ids].reverse();
    await request(app).put("/api/v1/vendor/menu/sections/order").set(as(vendor)).send({ sectionIds: reversed }).expect(200);
    const after = menuSchema.parse(parseJson((await request(app).get("/api/v1/vendor/menu").set(as(vendor)).expect(200)).text));
    assert.deepEqual(after.data.sections.map((section) => section.id), reversed);

    // Put the seed restaurant back the way it was.
    await request(app).put("/api/v1/vendor/menu/sections/order").set(as(vendor)).send({ sectionIds: ids }).expect(200);
  });

  void it("keeps customers out of the menu editor", async () => {
    const customer = await registerCustomer(app);
    await request(app).get("/api/v1/vendor/menu").set(as(customer.accessToken)).expect(403);
    await request(app).post("/api/v1/vendor/menu/sections").set(as(customer.accessToken)).send({ name: "Nope" }).expect(403);
  });
});
