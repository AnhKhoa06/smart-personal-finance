/** Cắt khoảng trắng đầu và cuối chuỗi, dùng với @Transform của class-transformer. */
export const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;
