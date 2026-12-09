import { Transform } from 'class-transformer';
import {
  IsInt,
  IsISO8601,
  IsNumber,
  IsOptional,
  IsString,
  Length,
  Max,
  Min,
} from 'class-validator';
import { MAX_MONEY } from '../../common/decimal.transformer';
import { trim } from '../../common/transforms';

const MONEY = { maxDecimalPlaces: 2 };

export class CreateGoalDto {
  @Transform(trim)
  @IsString({ message: 'Tên mục tiêu phải là chuỗi ký tự' })
  @Length(1, 100, { message: 'Tên mục tiêu dài từ 1 đến 100 ký tự' })
  name: string;

  @IsNumber(MONEY, {
    message: 'Số tiền mục tiêu phải là số, tối đa 2 chữ số thập phân',
  })
  @Min(1, { message: 'Số tiền mục tiêu phải lớn hơn 0' })
  @Max(MAX_MONEY, { message: 'Số tiền mục tiêu vượt quá giới hạn cho phép' })
  targetAmount: number;

  @IsISO8601({ strict: true }, { message: 'Hạn chót phải có dạng YYYY-MM-DD' })
  deadline: string;

  /** Số tiền đã có sẵn khi tạo mục tiêu, bỏ trống thì là 0. */
  @IsOptional()
  @IsNumber(MONEY, {
    message: 'Số tiền đã có phải là số, tối đa 2 chữ số thập phân',
  })
  @Min(0, { message: 'Số tiền đã có không được âm' })
  @Max(MAX_MONEY, { message: 'Số tiền đã có vượt quá giới hạn cho phép' })
  savedAmount?: number;
}

export class UpdateGoalDto {
  @IsOptional()
  @Transform(trim)
  @IsString({ message: 'Tên mục tiêu phải là chuỗi ký tự' })
  @Length(1, 100, { message: 'Tên mục tiêu dài từ 1 đến 100 ký tự' })
  name?: string;

  @IsOptional()
  @IsNumber(MONEY, {
    message: 'Số tiền mục tiêu phải là số, tối đa 2 chữ số thập phân',
  })
  @Min(1, { message: 'Số tiền mục tiêu phải lớn hơn 0' })
  @Max(MAX_MONEY, { message: 'Số tiền mục tiêu vượt quá giới hạn cho phép' })
  targetAmount?: number;

  @IsOptional()
  @IsISO8601({ strict: true }, { message: 'Hạn chót phải có dạng YYYY-MM-DD' })
  deadline?: string;
}

export class DepositDto {
  /** Số tiền góp thêm (dương). */
  @IsNumber(MONEY, { message: 'Số tiền phải là số, tối đa 2 chữ số thập phân' })
  @Min(0.01, { message: 'Số tiền góp phải lớn hơn 0' })
  @Max(MAX_MONEY, { message: 'Số tiền vượt quá giới hạn cho phép' })
  amount: number;
  /** Ví bị trừ tiền. Bỏ trống thì chỉ ghi nhận vào mục tiêu. */
  @IsOptional()
  @IsInt({ message: 'Ví không hợp lệ' })
  @Min(1, { message: 'Ví không hợp lệ' })
  walletId?: number;
}
