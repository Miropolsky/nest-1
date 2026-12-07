import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { InternalApiKeyGuard } from '../auth/internal-api-key.guard.js';
import { MetricsModule } from '../metrics/metrics.module.js';
import { NotificationController } from './notification.controller.js';
import { NotificationGateway } from './notification.gateway.js';
import { ProcessedEventStore } from './processed-event.store.js';
import {
  TransferNotificationEntity,
  TransferNotificationSchema,
} from './schemas/transfer-notification.schema.js';
import { TransferConsumer } from './transfer.consumer.js';
import { TransferNotificationRepository } from './transfer-notification.repository.js';
import { TransferNotificationService } from './transfer-notification.service.js';

@Module({
  imports: [
    MetricsModule,
    MongooseModule.forFeature([
      {
        name: TransferNotificationEntity.name,
        schema: TransferNotificationSchema,
      },
    ]),
  ],
  controllers: [NotificationController, TransferConsumer],
  providers: [
    NotificationGateway,
    InternalApiKeyGuard,
    ProcessedEventStore,
    TransferNotificationRepository,
    TransferNotificationService,
  ],
  exports: [NotificationGateway],
})
export class NotificationModule {}
