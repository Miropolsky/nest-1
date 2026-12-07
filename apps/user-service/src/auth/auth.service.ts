import { isJwtError } from '@app/common';
import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { PinoLogger } from 'nestjs-pino';
import { CreateUserDto } from '../users/dto/create-user.dto.js';
import type { AuthUser } from '../users/users.service.js';
import { UsersService } from '../users/users.service.js';
import {
  EMAIL_ALREADY_TAKEN_MESSAGE,
  INVALID_CREDENTIALS_MESSAGE,
  LOGIN_ALREADY_TAKEN_MESSAGE,
  SESSION_EXPIRED_MESSAGE,
  type AuthTokens,
} from './constants.js';
import { TokenService } from './token.service.js';

@Injectable()
export class AuthService {
  constructor(
    private usersService: UsersService,
    private tokenService: TokenService,
    private logger: PinoLogger,
  ) {
    this.logger.setContext(AuthService.name);
  }

  async signIn(login: string, pass: string): Promise<AuthTokens> {
    const user = await this.usersService.validateCredentials(login, pass);

    if (!user) {
      this.logger.warn({ login }, 'Sign-in rejected');
      throw new UnauthorizedException(INVALID_CREDENTIALS_MESSAGE);
    }

    this.logger.info({ userId: user.id }, 'User signed in');

    return this.issueAndPersistTokens(user);
  }

  async register(signUpDto: CreateUserDto): Promise<AuthTokens> {
    if (await this.usersService.existsByLogin(signUpDto.login)) {
      this.logger.warn(
        { login: signUpDto.login },
        'Registration rejected: login taken',
      );
      throw new ConflictException(LOGIN_ALREADY_TAKEN_MESSAGE);
    }

    if (await this.usersService.existsByEmail(signUpDto.email)) {
      this.logger.warn(
        { email: signUpDto.email },
        'Registration rejected: email taken',
      );
      throw new ConflictException(EMAIL_ALREADY_TAKEN_MESSAGE);
    }

    const user = await this.usersService.create(signUpDto);

    this.logger.info({ userId: user.id }, 'User registered');

    return this.issueAndPersistTokens(user);
  }

  async refresh(refreshToken: string): Promise<AuthTokens> {
    try {
      const payload = await this.tokenService.verifyRefreshToken(refreshToken);
      const oldHash = this.tokenService.hashToken(refreshToken);
      const user: AuthUser = { id: payload.sub, login: payload.username };
      const tokens = await this.tokenService.issueTokens(user);
      const rotated = await this.usersService.rotateRefreshTokenHash(
        user.id,
        oldHash,
        this.tokenService.hashToken(tokens.refresh_token),
      );

      if (!rotated) {
        throw new UnauthorizedException(SESSION_EXPIRED_MESSAGE);
      }

      this.logger.info({ userId: user.id }, 'Tokens refreshed');
      return tokens;
    } catch (error) {
      if (error instanceof UnauthorizedException || isJwtError(error)) {
        this.logger.warn('Refresh token rejected');
      } else {
        this.logger.error(
          { name: error instanceof Error ? error.name : 'UnknownError' },
          'Token refresh failed',
        );
      }
      throw new UnauthorizedException(SESSION_EXPIRED_MESSAGE);
    }
  }

  async logout(userId: number): Promise<void> {
    await this.usersService.setRefreshTokenHash(userId, null);
    this.logger.info({ userId }, 'User logged out');
  }

  private async issueAndPersistTokens(user: AuthUser): Promise<AuthTokens> {
    const tokens = await this.tokenService.issueTokens(user);
    await this.usersService.setRefreshTokenHash(
      user.id,
      this.tokenService.hashToken(tokens.refresh_token),
    );
    return tokens;
  }
}
