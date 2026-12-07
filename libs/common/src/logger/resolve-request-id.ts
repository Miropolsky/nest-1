import type { Request } from 'express';
import { randomUUID } from 'node:crypto';

export type RequestWithId = Request & { id?: string };

export function resolveRequestId(req: RequestWithId): string {
  if (req.id) {
    return req.id;
  }

  const header = req.headers['x-request-id'];
  const requestId = Array.isArray(header) ? header[0] : header;
  return requestId || randomUUID();
}
