import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';
import { detectAvatarType, MAX_AVATAR_SIZE } from '../avatar-file.js';
import {
  AVATAR_FILE_REQUIRED_MESSAGE,
  AVATAR_FILE_TOO_LARGE_MESSAGE,
  AVATAR_FILE_TYPE_MESSAGE,
} from '../avatars.messages.js';

@Injectable()
export class AvatarFilePipe implements PipeTransform {
  transform(value: Express.Multer.File) {
    if (!value) {
      throw new BadRequestException(AVATAR_FILE_REQUIRED_MESSAGE);
    }

    if (value.size > MAX_AVATAR_SIZE) {
      throw new BadRequestException(AVATAR_FILE_TOO_LARGE_MESSAGE);
    }

    const detected = detectAvatarType(value.buffer);
    if (!detected) {
      throw new BadRequestException(AVATAR_FILE_TYPE_MESSAGE);
    }

    value.mimetype = detected.contentType;
    return value;
  }
}
