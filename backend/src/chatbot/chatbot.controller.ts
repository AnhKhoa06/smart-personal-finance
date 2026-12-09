import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  CurrentUser,
  type AuthUser,
} from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { ChatbotService } from './chatbot.service';
import { ChatMessageDto, ExecuteChatActionsDto } from './dto/chatbot.dto';

@Controller('chatbot')
@UseGuards(JwtAuthGuard)
export class ChatbotController {
  constructor(private readonly service: ChatbotService) {}

  @Post('message')
  @HttpCode(HttpStatus.OK)
  message(@CurrentUser() user: AuthUser, @Body() dto: ChatMessageDto) {
    return this.service.reply(user.id, dto);
  }

  @Post('execute')
  @HttpCode(HttpStatus.OK)
  execute(@CurrentUser() user: AuthUser, @Body() dto: ExecuteChatActionsDto) {
    return this.service.execute(user.id, dto);
  }
}
