import {
  Controller,
  Get,
  HttpCode,
  Post,
  Query,
  Sse,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { SkipThrottle } from '@nestjs/throttler';
import {
  CurrentUser,
  type AuthUser,
} from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { BankSyncEventsService } from './bank-sync-events.service';
import { NotificationsService } from './notifications.service';

@Controller('notifications')
export class NotificationsController {
  constructor(
    private readonly notifications: NotificationsService,
    private readonly events: BankSyncEventsService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  @Get()
  @UseGuards(JwtAuthGuard)
  list(@CurrentUser() user: AuthUser) {
    return this.notifications.list(user.id);
  }

  @Post('bank-sync-seen')
  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  markBankSyncSeen(@CurrentUser() user: AuthUser) {
    return this.notifications.markBankSyncSeen(user.id);
  }

  @Sse('stream')
  @SkipThrottle()
  async stream(@Query('token') token?: string) {
    if (!token) {
      throw new UnauthorizedException('Thiếu token xác thực');
    }
    try {
      const payload = await this.jwt.verifyAsync<{ sub: string }>(token, {
        secret: this.config.getOrThrow<string>('JWT_ACCESS_SECRET'),
      });
      return this.events.streamForUser(Number(payload.sub));
    } catch {
      throw new UnauthorizedException('Token không hợp lệ hoặc đã hết hạn');
    }
  }
}
