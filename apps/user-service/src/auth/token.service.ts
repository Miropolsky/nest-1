import { type JwtPayload } from '@app/common';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import type { StringValue } from 'ms';
import { createHash, randomUUID } from 'node:crypto';
import { PinoLogger } from 'nestjs-pino';
import type { AuthUser } from '../users/users.service.js';
import { SESSION_EXPIRED_MESSAGE } from './auth.messages.js';
import type { AuthTokens } from './constants.js';

@Injectable()
export class TokenService {
  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly logger: PinoLogger,
  ) {
    this.logger.setContext(TokenService.name);
  }

  async issueTokens(user: AuthUser): Promise<AuthTokens> {
    const base = { sub: user.id, username: user.login };

    const accessExpiresIn = this.configService.getOrThrow<string>(
      'jwt.expiresIn',
    ) as StringValue;
    const refreshExpiresIn = this.configService.getOrThrow<string>(
      'jwt.refreshExpiresIn',
    ) as StringValue;

    const [access_token, refresh_token] = await Promise.all([
      this.jwtService.signAsync(
        { ...base, type: 'access', jti: randomUUID() },
        {
          secret: this.configService.getOrThrow<string>('jwt.secret'),
          expiresIn: accessExpiresIn,
        },
      ),
      this.jwtService.signAsync(
        { ...base, type: 'refresh', jti: randomUUID() },
        {
          secret: this.configService.getOrThrow<string>('jwt.refreshSecret'),
          expiresIn: refreshExpiresIn,
        },
      ),
    ]);

    return { access_token, refresh_token };
  }

  async verifyRefreshToken(refreshToken: string): Promise<JwtPayload> {
    const payload = await this.jwtService.verifyAsync<JwtPayload>(
      refreshToken,
      {
        secret: this.configService.getOrThrow<string>('jwt.refreshSecret'),
      },
    );

    if (payload.type !== 'refresh') {
      this.logger.warn(
        { tokenType: payload.type },
        'Refresh denied: invalid token type',
      );
      throw new UnauthorizedException(SESSION_EXPIRED_MESSAGE);
    }

    return payload;
  }

  hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }
}
