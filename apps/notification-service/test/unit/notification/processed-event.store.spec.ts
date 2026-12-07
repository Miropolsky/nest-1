import type { ConfigService } from '@nestjs/config';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const redisState = {
  store: new Map<string, { value: string; expiresAt?: number }>(),
};

vi.mock('ioredis', () => {
  class RedisMock {
    async exists(key: string) {
      const row = redisState.store.get(key);
      if (!row) return 0;
      if (row.expiresAt && row.expiresAt <= Date.now()) {
        redisState.store.delete(key);
        return 0;
      }
      return 1;
    }

    async set(
      key: string,
      value: string,
      ex?: string,
      ttl?: number,
      nx?: string,
    ) {
      if (ex === 'EX' && nx === 'NX') {
        if ((await this.exists(key)) === 1) {
          return null;
        }
        redisState.store.set(key, {
          value,
          expiresAt: Date.now() + ttl! * 1000,
        });
        return 'OK';
      }

      if (ex === 'EX') {
        redisState.store.set(key, {
          value,
          expiresAt: Date.now() + ttl! * 1000,
        });
        return 'OK';
      }

      redisState.store.set(key, { value });
      return 'OK';
    }

    async del(key: string) {
      redisState.store.delete(key);
      return 1;
    }

    pipeline() {
      const ops: Array<() => Promise<unknown>> = [];
      return {
        set: (...args: Parameters<RedisMock['set']>) => {
          ops.push(() => this.set(...args));
          return this;
        },
        del: (key: string) => {
          ops.push(() => this.del(key));
          return this;
        },
        exec: async () => {
          const results = [];
          for (const op of ops) {
            results.push([null, await op()]);
          }
          return results;
        },
      };
    }

    async quit() {
      return 'OK';
    }
  }

  return { Redis: RedisMock };
});

describe('ProcessedEventStore (Redis)', () => {
  beforeEach(() => {
    redisState.store.clear();
  });

  async function createStore() {
    const { ProcessedEventStore } =
      await import('../../../src/notification/processed-event.store.js');
    const config = {
      getOrThrow: (key: string) => {
        if (key === 'redis.url') return 'redis://localhost:6379';
        if (key === 'redis.processedEventTtlMs') return 86_400_000;
        if (key === 'redis.processedEventLockMs') return 120_000;
        throw new Error(`unknown key ${key}`);
      },
    } as unknown as ConfigService;

    return new ProcessedEventStore(config);
  }

  it('не даёт второму begin, пока держится lock', async () => {
    const store = await createStore();
    expect(await store.tryBegin('e1')).toBe(true);
    expect(await store.tryBegin('e1')).toBe(false);
  });

  it('после markDone повтор считается дублем', async () => {
    const store = await createStore();
    expect(await store.tryBegin('e2')).toBe(true);
    await store.markDone('e2');
    expect(await store.isDone('e2')).toBe(true);
    expect(await store.tryBegin('e2')).toBe(false);
  });

  it('release снимает lock и позволяет начать снова', async () => {
    const store = await createStore();
    expect(await store.tryBegin('e3')).toBe(true);
    await store.release('e3');
    expect(await store.tryBegin('e3')).toBe(true);
  });

  it('запоминает emit на пользователя для идемпотентной доставки', async () => {
    const store = await createStore();
    expect(await store.wasEmitted('e4', '1')).toBe(false);
    await store.markEmitted('e4', '1');
    expect(await store.wasEmitted('e4', '1')).toBe(true);
    expect(await store.wasEmitted('e4', '2')).toBe(false);
  });
});
