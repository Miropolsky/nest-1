import {
  isJwtError,
  runWithRequestId,
  TransferNotification,
  type JwtPayload,
} from '@app/common';
import { OnModuleDestroy } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { ClsService } from 'nestjs-cls';
import { PinoLogger } from 'nestjs-pino';
import { randomUUID } from 'node:crypto';
import { MetricsService } from '../metrics/metrics.service.js';
import { userRoom } from './helpers/user-room.js';
import {
  NotificationEvent,
  type EchoPayload,
  type WelcomePayload,
} from './notification.events.js';
import {
  SOCKET_UNAUTHORIZED_MESSAGE,
  SOCKET_WELCOME_MESSAGE,
} from './notification.messages.js';
import type {
  NotificationServer,
  NotificationSocket,
} from './notification.socket.js';

@WebSocketGateway({
  namespace: 'notifications',
  cors: { origin: true },
  pingInterval: 25_000,
  pingTimeout: 20_000,
  maxHttpBufferSize: 1_048_576,
})
export class NotificationGateway
  implements
    OnGatewayInit,
    OnGatewayConnection,
    OnGatewayDisconnect,
    OnModuleDestroy
{
  @WebSocketServer()
  server!: NotificationServer;

  constructor(
    private readonly jwtService: JwtService,
    private readonly logger: PinoLogger,
    private readonly metrics: MetricsService,
    private readonly cls: ClsService,
  ) {
    this.logger.setContext(NotificationGateway.name);
  }

  afterInit(server: NotificationServer) {
    server.use(async (socket, next) => {
      await runWithRequestId(this.cls, randomUUID(), async () => {
        try {
          const token = this.extractToken(socket);
          if (!token) {
            next(new Error(SOCKET_UNAUTHORIZED_MESSAGE));
            return;
          }

          const payload = await this.jwtService.verifyAsync<JwtPayload>(token);
          if (payload.type !== 'access') {
            next(new Error(SOCKET_UNAUTHORIZED_MESSAGE));
            return;
          }

          socket.data.userId = String(payload.sub);
          socket.data.connectedAt = new Date().toISOString();
          next();
        } catch (error) {
          if (!isJwtError(error)) {
            this.logger.warn(
              { name: error instanceof Error ? error.name : 'UnknownError' },
              'Unexpected auth error during handshake',
            );
          }
          next(new Error(SOCKET_UNAUTHORIZED_MESSAGE));
        }
      });
    });
  }

  async handleConnection(client: NotificationSocket) {
    return runWithRequestId(this.cls, randomUUID(), async () => {
      const userId = client.data.userId;
      const room = userRoom(userId);

      await client.join(room);

      const payload: WelcomePayload = {
        message: SOCKET_WELCOME_MESSAGE,
        socketId: client.id,
        userId,
        connectedAt: client.data.connectedAt,
      };

      client.emit(NotificationEvent.Welcome, payload);
      this.metrics.onWebsocketConnected();
      client.data.countedInMetrics = true;
      this.logger.info(
        { socketId: client.id, userId, room },
        'Client connected',
      );
    });
  }

  handleDisconnect(client: NotificationSocket) {
    runWithRequestId(this.cls, randomUUID(), () => {
      if (client.data.countedInMetrics) {
        this.metrics.onWebsocketDisconnected();
        client.data.countedInMetrics = false;
      }
      this.logger.info(
        { socketId: client.id, userId: client.data.userId },
        'Client disconnected',
      );
    });
  }

  onModuleDestroy(): void {
    if (!this.server) {
      return;
    }

    this.server.disconnectSockets(true);
    this.logger.info('Socket.IO namespace disconnected');
  }

  async sendNotification(
    userId: string,
    payload: TransferNotification,
  ): Promise<{ onlineSockets: number }> {
    const room = userRoom(userId);

    this.server.to(room).emit(NotificationEvent.Notification, payload);

    const sockets = await this.server.in(room).fetchSockets();
    this.logger.info(
      {
        userId,
        room,
        eventId: payload.eventId,
        onlineSockets: sockets.length,
      },
      'Notification emitted',
    );

    return { onlineSockets: sockets.length };
  }

  @SubscribeMessage(NotificationEvent.Echo)
  handleEcho(
    @MessageBody() body: EchoPayload,
    @ConnectedSocket() client: NotificationSocket,
  ): void {
    runWithRequestId(this.cls, randomUUID(), () => {
      client.emit(NotificationEvent.Echo, body);
    });
  }

  private extractToken(socket: NotificationSocket): string | undefined {
    const authToken = socket.handshake.auth?.token;
    if (typeof authToken === 'string' && authToken.length > 0) {
      return authToken;
    }

    const header = socket.handshake.headers.authorization;
    if (typeof header === 'string') {
      const [type, token] = header.split(' ');
      if (type === 'Bearer' && token) {
        return token;
      }
    }

    return undefined;
  }
}
