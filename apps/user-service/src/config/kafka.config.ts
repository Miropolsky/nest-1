import { registerAs } from '@nestjs/config';
import { getEnv } from './env.schema.js';

export default registerAs('kafka', () => {
  const env = getEnv();
  return {
    brokers: env.KAFKA_BROKERS.split(',').map((broker) => broker.trim()),
  };
});
