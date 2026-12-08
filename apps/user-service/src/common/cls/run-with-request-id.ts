import { runWithRequestId } from '@app/common';
import { ClsService } from 'nestjs-cls';
import { randomUUID } from 'node:crypto';

export { runWithRequestId };

export function resolveRequestId(cls: ClsService, fallback?: string): string {
  if (fallback) {
    return fallback;
  }
  if (cls.isActive()) {
    const current = cls.getId();
    if (current) {
      return current;
    }
  }
  return randomUUID();
}
