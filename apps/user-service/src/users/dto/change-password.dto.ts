import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MinLength } from 'class-validator';
import { PASSWORD_MIN_LENGTH } from '../users.constants.js';

export class ChangePasswordDto {
  @IsString()
  @IsNotEmpty()
  @ApiProperty({
    description: 'Текущий пароль',
    example: 'password1',
  })
  currentPassword: string;

  @IsString()
  @IsNotEmpty()
  @MinLength(PASSWORD_MIN_LENGTH)
  @ApiProperty({
    description: `Новый пароль (минимум ${PASSWORD_MIN_LENGTH} символов)`,
    example: 'password2',
    minLength: PASSWORD_MIN_LENGTH,
  })
  newPassword: string;
}
