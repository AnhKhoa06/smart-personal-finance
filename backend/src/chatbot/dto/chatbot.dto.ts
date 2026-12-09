import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsOptional,
  IsString,
  Length,
  ValidateNested,
} from 'class-validator';
import { trim } from '../../common/transforms';
import { CreateTransactionDto } from '../../transactions/dto/create-transaction.dto';
import { CreateTransferDto } from '../../transfers/dto/create-transfer.dto';

export class ChatHistoryItemDto {
  @IsIn(['user', 'assistant'])
  role: 'user' | 'assistant';

  @Transform(trim)
  @IsString()
  @Length(1, 1500)
  content: string;
}

export class ChatMessageDto {
  @Transform(trim)
  @IsString({ message: 'Tin nhắn phải là chuỗi ký tự' })
  @Length(1, 1000, { message: 'Tin nhắn phải từ 1 đến 1000 ký tự' })
  message: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(0, 60)
  route?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(8)
  @ValidateNested({ each: true })
  @Type(() => ChatHistoryItemDto)
  history?: ChatHistoryItemDto[];
}

export class ExecuteChatActionsDto {
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => CreateTransactionDto)
  transactions?: CreateTransactionDto[];

  @IsOptional()
  @ValidateNested()
  @Type(() => CreateTransferDto)
  transfer?: CreateTransferDto;
}
