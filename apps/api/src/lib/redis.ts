import { Redis } from '@upstash/redis';

/**
 * Upstash Redis over HTTP (REST), for code that runs where a long-lived TCP
 * connection is unsuitable, such as serverless functions. It reads
 * UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN.
 *
 * BullMQ, the sign-in rate limiter and the phone-code store keep using ioredis
 * over TCP through REDIS_URL. Point REDIS_URL at the same Upstash database's
 * rediss:// address so both clients share one database.
 */
let client: Redis | undefined;

export function upstashRedis(): Redis {
  client ??= Redis.fromEnv();
  return client;
}
