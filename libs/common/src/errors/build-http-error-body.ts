import { HttpException, HttpStatus } from '@nestjs/common';
import type { HttpErrorBody } from './http-error-body.js';

const STATUS_ERROR_NAME: Record<number, string> = {
  [HttpStatus.BAD_REQUEST]: 'Bad Request',
  [HttpStatus.UNAUTHORIZED]: 'Unauthorized',
  [HttpStatus.FORBIDDEN]: 'Forbidden',
  [HttpStatus.NOT_FOUND]: 'Not Found',
  [HttpStatus.CONFLICT]: 'Conflict',
  [HttpStatus.PAYLOAD_TOO_LARGE]: 'Payload Too Large',
  [HttpStatus.UNPROCESSABLE_ENTITY]: 'Unprocessable Entity',
  [HttpStatus.TOO_MANY_REQUESTS]: 'Too Many Requests',
  [HttpStatus.INTERNAL_SERVER_ERROR]: 'Internal Server Error',
  [HttpStatus.SERVICE_UNAVAILABLE]: 'Service Unavailable',
};

export type BuildHttpErrorBodyInput = {
  exception: unknown;
  path: string;
  requestId?: string;
  includeInternalDetails?: boolean;
};

export function resolveHttpException(exception: unknown): {
  statusCode: number;
  message: string | string[];
  error: string;
} {
  if (exception instanceof HttpException) {
    const statusCode = exception.getStatus();
    const response = exception.getResponse();

    if (typeof response === 'string') {
      return {
        statusCode,
        message: response,
        error: STATUS_ERROR_NAME[statusCode] ?? exception.name,
      };
    }

    if (typeof response === 'object' && response !== null) {
      const body = response as {
        message?: string | string[];
        error?: string;
      };

      return {
        statusCode,
        message: body.message ?? exception.message,
        error: body.error ?? STATUS_ERROR_NAME[statusCode] ?? exception.name,
      };
    }

    return {
      statusCode,
      message: exception.message,
      error: STATUS_ERROR_NAME[statusCode] ?? exception.name,
    };
  }

  return {
    statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
    message: 'Internal server error',
    error: STATUS_ERROR_NAME[HttpStatus.INTERNAL_SERVER_ERROR],
  };
}

export function buildHttpErrorBody(
  input: BuildHttpErrorBodyInput,
): HttpErrorBody {
  const resolved = resolveHttpException(input.exception);
  const body: HttpErrorBody = {
    statusCode: resolved.statusCode,
    error: resolved.error,
    message: resolved.message,
    timestamp: new Date().toISOString(),
    path: input.path,
  };

  if (input.requestId) {
    body.requestId = input.requestId;
  }

  if (
    input.includeInternalDetails &&
    !(input.exception instanceof HttpException) &&
    input.exception instanceof Error
  ) {
    body.message = input.exception.message;
  }

  return body;
}
