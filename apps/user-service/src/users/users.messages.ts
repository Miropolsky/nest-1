import { DESCRIPTION_MAX_LENGTH } from './users.constants.js';

export const UPDATE_BODY_EMPTY_MESSAGE = 'Update body must not be empty';
export const INVALID_CURRENT_PASSWORD_MESSAGE = 'Invalid current password';
export const CANNOT_TRANSFER_TO_SELF_MESSAGE = 'Cannot transfer to yourself';
export const USER_NOT_FOUND_MESSAGE = 'User not found';
export const INSUFFICIENT_FUNDS_MESSAGE = 'Insufficient funds';
export const INVALID_AMOUNT_MESSAGE = 'Invalid amount';
export const INVALID_AGE_RANGE_MESSAGE =
  'minAge must be less than or equal to maxAge';
export const PROFILE_FORBIDDEN_MESSAGE = 'You can only modify your own profile';
export const LOGIN_ALREADY_TAKEN_MESSAGE = 'Login already taken';
export const EMAIL_ALREADY_TAKEN_MESSAGE = 'Email already taken';
export const USER_ALREADY_EXISTS_MESSAGE = 'User already exists';
export const DESCRIPTION_TOO_LONG_MESSAGE = `Description must be less than ${DESCRIPTION_MAX_LENGTH} characters`;
