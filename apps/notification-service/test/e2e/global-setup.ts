import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { GenericContainer, type StartedTestContainer } from 'testcontainers';

const __dirname = dirname(fileURLToPath(import.meta.url));
export const TC_ENV_PATH = join(__dirname, '.tc-env.json');

let mongo: StartedTestContainer | undefined;
let redis: StartedTestContainer | undefined;

export async function setup() {
  mongo = await new GenericContainer('mongo:7').withExposedPorts(27017).start();

  redis = await new GenericContainer('redis:7-alpine')
    .withExposedPorts(6379)
    .start();

  const mongoHost = mongo.getHost();
  const mongoPort = mongo.getMappedPort(27017);
  const redisHost = redis.getHost();
  const redisPort = redis.getMappedPort(6379);

  const env = {
    NOTIFICATION_PORT: '3101',
    JWT_SECRET: 'e2e-notification-access-secret',
    INTERNAL_API_KEY: 'e2e-internal-api-key',
    KAFKA_BROKERS: 'localhost:9092',
    REDIS_URL: `redis://${redisHost}:${redisPort}`,
    MONGO_URI: `mongodb://${mongoHost}:${mongoPort}/notifications`,
    PROCESSED_EVENT_TTL_MS: '86400000',
    PROCESSED_EVENT_LOCK_MS: '120000',
  };

  writeFileSync(TC_ENV_PATH, JSON.stringify(env, null, 2));
}

export async function teardown() {
  await Promise.allSettled([mongo?.stop(), redis?.stop()]);
}
