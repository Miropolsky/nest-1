import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { InternalApiKeyGuard } from '../auth/internal-api-key.guard.js';
import { SendTestNotificationDto } from './dto/send-test-notification.dto.js';
import { TransferNotificationService } from './transfer-notification.service.js';

@Controller('notifications')
export class NotificationController {
  constructor(
    private readonly transferNotificationService: TransferNotificationService,
  ) {}

  @Post('test')
  @UseGuards(InternalApiKeyGuard)
  sendTestNotification(@Body() body: SendTestNotificationDto) {
    return this.transferNotificationService.sendTest(body.userId, body.payload);
  }

  @Get('history/:eventId')
  @UseGuards(InternalApiKeyGuard)
  getByEventId(@Param('eventId') eventId: string) {
    return this.transferNotificationService.getByEventId(eventId);
  }
}
