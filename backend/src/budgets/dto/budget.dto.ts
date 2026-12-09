import {
  IsInt,
  IsNumber,
  IsOptional,
  Matches,
  Max,
  Min,
} from 'class-validator';
import { MAX_MONEY } from '../../common/decimal.transformer';

const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
const MONTH_MSG = 'Tháng phải có dạng YYYY-MM';

export class CreateBudgetDto {
  @IsInt({ message: 'Danh mục không hợp lệ' })
  @Min(1, { message: 'Danh mục không hợp lệ' })
  categoryId: number;

  @Matches(MONTH_RE, { message: MONTH_MSG })
  month: string;

  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'Hạn mức phải là số, tối đa 2 chữ số thập phân' },
  )
  @Min(1, { message: 'Hạn mức phải lớn hơn 0' })
  @Max(MAX_MONEY, { message: 'Hạn mức vượt quá giới hạn cho phép' })
  amount: number;
}

export class UpdateBudgetDto {
  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'Hạn mức phải là số, tối đa 2 chữ số thập phân' },
  )
  @Min(1, { message: 'Hạn mức phải lớn hơn 0' })
  @Max(MAX_MONEY, { message: 'Hạn mức vượt quá giới hạn cho phép' })
  amount: number;
}

export class ListBudgetsQuery {
  /** Bỏ trống thì lấy tháng hiện tại. */
  @IsOptional()
  @Matches(MONTH_RE, { message: MONTH_MSG })
  month?: string;
}

export class CopyBudgetsDto {
  @Matches(MONTH_RE, { message: MONTH_MSG })
  from: string;

  @Matches(MONTH_RE, { message: MONTH_MSG })
  to: string;
}
