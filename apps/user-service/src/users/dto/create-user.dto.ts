import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsNotEmpty,
  IsNumber,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import {
  AGE_MAX,
  AGE_MIN,
  DESCRIPTION_MAX_LENGTH,
  EMAIL_MAX_LENGTH,
  LOGIN_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
} from '../users.constants.js';
import { DESCRIPTION_TOO_LONG_MESSAGE } from '../users.messages.js';

export class CreateUserDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(LOGIN_MAX_LENGTH)
  @ApiProperty({
    description: 'Логин пользователя',
    example: 'Ivan',
    maxLength: LOGIN_MAX_LENGTH,
  })
  login: string;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @IsNotEmpty()
  @MaxLength(EMAIL_MAX_LENGTH)
  @ApiProperty({
    description: 'Email пользователя',
    example: 'ivan@example.com',
    maxLength: EMAIL_MAX_LENGTH,
  })
  email: string;

  @IsString()
  @IsNotEmpty()
  @MinLength(PASSWORD_MIN_LENGTH)
  @ApiProperty({
    description: `Пароль пользователя (минимум ${PASSWORD_MIN_LENGTH} символов)`,
    example: 'password1',
    minLength: PASSWORD_MIN_LENGTH,
  })
  password: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(DESCRIPTION_MAX_LENGTH, {
    message: DESCRIPTION_TOO_LONG_MESSAGE,
  })
  @ApiProperty({
    description: 'Описание',
    example: 'Описание',
    maxLength: DESCRIPTION_MAX_LENGTH,
  })
  description: string;

  @IsNumber()
  @IsNotEmpty()
  @Min(AGE_MIN)
  @Max(AGE_MAX)
  @ApiProperty({
    description: 'Возраст пользователя',
    example: 20,
  })
  age: number;
}
