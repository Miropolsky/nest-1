import {
  ValidatorConstraint,
  ValidatorConstraintInterface,
  type ValidationArguments,
} from 'class-validator';
import { INVALID_AGE_RANGE_MESSAGE } from '../users.messages.js';

type AgeRangeFields = {
  minAge?: number;
  maxAge?: number;
};

@ValidatorConstraint({ name: 'isAgeRangeValid', async: false })
export class IsAgeRangeValidConstraint implements ValidatorConstraintInterface {
  validate(_: unknown, args: ValidationArguments): boolean {
    const { minAge, maxAge } = args.object as AgeRangeFields;
    if (minAge === undefined || maxAge === undefined) {
      return true;
    }
    return minAge <= maxAge;
  }

  defaultMessage(): string {
    return INVALID_AGE_RANGE_MESSAGE;
  }
}
