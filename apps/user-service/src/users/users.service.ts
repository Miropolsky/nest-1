import { TRANSFER_TOPIC, type TransferNotification } from '@app/common';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import type { Cache } from 'cache-manager';
import { PinoLogger } from 'nestjs-pino';
import { randomUUID } from 'node:crypto';
import { OutboxPublisher } from '../outbox/outbox.publisher.js';
import { OutboxRepository } from '../outbox/outbox.repository.js';
import { ActiveUserDto } from './dto/active-user.dto.js';
import { CreateUserDto } from './dto/create-user.dto.js';
import { FindActiveUsersQueryDto } from './dto/find-active-users.query.dto.js';
import { FindUsersQueryDto } from './dto/find-users.query.dto.js';
import { TransferDto } from './dto/transfer.dto.js';
import { ChangePasswordDto } from './dto/change-password.dto.js';
import { PublicUserDto } from './dto/public-user.dto.js';
import { UpdateUserDto } from './dto/update-user.dto.js';
import { UserDto } from './dto/user.dto.js';
import { UserUniqueViolationError } from './errors/user-unique-violation.error.js';
import { parseAmount } from './helpers/parse-amount.js';
import { PasswordHasher } from './helpers/password-hasher.js';
import { UserEntity } from './user.entity.js';
import { UsersRepository } from './users.repository.js';
import {
  CANNOT_TRANSFER_TO_SELF_MESSAGE,
  EMAIL_ALREADY_TAKEN_MESSAGE,
  INSUFFICIENT_FUNDS_MESSAGE,
  INVALID_CURRENT_PASSWORD_MESSAGE,
  LOGIN_ALREADY_TAKEN_MESSAGE,
  PROFILE_FORBIDDEN_MESSAGE,
  USER_ALREADY_EXISTS_MESSAGE,
  USER_NOT_FOUND_MESSAGE,
} from './users.messages.js';

export type AuthUser = {
  id: number;
  login: string;
};

@Injectable()
export class UsersService {
  private readonly pendingReads = new Map<string, Promise<unknown>>();

  constructor(
    private readonly usersRepository: UsersRepository,
    private readonly logger: PinoLogger,
    @Inject(CACHE_MANAGER) private readonly cache: Cache,
    private readonly outboxRepository: OutboxRepository,
    private readonly outboxPublisher: OutboxPublisher,
    private readonly passwordHasher: PasswordHasher,
  ) {
    this.logger.setContext(UsersService.name);
  }

  async create(dto: CreateUserDto): Promise<UserDto> {
    try {
      const user = await this.usersRepository.create({
        login: dto.login,
        email: dto.email,
        description: dto.description,
        age: dto.age,
        password: await this.passwordHasher.hash(dto.password),
      });
      const created = this.toUserDto(user);
      await this.invalidateListCache();
      return created;
    } catch (error) {
      this.logWriteFailure(error, 'User registration failed');
      this.rethrowUniqueViolation(error);
    }
  }

  async update(
    id: number,
    dto: UpdateUserDto,
    actorId: number,
  ): Promise<UserDto> {
    this.assertSelf(actorId, id);

    await this.findEntityById(id);
    await this.assertUniqueCredentials(id, dto);

    try {
      await this.usersRepository.update(id, dto);
    } catch (error) {
      this.logWriteFailure(error, 'User update failed', id);
      this.rethrowUniqueViolation(error);
    }

    this.logger.info({ userId: id }, 'User updated');
    await this.invalidateProfiles(id);
    return this.getProfile(id);
  }

