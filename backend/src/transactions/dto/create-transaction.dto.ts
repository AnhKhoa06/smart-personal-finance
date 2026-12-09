import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  Length,
  Matches,
  Max,
  Min,
} from 'class-validator';
import { MAX_MONEY } from '../../common/decimal.transformer';
import { trim } from '../../common/transforms';

export class CreateTransactionDto {
  @IsInt({ message: 'Ví không hợp lệ' })
  @Min(1, { message: 'Ví không hợp lệ' })
  walletId: number;

  @IsInt({ message: 'Danh mục không hợp lệ' })
  @Min(1, { message: 'Danh mục không hợp lệ' })
  categoryId: number;

  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'Số tiền phải là số, tối đa 2 chữ số thập phân' },
  )
  @IsPositive({ message: 'Số tiền phải lớn hơn 0' })
  @Max(MAX_MONEY, { message: 'Số tiền vượt quá giới hạn cho phép' })
  amount: number;

  @IsOptional()
  @Transform(trim)
  @IsString({ message: 'Ghi chú phải là chuỗi ký tự' })
  @Length(0, 255, { message: 'Ghi chú tối đa 255 ký tự' })
  description?: string;

  /** Bỏ trống thì lấy hôm nay. */
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'Ngày phải có dạng YYYY-MM-DD' })
  transactionDate?: string;

  /** Frontend báo danh mục này do hệ thống tự gợi ý và người dùng giữ nguyên. */
  @IsOptional()
  @IsBoolean({ message: 'Giá trị không hợp lệ' })
  isAutoCategorized?: boolean;
}
