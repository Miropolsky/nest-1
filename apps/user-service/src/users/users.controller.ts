import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser, type JwtPayload } from '@app/common';
import { ActiveUserDto } from './dto/active-user.dto.js';
import { ChangePasswordDto } from './dto/change-password.dto.js';
import { FindActiveUsersQueryDto } from './dto/find-active-users.query.dto.js';
import { FindUsersQueryDto } from './dto/find-users.query.dto.js';
import { TransferDto } from './dto/transfer.dto.js';
import { PublicUserDto } from './dto/public-user.dto.js';
import { UpdateUserDto } from './dto/update-user.dto.js';
import { UserDto } from './dto/user.dto.js';
import { UsersService } from './users.service.js';

@ApiTags('users')
@ApiBearerAuth()
@Controller('users')
export class UsersController {
  constructor(private usersService: UsersService) {}

  @Post('transfer')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Перевести деньги между пользователями' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Деньги переведены',
    type: UserDto,
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid amount, self-transfer, or insufficient funds',
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Unauthorized',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'User not found',
  })
  transfer(
    @Body() transferDto: TransferDto,
    @CurrentUser() current: JwtPayload,
  ) {
    return this.usersService.transfer(transferDto, current.sub);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Обновить пользователя' })
  @ApiResponse({
    status: 200,
    description: 'Пользователь обновлён',
    type: UserDto,
  })
  @ApiResponse({ status: 400, description: 'Пустое тело запроса' })
  @ApiResponse({ status: 401, description: 'Не авторизован' })
  @ApiResponse({ status: 403, description: 'Нет доступа' })
  @ApiResponse({ status: 404, description: 'Пользователь не найден' })
  @ApiResponse({ status: 409, description: 'Логин или email уже заняты' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() user: UpdateUserDto,
    @CurrentUser() current: JwtPayload,
  ) {
    return this.usersService.update(id, user, current.sub);
  }

  @Patch(':id/change-password')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Сменить пароль' })
  @ApiResponse({ status: 204, description: 'Пароль изменён' })
  @ApiResponse({ status: 400, description: 'Некорректные данные' })
  @ApiResponse({
    status: 401,
    description: 'Неверный текущий пароль или не авторизован',
  })
  @ApiResponse({ status: 403, description: 'Нет доступа' })
  @ApiResponse({ status: 404, description: 'Пользователь не найден' })
  changePassword(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ChangePasswordDto,
    @CurrentUser() current: JwtPayload,
  ) {
    return this.usersService.changePassword(id, dto, current.sub);
  }

  @Get()
  @ApiOperation({ summary: 'Получить всех пользователей' })
  @ApiResponse({
    status: 200,
    description: 'Список пользователей',
    type: PublicUserDto,
    isArray: true,
  })
  @ApiResponse({ status: 401, description: 'Не авторизован' })
  findAll(@Query() query: FindUsersQueryDto) {
    return this.usersService.findAll(query);
  }

  @Get('active-users')
  @ApiOperation({
    summary: 'Активные пользователи в заданном возрасте',
  })
  @ApiResponse({
    status: 200,
    type: ActiveUserDto,
    isArray: true,
  })
  @ApiResponse({ status: 400, description: 'Неверный промежуток возраста' })
  @ApiResponse({ status: 401, description: 'Не авторизован' })
  findActiveUsers(@Query() query: FindActiveUsersQueryDto) {
    return this.usersService.findActiveUsers(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Получить пользователя по ID' })
  @ApiResponse({
    status: 200,
    description: 'Публичный профиль пользователя',
    type: PublicUserDto,
  })
  @ApiResponse({ status: 401, description: 'Не авторизован' })
  @ApiResponse({ status: 404, description: 'Пользователь не найден' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.usersService.findOne(id);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Удалить пользователя (soft-delete)' })
  @ApiResponse({ status: 204, description: 'Пользователь удалён' })
  @ApiResponse({ status: 401, description: 'Не авторизован' })
  @ApiResponse({ status: 403, description: 'Нет доступа' })
  @ApiResponse({ status: 404, description: 'Пользователь не найден' })
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() current: JwtPayload,
  ) {
    return this.usersService.remove(id, current.sub);
  }
}
