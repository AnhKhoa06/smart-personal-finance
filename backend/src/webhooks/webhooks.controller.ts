import {
  Body,
  Controller,
  Headers,
  HttpCode,
  Post,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import {
  type GpmPayWebhookPayload,
  WebhooksService,
} from './webhooks.service';

@Controller('webhooks')
export class WebhooksController {
  constructor(private readonly webhooks: WebhooksService) {}

  @Post('gpmpay')
  @HttpCode(200)
  gpmPay(
    @Req() req: Request & { rawBody?: Buffer },
    @Headers('x-gpmpay-signature') signature: string | undefined,
    @Headers('authorization') authorization: string | undefined,
    @Body() body: GpmPayWebhookPayload,
  ) {
    const rawBody = req.rawBody
      ? req.rawBody.toString('utf8')
      : JSON.stringify(body ?? {});
    this.webhooks.verifyGpmPayRequest(rawBody, signature, authorization);
    return this.webhooks.handleGpmPay(body);
  }
}
