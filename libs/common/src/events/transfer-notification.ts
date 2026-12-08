export const TRANSFER_TOPIC = 'transfers';

export type TransferNotification = {
  eventId: string;
  fromUserId: string;
  toUserId: string;
  amount: string;
  occurredAt: string;
};
