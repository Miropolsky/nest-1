import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Redis } from 'ioredis';

const DONE_PREFIX = 'notification:transfer:done:';
const LOCK_PREFIX = 'notification:transfer:lock:';
const EMITTED_PREFIX = 'notification:transfer:emitted:';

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

  async tryBegin(eventId: string): Promise<boolean> {
    if (await this.isDone(eventId)) {
      return false;
    }

    const lockTtlSec = this.ttlSeconds('redis.processedEventLockMs');
    const acquired = await this.redis.set(
      this.lockKey(eventId),
      '1',
      'EX',
      lockTtlSec,
      'NX',
    );

    return acquired === 'OK';
  }

  async markDone(eventId: string): Promise<void> {
    const doneTtlSec = this.ttlSeconds('redis.processedEventTtlMs');
    const pipeline = this.redis.pipeline();
    pipeline.set(this.doneKey(eventId), '1', 'EX', doneTtlSec);
    pipeline.del(this.lockKey(eventId));
    await pipeline.exec();
  }

  async release(eventId: string): Promise<void> {
    await this.redis.del(this.lockKey(eventId));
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
