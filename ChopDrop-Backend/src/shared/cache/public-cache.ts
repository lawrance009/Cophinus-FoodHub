/**
 * Short-lived cache for the public browsing API (restaurants, menus, dishes).
 *
 * These are the busiest, least personal requests, so each answer is kept for
 * CACHE_TTL_SECONDS and reused, in Redis when REDIS_URL is set (shared by all
 * instances) or in this instance's memory otherwise.
 *
 * Invalidation uses a version number instead of deleting keys: every cached
 * entry's key includes the current version, and any change that customers
 * should see at once (a menu edit, a kitchen opening, a dish switched off)
 * bumps the version, so the next request misses and reads fresh data.
 * Browsers also get Cache-Control and an ETag, so an unchanged answer costs
 * a 304 with no body.
 */
import type { RequestHandler } from "express";

import { config } from "../config/env";
import { logger } from "../logging/logger";
import { getRedis } from "../redis/redis";

const VERSION_KEY = "cophinus:cache:public:version";
const MAX_MEMORY_ENTRIES = 1_000;

export interface PublicCacheBackend {
  version(): Promise<string>;
  bump(): Promise<void>;
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ttlSeconds: number): Promise<void>;
}

export class MemoryCacheBackend implements PublicCacheBackend {
  private currentVersion = 1;
  private readonly entries = new Map<string, { value: string; expiresAt: number }>();

  version(): Promise<string> {
    return Promise.resolve(String(this.currentVersion));
  }

  bump(): Promise<void> {
    this.currentVersion += 1;
    this.entries.clear();
    return Promise.resolve();
  }

  get(key: string): Promise<string | null> {
    const entry = this.entries.get(key);
    if (!entry) return Promise.resolve(null);
    if (entry.expiresAt <= Date.now()) {
      this.entries.delete(key);
      return Promise.resolve(null);
    }
    return Promise.resolve(entry.value);
  }

  set(key: string, value: string, ttlSeconds: number): Promise<void> {
    if (this.entries.size >= MAX_MEMORY_ENTRIES) {
      // Oldest first: Map keeps insertion order.
      const oldest = this.entries.keys().next().value;
      if (oldest !== undefined) this.entries.delete(oldest);
    }
    this.entries.set(key, { value, expiresAt: Date.now() + ttlSeconds * 1000 });
    return Promise.resolve();
  }
}

/** The few Redis commands the cache needs; matches node-redis. */
export type RedisLike = {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, options: { EX: number }): Promise<unknown>;
  incr(key: string): Promise<number>;
};

export class RedisCacheBackend implements PublicCacheBackend {
  constructor(private readonly redis: RedisLike) {}

  async version(): Promise<string> {
    return (await this.redis.get(VERSION_KEY)) ?? "0";
  }

  async bump(): Promise<void> {
    await this.redis.incr(VERSION_KEY);
  }

  get(key: string): Promise<string | null> {
    return this.redis.get(key);
  }

  async set(key: string, value: string, ttlSeconds: number): Promise<void> {
    await this.redis.set(key, value, { EX: ttlSeconds });
  }
}

let backend: PublicCacheBackend | null = null;

export function getPublicCache(): PublicCacheBackend {
  if (!backend) {
    const redis = getRedis();
    backend = redis ? new RedisCacheBackend(redis) : new MemoryCacheBackend();
  }
  return backend;
}

/** For tests. */
export function setPublicCacheBackend(next: PublicCacheBackend | null): void {
  backend = next;
}

/**
 * Call after any change customers browse: menus, dishes, photos, kitchen
 * open/closed or approval. Never throws; a failed bump only means answers
 * up to CACHE_TTL_SECONDS old.
 */
export async function invalidatePublicCache(): Promise<void> {
  try {
    await getPublicCache().bump();
  } catch (error) {
    logger.warn({ error }, "Could not clear the public cache");
  }
}

/** Caches successful JSON GET answers. Any cache problem falls through to the database. */
export function cachePublicResponses(): RequestHandler {
  return async (request, response, next) => {
    const ttl = config.cacheTtlSeconds;
    if (request.method !== "GET" || ttl === 0) {
      next();
      return;
    }
    response.setHeader("Cache-Control", `public, max-age=${Math.min(ttl, 15)}, stale-while-revalidate=${ttl * 2}`);

    let key: string | null = null;
    try {
      const cache = getPublicCache();
      key = `cophinus:cache:public:v${await cache.version()}:${request.originalUrl}`;
      const hit = await cache.get(key);
      if (hit !== null) {
        response.setHeader("X-Cache", "HIT");
        response.status(200).json(JSON.parse(hit));
        return;
      }
    } catch (error) {
      logger.warn({ error }, "Public cache read failed");
      key = null;
    }

    response.setHeader("X-Cache", "MISS");
    if (key) {
      const cacheKey = key;
      const send = response.json.bind(response);
      response.json = (body: unknown) => {
        if (response.statusCode === 200) {
          void getPublicCache()
            .set(cacheKey, JSON.stringify(body), ttl)
            .catch((error: unknown) => logger.warn({ error }, "Public cache write failed"));
        }
        return send(body);
      };
    }
    next();
  };
}
