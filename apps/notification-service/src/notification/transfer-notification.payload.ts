import { type TransferNotification } from '@app/common';
import { z } from 'zod';

const amountSchema = z
  .string()
  .regex(/^(?!0+(?:\.0{1,2})?$)\d+(?:\.\d{1,2})?$/, 'Invalid amount');

export const transferNotificationSchema: z.ZodType<TransferNotification> =
  z.object({
    eventId: z.string().uuid(),
    fromUserId: z.string().min(1),
    toUserId: z.string().min(1),
    amount: amountSchema,
    occurredAt: z.string().datetime(),
  });
