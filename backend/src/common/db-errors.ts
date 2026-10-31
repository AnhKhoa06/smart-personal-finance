type DbError = { code?: string; driverError?: { code?: string } };

function codeOf(error: unknown) {
  const e = error as DbError;
  return e?.code ?? e?.driverError?.code;
}

/** Vi phạm ràng buộc UNIQUE (ví dụ trùng tên ví). */
export const isUniqueViolation = (error: unknown) => codeOf(error) === '23505';

/** Vi phạm khóa ngoại (ví dụ xóa ví đang được giao dịch tham chiếu). */
export const isForeignKeyViolation = (error: unknown) =>
  codeOf(error) === '23503';
