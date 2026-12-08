import { BadRequestException, NotFoundException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { buildHttpErrorBody } from '../../../src/errors/build-http-error-body.js';

describe('buildHttpErrorBody', () => {
  it('нормализует HttpException со строковым ответом', () => {
    const body = buildHttpErrorBody({
      exception: new NotFoundException('User not found'),
      path: '/users/1',
      requestId: 'req-1',
    });

    expect(body).toMatchObject({
      statusCode: 404,
      error: 'Not Found',
      message: 'User not found',
      path: '/users/1',
      requestId: 'req-1',
    });
    expect(body.timestamp).toEqual(expect.any(String));
  });

  it('сохраняет массив message из ValidationPipe', () => {
    const body = buildHttpErrorBody({
      exception: new BadRequestException({
        message: ['amount must be a string', 'recipientId must be an integer'],
        error: 'Bad Request',
        statusCode: 400,
      }),
      path: '/users/transfer',
    });

    expect(body.statusCode).toBe(400);
    expect(body.error).toBe('Bad Request');
    expect(body.message).toEqual([
      'amount must be a string',
      'recipientId must be an integer',
    ]);
  });

  it('скрывает детали неизвестных ошибок', () => {
    const body = buildHttpErrorBody({
      exception: new Error('secret db password leaked'),
      path: '/boom',
    });

    expect(body).toMatchObject({
      statusCode: 500,
      error: 'Internal Server Error',
      message: 'Internal server error',
      path: '/boom',
    });
  });
});
