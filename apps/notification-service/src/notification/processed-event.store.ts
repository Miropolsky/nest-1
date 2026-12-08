import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Redis } from 'ioredis';
import { randomUUID } from 'node:crypto';

const DONE_PREFIX = 'notification:transfer:done:';
const LOCK_PREFIX = 'notification:transfer:lock:';
const EMITTED_PREFIX = 'notification:transfer:emitted:';

const RELEASE_LOCK_LUA = `
if redis.call("get", KEYS[1]) == ARGV[1] then
  return redis.call("del", KEYS[1])
end
return 0
`;

@Injectable()
export class ProcessedEventStore implements OnModuleDestroy {
  private readonly redis: Redis;

  constructor(private readonly config: ConfigService) {
    this.redis = new Redis(this.config.getOrThrow<string>('redis.url'), {
      maxRetriesPerRequest: 3,
      enableReadyCheck: true,
      lazyConnect: false,
    });
  }

  async onModuleDestroy(): Promise<void> {
    await this.redis.quit();
  }

  async isDone(eventId: string): Promise<boolean> {
    return (await this.redis.exists(this.doneKey(eventId))) === 1;
  }

  async tryBegin(eventId: string): Promise<string | null> {
    if (await this.isDone(eventId)) {
      return null;
    }

    const owner = randomUUID();
    const lockTtlSec = this.ttlSeconds('redis.processedEventLockMs');
    const acquired = await this.redis.set(
      this.lockKey(eventId),
      owner,
      'EX',
      lockTtlSec,
      'NX',
    );

    return acquired === 'OK' ? owner : null;
  }

  async markDone(eventId: string, owner: string): Promise<void> {
    const doneTtlSec = this.ttlSeconds('redis.processedEventTtlMs');
    const pipeline = this.redis.pipeline();
    pipeline.set(this.doneKey(eventId), '1', 'EX', doneTtlSec);
    pipeline.eval(RELEASE_LOCK_LUA, 1, this.lockKey(eventId), owner);
    await pipeline.exec();
  }

  async release(eventId: string, owner: string): Promise<void> {
    await this.redis.eval(RELEASE_LOCK_LUA, 1, this.lockKey(eventId), owner);
  }

  async wasEmitted(eventId: string, userId: string): Promise<boolean> {
    return (await this.redis.exists(this.emittedKey(eventId, userId))) === 1;
  }

  async markEmitted(eventId: string, userId: string): Promise<void> {
    const doneTtlSec = this.ttlSeconds('redis.processedEventTtlMs');
    await this.redis.set(
      this.emittedKey(eventId, userId),
      '1',
      'EX',
      doneTtlSec,
    );
  }

  private doneKey(eventId: string): string {
    return `${DONE_PREFIX}${eventId}`;
  }

  private lockKey(eventId: string): string {
    return `${LOCK_PREFIX}${eventId}`;
  }

  private emittedKey(eventId: string, userId: string): string {
    return `${EMITTED_PREFIX}${eventId}:${userId}`;
  }

  private ttlSeconds(configKey: string): number {
    const ms = this.config.getOrThrow<number>(configKey);
    return Math.max(1, Math.ceil(ms / 1000));
  }
}
