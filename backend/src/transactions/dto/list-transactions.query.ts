import { Transform, Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
} from 'class-validator';
import { trim } from '../../common/transforms';

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export class ListTransactionsQuery {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  walletId?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  categoryId?: number;

  @IsOptional()
  @IsIn(['income', 'expense'], { message: 'type phải là income hoặc expense' })
  type?: 'income' | 'expense';

  @IsOptional()
  @Matches(DATE, { message: 'from phải có dạng YYYY-MM-DD' })
  from?: string;

  @IsOptional()
  @Matches(DATE, { message: 'to phải có dạng YYYY-MM-DD' })
  to?: string;

  /** Tìm trong ghi chú. */
  @IsOptional()
  @Transform(trim)
  @IsString()
  q?: string;
}
