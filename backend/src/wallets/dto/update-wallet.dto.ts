import { Transform } from 'class-transformer';
import { IsBoolean, IsIn, IsOptional, IsString, Length } from 'class-validator';
import { trim } from '../../common/transforms';
import { WALLET_TYPES } from '../wallet.entity';

/** Cho sửa tên, loại ví và cấu hình đồng bộ ngân hàng. Số dư không sửa trực tiếp được. */
export class UpdateWalletDto {
  @IsOptional()
  @Transform(trim)
  @IsString({ message: 'Tên ví phải là chuỗi ký tự' })
  @Length(1, 100, { message: 'Tên ví dài từ 1 đến 100 ký tự' })
  name?: string;

  @IsOptional()
  @IsIn(WALLET_TYPES, {
    message:
      'Loại ví phải là cash (tiền mặt), bank (ngân hàng) hoặc e_wallet (ví điện tử)',
  })
  type?: (typeof WALLET_TYPES)[number];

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
