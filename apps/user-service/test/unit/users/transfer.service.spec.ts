import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { Cache } from 'cache-manager';
import type { PinoLogger } from 'nestjs-pino';
import type { EntityManager } from 'typeorm';
import type { OutboxPublisher } from '../../../src/outbox/outbox.publisher.js';
import type { OutboxRepository } from '../../../src/outbox/outbox.repository.js';
import type { PasswordHasher } from '../../../src/users/helpers/password-hasher.js';
import type { UsersRepository } from '../../../src/users/users.repository.js';
import { UsersService } from '../../../src/users/users.service.js';

type Ledger = Map<number, number>;
type Users = Map<number, { active: boolean }>;

function logger(): PinoLogger {
  return {
    setContext: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  } as unknown as PinoLogger;
}

function serviceWith(
  ledger: Ledger,
  users: Users = new Map(
    [...ledger.keys()].map((id) => [id, { active: true }]),
  ),
  failCredit = false,
  failCache = false,
) {
  const repository = {
    findOne: vi.fn().mockImplementation(async (id: number) => ({
      id,
      login: `user_${id}`,
      email: `user_${id}@example.com`,
      description: 'about',
      age: 20,
      balance: DecimalLike(ledger.get(id) ?? 0),
    })),
    lockActiveUser: vi.fn().mockImplementation(async (id: number) => {
      const user = users.get(id);
      return user?.active ? { id } : null;
    }),
    debitBalance: vi
      .fn()
      .mockImplementation(async (id: number, amount: string) => {
        const user = users.get(id);
        if (!user?.active) {
          return { affected: 0 };
        }

        const value = Number(amount);
        const current = ledger.get(id) ?? 0;
        if (current < value) {
          return { affected: 0 };
        }

        ledger.set(id, current - value);
        return { affected: 1 };
      }),
    creditBalance: vi
      .fn()
      .mockImplementation(async (id: number, amount: string) => {
        if (failCredit) {
          return { affected: 0 };
        }

        const user = users.get(id);
        if (!user?.active) {
          return { affected: 0 };
        }

        ledger.set(id, (ledger.get(id) ?? 0) + Number(amount));
        return { affected: 1 };
      }),
    runInTransaction: async (
      work: (manager: EntityManager) => Promise<void>,
    ) => {
      const snapshot = failCredit ? new Map(ledger) : null;
      const manager = {} as EntityManager;

      try {
        await work(manager);
      } catch (error) {
        if (snapshot) {
          ledger.clear();
          for (const [id, balance] of snapshot) {
            ledger.set(id, balance);
          }
        }
        throw error;
      }
    },
  };
  const cache = {
    get: vi.fn().mockResolvedValue(undefined),
    set: vi.fn().mockResolvedValue(undefined),
    del: vi.fn().mockImplementation(async () => {
      if (failCache) {
        throw new Error('Redis unavailable');
      }
      return true;
    }),
    mdel: vi.fn().mockResolvedValue(true),
    stores: [{ iterator: async function* () {} }],
  };

  const outboxRepository = {
    enqueue: vi.fn().mockResolvedValue({ id: 'outbox-1' }),
  };

  const outboxPublisher = {
    kick: vi.fn(),
  };

  const passwordHasher = {
    hash: vi.fn(async (plain: string) => `hashed:${plain}`),
    compare: vi.fn(async () => true),
  };

  return {
    service: new UsersService(
      repository as unknown as UsersRepository,
      logger(),
      cache as unknown as Cache,
      outboxRepository as unknown as OutboxRepository,
      outboxPublisher as unknown as OutboxPublisher,
      passwordHasher as unknown as PasswordHasher,
    ),
    outboxRepository,
    outboxPublisher,
  };
}

function DecimalLike(value: number): string {
  return value.toFixed(2);
}

describe('UsersService transfer', () => {
  it('отклоняет нулевую, отрицательную и слишком дробную сумму', async () => {
    const { service } = serviceWith(
      new Map([
        [1, 10],
        [2, 0],
      ]),
    );

    await expect(
      service.transfer({ amount: '0.00', recipientId: 2 }, 1),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      service.transfer({ amount: '-1.00', recipientId: 2 }, 1),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      service.transfer({ amount: '1.234', recipientId: 2 }, 1),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('откатывает списание, если зачисление никого не обновило', async () => {
    const ledger = new Map<number, number>([
      [1, 20],
      [2, 0],
    ]);
    const { service, outboxRepository } = serviceWith(ledger, undefined, true);

    await expect(
      service.transfer({ amount: '10.50', recipientId: 2 }, 1),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(ledger.get(1)).toBe(20);
    expect(ledger.get(2)).toBe(0);
    expect(outboxRepository.enqueue).not.toHaveBeenCalled();
  });

  it('возвращает 404, если получатель soft-deleted', async () => {
    const ledger = new Map<number, number>([
      [1, 20],
      [2, 0],
    ]);
    const users = new Map([
      [1, { active: true }],
      [2, { active: false }],
    ]);
    const { service, outboxRepository } = serviceWith(ledger, users);

    await expect(
      service.transfer({ amount: '10.00', recipientId: 2 }, 1),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(ledger.get(1)).toBe(20);
    expect(ledger.get(2)).toBe(0);
    expect(outboxRepository.enqueue).not.toHaveBeenCalled();
  });

  it('возвращает 404, если получатель не существует', async () => {
    const ledger = new Map<number, number>([[1, 20]]);
    const users = new Map([[1, { active: true }]]);
    const { service, outboxRepository } = serviceWith(ledger, users);

    await expect(
      service.transfer({ amount: '10.00', recipientId: 999 }, 1),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(ledger.get(1)).toBe(20);
    expect(outboxRepository.enqueue).not.toHaveBeenCalled();
  });

  it('пишет событие в outbox в той же транзакции и пинает publisher', async () => {
    const ledger = new Map<number, number>([
      [1, 20],
      [2, 0],
    ]);
    const { service, outboxRepository, outboxPublisher } = serviceWith(ledger);

    const result = await service.transfer(
      { amount: '10.00', recipientId: 2 },
      1,
    );

    expect(result.balance).toBe('10.00');
    expect(ledger.get(1)).toBe(10);
    expect(ledger.get(2)).toBe(10);
    expect(outboxRepository.enqueue).toHaveBeenCalledTimes(1);
    expect(outboxRepository.enqueue).toHaveBeenCalledWith(
      expect.objectContaining({
        topic: 'transfers',
        payload: expect.objectContaining({
          fromUserId: '1',
          toUserId: '2',
          amount: '10.00',
        }),
      }),
      expect.anything(),
    );
    expect(outboxPublisher.kick).toHaveBeenCalledTimes(1);
  });

  it('возвращает результат перевода, даже если инвалидация кэша упала', async () => {
    const ledger = new Map<number, number>([
      [1, 20],
      [2, 0],
    ]);
    const { service } = serviceWith(ledger, undefined, false, true);

    const result = await service.transfer(
      { amount: '10.00', recipientId: 2 },
      1,
    );

    expect(result.balance).toBe('10.00');
    expect(ledger.get(1)).toBe(10);
    expect(ledger.get(2)).toBe(10);
  });
});
