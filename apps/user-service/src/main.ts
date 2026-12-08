import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { CLS_ID, ClsService } from 'nestjs-cls';
import { Logger } from 'nestjs-pino';
import { randomUUID } from 'node:crypto';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  app.enableShutdownHooks();
  const logger = app.get(Logger);
  app.useLogger(logger);

  const swagger = new DocumentBuilder()
    .setTitle('Users API')
    .setDescription('REST API для работы с пользователями')
    .setVersion('1.0')
    .addTag('auth')
    .addTag('users')
    .addTag('profile')
    .addBearerAuth()
    .build();
  const documentFactory = () => SwaggerModule.createDocument(app, swagger);
  SwaggerModule.setup('api', app, documentFactory);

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

  const cls = app.get(ClsService);
  const port = app.get(ConfigService).getOrThrow<number>('app.port');

  await cls.run(async () => {
    cls.set(CLS_ID, randomUUID());
    await app.listen(port);
    logger.log(`User service started on port ${port}`);
  });
}
await bootstrap();
