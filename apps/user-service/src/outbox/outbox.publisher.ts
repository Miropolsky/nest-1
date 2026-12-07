import {
  Inject,
  Injectable,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ClientKafka } from '@nestjs/microservices';
import { ClsService } from 'nestjs-cls';
import { PinoLogger } from 'nestjs-pino';
import { randomUUID } from 'node:crypto';
import { firstValueFrom } from 'rxjs';
import { runWithRequestId } from '../common/cls/run-with-request-id.js';
import { KAFKA_CLIENT } from '../users/kafka.constants.js';
import { OutboxMessageEntity } from './outbox-message.entity.js';
import { OutboxRepository } from './outbox.repository.js';

@Injectable()
export class OutboxPublisher implements OnModuleInit, OnModuleDestroy {
  private timer: ReturnType<typeof setInterval> | undefined;
  private tickInFlight = false;

  constructor(
    private readonly outboxRepository: OutboxRepository,
    private readonly config: ConfigService,
    private readonly cls: ClsService,
    private readonly logger: PinoLogger,
    @Inject(KAFKA_CLIENT) private readonly kafkaClient: ClientKafka,
  ) {
    this.logger.setContext(OutboxPublisher.name);
  }

  async onModuleInit(): Promise<void> {
    await this.kafkaClient.connect();

    const pollIntervalMs = this.config.getOrThrow<number>(
      'outbox.pollIntervalMs',
    );
    this.timer = setInterval(() => {
      void this.safeTick();
    }, pollIntervalMs);

    this.logger.info({ pollIntervalMs }, 'Outbox publisher started');
  }

  async onModuleDestroy(): Promise<void> {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = undefined;
    }

    const deadline = Date.now() + 10_000;
    while (this.tickInFlight && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 50));
    }

    await this.kafkaClient.close();
  }

  kick(): void {
    void this.safeTick();
  }

  private async safeTick(): Promise<void> {
    if (this.tickInFlight) {
      return;
    }

    this.tickInFlight = true;
    try {
      await runWithRequestId(this.cls, randomUUID(), () => this.publishBatch());
    } catch (error) {
      this.logger.error(
        { name: error instanceof Error ? error.name : 'UnknownError' },
        'Outbox publish tick failed',
      );
    } finally {
      this.tickInFlight = false;
    }
  }

  private async publishBatch(): Promise<void> {
    const batchSize = this.config.getOrThrow<number>('outbox.batchSize');
    const leaseMs = this.config.getOrThrow<number>('outbox.leaseMs');
    const maxAttempts = this.config.getOrThrow<number>('outbox.maxAttempts');

    const messages = await this.outboxRepository.claimPending(
      batchSize,
      leaseMs,
    );
    if (messages.length === 0) {
      return;
    }

    for (const message of messages) {
      await this.publishOne(message, maxAttempts);
    }
  }

  private async publishOne(
    message: OutboxMessageEntity,
    maxAttempts: number,
  ): Promise<void> {
    try {
      await firstValueFrom(
        this.kafkaClient.emit(message.topic, message.payload),
      );
      await this.outboxRepository.markPublished(message.id);
      this.logger.info(
        {
          outboxId: message.id,
          eventId: message.eventId,
          topic: message.topic,
          attempts: message.attempts,
        },
        'Outbox message published',
      );
    } catch (error) {
      const lastError =
        error instanceof Error ? error.message : 'Unknown publish error';

      if (message.attempts >= maxAttempts) {
        await this.outboxRepository.markFailed(
          message.id,
          message.attempts,
          lastError,
        );
        this.logger.error(
          {
            outboxId: message.id,
            eventId: message.eventId,
            topic: message.topic,
            attempts: message.attempts,
            name: error instanceof Error ? error.name : 'UnknownError',
          },
          'Outbox message moved to failed after max attempts',
        );
        return;
      }

      const delayMs = this.retryDelayMs(message.attempts);
      await this.outboxRepository.markRetry(
        message.id,
        message.attempts,
        new Date(Date.now() + delayMs),
        lastError,
      );
      this.logger.warn(
        {
          outboxId: message.id,
          eventId: message.eventId,
          topic: message.topic,
          attempts: message.attempts,
          retryInMs: delayMs,
          name: error instanceof Error ? error.name : 'UnknownError',
        },
        'Outbox publish failed; scheduled retry',
      );
    }
  }

  private retryDelayMs(attempts: number): number {
    const capped = Math.min(attempts, 6);
    return Math.min(60_000, 1_000 * 2 ** (capped - 1));
  }
}
