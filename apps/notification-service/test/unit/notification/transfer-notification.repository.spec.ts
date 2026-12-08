import type { TransferNotification } from '@app/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Types } from 'mongoose';
import { TransferNotificationRepository } from '../../../src/notification/transfer-notification.repository.js';

const payload: TransferNotification = {
  eventId: 'evt-1',
  fromUserId: '1',
  toUserId: '2',
  amount: '10.50',
  occurredAt: '2026-01-01T00:00:00.000Z',
};

describe('TransferNotificationRepository.saveIdempotent', () => {
  const create = vi.fn();
  const findOne = vi.fn();
  let repository: TransferNotificationRepository;

  beforeEach(() => {
    create.mockReset();
    findOne.mockReset();
    repository = new TransferNotificationRepository({
      create,
      findOne,
    } as never);
  });

  it('создаёт документ при первом событии', async () => {
    const document = {
      eventId: payload.eventId,
      amount: Types.Decimal128.fromString(payload.amount),
    };
    create.mockResolvedValue(document);

    const result = await repository.saveIdempotent(payload);

    expect(result.created).toBe(true);
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        eventId: 'evt-1',
        fromUserId: '1',
        toUserId: '2',
        amount: Types.Decimal128.fromString('10.50'),
      }),
    );
  });

  it('при duplicate key не создаёт второй документ', async () => {
    const duplicate = Object.assign(new Error('E11000 duplicate key'), {
      code: 11000,
    });
    const existing = {
      eventId: payload.eventId,
      amount: Types.Decimal128.fromString(payload.amount),
    };
    create.mockRejectedValue(duplicate);
    findOne.mockResolvedValue(existing);

    const result = await repository.saveIdempotent(payload);

    expect(result.created).toBe(false);
    expect(result.document).toBe(existing);
    expect(findOne).toHaveBeenCalledWith({ eventId: 'evt-1' });
  });
});
