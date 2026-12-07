import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { TypeOrmModule } from '@nestjs/typeorm';
import { KAFKA_CLIENT } from '../users/kafka.constants.js';
import { OutboxMessageEntity } from './outbox-message.entity.js';
import { OutboxPublisher } from './outbox.publisher.js';
import { OutboxRepository } from './outbox.repository.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([OutboxMessageEntity]),
    ClientsModule.registerAsync([
      {
        name: KAFKA_CLIENT,
        imports: [ConfigModule],
        inject: [ConfigService],
        useFactory: (config: ConfigService) => ({
          transport: Transport.KAFKA,
          options: {
            client: {
              clientId: 'user-service',
              brokers: config.getOrThrow<string[]>('kafka.brokers'),
            },
            producerOnlyMode: true,
          },
        }),
      },
    ]),
  ],
  providers: [OutboxRepository, OutboxPublisher],
  exports: [OutboxRepository, OutboxPublisher],
})
export class OutboxModule {}
