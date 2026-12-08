import { registerAs } from '@nestjs/config';
import { getEnv } from './env.schema.js';

export default registerAs('jwt', () => {
  const env = getEnv();
  return {
    secret: env.JWT_SECRET,
  };
});
