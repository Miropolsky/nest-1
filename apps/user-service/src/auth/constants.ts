export type AuthTokens = {
  access_token: string;
  refresh_token: string;
};

export {
  INVALID_CREDENTIALS_MESSAGE,
  SESSION_EXPIRED_MESSAGE,
} from './auth.messages.js';
export {
  EMAIL_ALREADY_TAKEN_MESSAGE,
  LOGIN_ALREADY_TAKEN_MESSAGE,
} from '../users/users.messages.js';
