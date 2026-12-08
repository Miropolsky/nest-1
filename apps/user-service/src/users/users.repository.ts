import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, FindOptionsWhere, Like, Repository } from 'typeorm';
import { ActiveUserDto } from './dto/active-user.dto.js';
import { FindActiveUsersQueryDto } from './dto/find-active-users.query.dto.js';
import { FindUsersQueryDto } from './dto/find-users.query.dto.js';
import { mapPgUniqueViolation } from './helpers/map-pg-unique-violation.js';
import { UserEntity } from './user.entity.js';

type ActiveUserRaw = {
  id: number | string;
  login: string;
  description: string;
  age: number | string;
  avatarId: number | string;
  fileName: string;
  uploadedAt: Date | string;
};

export type CreateUserData = {
  login: string;
  email: string;
  description: string;
  age: number;
  password: string;
};

export type UpdateUserData = {
  login?: string;
  email?: string;
  description?: string;
  age?: number;
};

@Injectable()
export class UsersRepository {
  constructor(
    @InjectRepository(UserEntity)
    private readonly repo: Repository<UserEntity>,
  ) {}

  async create(user: CreateUserData) {
    try {
      return await this.repo.save({
        login: user.login,
        email: user.email,
        description: user.description,
        age: user.age,
        password: user.password,
      });
    } catch (error) {
      mapPgUniqueViolation(error);
    }
  }

  async update(id: number, user: UpdateUserData) {
    const patch: UpdateUserData = {};
    if (user.login !== undefined) {
      patch.login = user.login;
    }
    if (user.email !== undefined) {
      patch.email = user.email;
    }
    if (user.description !== undefined) {
      patch.description = user.description;
    }
    if (user.age !== undefined) {
      patch.age = user.age;
    }

    try {
      return await this.repo.update(id, patch);
    } catch (error) {
      mapPgUniqueViolation(error);
    }
  }

  updatePassword(
    id: number,
    password: string,
    manager: EntityManager = this.repo.manager,
  ) {
    return manager.update(UserEntity, id, { password });
  }

  findAll(query: FindUsersQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const sortBy = query.sortBy ?? 'login';
    const sortOrder = query.sortOrder ?? 'ASC';
    const where: FindOptionsWhere<UserEntity> = {};

    if (query.login) {
      where.login = Like(`%${query.login}%`);
    }
    if (query.age !== undefined) {
      where.age = query.age;
    }

    return this.repo.find({
      skip: (page - 1) * limit,
      take: limit,
      where,
      order: { [sortBy]: sortOrder },
      select: {
        id: true,
        login: true,
        description: true,
        age: true,
      },
    });
  }

  findOne(id: number) {
    return this.repo.findOneBy({ id });
  }

  async findActiveUsers(
    query: FindActiveUsersQueryDto,
  ): Promise<ActiveUserDto[]> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const users = this.repo
      .createQueryBuilder('user')
      .innerJoin(
        `(
          SELECT "user_id", COUNT(*)::int AS "activeCount"
          FROM "avatar_entity"
          WHERE "deletedAt" IS NULL
          GROUP BY "user_id"
          HAVING COUNT(*) > 2
        )`,
        'active',
        'active."user_id" = "user"."id"',
      )
      .innerJoin(
        `(
          SELECT DISTINCT ON ("user_id")
            "user_id",
            id,
            "fileName",
            "uploadedAt"
          FROM "avatar_entity"
          WHERE "deletedAt" IS NULL
          ORDER BY "user_id", "uploadedAt" DESC, id DESC
        )`,
        'latest',
        'latest."user_id" = "user"."id"',
      )
      .where(`BTRIM("user"."description") != ''`);

    if (query.minAge !== undefined) {
      users.andWhere('"user"."age" >= :minAge', { minAge: query.minAge });
    }
    if (query.maxAge !== undefined) {
      users.andWhere('"user"."age" <= :maxAge', { maxAge: query.maxAge });
    }

    const rows = await users
      .select('"user"."id"', 'id')
      .addSelect('"user"."login"', 'login')
      .addSelect('"user"."description"', 'description')
      .addSelect('"user"."age"', 'age')
      .addSelect('latest.id', 'avatarId')
      .addSelect('latest."fileName"', 'fileName')
      .addSelect('latest."uploadedAt"', 'uploadedAt')
      .orderBy('active."activeCount"', 'DESC')
      .addOrderBy('"user"."id"', 'ASC')
      .offset((page - 1) * limit)
      .limit(limit)
      .getRawMany<ActiveUserRaw>();

    return rows.map((row) => ({
      id: Number(row.id),
      login: row.login,
      description: row.description,
      age: Number(row.age),
      latestAvatar: {
        id: Number(row.avatarId),
        fileName: row.fileName,
        uploadedAt: new Date(row.uploadedAt),
      },
    }));
  }

  remove(id: number, manager: EntityManager = this.repo.manager) {
    return manager.softDelete(UserEntity, id);
  }

  findOneByLogin(login: string) {
    return this.repo.findOneBy({ login });
  }

  findOneByEmail(email: string) {
    return this.repo
      .createQueryBuilder('user')
      .where('LOWER(user.email) = LOWER(:email)', { email })
      .getOne();
  }

  updateRefreshTokenHash(
    id: number,
    refreshTokenHash: string | null,
    manager: EntityManager = this.repo.manager,
  ) {
    return manager.update(UserEntity, id, { refreshTokenHash });
  }

  rotateRefreshTokenHash(id: number, expectedHash: string, nextHash: string) {
    return this.repo.update(
      { id, refreshTokenHash: expectedHash },
      { refreshTokenHash: nextHash },
    );
  }

  runInTransaction<T>(
    work: (manager: EntityManager) => Promise<T>,
  ): Promise<T> {
    return this.repo.manager.transaction(work);
  }

  lockActiveUser(id: number, manager: EntityManager) {
    return manager
      .createQueryBuilder(UserEntity, 'user')
      .setLock('pessimistic_write')
      .where('user.id = :id', { id })
      .andWhere('user.deletedAt IS NULL')
      .getOne();
  }

  debitBalance(id: number, amount: string, manager: EntityManager) {
    return manager
      .createQueryBuilder()
      .update(UserEntity)
      .set({
        balance: () => '"balance" - CAST(:amount AS numeric)',
      })
      .where('id = :id', { id })
      .andWhere('"deletedAt" IS NULL')
      .andWhere('"balance" >= CAST(:amount AS numeric)')
      .setParameter('amount', amount)
      .execute();
  }

  creditBalance(id: number, amount: string, manager: EntityManager) {
    return manager
      .createQueryBuilder()
      .update(UserEntity)
      .set({
        balance: () => '"balance" + CAST(:amount AS numeric)',
      })
      .where('id = :id', { id })
      .andWhere('"deletedAt" IS NULL')
      .setParameter('amount', amount)
      .execute();
  }
}
