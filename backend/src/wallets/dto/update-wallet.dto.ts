import { Transform } from 'class-transformer';
import { IsIn, IsOptional, IsString, Length } from 'class-validator';
import { trim } from '../../common/transforms';
import { WALLET_TYPES } from '../wallet.entity';

/** Chỉ cho sửa tên và loại. Số dư không sửa trực tiếp được để lịch sử thu chi luôn khớp với số dư. */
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
}
