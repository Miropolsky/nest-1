import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { OutboxMessageEntity } from './outbox-message.entity.js';
import { OutboxStatus } from './outbox-status.js';

export type EnqueueOutboxInput = {
  eventId: string;
  topic: string;
  payload: Record<string, unknown>;
};

@Injectable()
export class OutboxRepository {
  constructor(
    @InjectRepository(OutboxMessageEntity)
    private readonly repo: Repository<OutboxMessageEntity>,
  ) {}

  enqueue(
    input: EnqueueOutboxInput,
    manager: EntityManager = this.repo.manager,
  ): Promise<OutboxMessageEntity> {
    const row = manager.create(OutboxMessageEntity, {
      eventId: input.eventId,
      topic: input.topic,
      payload: input.payload,
      status: OutboxStatus.Pending,
      attempts: 0,
      availableAt: new Date(),
      lastError: null,
      publishedAt: null,
    });

    return manager.save(OutboxMessageEntity, row);
  }

  async claimPending(
    limit: number,
    leaseMs: number,
  ): Promise<OutboxMessageEntity[]> {
    return this.repo.manager.transaction(async (manager) => {
      const rows = await manager
        .createQueryBuilder(OutboxMessageEntity, 'outbox')
        .setLock('pessimistic_write')
        .setOnLocked('skip_locked')
        .where('outbox.status = :status', { status: OutboxStatus.Pending })
        .andWhere('outbox.availableAt <= NOW()')
        .orderBy('outbox.createdAt', 'ASC')
        .take(limit)
        .getMany();

      if (rows.length === 0) {
        return [];
      }

      const leaseUntil = new Date(Date.now() + leaseMs);
      for (const row of rows) {
        row.availableAt = leaseUntil;
        row.attempts += 1;
      }

      return manager.save(OutboxMessageEntity, rows);
    });
  }

  markPublished(id: string): Promise<unknown> {
    return this.repo.update(id, {
      status: OutboxStatus.Published,
      publishedAt: new Date(),
      lastError: null,
    });
  }

  markRetry(
    id: string,
    attempts: number,
    availableAt: Date,
    lastError: string,
  ): Promise<unknown> {
    return this.repo.update(id, {
      status: OutboxStatus.Pending,
      attempts,
      availableAt,
      lastError,
    });
  }

  markFailed(
    id: string,
    attempts: number,
    lastError: string,
  ): Promise<unknown> {
    return this.repo.update(id, {
      status: OutboxStatus.Failed,
      attempts,
      lastError,
    });
  }
}
