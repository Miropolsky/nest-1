import { registerAs } from '@nestjs/config';
import { getEnv } from './env.schema.js';

export default registerAs('redis', () => {
  const env = getEnv();
  return {
    url: env.REDIS_URL,
    processedEventTtlMs: env.PROCESSED_EVENT_TTL_MS,
    processedEventLockMs: env.PROCESSED_EVENT_LOCK_MS,
  };
});
