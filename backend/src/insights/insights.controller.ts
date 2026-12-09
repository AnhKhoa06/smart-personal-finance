import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  CurrentUser,
  type AuthUser,
} from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { AnomaliesAiDto, SavingsAiDto } from './dto/insights-ai.dto';
import { InsightsAiService } from './insights-ai.service';
import { SavingsService } from './savings.service';

@Controller('insights')
@UseGuards(JwtAuthGuard)
export class InsightsController {
  constructor(
    private readonly savings: SavingsService,
    private readonly ai: InsightsAiService,
  ) {}

  /** exclude: danh sách id mục tiêu bị bỏ tích, ví dụ ?exclude=3,5 */
  @Get('savings')
  savingsAdvice(
    @CurrentUser() user: AuthUser,
    @Query('exclude') exclude?: string,
  ) {
    const ids = (exclude ?? '')
      .split(',')
      .map(Number)
      .filter((n) => Number.isInteger(n) && n > 0);
    return this.savings.advice(user.id, ids);
  }

  @Post('savings/ai')
  @HttpCode(HttpStatus.OK)
  savingsAi(@CurrentUser() user: AuthUser, @Body() dto: SavingsAiDto) {
    return this.ai.analyzeSavings(
      user.id,
      dto.excluded ?? [],
      dto.refresh ?? false,
    );
  }

  @Post('anomalies/ai')
  @HttpCode(HttpStatus.OK)
  anomaliesAi(@CurrentUser() user: AuthUser, @Body() dto: AnomaliesAiDto) {
    return this.ai.analyzeAnomalies(user.id, dto.refresh ?? false);
  }
}
