import { Module } from '@nestjs/common';
import type { Response } from 'express';
import { ClsService } from 'nestjs-cls';
import { LoggerModule } from 'nestjs-pino';

import { AppClsModule } from './app-cls.module.js';
import { resolveRequestId, type RequestWithId } from './resolve-request-id.js';

@Module({
  imports: [
    AppClsModule,
    LoggerModule.forRootAsync({
      imports: [AppClsModule],
      inject: [ClsService],
      useFactory: (cls: ClsService) => ({
        pinoHttp: {
          genReqId: (req: RequestWithId, res: Response) => {
            if (cls.isActive() && cls.getId()) {
              return cls.getId();
            }

            const requestId = resolveRequestId(req);
            res.setHeader('x-request-id', requestId);
            return requestId;
          },
          mixin: () => {
            if (!cls.isActive()) {
              return {};
            }

            const requestId = cls.getId();
            return requestId ? { requestId } : {};
          },
          redact: [
            'req.headers.authorization',
            'req.headers.cookie',
            'req.headers["x-internal-api-key"]',
            'req.body.password',
            'req.body.currentPassword',
            'req.body.newPassword',
            'req.body.access_token',
            'req.body.refresh_token',
            'password',
            'currentPassword',
            'newPassword',
            'access_token',
            'refresh_token',
          ],
        },
      }),
    }),
  ],
  exports: [AppClsModule, LoggerModule],
})
export class AppLoggerModule {}
