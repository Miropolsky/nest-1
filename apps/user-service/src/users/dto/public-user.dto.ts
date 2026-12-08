import { OmitType } from '@nestjs/swagger';
import { UserDto } from './user.dto.js';

export class PublicUserDto extends OmitType(UserDto, [
  'email',
  'balance',
] as const) {}