  async changePassword(
    id: number,
    dto: ChangePasswordDto,
    actorId: number,
  ): Promise<void> {
    this.assertSelf(actorId, id);

    const user = await this.findEntityById(id);
    const matches = await this.passwordHasher.compare(
      dto.currentPassword,
      user.password,
    );
    if (!matches) {
      throw new UnauthorizedException(INVALID_CURRENT_PASSWORD_MESSAGE);
    }

    const passwordHash = await this.passwordHasher.hash(dto.newPassword);
    await this.usersRepository.runInTransaction(async (manager) => {
      await this.usersRepository.updatePassword(id, passwordHash, manager);
      await this.usersRepository.updateRefreshTokenHash(id, null, manager);
    });
    this.logger.info({ userId: id }, 'User password changed');
  }

  async transfer(transferDto: TransferDto, senderId: number): Promise<UserDto> {
    const amount = parseAmount(transferDto.amount);
    const recipientId = transferDto.recipientId;

    if (senderId === recipientId) {
      throw new BadRequestException(CANNOT_TRANSFER_TO_SELF_MESSAGE);
    }

    const eventId = randomUUID();

    await this.usersRepository.runInTransaction(async (manager) => {
      const [firstId, secondId] =
        senderId < recipientId
          ? [senderId, recipientId]
          : [recipientId, senderId];

      const first = await this.usersRepository.lockActiveUser(firstId, manager);
      const second = await this.usersRepository.lockActiveUser(
        secondId,
        manager,
      );
      if (!first || !second) {
        throw new NotFoundException(USER_NOT_FOUND_MESSAGE);
      }

      const debit = await this.usersRepository.debitBalance(
        senderId,
        amount,
        manager,
      );
      if (debit.affected === 0) {
        throw new BadRequestException(INSUFFICIENT_FUNDS_MESSAGE);
      }

      const credit = await this.usersRepository.creditBalance(
        recipientId,
        amount,
        manager,
      );
      if (credit.affected === 0) {
        throw new NotFoundException(USER_NOT_FOUND_MESSAGE);
      }

      const event: TransferNotification = {
        eventId,
        fromUserId: String(senderId),
        toUserId: String(recipientId),
        amount,
        occurredAt: new Date().toISOString(),
      };

      await this.outboxRepository.enqueue(
        {
          eventId: event.eventId,
          topic: TRANSFER_TOPIC,
          payload: { ...event },
        },
        manager,
      );
    });

    this.logger.info(
      {
        senderId,
        recipientId,
        amount,
        eventId,
      },
      'Transfer completed; outbox event enqueued',
    );

    this.outboxPublisher.kick();

    try {
      await this.invalidateProfiles(senderId, recipientId);
    } catch (error) {
      this.logger.error(
        {
          senderId,
          recipientId,
          name: error instanceof Error ? error.name : 'UnknownError',
        },
        'Cache invalidation failed after transfer',
      );
    }

    return this.loadProfile(senderId);
  }

  async findAll(query: FindUsersQueryDto): Promise<PublicUserDto[]> {
    return this.readThrough(
      this.usersListCacheKey(query),
      async () => {
        const users = await this.usersRepository.findAll(query);
        return users.map((user) => this.toPublicUserDto(user));
      },
      this.usersListCacheVersionKey(),
    );
  }

  async findActiveUsers(
    query: FindActiveUsersQueryDto,
  ): Promise<ActiveUserDto[]> {
    return this.usersRepository.findActiveUsers(query);
  }

  async findOne(id: number): Promise<PublicUserDto> {
    const profile = await this.readThrough(
      this.userCacheKey(id),
      () => this.loadProfile(id),
      this.userCacheVersionKey(id),
    );
    return {
      id: profile.id,
      login: profile.login,
      description: profile.description,
      age: profile.age,
    };
  }

  async remove(id: number, actorId: number): Promise<void> {
    this.assertSelf(actorId, id);

    await this.findEntityById(id);
    await this.usersRepository.runInTransaction(async (manager) => {
      await this.usersRepository.updateRefreshTokenHash(id, null, manager);
      await this.usersRepository.remove(id, manager);
    });
    await this.invalidateProfiles(id);
    this.logger.info({ userId: id }, 'User deleted');
  }

