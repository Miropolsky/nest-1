import { MAX_ACTIVE_AVATARS, MAX_AVATAR_SIZE_MB } from './avatars.constants.js';

export const AVATAR_FILE_REQUIRED_MESSAGE = 'File is required';
export const AVATAR_FILE_TOO_LARGE_MESSAGE = `File size is too large (max ${MAX_AVATAR_SIZE_MB}MB)`;
export const AVATAR_FILE_TYPE_MESSAGE = 'Only JPEG and PNG files are allowed';
export const AVATAR_UPLOAD_FAILED_MESSAGE = 'File upload failed';
export const AVATAR_NOT_FOUND_MESSAGE = 'Avatar not found';
export const AVATAR_DELETE_FORBIDDEN_MESSAGE =
  'You can only delete your own avatar';
export const AVATAR_LIMIT_REACHED_MESSAGE = `You can have at most ${MAX_ACTIVE_AVATARS} active avatars`;
