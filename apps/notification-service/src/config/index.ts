import appConfig from './app.config.js';
import jwtConfig from './jwt.config.js';
import kafkaConfig from './kafka.config.js';
import mongoConfig from './mongo.config.js';
import redisConfig from './redis.config.js';

export const configurations = [
  appConfig,
  jwtConfig,
  kafkaConfig,
  redisConfig,
  mongoConfig,
];
