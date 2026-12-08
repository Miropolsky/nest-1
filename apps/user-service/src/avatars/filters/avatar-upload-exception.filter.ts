import { buildHttpErrorBody } from '@app/common';
import {
  ArgumentsHost,
  BadRequestException,
  Catch,
  ExceptionFilter,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { MulterError } from 'multer';
import {
  AVATAR_FILE_TOO_LARGE_MESSAGE,
  AVATAR_UPLOAD_FAILED_MESSAGE,
} from '../avatars.messages.js';

@Catch(MulterError)
export class AvatarUploadExceptionFilter implements ExceptionFilter {
  catch(exception: MulterError, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const message =
      exception.code === 'LIMIT_FILE_SIZE'
        ? AVATAR_FILE_TOO_LARGE_MESSAGE
        : AVATAR_UPLOAD_FAILED_MESSAGE;

    const body = buildHttpErrorBody({
      exception: new BadRequestException(message),
      path: request.url ?? request.path ?? '',
    });

    response.status(body.statusCode).json(body);
  }
}
