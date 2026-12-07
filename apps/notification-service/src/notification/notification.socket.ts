import type { Namespace, Socket } from 'socket.io';

import type {
  ClientToServerEvents,
  InterServerEvents,
  NotificationSocketData,
  ServerToClientEvents,
} from './notification.events.js';

export type NotificationServer = Namespace<
  ClientToServerEvents,
  ServerToClientEvents,
  InterServerEvents,
  NotificationSocketData
>;

export type NotificationSocket = Socket<
  ClientToServerEvents,
  ServerToClientEvents,
  InterServerEvents,
  NotificationSocketData
>;
