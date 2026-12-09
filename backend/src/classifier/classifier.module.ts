import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Category } from '../categories/category.entity';
import { GeminiService } from '../common/gemini.service';
import { Wallet } from '../wallets/wallet.entity';
import { CategoryKeyword } from './category-keyword.entity';
import { ClassifierController } from './classifier.controller';
import { ClassifierService } from './classifier.service';
import { LlmClassifierService } from './llm-classifier.service';
import { ReceiptScannerService } from './receipt-scanner.service';
import { TextParserService } from './text-parser.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([CategoryKeyword, Category, Wallet]),
    JwtModule.register({}),
  ],
  controllers: [ClassifierController],
  providers: [
    ClassifierService,
    LlmClassifierService,
    ReceiptScannerService,
    TextParserService,
    GeminiService,
  ],
  exports: [ClassifierService],
})
export class ClassifierModule {}
