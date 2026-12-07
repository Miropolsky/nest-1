import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { ClsService } from 'nestjs-cls';
import { PinoLogger } from 'nestjs-pino';
import { buildHttpErrorBody } from './build-http-error-body.js';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  constructor(
    private readonly logger: PinoLogger,
    private readonly cls: ClsService,
  ) {
    this.logger.setContext(AllExceptionsFilter.name);
  }

  catch(exception: unknown, host: ArgumentsHost): void {
    if (host.getType() !== 'http') {
      this.logger.error(
        {
          contextType: host.getType(),
          name: exception instanceof Error ? exception.name : 'UnknownError',
        },
        'Unhandled non-HTTP exception',
      );
      throw exception;
    }

    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const requestId = this.cls.isActive() ? this.cls.getId() : undefined;

    const body = buildHttpErrorBody({
      exception,
      path: request.url ?? request.path ?? '',
      requestId,
    });

    if (
      body.statusCode >= HttpStatus.INTERNAL_SERVER_ERROR ||
      !(exception instanceof HttpException)
    ) {
      this.logger.error(
        {
          statusCode: body.statusCode,
          path: body.path,
          requestId,
          name: exception instanceof Error ? exception.name : 'UnknownError',
          err: exception instanceof Error ? exception : undefined,
        },
        'Unhandled exception',
      );
    }

    response.status(body.statusCode).json(body);
  }
}
