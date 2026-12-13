import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Category } from '../categories/category.entity';
import { ClassifierModule } from '../classifier/classifier.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { Transaction } from '../transactions/transaction.entity';
import { Wallet } from '../wallets/wallet.entity';
import { WalletsModule } from '../wallets/wallets.module';
import { GpmPayOAuthService } from './gpmpay-oauth.service';
import { WebhooksController } from './webhooks.controller';
import { WebhooksService } from './webhooks.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Wallet, Transaction, Category]),
    JwtModule.register({}),
    WalletsModule,
    ClassifierModule,
    NotificationsModule,
  ],
  controllers: [WebhooksController],
  providers: [WebhooksService, GpmPayOAuthService],
})
export class WebhooksModule {}
