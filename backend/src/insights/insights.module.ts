import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BudgetsModule } from '../budgets/budgets.module';
import { Category } from '../categories/category.entity';
import { GeminiService } from '../common/gemini.service';
import { GoalsModule } from '../goals/goals.module';
import { Transaction } from '../transactions/transaction.entity';
import { AnomalyService } from './anomaly.service';
import { InsightsAiService } from './insights-ai.service';
import { InsightsController } from './insights.controller';
import { SavingsService } from './savings.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Transaction, Category]),
    GoalsModule,
    BudgetsModule,
    JwtModule.register({}),
  ],
  controllers: [InsightsController],
  providers: [AnomalyService, SavingsService, InsightsAiService, GeminiService],
  exports: [AnomalyService],
})
export class InsightsModule {}
