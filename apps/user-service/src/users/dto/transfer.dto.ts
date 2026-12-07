import { Type } from 'class-transformer';
import {
  IsDecimal,
  IsInt,
  IsNotEmpty,
  IsString,
  Matches,
  Max,
  Min,
} from 'class-validator';
import { PG_INTEGER_MAX, USER_ID_MIN } from '../users.constants.js';

export class TransferDto {
  @IsString()
  @IsNotEmpty()
  @IsDecimal({ decimal_digits: '0,2' })
  @Matches(/^(?!0+(?:\.0{1,2})?$)\d+(?:\.\d{1,2})?$/)
  amount: string;

  @Type(() => Number)
  @IsInt()
  @Min(USER_ID_MIN)
  @Max(PG_INTEGER_MAX)
  recipientId: number;
}
