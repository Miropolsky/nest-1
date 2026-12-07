import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { FindActiveUsersQueryDto } from '../../../src/users/dto/find-active-users.query.dto.js';
import { UpdateUserDto } from '../../../src/users/dto/update-user.dto.js';
import {
  INVALID_AGE_RANGE_MESSAGE,
  UPDATE_BODY_EMPTY_MESSAGE,
} from '../../../src/users/users.messages.js';

describe('users DTO validation', () => {
  it('отклоняет пустой PATCH body', async () => {
    const dto = plainToInstance(UpdateUserDto, {});
    const errors = await validate(dto);

    expect(errors.length).toBeGreaterThan(0);
    expect(
      errors.some((error) =>
        Object.values(error.constraints ?? {}).includes(
          UPDATE_BODY_EMPTY_MESSAGE,
        ),
      ),
    ).toBe(true);
  });

  it('принимает PATCH с хотя бы одним полем', async () => {
    const dto = plainToInstance(UpdateUserDto, { login: 'ivan' });
    await expect(validate(dto)).resolves.toHaveLength(0);
  });

  it('отклоняет minAge > maxAge', async () => {
    const dto = plainToInstance(FindActiveUsersQueryDto, {
      minAge: '40',
      maxAge: '18',
    });
    const errors = await validate(dto);

    expect(
      errors.some((error) =>
        Object.values(error.constraints ?? {}).includes(
          INVALID_AGE_RANGE_MESSAGE,
        ),
      ),
    ).toBe(true);
  });

  it('принимает валидный возрастной диапазон', async () => {
    const dto = plainToInstance(FindActiveUsersQueryDto, {
      minAge: '18',
      maxAge: '40',
    });
    await expect(validate(dto)).resolves.toHaveLength(0);
  });
});
