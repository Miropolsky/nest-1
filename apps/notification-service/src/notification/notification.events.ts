import type { TransferNotification } from '@app/common';

export const NotificationEvent = {
  Welcome: 'welcome',
  Echo: 'echo',
  Notification: 'notification',
} as const;

export type WelcomePayload = {
  message: string;
  socketId: string;
  userId: string;
  connectedAt: string;
};

export type EchoPayload = {
  text: string;
};

export type ServerToClientEvents = {
  [NotificationEvent.Welcome]: (payload: WelcomePayload) => void;
  [NotificationEvent.Echo]: (payload: EchoPayload) => void;
  [NotificationEvent.Notification]: (payload: TransferNotification) => void;
};

export type ClientToServerEvents = {
  [NotificationEvent.Echo]: (payload: EchoPayload) => void;
};

export type InterServerEvents = Record<string, never>;

export type NotificationSocketData = {
  connectedAt: string;
  userId: string;
  countedInMetrics?: boolean;
};
