import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { CurrentUser, type AuthUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { GpmPayOAuthService } from './gpmpay-oauth.service';
import {
  type GpmPayWebhookPayload,
  WebhooksService,
} from './webhooks.service';

@Controller('webhooks')
export class WebhooksController {
  constructor(
    private readonly webhooks: WebhooksService,
    private readonly gpmOAuth: GpmPayOAuthService,
  ) {}

  @Post('gpmpay')
  @HttpCode(200)
  async gpmPay(
    @Req() req: Request & { rawBody?: Buffer },
    @Headers('x-gpmpay-signature') signature: string | undefined,
    @Headers('authorization') authorization: string | undefined,
    @Query('w') walletId: string | undefined,
    @Body() body: GpmPayWebhookPayload,
  ) {
    const rawBody = req.rawBody
      ? req.rawBody.toString('utf8')
      : JSON.stringify(body ?? {});
    await this.webhooks.verifyGpmPayRequest(
      rawBody,
      signature,
      authorization,
      walletId,
    );
    return this.webhooks.handleGpmPay(body);
  }

  @UseGuards(JwtAuthGuard)
  @Get('gpmpay/oauth/status')
  gpmPayOAuthStatus() {
    return this.gpmOAuth.getStatus();
  }

  @UseGuards(JwtAuthGuard)
  @Post('gpmpay/oauth/start')
  startGpmPayOAuth(@CurrentUser() user: AuthUser) {
    return this.gpmOAuth.startAuth(user.id);
  }

  @Get('gpmpay/oauth/callback')
  async gpmPayOAuthCallback(
    @Query('code') code: string | undefined,
    @Query('state') state: string | undefined,
    @Query('error') error: string | undefined,
    @Res() res: Response,
  ) {
    const redirectUrl = await this.gpmOAuth.handleCallback({
      code,
      state,
      error,
    });
    return res.redirect(redirectUrl);
  }
}
