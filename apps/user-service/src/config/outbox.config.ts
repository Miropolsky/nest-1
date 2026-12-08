import { registerAs } from '@nestjs/config';
import { getEnv } from './env.schema.js';

export default registerAs('outbox', () => {
  const env = getEnv();
  return {
    pollIntervalMs: env.OUTBOX_POLL_INTERVAL_MS,
    batchSize: env.OUTBOX_BATCH_SIZE,
    leaseMs: env.OUTBOX_LEASE_MS,
    maxAttempts: env.OUTBOX_MAX_ATTEMPTS,
  };
});
