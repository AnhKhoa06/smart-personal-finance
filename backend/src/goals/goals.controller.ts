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
  UseGuards,
} from "@nestjs/common";
import {
  CurrentUser,
  type AuthUser,
} from "../common/decorators/current-user.decorator";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { ParseIdPipe } from "../common/pipes/parse-id.pipe";
import { CreateGoalDto, DepositDto, UpdateGoalDto } from "./dto/goal.dto";
import { GoalsService } from "./goals.service";

@Controller("goals")
@UseGuards(JwtAuthGuard)
export class GoalsController {
  constructor(private readonly goals: GoalsService) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.goals.list(user.id);
  }

  @Get(":id")
  findOne(@CurrentUser() user: AuthUser, @Param("id", ParseIdPipe) id: number) {
    return this.goals.findOne(user.id, id);
  }

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateGoalDto) {
    return this.goals.create(user.id, dto);
  }

  @Patch(":id")
  update(
    @CurrentUser() user: AuthUser,
    @Param("id", ParseIdPipe) id: number,
    @Body() dto: UpdateGoalDto,
  ) {
    return this.goals.update(user.id, id, dto);
  }

  @Post(":id/deposit")
  @HttpCode(HttpStatus.OK)
  deposit(
    @CurrentUser() user: AuthUser,
    @Param("id", ParseIdPipe) id: number,
    @Body() dto: DepositDto,
  ) {
    return this.goals.deposit(user.id, id, dto);
  }

  @Delete(":id")
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @CurrentUser() user: AuthUser,
    @Param("id", ParseIdPipe) id: number,
  ) {
    await this.goals.remove(user.id, id);
  }
}
