import { registerAs } from '@nestjs/config';
import { getEnv } from './env.schema.js';

export default registerAs('mongo', () => {
  const env = getEnv();
  return {
    uri: env.MONGO_URI,
  };
});
