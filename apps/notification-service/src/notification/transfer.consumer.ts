import { TRANSFER_TOPIC } from '@app/common';
import { Controller } from '@nestjs/common';
import {
  Ctx,
  EventPattern,
  KafkaContext,
  Payload,
} from '@nestjs/microservices';
import { TransferNotificationService } from './transfer-notification.service.js';

@Controller()
export class TransferConsumer {
  constructor(
    private readonly transferNotificationService: TransferNotificationService,
  ) {}

  @EventPattern(TRANSFER_TOPIC)
  async handleTransfer(
    @Payload() payload: unknown,
    @Ctx() rawContext: unknown,
  ) {
    const context = rawContext as KafkaContext;

    await this.transferNotificationService.handleIncoming(payload, {
      topic: context.getTopic(),
      partition: context.getPartition(),
      offset: context.getMessage().offset,
    });

    await this.commit(context);
  }

  private async commit(context: KafkaContext): Promise<void> {
    const { offset } = context.getMessage();
    const partition = context.getPartition();
    const topic = context.getTopic();
    const consumer = context.getConsumer();

    await consumer.commitOffsets([
      { topic, partition, offset: (BigInt(offset) + 1n).toString() },
    ]);
  }
}
