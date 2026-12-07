import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';

export type TransferNotificationDocument =
  HydratedDocument<TransferNotificationEntity>;

@Schema({
  collection: 'transfer_notifications',
  timestamps: true,
  versionKey: false,
})
export class TransferNotificationEntity {
  @Prop({ required: true, unique: true })
  eventId: string;

  @Prop({ required: true })
  fromUserId: string;

  @Prop({ required: true })
  toUserId: string;

  @Prop({ required: true, type: SchemaTypes.Decimal128 })
  amount: Types.Decimal128;

  @Prop({ required: true, type: Date })
  occurredAt: Date;
}

export const TransferNotificationSchema = SchemaFactory.createForClass(
  TransferNotificationEntity,
);
