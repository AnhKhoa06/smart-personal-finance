import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  Length,
  Max,
  Min,
} from 'class-validator';
import { MAX_MONEY } from '../../common/decimal.transformer';
import { trim } from '../../common/transforms';
import { WALLET_TYPES } from '../wallet.entity';

export class CreateWalletDto {
  @Transform(trim)
  @IsString({ message: 'Tên ví phải là chuỗi ký tự' })
  @Length(1, 100, { message: 'Tên ví dài từ 1 đến 100 ký tự' })
  name: string;

  @IsIn(WALLET_TYPES, {
    message:
      'Loại ví phải là cash (tiền mặt), bank (ngân hàng) hoặc e_wallet (ví điện tử)',
  })
  type: (typeof WALLET_TYPES)[number];

  /** Số dư ban đầu, bỏ trống thì là 0. Sau này số dư chỉ thay đổi qua giao dịch và chuyển tiền. */
  @IsOptional()
  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'Số dư phải là số, tối đa 2 chữ số thập phân' },
  )
  @Min(0, { message: 'Số dư không được âm' })
  @Max(MAX_MONEY, { message: 'Số dư vượt quá giới hạn cho phép' })
  balance?: number;

  @IsOptional()
  @Transform(trim)
  @IsString({ message: 'Mã ngân hàng phải là chuỗi ký tự' })
  @Length(0, 20, { message: 'Mã ngân hàng tối đa 20 ký tự' })
  bankCode?: string | null;

  @IsOptional()
  @Transform(trim)
  @IsString({ message: 'Số tài khoản phải là chuỗi ký tự' })
  @Length(0, 40, { message: 'Số tài khoản tối đa 40 ký tự' })
  bankAccountNumber?: string | null;

  @IsOptional()
  @IsBoolean({ message: 'Trạng thái tự động đồng bộ phải là boolean' })
  autoSyncEnabled?: boolean;
}
