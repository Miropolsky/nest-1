import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AddressInfo } from 'node:net';
import { App } from 'supertest/types';
import { NotificationServiceModule } from '../../../src/notification-service.module.js';
import { resetEnvCache } from '../../../src/config/env.schema.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const TC_ENV_PATH = join(__dirname, '..', '.tc-env.json');

function applyTestcontainersEnv() {
  const raw = readFileSync(TC_ENV_PATH, 'utf8');
  const env = JSON.parse(raw) as Record<string, string>;
  for (const [key, value] of Object.entries(env)) {
    process.env[key] = value;
  }
  resetEnvCache();
}

export type NotificationTestApp = {
  app: INestApplication<App>;
  baseUrl: string;
  internalApiKey: string;
};

export async function createTestApp(): Promise<NotificationTestApp> {
  applyTestcontainersEnv();

  const moduleFixture = await Test.createTestingModule({
    imports: [NotificationServiceModule],
  }).compile();

  const app = moduleFixture.createNestApplication();
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  await app.listen(0);
  const address = app.getHttpServer().address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${address.port}`;
  const internalApiKey = process.env.INTERNAL_API_KEY!;

  return { app, baseUrl, internalApiKey };
}
