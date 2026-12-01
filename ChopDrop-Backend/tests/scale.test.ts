import assert from "node:assert/strict";
import { after, describe, it } from "node:test";

import express from "express";
import request from "supertest";
import { z } from "zod";

import { createApp } from "../src/app";
import { setDraining } from "../src/modules/health/health.controller";
import {
  cachePublicResponses,
  invalidatePublicCache,
  MemoryCacheBackend,
  RedisCacheBackend,
  setPublicCacheBackend,
  type RedisLike,
} from "../src/shared/cache/public-cache";
import { config } from "../src/shared/config/env";
import { closeDatabasePool, getDatabasePool } from "../src/shared/database/postgres";
import { createRateLimiter, ipAndEmailKey } from "../src/shared/middleware/rate-limit";
import { errorCode, parseJson, staffLogin, vendorEmailFor } from "./helpers/fixtures";

const skipDatabaseTests = !config.databaseUrl;

void describe("rate limits", () => {
  function limitedApp(limit: number) {
    const app = express();
    app.use(express.json());
    app.post(
      "/code",
      createRateLimiter({ name: `test-${Math.random()}`, windowMs: 60_000, limit, keyGenerator: ipAndEmailKey, message: "Slow down." }),
      (_request, response) => {
        response.status(202).json({ ok: true });
      },
    );
    return app;
  }

  void it("refuses the request after the limit, with a clear code", async () => {
    const app = limitedApp(2);
    await request(app).post("/code").send({ email: "a@example.com" }).expect(202);
    await request(app).post("/code").send({ email: "a@example.com" }).expect(202);
    const blocked = await request(app).post("/code").send({ email: "a@example.com" }).expect(429);
    assert.equal(errorCode(blocked.text), "RATE_LIMITED");
    assert.ok(blocked.headers["ratelimit"]);
  });

  void it("counts each email separately, ignoring case and spaces", async () => {
    const app = limitedApp(1);
    await request(app).post("/code").send({ email: "a@example.com" }).expect(202);
    await request(app).post("/code").send({ email: " A@Example.com " }).expect(429);
    await request(app).post("/code").send({ email: "b@example.com" }).expect(202);
  });
});

void describe("public cache", () => {
  after(() => setPublicCacheBackend(null));

  function cachedApp() {
    let calls = 0;
    const app = express();
    app.get("/menu", cachePublicResponses(), (_request, response) => {
      calls += 1;
      response.status(200).json({ calls });
    });
    app.get("/missing", cachePublicResponses(), (_request, response) => {
      calls += 1;
      response.status(404).json({ calls });
    });
    return { app, calls: () => calls };
  }

  void it("serves the second request from the cache until something changes", async () => {
    setPublicCacheBackend(new MemoryCacheBackend());
    const { app, calls } = cachedApp();

    const first = await request(app).get("/menu").expect(200);
    assert.equal(first.headers["x-cache"], "MISS");
    assert.match(String(first.headers["cache-control"]), /public, max-age=/);
    const second = await request(app).get("/menu").expect(200);
    assert.equal(second.headers["x-cache"], "HIT");
    assert.equal(calls(), 1);

    await invalidatePublicCache();
    const third = await request(app).get("/menu").expect(200);
    assert.equal(third.headers["x-cache"], "MISS");
    assert.equal(calls(), 2);
  });

  void it("never caches errors", async () => {
    setPublicCacheBackend(new MemoryCacheBackend());
    const { app, calls } = cachedApp();
    await request(app).get("/missing").expect(404);
    await request(app).get("/missing").expect(404);
    assert.equal(calls(), 2);
  });

  void it("answers an unchanged page with 304 and no body", async () => {
    setPublicCacheBackend(new MemoryCacheBackend());
    const { app } = cachedApp();
    const first = await request(app).get("/menu").expect(200);
    const etag = String(first.headers.etag);
    await request(app).get("/menu").set("If-None-Match", etag).expect(304);
  });

  void it("shares entries and the version through Redis", async () => {
    const store = new Map<string, string>();
    const fake: RedisLike = {
      get: (key) => Promise.resolve(store.get(key) ?? null),
      set: (key, value) => {
        store.set(key, value);
        return Promise.resolve("OK");
      },
      incr: (key) => {
        const next = Number(store.get(key) ?? "0") + 1;
        store.set(key, String(next));
        return Promise.resolve(next);
      },
    };
    // Two "instances" with their own backend object but the same Redis.
    const instanceA = new RedisCacheBackend(fake);
    const instanceB = new RedisCacheBackend(fake);
    await instanceA.set(`v${await instanceA.version()}:/menu`, "cached", 30);
    assert.equal(await instanceB.get(`v${await instanceB.version()}:/menu`), "cached");
    await instanceA.bump();
    assert.equal(await instanceB.get(`v${await instanceB.version()}:/menu`), null);
  });
});

void describe("load balancer readiness", { skip: skipDatabaseTests }, () => {
  const app = createApp();

  void it("goes red while the instance drains, so no new traffic is sent to it", async () => {
    await request(app).get("/api/v1/readiness").expect(200);
    setDraining(true);
    try {
      const response = await request(app).get("/api/v1/readiness").expect(503);
      assert.equal(errorCode(response.text), "SERVICE_DRAINING");
      // Requests already arriving are still served while draining.
      await request(app).get("/api/v1/health").expect(200);
    } finally {
      setDraining(false);
    }
  });
});

void describe("cached public menu stays correct", { skip: skipDatabaseTests }, () => {
  const app = createApp();
  after(async () => {
    setPublicCacheBackend(null);
    await closeDatabasePool();
  });

  void it("shows a kitchen's change on the very next request", async () => {
    setPublicCacheBackend(new MemoryCacheBackend());
    const vendor = await staffLogin(app, (await vendorEmailFor("mama-rose-kitchen")).email);
    const dish = await getDatabasePool().query<{ id: string; name: string; is_available: boolean }>(
      `select mi.id, mi.name, mi.is_available from menu_items mi join restaurants r on r.id = mi.restaurant_id
       where r.slug = 'mama-rose-kitchen' and mi.is_active order by mi.created_at limit 1`,
    );
    const { id, is_available: before } = dish.rows[0]!;

    const availability = async (): Promise<{ cache: string; available: boolean }> => {
      const response = await request(app).get("/api/v1/restaurants/mama-rose-kitchen").expect(200);
      const items = z
        .object({
          data: z.object({
            restaurant: z.object({ menuCategories: z.array(z.object({ items: z.array(z.object({ id: z.string(), isAvailable: z.boolean() })) })) }),
          }),
        })
        .parse(parseJson(response.text))
        .data.restaurant.menuCategories.flatMap((category) => category.items);
      return { cache: String(response.headers["x-cache"]), available: items.find((item) => item.id === id)!.isAvailable };
    };

    assert.equal((await availability()).cache, "MISS");
    assert.equal((await availability()).cache, "HIT");

    try {
      await request(app)
        .patch(`/api/v1/vendor/menu/items/${id}/availability`)
        .set("Authorization", `Bearer ${vendor.accessToken}`)
        .send({ isAvailable: !before })
        .expect(200);
      const after = await availability();
      assert.equal(after.cache, "MISS");
      assert.equal(after.available, !before);
    } finally {
      await request(app)
        .patch(`/api/v1/vendor/menu/items/${id}/availability`)
        .set("Authorization", `Bearer ${vendor.accessToken}`)
        .send({ isAvailable: before })
        .expect(200);
    }
  });
});
