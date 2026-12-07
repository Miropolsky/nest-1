import type { Repository } from 'typeorm';
import type { UserEntity } from '../../../src/users/user.entity.js';
import { UsersRepository } from '../../../src/users/users.repository.js';

describe('UsersRepository', () => {
  it('findAll выбирает только публичные колонки', async () => {
    const find = vi.fn().mockResolvedValue([]);
    const repository = new UsersRepository({
      find,
    } as unknown as Repository<UserEntity>);

    await repository.findAll({ page: 1, limit: 10 });

    expect(find).toHaveBeenCalledWith(
      expect.objectContaining({
        select: {
          id: true,
          login: true,
          description: true,
          age: true,
        },
      }),
    );
  });

  it('findOneByEmail сравнивает через LOWER', async () => {
    const query = {
      where: vi.fn(),
      getOne: vi.fn().mockResolvedValue(null),
    };
    query.where.mockReturnValue(query);
    const orm = {
      createQueryBuilder: vi.fn().mockReturnValue(query),
      manager: {},
    };
    const repository = new UsersRepository(
      orm as unknown as Repository<UserEntity>,
    );

    await repository.findOneByEmail('Ivan@Example.com');

    expect(orm.createQueryBuilder).toHaveBeenCalledWith('user');
    expect(query.where).toHaveBeenCalledWith(
      'LOWER(user.email) = LOWER(:email)',
      { email: 'Ivan@Example.com' },
    );
  });
});
