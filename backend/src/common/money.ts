/** Đổi số tiền sang đơn vị 1/100 (số nguyên) để cộng trừ không bị sai số số thực. */
export const toCents = (n: number) => Math.round(n * 100);

/** Ngày hôm nay theo giờ Việt Nam, dạng YYYY-MM-DD. */
export const todayVN = () =>
  new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });

/** YYYY-MM-DD có phải ngày có thật không (loại 2026-02-31). */
export function isRealDate(s: string) {
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}
