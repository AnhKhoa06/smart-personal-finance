import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BudgetsModule } from '../budgets/budgets.module';
import { GoalsModule } from '../goals/goals.module';
import { InsightsModule } from '../insights/insights.module';
import { Transaction } from '../transactions/transaction.entity';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';
import { BankSyncEventsService } from './bank-sync-events.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Transaction]),
    BudgetsModule,
    GoalsModule,
    InsightsModule,
    JwtModule.register({}),
  ],
  controllers: [NotificationsController],
  providers: [NotificationsService, BankSyncEventsService],
  exports: [BankSyncEventsService],
})
export class NotificationsModule {}
