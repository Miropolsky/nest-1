import { Injectable } from '@nestjs/common';
import { HealthIndicatorService } from '@nestjs/terminus';
import { Kafka } from 'kafkajs';

@Injectable()
export class KafkaHealthIndicator {
  constructor(
    private readonly healthIndicatorService: HealthIndicatorService,
  ) {}

  pingCheck(key: string, brokers: string[]) {
    return this.healthIndicatorService.check(key).attempt(async () => {
      const kafka = new Kafka({
        clientId: `${key}-health`,
        brokers,
        connectionTimeout: 3_000,
        requestTimeout: 3_000,
      });
      const admin = kafka.admin();

      try {
        await admin.connect();
        await admin.describeCluster();
      } finally {
        try {
          await admin.disconnect();
        } catch {}
      }
    });
  }
}