  async getProfile(id: number): Promise<UserDto> {
    return this.readThrough(
      this.userCacheKey(id),
      () => this.loadProfile(id),
      this.userCacheVersionKey(id),
    );
  }

  async existsByLogin(login: string): Promise<boolean> {
    const user = await this.usersRepository.findOneByLogin(login);
    return !!user;
  }

  async existsByEmail(email: string): Promise<boolean> {
    const user = await this.usersRepository.findOneByEmail(email);
    return !!user;
  }

  async validateCredentials(
    login: string,
    password: string,
  ): Promise<AuthUser | null> {
    const user = await this.usersRepository.findOneByLogin(login);

    if (!user) {
      return null;
    }

    const isValid = await this.passwordHasher.compare(password, user.password);
    if (!isValid) {
      return null;
    }

    return { id: user.id, login: user.login };
  }

  async setRefreshTokenHash(
    userId: number,
    refreshTokenHash: string | null,
  ): Promise<void> {
    await this.usersRepository.updateRefreshTokenHash(userId, refreshTokenHash);
  }

  async rotateRefreshTokenHash(
    userId: number,
    expectedHash: string,
    nextHash: string,
  ): Promise<boolean> {
    const result = await this.usersRepository.rotateRefreshTokenHash(
      userId,
      expectedHash,
      nextHash,
    );
    return (result.affected ?? 0) > 0;
  }

  private assertSelf(actorId: number, targetId: number): void {
    if (actorId !== targetId) {
      this.logger.warn(
        { userId: actorId, targetId },
        'User tried to modify another profile',
      );
      throw new ForbiddenException(PROFILE_FORBIDDEN_MESSAGE);
    }
  }

  private async assertUniqueCredentials(
    id: number,
    dto: UpdateUserDto,
  ): Promise<void> {
    if (dto.login) {
      const existing = await this.usersRepository.findOneByLogin(dto.login);
      if (existing && existing.id !== id) {
        throw new ConflictException(LOGIN_ALREADY_TAKEN_MESSAGE);
      }
    }

    if (dto.email) {
      const existing = await this.usersRepository.findOneByEmail(dto.email);
      if (existing && existing.id !== id) {
        throw new ConflictException(EMAIL_ALREADY_TAKEN_MESSAGE);
      }
    }
  }

  private async loadProfile(id: number): Promise<UserDto> {
    const user = await this.findEntityById(id);
    return this.toUserDto(user);
  }

  private readThrough<T>(
    key: string,
    loader: () => Promise<T>,
    versionKey?: string,
  ): Promise<T> {
    const pending = this.pendingReads.get(key);
    if (pending) {
      return pending as Promise<T>;
    }

    const promise = this.loadThroughCache(key, loader, versionKey).finally(
      () => {
        if (this.pendingReads.get(key) === promise) {
          this.pendingReads.delete(key);
        }
      },
    );
    this.pendingReads.set(key, promise);
    return promise;
  }

  private async loadThroughCache<T>(
    key: string,
    loader: () => Promise<T>,
    versionKey?: string,
  ): Promise<T> {
    const version =
      versionKey === undefined
        ? undefined
        : await this.getCacheVersion(versionKey);

    const cached = await this.cache.get<T>(key);
    if (cached !== undefined && cached !== null) {
      return cached;
    }

    const value = await loader();

    if (
      versionKey !== undefined &&
      (await this.getCacheVersion(versionKey)) !== version
    ) {
      return value;
    }

    await this.cache.set(key, value);
    return value;
  }

  private async invalidateProfiles(...ids: number[]): Promise<void> {
    await Promise.all(ids.map((id) => this.invalidateProfile(id)));
    await this.invalidateListCache();
  }

  private async invalidateProfile(id: number): Promise<void> {
    const key = this.userCacheKey(id);
    this.pendingReads.delete(key);
    await Promise.all([
      this.cache.del(key),
      this.bumpCacheVersion(this.userCacheVersionKey(id)),
    ]);
  }

