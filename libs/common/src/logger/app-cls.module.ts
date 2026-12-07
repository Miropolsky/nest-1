import { Module } from '@nestjs/common';
import type { Response } from 'express';
import { ClsModule, ClsService } from 'nestjs-cls';

import { resolveRequestId, type RequestWithId } from './resolve-request-id.js';

@Module({
  imports: [
    ClsModule.forRoot({
      global: true,
      middleware: {
        mount: true,
        generateId: true,
        idGenerator: (req: RequestWithId) => resolveRequestId(req),
        setup: (cls: ClsService, req: RequestWithId, res: Response) => {
          const requestId = cls.getId();
          req.id = requestId;
          res.setHeader('x-request-id', requestId);
        },
      },
    }),
  ],
  exports: [ClsModule],
})
export class AppClsModule {}
