import type { TransferNotification } from '@app/common';
import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import {
  TransferNotificationDocument,
  TransferNotificationEntity,
} from './schemas/transfer-notification.schema.js';

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code: unknown }).code === 11000
  );
}

export type SaveTransferNotificationResult = {
  created: boolean;
  document: TransferNotificationDocument;
};

@Injectable()
export class TransferNotificationRepository {
  constructor(
    @InjectModel(TransferNotificationEntity.name)
    private readonly model: Model<TransferNotificationDocument>,
  ) {}

  async saveIdempotent(
    payload: TransferNotification,
  ): Promise<SaveTransferNotificationResult> {
    try {
      const document = await this.model.create({
        eventId: payload.eventId,
        fromUserId: payload.fromUserId,
        toUserId: payload.toUserId,
        amount: Types.Decimal128.fromString(payload.amount),
        occurredAt: new Date(payload.occurredAt),
      });
      return { created: true, document };
    } catch (error) {
      if (!isDuplicateKeyError(error)) {
        throw error;
      }

      const document = await this.model.findOne({ eventId: payload.eventId });
      if (!document) {
        throw error;
      }
      return { created: false, document };
    }
  }

  findByEventId(eventId: string): Promise<TransferNotificationDocument | null> {
    return this.model.findOne({ eventId }).exec();
  }
}
