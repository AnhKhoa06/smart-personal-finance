import { Transform } from 'class-transformer';
import { IsIn, IsString, Length } from 'class-validator';
import { trim } from '../../common/transforms';
import { CATEGORY_TYPES } from '../category.entity';

export class CreateCategoryDto {
  @Transform(trim)
  @IsString({ message: 'Tên danh mục phải là chuỗi ký tự' })
  @Length(1, 50, { message: 'Tên danh mục dài từ 1 đến 50 ký tự' })
  name: string;

  @IsIn(CATEGORY_TYPES, {
    message: 'Loại phải là expense (chi tiêu) hoặc income (thu nhập)',
  })
  type: (typeof CATEGORY_TYPES)[number];
}

/** Chỉ cho đổi tên. Loại danh mục không đổi được vì sẽ làm sai các giao dịch đã ghi. */
export class UpdateCategoryDto {
  @Transform(trim)
  @IsString({ message: 'Tên danh mục phải là chuỗi ký tự' })
  @Length(1, 50, { message: 'Tên danh mục dài từ 1 đến 50 ký tự' })
  name: string;
}
