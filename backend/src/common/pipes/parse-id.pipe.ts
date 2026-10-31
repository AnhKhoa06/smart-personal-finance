import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';

/** Đọc mã (id) từ đường dẫn: chỉ nhận số nguyên dương nằm trong phạm vi kiểu int của PostgreSQL. */
@Injectable()
export class ParseIdPipe implements PipeTransform<string, number> {
  transform(value: string): number {
    if (!/^\d{1,10}$/.test(value)) {
      throw new BadRequestException('Mã không hợp lệ');
    }
    const id = Number(value);
    if (id < 1 || id > 2_147_483_647) {
      throw new BadRequestException('Mã không hợp lệ');
    }
    return id;
  }
}
