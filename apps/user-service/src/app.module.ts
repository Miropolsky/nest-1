import {
  AllExceptionsFilter,
  AppLoggerModule,
  AuthGuard,
  JwtAuthModule,
} from '@app/common';
import { createKeyv } from '@keyv/redis';
import { CacheModule } from '@nestjs/cache-manager';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PinoLogger } from 'nestjs-pino';

import { BullModule } from '@nestjs/bullmq';
import { ScheduleModule } from '@nestjs/schedule';
import { AuthModule } from './auth/auth.module.js';
import { AvatarCleanupModule } from './avatar-cleanup/avatar-cleanup.module.js';
import { AvatarsModule } from './avatars/avatars.module.js';
import { validateEnv } from './config/env.schema.js';
import { configurations } from './config/index.js';
import { HealthModule } from './health/health.module.js';
import { S3Module } from './providers/s3/s3.module.js';
import { UsersModule } from './users/users.module.js';

@Module({
  imports: [
    AppLoggerModule,
    ConfigModule.forRoot({
      load: configurations,
      validate: validateEnv,
      isGlobal: true,
    }),
    JwtAuthModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow<string>('jwt.secret'),
      }),
    }),
    UsersModule,
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres' as const,
        host: config.getOrThrow<string>('database.host'),
        port: config.getOrThrow<number>('database.port'),
        username: config.getOrThrow<string>('database.user'),
        password: config.getOrThrow<string>('database.password'),
        database: config.getOrThrow<string>('database.name'),
        autoLoadEntities: true,
        synchronize: false,
      }),
    }),
    CacheModule.registerAsync({
      isGlobal: true,
      inject: [ConfigService, PinoLogger],
      useFactory: (config: ConfigService, logger: PinoLogger) => {
        logger.setContext('Redis');
        const store = createKeyv(config.getOrThrow<string>('redis.url'));
        store.on('error', (error: unknown) => {
          logger.error(
            { name: error instanceof Error ? error.name : 'UnknownError' },
            'Redis error',
          );
        });

        return {
          stores: [store],
          ttl: config.getOrThrow<number>('redis.ttl'),
        };
      },
    }),
    ScheduleModule.forRoot(),
    BullModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        connection: {
          url: config.getOrThrow<string>('redis.url'),
          maxRetriesPerRequest: null,
        },
      }),
    }),
    AuthModule,
    S3Module,
    AvatarsModule,
    AvatarCleanupModule,
    HealthModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: AuthGuard,
    },
    {
      provide: APP_FILTER,
      useClass: AllExceptionsFilter,
    },
  ],
})
export class AppModule {}
