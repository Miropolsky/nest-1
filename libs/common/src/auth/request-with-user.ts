import type { Request } from 'express';

import type { JwtPayload } from './jwt-payload.js';

export type RequestWithUser = Request & { user?: JwtPayload };
