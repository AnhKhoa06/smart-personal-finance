import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  CurrentUser,
  type AuthUser,
} from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { ParseIdPipe } from '../common/pipes/parse-id.pipe';
import { BudgetsService } from './budgets.service';
import {
  CopyBudgetsDto,
  CreateBudgetDto,
  ListBudgetsQuery,
  UpdateBudgetDto,
} from './dto/budget.dto';

@Controller('budgets')
@UseGuards(JwtAuthGuard)
export class BudgetsController {
  constructor(private readonly budgets: BudgetsService) {}

  @Get()
  list(@CurrentUser() user: AuthUser, @Query() query: ListBudgetsQuery) {
    return this.budgets.list(user.id, query.month);
  }

  @Post('copy')
  @HttpCode(HttpStatus.OK)
  copy(@CurrentUser() user: AuthUser, @Body() dto: CopyBudgetsDto) {
    return this.budgets.copy(user.id, dto);
  }

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateBudgetDto) {
    return this.budgets.create(user.id, dto);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIdPipe) id: number,
    @Body() dto: UpdateBudgetDto,
  ) {
    return this.budgets.update(user.id, id, dto.amount);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIdPipe) id: number,
  ) {
    await this.budgets.remove(user.id, id);
  }
}
