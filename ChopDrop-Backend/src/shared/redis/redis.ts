/**
 * The shared Redis connection, used when REDIS_URL is set.
 *
 * With several API instances behind a load balancer, anything that must be
 * counted or remembered across instances (rate limits, the public cache)
 * lives in Redis. Without REDIS_URL each instance keeps its own memory
 * copy, which is fine for one instance and for development.
 */
import { createClient } from "redis";

import { config } from "../config/env";
import { logger } from "../logging/logger";

export type RedisConnection = ReturnType<typeof createClient>;

let client: RedisConnection | null = null;

export function getRedis(): RedisConnection | null {
  if (!config.redisUrl) return null;
  if (!client) {
    client = createClient({
      url: config.redisUrl,
      socket: { reconnectStrategy: (retries) => Math.min(retries * 200, 5_000) },
    });
    client.on("error", (error: unknown) => logger.warn({ error }, "Redis connection problem"));
  }
  return client;
}

export async function connectRedis(): Promise<void> {
  const redis = getRedis();
  if (redis && !redis.isOpen) {
    await redis.connect();
    logger.info("Redis connected");
  }
}

export async function closeRedis(): Promise<void> {
  if (client?.isOpen) {
    await client.quit();
  }
  client = null;
}

export async function checkRedisReadiness(): Promise<{ configured: boolean; ok: boolean; message?: string }> {
  const redis = getRedis();
  if (!redis) return { configured: false, ok: true };
  try {
    if (!redis.isReady) return { configured: true, ok: false, message: "Redis is not connected." };
    await redis.ping();
    return { configured: true, ok: true };
  } catch {
    return { configured: true, ok: false, message: "Redis did not answer." };
  }
}
