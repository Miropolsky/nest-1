import { type TransferNotification } from '@app/common';
import { Injectable, NotFoundException } from '@nestjs/common';
import { PinoLogger } from 'nestjs-pino';
import { NotificationGateway } from './notification.gateway.js';
import { NOTIFICATION_NOT_FOUND_MESSAGE } from './notification.messages.js';
import { ProcessedEventStore } from './processed-event.store.js';
import { transferNotificationSchema } from './transfer-notification.payload.js';
import { TransferNotificationRepository } from './transfer-notification.repository.js';

export type TransferNotificationHistoryItem = {
  eventId: string;
  fromUserId: string;
  toUserId: string;
  amount: string;
  occurredAt: string;
};

export type TransferConsumeMeta = {
  topic: string;
  partition: number;
  offset: string;
};

@Injectable()
export class TransferNotificationService {
  constructor(
    private readonly notificationGateway: NotificationGateway,
    private readonly transferNotifications: TransferNotificationRepository,
    private readonly processedEvents: ProcessedEventStore,
    private readonly logger: PinoLogger,
  ) {
    this.logger.setContext(TransferNotificationService.name);
  }

  async handleIncoming(
    payload: unknown,
    meta: TransferConsumeMeta,
  ): Promise<void> {
    const parsed = transferNotificationSchema.safeParse(payload);
    if (!parsed.success) {
      this.logger.warn(
        {
          topic: meta.topic,
          partition: meta.partition,
          offset: meta.offset,
          issues: parsed.error.issues,
        },
        'Skipping invalid transfer notification payload',
      );
      return;
    }

    await this.handle(parsed.data);
  }

  async handle(payload: TransferNotification): Promise<void> {
    const { eventId } = payload;

    if (await this.processedEvents.isDone(eventId)) {
      this.logger.info({ eventId }, 'Skipping duplicate transfer event');
      return;
    }

    const lockOwner = await this.processedEvents.tryBegin(eventId);
    if (!lockOwner) {
      if (await this.processedEvents.isDone(eventId)) {
        return;
      }

      throw new Error(
        `Transfer event ${eventId} is locked by another consumer`,
      );
    }

    try {
      const saved = await this.transferNotifications.saveIdempotent(payload);
      this.logger.info(
        { eventId, created: saved.created },
        'Transfer notification persisted',
      );

      await this.emitOnce(payload.toUserId, payload);
      await this.emitOnce(payload.fromUserId, payload);

      await this.processedEvents.markDone(eventId, lockOwner);
    } catch (error) {
      await this.processedEvents.release(eventId, lockOwner);
      throw error;
    }
  }

  sendTest(
    userId: string,
    payload: TransferNotification,
  ): Promise<{ onlineSockets: number }> {
    return this.notificationGateway.sendNotification(userId, payload);
  }

  async getByEventId(
    eventId: string,
  ): Promise<TransferNotificationHistoryItem> {
    const document = await this.transferNotifications.findByEventId(eventId);
    if (!document) {
      throw new NotFoundException(NOTIFICATION_NOT_FOUND_MESSAGE);
    }

    return {
      eventId: document.eventId,
      fromUserId: document.fromUserId,
      toUserId: document.toUserId,
      amount: document.amount.toString(),
      occurredAt: document.occurredAt.toISOString(),
    };
  }

  private async emitOnce(
    userId: string,
    payload: TransferNotification,
  ): Promise<void> {
    if (await this.processedEvents.wasEmitted(payload.eventId, userId)) {
      this.logger.info(
        { eventId: payload.eventId, userId },
        'Skipping already emitted transfer notification',
      );
      return;
    }

    await this.notificationGateway.sendNotification(userId, payload);
    await this.processedEvents.markEmitted(payload.eventId, userId);
  }
}
