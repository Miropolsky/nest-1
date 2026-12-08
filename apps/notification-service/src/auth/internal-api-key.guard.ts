import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';
import { INVALID_INTERNAL_API_KEY_MESSAGE } from '../notification/notification.messages.js';

@Injectable()
export class InternalApiKeyGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const expected = this.config.getOrThrow<string>('app.internalApiKey');
    const provided = request.header('x-internal-api-key');

    if (!provided || provided !== expected) {
      throw new UnauthorizedException(INVALID_INTERNAL_API_KEY_MESSAGE);
    }

    return true;
  }
}
