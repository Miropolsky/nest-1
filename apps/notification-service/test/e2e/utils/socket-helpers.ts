import type { JwtPayload } from '@app/common';
import { JwtService } from '@nestjs/jwt';
import { io, type Socket } from 'socket.io-client';
import {
  NotificationEvent,
  type WelcomePayload,
} from '../../../src/notification/notification.events.js';
import { SOCKET_UNAUTHORIZED_MESSAGE } from '../../../src/notification/notification.messages.js';

export async function signAccessToken(
  jwt: JwtService,
  userId: number,
  username = `user-${userId}`,
): Promise<string> {
  const payload: JwtPayload = {
    sub: userId,
    username,
    type: 'access',
  };
  return jwt.signAsync(payload);
}

export function connectNotificationsSocket(
  baseUrl: string,
  token: string,
): Socket {
  return io(`${baseUrl}/notifications`, {
    auth: { token },
    transports: ['websocket'],
    forceNew: true,
    reconnection: false,
    timeout: 5_000,
  });
}

export function waitForConnect(socket: Socket): Promise<void> {
  return new Promise((resolve, reject) => {
    if (socket.connected) {
      resolve();
      return;
    }

    const onConnect = () => {
      cleanup();
      resolve();
    };
    const onError = (error: Error) => {
      cleanup();
      reject(error);
    };

    const cleanup = () => {
      socket.off('connect', onConnect);
      socket.off('connect_error', onError);
    };

    socket.on('connect', onConnect);
    socket.on('connect_error', onError);
  });
}

export function waitForEvent<T>(
  socket: Socket,
  event: string,
  timeoutMs = 5_000,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(event, onEvent);
      reject(new Error(`Timed out waiting for "${event}"`));
    }, timeoutMs);

    const onEvent = (payload: T) => {
      clearTimeout(timer);
      resolve(payload);
    };

    socket.once(event, onEvent);
  });
}

export async function connectAuthedSocket(
  baseUrl: string,
  token: string,
): Promise<{ socket: Socket; welcome: WelcomePayload }> {
  const socket = connectNotificationsSocket(baseUrl, token);
  const welcomePromise = waitForEvent<WelcomePayload>(
    socket,
    NotificationEvent.Welcome,
  );
  await waitForConnect(socket);
  const welcome = await welcomePromise;
  return { socket, welcome };
}

export function expectConnectRejected(socket: Socket): Promise<Error> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error('Socket connected despite invalid JWT'));
    }, 5_000);

    const onError = (error: Error) => {
      cleanup();
      resolve(error);
    };
    const onConnect = () => {
      cleanup();
      reject(new Error('Socket connected despite invalid JWT'));
    };

    const cleanup = () => {
      clearTimeout(timer);
      socket.off('connect_error', onError);
      socket.off('connect', onConnect);
    };

    socket.on('connect_error', onError);
    socket.on('connect', onConnect);
  });
}

export { SOCKET_UNAUTHORIZED_MESSAGE, NotificationEvent };
