import { Type } from 'class-transformer';
import {
  IsDecimal,
  IsDefined,
  IsISO8601,
  IsNotEmpty,
  IsString,
  IsUUID,
  Matches,
  ValidateNested,
} from 'class-validator';

export class TransferNotificationDto {
  @IsUUID()
  eventId: string;

  @IsString()
  @IsNotEmpty()
  fromUserId: string;

  @IsString()
  @IsNotEmpty()
  toUserId: string;

  @IsString()
  @IsNotEmpty()
  @IsDecimal({ decimal_digits: '0,2' })
  @Matches(/^(?!0+(?:\.0{1,2})?$)\d+(?:\.\d{1,2})?$/)
  amount: string;

  @IsISO8601()
  occurredAt: string;
}

export class SendTestNotificationDto {
  @IsString()
  @IsNotEmpty()
  userId: string;

  @IsDefined()
  @ValidateNested()
  @Type(() => TransferNotificationDto)
  payload: TransferNotificationDto;
}
