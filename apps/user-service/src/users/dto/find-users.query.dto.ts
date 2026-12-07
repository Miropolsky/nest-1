import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import {
  AGE_MAX,
  AGE_MIN,
  PAGE_LIMIT_MAX,
  PAGE_MIN,
} from '../users.constants.js';

export const USER_SORT_FIELDS = ['login', 'email', 'age'] as const;
export type UserSortField = (typeof USER_SORT_FIELDS)[number];

export const SORT_ORDERS = ['ASC', 'DESC'] as const;
export type SortOrder = (typeof SORT_ORDERS)[number];

export class FindUsersQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(PAGE_MIN)
  @ApiPropertyOptional({
    description: 'Номер страницы',
    example: 1,
    default: 1,
  })
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(PAGE_MIN)
  @Max(PAGE_LIMIT_MAX)
  @ApiPropertyOptional({
    description: 'Количество пользователей на странице',
    example: 10,
    default: 10,
  })
  limit?: number = 10;

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({
    description: 'Фильтр по логину (частичное совпадение)',
    example: 'Ivan',
  })
  login?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(AGE_MIN)
  @Max(AGE_MAX)
  @ApiPropertyOptional({
    description: 'Фильтр по возрасту (точное совпадение)',
    example: 20,
  })
  age?: number;

  @IsOptional()
  @IsIn(USER_SORT_FIELDS)
  @ApiPropertyOptional({
    description: 'Поле для сортировки',
    enum: USER_SORT_FIELDS,
    example: 'login',
    default: 'login',
  })
  sortBy?: UserSortField = 'login';

  @IsOptional()
  @IsIn(SORT_ORDERS)
  @ApiPropertyOptional({
    description: 'Порядок сортировки',
    enum: SORT_ORDERS,
    example: 'ASC',
    default: 'ASC',
  })
  sortOrder?: SortOrder = 'ASC';
}
