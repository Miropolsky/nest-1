import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { PinoLogger } from 'nestjs-pino';
import { EntityManager, Repository } from 'typeorm';
import { AvatarEntity } from './avatar.entity.js';
import { MAX_ACTIVE_AVATARS } from './avatars.constants.js';
import { AVATAR_LIMIT_REACHED_MESSAGE } from './avatars.messages.js';

const AVATAR_LOCK_NAMESPACE = 4101;

@Injectable()
export class AvatarsRepository {
  constructor(
    @InjectRepository(AvatarEntity)
    private readonly repo: Repository<AvatarEntity>,
    private readonly logger: PinoLogger,
  ) {
    this.logger.setContext(AvatarsRepository.name);
  }

  runInTransaction<T>(
    work: (manager: EntityManager) => Promise<T>,
  ): Promise<T> {
    return this.repo.manager.transaction(work);
  }

  async assertSlotAvailable(
    userId: number,
    manager: EntityManager,
  ): Promise<void> {
    await this.lockUser(userId, manager);
    const activeCount = await this.countActive(userId, manager);
    if (activeCount >= MAX_ACTIVE_AVATARS) {
      this.logger.warn(
        { userId, activeCount },
        'Avatar upload rejected: limit reached',
      );
      throw new BadRequestException(AVATAR_LIMIT_REACHED_MESSAGE);
    }
  }

  lockUser(userId: number, manager: EntityManager) {
    return manager.query('SELECT pg_advisory_xact_lock($1, $2)', [
      AVATAR_LOCK_NAMESPACE,
      userId,
    ]);
  }

  countActive(userId: number, manager: EntityManager = this.repo.manager) {
    return manager.count(AvatarEntity, { where: { userId } });
  }

  save(
    avatar: Pick<AvatarEntity, 'userId' | 'fileName'>,
    manager: EntityManager = this.repo.manager,
  ) {
    return manager.save(AvatarEntity, manager.create(AvatarEntity, avatar));
  }

  findActiveById(id: number) {
    return this.repo.findOneBy({ id });
  }

  softDelete(id: number) {
    return this.repo.softDelete(id);
  }

  findDeletedBefore(cutoff: Date, afterId: number, limit: number) {
    return this.repo
      .createQueryBuilder('avatar')
      .withDeleted()
      .where('avatar.deletedAt IS NOT NULL')
      .andWhere('avatar.deletedAt < :cutoff', { cutoff })
      .andWhere('avatar.id > :afterId', { afterId })
      .orderBy('avatar.id', 'ASC')
      .take(limit)
      .getMany();
  }

  hardDelete(id: number) {
    return this.repo.delete(id);
  }
}
