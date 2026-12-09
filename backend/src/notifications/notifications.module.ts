import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { BudgetsModule } from '../budgets/budgets.module';
import { GoalsModule } from '../goals/goals.module';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';
import { InsightsModule } from '../insights/insights.module';

@Module({
  imports: [BudgetsModule, GoalsModule, InsightsModule, JwtModule.register({})],
  controllers: [NotificationsController],
  providers: [NotificationsService],
})
export class NotificationsModule {}