  private async invalidateListCache(): Promise<void> {
    for (const key of this.pendingReads.keys()) {
      if (key.startsWith('users:list:')) {
        this.pendingReads.delete(key);
      }
    }

    await this.bumpCacheVersion(this.usersListCacheVersionKey());

    const keys = new Set<string>();

    for (const store of this.cache.stores as Array<{
      iterator?: () => AsyncIterable<unknown>;
    }>) {
      if (!store.iterator) {
        continue;
      }

      for await (const entry of store.iterator()) {
        const rawKey = Array.isArray(entry) ? entry[0] : undefined;
        if (typeof rawKey !== 'string') {
          continue;
        }

        const separator = rawKey.indexOf('::');
        const withoutPrefix =
          separator === -1 ? rawKey : rawKey.slice(separator + 2);
        const key =
          withoutPrefix.startsWith('users:list:') ||
          withoutPrefix.startsWith('users:one:')
            ? withoutPrefix
            : rawKey;
        if (key.startsWith('users:list:')) {
          keys.add(key);
        }
      }
    }

    if (keys.size > 0) {
      await this.cache.mdel([...keys]);
    }
  }

  private async getCacheVersion(versionKey: string): Promise<number> {
    const raw = await this.cache.get<unknown>(versionKey);
    if (typeof raw === 'number' && Number.isFinite(raw)) {
      return raw;
    }
    if (typeof raw === 'string' && raw.trim() !== '') {
      const parsed = Number(raw);
      return Number.isFinite(parsed) ? parsed : 0;
    }
    return 0;
  }

  private async bumpCacheVersion(versionKey: string): Promise<void> {
    const next = (await this.getCacheVersion(versionKey)) + 1;
    await this.cache.set(versionKey, next);
  }

  private userCacheKey(id: number): string {
    return `users:one:${id}`;
  }

  private userCacheVersionKey(id: number): string {
    return `users:one:${id}:version`;
  }

  private usersListCacheVersionKey(): string {
    return 'users:list:version';
  }

  private usersListCacheKey(query: FindUsersQueryDto): string {
    return `users:list:${JSON.stringify({
      page: query.page ?? 1,
      limit: query.limit ?? 10,
      login: query.login ?? '',
      age: query.age ?? '',
      sortBy: query.sortBy ?? 'login',
      sortOrder: query.sortOrder ?? 'ASC',
    })}`;
  }

  private async findEntityById(id: number): Promise<UserEntity> {
    const user = await this.usersRepository.findOne(id);
    if (!user) {
      throw new NotFoundException(USER_NOT_FOUND_MESSAGE);
    }
    return user;
  }

  private toUserDto(user: UserEntity): UserDto {
    return {
      id: user.id,
      login: user.login,
      email: user.email,
      description: user.description,
      age: user.age,
      balance: user.balance,
    };
  }

  private toPublicUserDto(user: UserEntity): PublicUserDto {
    return {
      id: user.id,
      login: user.login,
      description: user.description,
      age: user.age,
    };
  }

  private logWriteFailure(
    error: unknown,
    message: string,
    userId?: number,
  ): void {
    if (error instanceof UserUniqueViolationError) {
      this.logger.warn(
        userId === undefined ? {} : { userId },
        'User already exists',
      );
      return;
    }

    this.logger.error(
      {
        userId,
        name: error instanceof Error ? error.name : 'UnknownError',
      },
      message,
    );
  }

  private rethrowUniqueViolation(error: unknown): never {
    if (!(error instanceof UserUniqueViolationError)) {
      throw error;
    }

    if (error.field === 'login') {
      throw new ConflictException(LOGIN_ALREADY_TAKEN_MESSAGE);
    }
    if (error.field === 'email') {
      throw new ConflictException(EMAIL_ALREADY_TAKEN_MESSAGE);
    }

    throw new ConflictException(USER_ALREADY_EXISTS_MESSAGE);
  }
}
