import type { TransferNotification } from '@app/common';
import { JwtService } from '@nestjs/jwt';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { TransferNotificationService } from '../../src/notification/transfer-notification.service.js';
import {
  createTestApp,
  type NotificationTestApp,
} from './utils/create-test-app.js';
import {
  connectAuthedSocket,
  connectNotificationsSocket,
  expectConnectRejected,
  NotificationEvent,
  signAccessToken,
  SOCKET_UNAUTHORIZED_MESSAGE,
  waitForEvent,
} from './utils/socket-helpers.js';

describe('Notifications (e2e)', () => {
  let ctx: NotificationTestApp;
  let jwt: JwtService;
  let transferNotifications: TransferNotificationService;

  beforeAll(async () => {
    ctx = await createTestApp();
    jwt = ctx.app.get(JwtService);
    transferNotifications = ctx.app.get(TransferNotificationService);
  });

  afterAll(async () => {
    await ctx?.app.close();
  });

  it('POST /notifications/test rejects missing internal API key', () => {
    return request(ctx.app.getHttpServer())
      .post('/notifications/test')
      .send({
        userId: '1',
        payload: {
          eventId: randomUUID(),
          fromUserId: '2',
          toUserId: '1',
          amount: '10.00',
          occurredAt: new Date().toISOString(),
        },
      })
      .expect(401);
  });

  it('отклоняет WebSocket-подключение с неверным JWT', async () => {
    const socket = connectNotificationsSocket(ctx.baseUrl, 'not-a-valid-jwt');
    try {
      const error = await expectConnectRejected(socket);
      expect(error.message).toContain(SOCKET_UNAUTHORIZED_MESSAGE);
    } finally {
      socket.close();
    }
  });

  it('перевод уведомляет отправителя A и получателя B', async () => {
    const userA = '101';
    const userB = '202';
    const tokenA = await signAccessToken(jwt, Number(userA), 'alice');
    const tokenB = await signAccessToken(jwt, Number(userB), 'bob');

    const { socket: socketA } = await connectAuthedSocket(ctx.baseUrl, tokenA);
    const { socket: socketB } = await connectAuthedSocket(ctx.baseUrl, tokenB);

    const payload: TransferNotification = {
      eventId: randomUUID(),
      fromUserId: userA,
      toUserId: userB,
      amount: '25.50',
      occurredAt: new Date().toISOString(),
    };

    try {
      const notificationA = waitForEvent<TransferNotification>(
        socketA,
        NotificationEvent.Notification,
      );
      const notificationB = waitForEvent<TransferNotification>(
        socketB,
        NotificationEvent.Notification,
      );

      await transferNotifications.handle(payload);

      await expect(notificationA).resolves.toMatchObject(payload);
      await expect(notificationB).resolves.toMatchObject(payload);
    } finally {
      socketA.close();
      socketB.close();
    }
  });

  it('при отказе (невалидный payload) событие notification не уходит', async () => {
    const userA = '301';
    const userB = '302';
    const tokenA = await signAccessToken(jwt, Number(userA), 'carol');
    const tokenB = await signAccessToken(jwt, Number(userB), 'dave');

    const { socket: socketA } = await connectAuthedSocket(ctx.baseUrl, tokenA);
    const { socket: socketB } = await connectAuthedSocket(ctx.baseUrl, tokenB);

    const received: TransferNotification[] = [];
    socketA.on(NotificationEvent.Notification, (payload) => {
      received.push(payload);
    });
    socketB.on(NotificationEvent.Notification, (payload) => {
      received.push(payload);
    });

    try {
      await transferNotifications.handleIncoming(
        {
          eventId: 'not-a-uuid',
          fromUserId: userA,
          toUserId: userB,
          amount: '10.00',
          occurredAt: new Date().toISOString(),
        },
        { topic: 'transfers', partition: 0, offset: '0' },
      );

      await new Promise((resolve) => setTimeout(resolve, 500));
      expect(received).toHaveLength(0);
    } finally {
      socketA.close();
      socketB.close();
    }
  });
});
