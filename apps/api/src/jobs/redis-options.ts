import type { RedisOptions } from 'bullmq';
import { readEnvironment } from '../config/environment';

export function redisOptions() {
  const url = new URL(readEnvironment().REDIS_URL);
  const db = url.pathname.slice(1);
  const dbNumber = Number(db || '0');
  if (!Number.isInteger(dbNumber) || dbNumber < 0) {
    throw new Error('REDIS_URL must contain a nonnegative database number');
  }
  return {
    host: url.hostname.replace(/^\[(.*)\]$/, '$1'),
    port: Number(url.port || 6379),
    username: url.username ? decodeURIComponent(url.username) : undefined,
    password: url.password ? decodeURIComponent(url.password) : undefined,
    db: dbNumber,
    tls: url.protocol === 'rediss:' ? {} : undefined,
    connectTimeout: 4000,
  } satisfies RedisOptions;
}
