import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  Min,
} from 'class-validator';

export class SavingsAiDto {
  @IsOptional()
  @IsArray({ message: 'Danh sách mục tiêu loại trừ không hợp lệ' })
  @ArrayMaxSize(50)
  @Transform(({ value }: { value: unknown }) =>
    Array.isArray(value) ? value.map(Number) : value,
  )
  @IsInt({ each: true, message: 'ID mục tiêu không hợp lệ' })
  @Min(1, { each: true, message: 'ID mục tiêu không hợp lệ' })
  excluded?: number[];

  @IsOptional()
  @IsBoolean()
  refresh?: boolean;
}

export class AnomaliesAiDto {
  @IsOptional()
  @IsBoolean()
  refresh?: boolean;
}
