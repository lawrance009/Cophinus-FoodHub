import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import path from "node:path";
import { after, before, describe, it } from "node:test";

import sharp from "sharp";
import request from "supertest";
import { z } from "zod";

import { createApp } from "../src/app";
import { config } from "../src/shared/config/env";
import { closeDatabasePool, getDatabasePool } from "../src/shared/database/postgres";
import { errorCode, parseJson, registerCustomer, staffLogin, vendorEmailFor } from "./helpers/fixtures";

const skipDatabaseTests = !config.databaseUrl;

const photoSchema = z.object({ data: z.object({ item: z.object({ id: z.string().uuid(), imageUrl: z.string().url() }) }) });
const sectionSchema = z.object({ data: z.object({ section: z.object({ id: z.string().uuid() }) }) });
const itemSchema = z.object({ data: z.object({ item: z.object({ id: z.string().uuid() }) }) });

async function testImage(format: "png" | "jpeg" | "webp", width = 800, height = 600): Promise<Buffer> {
  return sharp({ create: { width, height, channels: 3, background: { r: 200, g: 90, b: 30 } } })
    .toFormat(format)
    .toBuffer();
}

function localFileFor(url: string): string {
  const key = url.slice(`${config.uploadsPublicBaseUrl}/`.length);
  return path.join(path.resolve(config.uploadsDir), ...key.split("/"));
}

void describe("vendor dish photos", { skip: skipDatabaseTests }, () => {
  const app = createApp();
  const tag = Math.random().toString(36).slice(2, 8);
  let vendor: string;
  let otherVendor: string;
  let sectionId: string;
  let dishId: string;

  const as = (token: string) => ({ Authorization: `Bearer ${token}` });
  const upload = (token: string, id: string, body: Buffer, type = "image/png") =>
    request(app).put(`/api/v1/vendor/menu/items/${id}/photo`).set(as(token)).set("Content-Type", type).send(body);

  before(async () => {
    vendor = (await staffLogin(app, (await vendorEmailFor("mama-rose-kitchen")).email)).accessToken;
    otherVendor = (await staffLogin(app, (await vendorEmailFor("soya-palace")).email)).accessToken;
    const section = await request(app)
      .post("/api/v1/vendor/menu/sections")
      .set(as(vendor))
      .send({ name: `Photos ${tag}` })
      .expect(201);
    sectionId = sectionSchema.parse(parseJson(section.text)).data.section.id;
    const dish = await request(app)
      .post("/api/v1/vendor/menu/items")
      .set(as(vendor))
      .send({ sectionId, name: `Eru ${tag}`, description: "Photo test", priceXaf: 2500 })
      .expect(201);
    dishId = itemSchema.parse(parseJson(dish.text)).data.item.id;
  });

  after(async () => {
    const pool = getDatabasePool();
    await pool.query(`delete from menu_items where id = $1`, [dishId]);
    await pool.query(`delete from menu_categories where id = $1`, [sectionId]);
    await closeDatabasePool();
  });

  void it("stores a PNG as a resized WebP, serves it, and shows it on the public menu", async () => {
    const response = await upload(vendor, dishId, await testImage("png", 2400, 1600)).expect(200);
    const { imageUrl } = photoSchema.parse(parseJson(response.text)).data.item;
    assert.ok(imageUrl.startsWith(`${config.uploadsPublicBaseUrl}/menu-items/`));
    assert.ok(imageUrl.endsWith(".webp"));

    const stored = await sharp(localFileFor(imageUrl)).metadata();
    assert.equal(stored.format, "webp");
    assert.equal(stored.width, 1200);
    assert.equal(stored.height, 800);

    const served = await request(app).get(new URL(imageUrl).pathname).expect(200);
    assert.equal(served.headers["content-type"], "image/webp");

    const menu = await request(app).get("/api/v1/restaurants/mama-rose-kitchen").expect(200);
    assert.ok(menu.text.includes(imageUrl));

    const audit = await getDatabasePool().query(
      `select 1 from audit_logs where entity_id = $1 and action = 'MENU_ITEM_PHOTO_SET'`,
      [dishId],
    );
    assert.equal(audit.rowCount, 1);
  });

  void it("replacing a photo deletes the old file, and removing it clears the dish", async () => {
    const first = photoSchema.parse(parseJson((await upload(vendor, dishId, await testImage("jpeg"), "image/jpeg").expect(200)).text))
      .data.item.imageUrl;
    const second = photoSchema.parse(parseJson((await upload(vendor, dishId, await testImage("webp"), "image/webp").expect(200)).text))
      .data.item.imageUrl;
    assert.notEqual(first, second);
    assert.ok(!existsSync(localFileFor(first)));
    assert.ok(existsSync(localFileFor(second)));

    await request(app).delete(`/api/v1/vendor/menu/items/${dishId}/photo`).set(as(vendor)).expect(204);
    assert.ok(!existsSync(localFileFor(second)));
    const row = await getDatabasePool().query<{ image_url: string | null }>(`select image_url from menu_items where id = $1`, [
      dishId,
    ]);
    assert.equal(row.rows[0]?.image_url, null);
  });

  void it("judges the file by its bytes, not its declared type", async () => {
    const fake = Buffer.from("<script>alert(1)</script>".repeat(50));
    const response = await upload(vendor, dishId, fake, "image/png").expect(415);
    assert.equal(errorCode(response.text), "UNSUPPORTED_IMAGE");

    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"></svg>');
    assert.equal(errorCode((await upload(vendor, dishId, svg, "image/png").expect(415)).text), "UNSUPPORTED_IMAGE");

    assert.equal(errorCode((await upload(vendor, dishId, await testImage("png"), "text/plain").expect(415)).text), "UNSUPPORTED_IMAGE");
  });

  void it("refuses photos that are too small or too large", async () => {
    assert.equal(errorCode((await upload(vendor, dishId, await testImage("png", 100, 100)).expect(422)).text), "IMAGE_TOO_SMALL");
    const huge = Buffer.alloc(config.uploadMaxBytes + 1, 1);
    assert.equal(errorCode((await upload(vendor, dishId, huge).expect(413)).text), "PAYLOAD_TOO_LARGE");
  });

  void it("keeps another kitchen and customers away from the dish photo", async () => {
    const image = await testImage("png");
    assert.equal(errorCode((await upload(otherVendor, dishId, image).expect(404)).text), "MENU_ITEM_NOT_FOUND");
    await request(app).delete(`/api/v1/vendor/menu/items/${dishId}/photo`).set(as(otherVendor)).expect(404);

    const customer = await registerCustomer(app);
    await upload(customer.accessToken, dishId, image).expect(403);
    await request(app).put(`/api/v1/vendor/menu/items/${dishId}/photo`).set("Content-Type", "image/png").send(image).expect(401);
  });
});
