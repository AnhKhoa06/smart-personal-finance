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
import { ClassifierService } from './classifier.service';
import {
  ClassifyDto,
  LearnDto,
  ParseTextDto,
  ScanReceiptDto,
} from './dto/classify.dto';
import { ReceiptScannerService } from './receipt-scanner.service';
import { TextParserService } from './text-parser.service';

@Controller('classify')
@UseGuards(JwtAuthGuard)
export class ClassifierController {
  constructor(
    private readonly classifier: ClassifierService,
    private readonly receipts: ReceiptScannerService,
    private readonly textParser: TextParserService,
  ) {}

  /** Gợi ý danh mục từ ghi chú. */
  @Post()
  @HttpCode(HttpStatus.OK)
  suggest(@CurrentUser() user: AuthUser, @Body() dto: ClassifyDto) {
    return this.classifier.suggest(user.id, dto.text, dto.type);
  }

  /** Tách giao dịch từ câu nói / câu nhập tự nhiên (Gemini). */
  @Post('parse')
  @HttpCode(HttpStatus.OK)
  parseText(@CurrentUser() user: AuthUser, @Body() dto: ParseTextDto) {
    return this.textParser.parse(user.id, dto.text);
  }

  /** Trích xuất thông tin giao dịch từ ảnh hóa đơn / biên lai (Gemini Vision). */
  @Post('receipt')
  @HttpCode(HttpStatus.OK)
  scanReceipt(@CurrentUser() user: AuthUser, @Body() dto: ScanReceiptDto) {
    return this.receipts.scan(user.id, dto.image);
  }

  /** Dạy hệ thống: ghi chú này thuộc danh mục này. */
  @Post('learn')
  @HttpCode(HttpStatus.NO_CONTENT)
  async learn(@CurrentUser() user: AuthUser, @Body() dto: LearnDto) {
    await this.classifier.learn(user.id, dto.text, dto.categoryId);
  }
}
