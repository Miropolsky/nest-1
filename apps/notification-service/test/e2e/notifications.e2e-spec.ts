import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { NotificationServiceModule } from '../../src/notification-service.module.js';

describe('Notifications (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [NotificationServiceModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  it('POST /notifications/test rejects missing internal API key', () => {
    return request(app.getHttpServer())
      .post('/notifications/test')
      .send({
        userId: '1',
        payload: {
          eventId: '00000000-0000-4000-8000-000000000001',
          fromUserId: '2',
          toUserId: '1',
          amount: '10.00',
          occurredAt: new Date().toISOString(),
        },
      })
      .expect(401);
  });

  afterEach(async () => {
    await app.close();
  });
});
