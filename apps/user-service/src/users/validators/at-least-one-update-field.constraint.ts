import {
  ValidatorConstraint,
  ValidatorConstraintInterface,
  type ValidationArguments,
} from 'class-validator';
import { UPDATE_BODY_EMPTY_MESSAGE } from '../users.messages.js';

type UpdateFields = {
  login?: string;
  email?: string;
  description?: string;
  age?: number;
};

@ValidatorConstraint({ name: 'atLeastOneUpdateField', async: false })
export class AtLeastOneUpdateFieldConstraint implements ValidatorConstraintInterface {
  validate(_: unknown, args: ValidationArguments): boolean {
    const dto = args.object as UpdateFields;
    return (
      dto.login !== undefined ||
      dto.email !== undefined ||
      dto.description !== undefined ||
      dto.age !== undefined
    );
  }

  defaultMessage(): string {
    return UPDATE_BODY_EMPTY_MESSAGE;
  }
}
