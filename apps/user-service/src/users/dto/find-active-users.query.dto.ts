import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min, Validate } from 'class-validator';
import {
  AGE_MAX,
  AGE_MIN,
  PAGE_LIMIT_MAX,
  PAGE_MIN,
} from '../users.constants.js';
import { IsAgeRangeValidConstraint } from '../validators/is-age-range-valid.constraint.js';

export class FindActiveUsersQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(AGE_MIN)
  @Max(AGE_MAX)
  @ApiPropertyOptional({
    description: 'Минимальный возраст',
    example: 18,
  })
  minAge?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(AGE_MIN)
  @Max(AGE_MAX)
  @Validate(IsAgeRangeValidConstraint)
  @ApiPropertyOptional({
    description: 'Максимальный возраст',
    example: 40,
  })
  maxAge?: number;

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
    description: 'Сколько пользователей вернуть',
    example: 10,
    default: 10,
  })
  limit?: number = 10;
}
