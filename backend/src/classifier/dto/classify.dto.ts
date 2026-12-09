import { Transform } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsString,
  Length,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';
import { trim } from '../../common/transforms';
import { CATEGORY_TYPES } from '../../categories/category.entity';

export class ClassifyDto {
  @Transform(trim)
  @IsString({ message: 'Ghi chú phải là chuỗi ký tự' })
  @Length(1, 255, { message: 'Ghi chú dài từ 1 đến 255 ký tự' })
  text: string;

  @IsIn(CATEGORY_TYPES, { message: 'Loại phải là expense hoặc income' })
  type: (typeof CATEGORY_TYPES)[number];
}

export class LearnDto {
  @Transform(trim)
  @IsString({ message: 'Ghi chú phải là chuỗi ký tự' })
  @Length(1, 255, { message: 'Ghi chú dài từ 1 đến 255 ký tự' })
  text: string;

  @IsInt({ message: 'Danh mục không hợp lệ' })
  @Min(1, { message: 'Danh mục không hợp lệ' })
  categoryId: number;
}

export class ScanReceiptDto {
  @IsString({ message: 'Ảnh hóa đơn không hợp lệ' })
  @MaxLength(1_800_000, { message: 'Ảnh quá lớn, vui lòng chọn ảnh nhỏ hơn' })
  @Matches(
    /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/,
    { message: 'Ảnh phải có định dạng JPEG, PNG hoặc WebP' },
  )
  image: string;
}

export class ParseTextDto {
  @Transform(trim)
  @IsString({ message: 'Nội dung phải là chuỗi ký tự' })
  @Length(2, 300, { message: 'Nội dung dài từ 2 đến 300 ký tự' })
  text: string;
}
