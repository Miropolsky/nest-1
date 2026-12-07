import { ApiHideProperty, OmitType, PartialType } from '@nestjs/swagger';
import { Allow, Validate } from 'class-validator';
import { AtLeastOneUpdateFieldConstraint } from '../validators/at-least-one-update-field.constraint.js';
import { CreateUserDto } from './create-user.dto.js';

export class UpdateUserDto extends PartialType(
  OmitType(CreateUserDto, ['password'] as const),
) {
  @ApiHideProperty()
  @Allow()
  @Validate(AtLeastOneUpdateFieldConstraint)
  private readonly _atLeastOneField?: undefined;
}
