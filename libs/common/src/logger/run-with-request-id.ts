import { CLS_ID, ClsService } from 'nestjs-cls';

export function runWithRequestId<T>(
  cls: ClsService,
  requestId: string,
  callback: () => T,
): T {
  if (cls.isActive() && cls.getId() === requestId) {
    return callback();
  }

  return cls.run(() => {
    cls.set(CLS_ID, requestId);
    return callback();
  });
}
