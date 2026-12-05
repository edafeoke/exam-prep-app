import { createHash } from 'node:crypto';
import {
  HttpException,
  HttpStatus,
  Injectable,
  ServiceUnavailableException,
  type OnModuleDestroy,
} from '@nestjs/common';
import Redis from 'ioredis';
import { redisOptions } from '../jobs/redis-options';

const countAttempts = `
  local count = redis.call('INCR', KEYS[1])
  if count == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end
  return count
`;

const consumeCode = `
  local value = redis.call('GET', KEYS[1])
  if not value then return nil end
  local challenge = cjson.decode(value)
  if challenge.digest == ARGV[1] then
    redis.call('DEL', KEYS[1])
    return challenge.phone
  end
  challenge.remaining = challenge.remaining - 1
  if challenge.remaining == 0 then
    redis.call('DEL', KEYS[1])
  else
    redis.call('SET', KEYS[1], cjson.encode(challenge), 'KEEPTTL')
  end
  return nil
`;

@Injectable()
export class StudentAuthAttempts implements OnModuleDestroy {
  private readonly redis = new Redis({
    ...redisOptions(),
    lazyConnect: true,
    maxRetriesPerRequest: 1,
    commandTimeout: 3500,
  });

  onModuleDestroy() {
    this.redis.disconnect();
  }

  async limit(
    action: string,
    identity: string,
    maximum: number,
    seconds: number,
  ) {
    const key = createHash('sha256').update(identity).digest('hex');
    const count = await this.run(() =>
      this.redis.eval(
        countAttempts,
        1,
        `exam-prep:local-auth:rate:${action}:${key}`,
        seconds,
      ),
    );
    if (typeof count === 'number' && count > maximum) {
      throw new HttpException(
        'Too many attempts. Try again in a few minutes.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  async storeCode(id: string, phone: string, digest: string) {
    await this.run(() =>
      this.redis.set(
        this.key(id),
        JSON.stringify({ phone, digest, remaining: 5 }),
        'EX',
        300,
      ),
    );
  }

  async verifyCode(id: string, digest: string) {
    const phone = await this.run(() =>
      this.redis.eval(consumeCode, 1, this.key(id), digest),
    );
    return typeof phone === 'string' ? phone : null;
  }

  private key(id: string) {
    return `exam-prep:local-auth:phone:${id}`;
  }

  private async run<T>(action: () => Promise<T>) {
    try {
      return await action();
    } catch {
      throw new ServiceUnavailableException(
        'Sign-in is temporarily unavailable. Try again shortly.',
      );
    }
  }
}
