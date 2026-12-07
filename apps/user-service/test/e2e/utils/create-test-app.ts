import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { of } from 'rxjs';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from '../../../src/app.module.js';
import { resetEnvCache } from '../../../src/config/env.schema.js';
import { AddActiveUserIndexes1793655840321 } from '../../../src/database/migrations/1793655840321-AddActiveUserIndexes.js';
import { AddAvatarToUser1793567513444 } from '../../../src/database/migrations/1793567513444-AddAvatarToUser.js';
import { AddBalanceToUser1793714095819 } from '../../../src/database/migrations/1793714095819-AddBalanceToUser.js';
import { AddRefreshTokenHashToUser1793569914635 } from '../../../src/database/migrations/1793569914635-AddRefreshTokenHashToUser.js';
import { AlterOutboxLastErrorToText1794241001000 } from '../../../src/database/migrations/1794241001000-AlterOutboxLastErrorToText.js';
import { CreateAvatarEntity1793652931832 } from '../../../src/database/migrations/1793652931832-CreateAvatarEntity.js';
import { CreateOutboxMessage1794241000000 } from '../../../src/database/migrations/1794241000000-CreateOutboxMessage.js';
import { CreateUserEntity1793567513400 } from '../../../src/database/migrations/1793567513400-CreateUserEntity.js';
import { PartialUniqueIndexesOnUser1796681200000 } from '../../../src/database/migrations/1796681200000-PartialUniqueIndexesOnUser.js';
import { UseTimestamptzForEventDates1794240000000 } from '../../../src/database/migrations/1794240000000-UseTimestamptzForEventDates.js';
import { UserColumnLengthsAndLowerEmailUnique1796681400000 } from '../../../src/database/migrations/1796681400000-UserColumnLengthsAndLowerEmailUnique.js';
import { AvatarCleanupScheduler } from '../../../src/avatar-cleanup/avatar-cleanup.scheduler.js';
import { OutboxPublisher } from '../../../src/outbox/outbox.publisher.js';
import { KAFKA_CLIENT } from '../../../src/users/kafka.constants.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const TC_ENV_PATH = join(__dirname, '..', '.tc-env.json');

const migrations = [
  CreateUserEntity1793567513400,
  AddAvatarToUser1793567513444,
  AddRefreshTokenHashToUser1793569914635,
  CreateAvatarEntity1793652931832,
  AddActiveUserIndexes1793655840321,
  AddBalanceToUser1793714095819,
  UseTimestamptzForEventDates1794240000000,
  CreateOutboxMessage1794241000000,
  AlterOutboxLastErrorToText1794241001000,
  PartialUniqueIndexesOnUser1796681200000,
  UserColumnLengthsAndLowerEmailUnique1796681400000,
];

function applyTestcontainersEnv() {
  const raw = readFileSync(TC_ENV_PATH, 'utf8');
  const env = JSON.parse(raw) as Record<string, string>;
  for (const [key, value] of Object.entries(env)) {
    process.env[key] = value;
  }
  resetEnvCache();
}

async function runMigrations() {
  const dataSource = new DataSource({
    type: 'postgres',
    host: process.env.DATABASE_HOST,
    port: Number(process.env.DATABASE_PORT ?? 5432),
    username: process.env.DATABASE_USER,
    password: process.env.DATABASE_PASSWORD,
    database: process.env.DATABASE_NAME,
    migrations,
  });

  await dataSource.initialize();
  await dataSource.runMigrations();
  await dataSource.destroy();
}

export async function createTestApp(): Promise<INestApplication<App>> {
  applyTestcontainersEnv();
  await runMigrations();

  const moduleFixture = await Test.createTestingModule({
    imports: [AppModule],
  })
    .overrideProvider(OutboxPublisher)
    .useValue({
      onModuleInit: async () => undefined,
      onModuleDestroy: async () => undefined,
      kick: () => undefined,
    })
    .overrideProvider(KAFKA_CLIENT)
    .useValue({
      connect: async () => undefined,
      close: async () => undefined,
      emit: () => of(undefined),
    })
    // CronJob/setTimeout in node-cron can emit TimeoutNegativeWarning under Node 24+;
    // e2e does not need the nightly avatar cleanup schedule.
    .overrideProvider(AvatarCleanupScheduler)
    .useValue({
      onModuleInit: () => undefined,
      onModuleDestroy: async () => undefined,
    })
    .compile();

  const app = moduleFixture.createNestApplication();
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: {
        enableImplicitConversion: true,
        exposeDefaultValues: true,
      },
    }),
  );
  await app.init();
  return app;
}
