/** Chuẩn hóa để so khớp: viết thường, bỏ dấu tiếng Việt, bỏ ký tự đặc biệt. */
export function normalize(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Cụm từ có xuất hiện nguyên từ trong câu không ("com" không khớp trong "comlê"). */
export function containsPhrase(text: string, phrase: string): boolean {
  return ` ${text} `.includes(` ${phrase} `);
}
