import { Transform } from 'class-transformer';
import {
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
} from 'class-validator';
import { trim } from '../../common/transforms';

export class UpdateProfileDto {
  @IsOptional()
  @Transform(trim)
  @IsString({ message: 'Tên phải là chuỗi ký tự' })
  @Length(2, 100, { message: 'Tên dài từ 2 đến 100 ký tự' })
  fullName?: string;

  /** Ảnh dạng data URL (JPEG đã thu nhỏ ở frontend). null = xóa ảnh, quay về ảnh tự tạo. */
  @IsOptional()
  @IsString({ message: 'Ảnh không hợp lệ' })
  @MaxLength(90000, { message: 'Ảnh quá lớn' })
  @Matches(/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/, {
    message: 'Ảnh phải là JPEG',
  })
  avatarUrl?: string | null;
}
