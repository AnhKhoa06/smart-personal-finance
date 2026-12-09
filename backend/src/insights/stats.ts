import { Repository } from 'typeorm';
import { Transaction } from '../transactions/transaction.entity';

export const vnd = (n: number) => `${Math.round(n).toLocaleString('vi-VN')} ₫`;

export const todayIso = () => new Date().toLocaleDateString('en-CA');

export const monthOf = (date: string) => date.slice(0, 7);

/** Cộng/trừ số ngày cho ngày dạng 'YYYY-MM-DD'. */
export function shiftDate(date: string, days: number) {
  const d = new Date(`${date}T12:00:00`);
  d.setDate(d.getDate() + days);
  return d.toLocaleDateString('en-CA');
}

/** Cộng/trừ số tháng cho tháng dạng 'YYYY-MM'. */
export function shiftMonth(month: string, delta: number) {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/**
 * Tổng chi theo (danh mục, tháng) từ tháng `fromMonth` đến nay.
 * Kết quả: categoryId -> (tháng 'YYYY-MM' -> tổng chi).
 */
export async function monthlyTotals(
  repo: Repository<Transaction>,
  userId: number,
  fromMonth: string,
) {
  const rows = await repo
    .createQueryBuilder('t')
    .select('t.categoryId', 'categoryId')
    .addSelect("TO_CHAR(t.transactionDate, 'YYYY-MM')", 'month')
    .addSelect('COALESCE(SUM(t.amount), 0)::text', 'total')
    .where('t.userId = :userId', { userId })
    .andWhere("t.type = 'expense'")
    .andWhere('t.transactionDate >= :from', { from: `${fromMonth}-01` })
    .groupBy('t.categoryId')
    .addGroupBy("TO_CHAR(t.transactionDate, 'YYYY-MM')")
    .getRawMany<{ categoryId: number; month: string; total: string }>();

  const out = new Map<number, Map<string, number>>();
  for (const r of rows) {
    const id = Number(r.categoryId);
    if (!out.has(id)) out.set(id, new Map());
    out.get(id)!.set(r.month, Number(r.total));
  }
  return out;
}
