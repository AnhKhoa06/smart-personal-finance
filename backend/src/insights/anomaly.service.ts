import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { Category } from '../categories/category.entity';
import { Transaction } from '../transactions/transaction.entity';
import {
  monthlyTotals,
  monthOf,
  shiftDate,
  shiftMonth,
  todayIso,
  vnd,
} from './stats';

export type Anomaly = {
  id: string;
  type: 'anomaly_tx' | 'anomaly_month' | 'anomaly_freq';
  title: string;
  message: string;
  link: string;
};

type Found = Anomaly & { weight: number };

// Có thể chỉnh các ngưỡng này cho nhạy hơn hoặc êm hơn
const RECENT_DAYS = 7; // chỉ xét giao dịch trong 7 ngày gần nhất
const HISTORY_DAYS = 90; // lịch sử dùng làm mốc so sánh
const MIN_HISTORY = 5; // danh mục cần ít nhất ngần này giao dịch trước đó
const MIN_TX_AMOUNT = 50_000; // khoản nhỏ hơn thì bỏ qua
const STD_FACTOR = 2; // vượt trung bình + 2 độ lệch chuẩn
const MIN_RATIO = 1.5; // và ít nhất 1,5 lần trung bình
const MONTH_RATIO = 1.8; // đã chi gấp 1,8 lần mức "đáng lẽ đến lúc này"
const MONTH_MIN_EXTRA = 100_000;
const MIN_MONTH_FRACTION = 0.2; // đầu tháng quá sớm thì chưa đủ cơ sở
const FREQ_WEEKS = 8; // so tần suất 7 ngày gần nhất với 8 tuần trước
const MIN_FREQ_RECENT = 4; // ít nhất 4 lần/tuần mới coi là lặp dày
const FREQ_RATIO = 2; // gấp đôi trung bình tuần trước đó
const MAX_ITEMS = 5;

@Injectable()
export class AnomalyService {
  constructor(
    @InjectRepository(Transaction) private readonly tx: Repository<Transaction>,
    @InjectRepository(Category)
    private readonly categories: Repository<Category>,
  ) {}

  async detect(userId: number): Promise<Anomaly[]> {
    const cats = await this.categories.find({
      where: [{ userId: IsNull() }, { userId }],
    });
    const names = new Map(cats.map((c) => [c.id, c.name]));

    const [large, high, freq] = await Promise.all([
      this.largeTransactions(userId, names),
      this.highMonths(userId, names),
      this.highFrequency(userId, names),
    ]);

    return [...large, ...high, ...freq]
      .sort((a, b) => b.weight - a.weight)
      .slice(0, MAX_ITEMS)
      .map(({ weight, ...item }) => item);
  }

  /** Một khoản chi lớn hơn hẳn thói quen của chính danh mục đó. */
  private async largeTransactions(userId: number, names: Map<number, string>) {
    const today = todayIso();
    const recentFrom = shiftDate(today, -(RECENT_DAYS - 1));
    const historyFrom = shiftDate(recentFrom, -HISTORY_DAYS);

    const rows = await this.tx
      .createQueryBuilder('t')
      .where('t.userId = :userId', { userId })
      .andWhere("t.type = 'expense'")
      .andWhere('t.transactionDate >= :from', { from: historyFrom })
      .getMany();

    const dateOf = (t: Transaction) => String(t.transactionDate).slice(0, 10);
    const byCategory = new Map<number, Transaction[]>();
    for (const t of rows) {
      const list = byCategory.get(t.categoryId) ?? [];
      list.push(t);
      byCategory.set(t.categoryId, list);
    }

    const found: Found[] = [];
    for (const r of rows) {
      const date = dateOf(r);
      const amount = Number(r.amount);
      if (date < recentFrom || amount < MIN_TX_AMOUNT) continue;

      const from = shiftDate(date, -HISTORY_DAYS);
      const history = (byCategory.get(r.categoryId) ?? [])
        .filter((x) => x.id !== r.id && dateOf(x) < date && dateOf(x) >= from)
        .map((x) => Number(x.amount));
      if (history.length < MIN_HISTORY) continue;

      const mean = history.reduce((s, v) => s + v, 0) / history.length;
      const variance =
        history.reduce((s, v) => s + (v - mean) ** 2, 0) / history.length;
      const limit = mean + STD_FACTOR * Math.sqrt(variance);
      if (amount <= limit || amount < mean * MIN_RATIO) continue;

      const name = names.get(r.categoryId) ?? 'Khác';
      const ratio = (amount / mean).toLocaleString('vi-VN', {
        maximumFractionDigits: 1,
      });
      const note = r.description ? ` ("${r.description}")` : '';
      found.push({
        id: `anomaly-tx-${r.id}`,
        type: 'anomaly_tx',
        title: `Khoản chi bất thường ở "${name}"`,
        message:
          `${vnd(amount)}${note} vào ${date.slice(8, 10)}/${date.slice(5, 7)}, ` +
          `cao gấp ${ratio} lần mức bạn thường chi cho mục này (trung bình ${vnd(mean)}).`,
        link: '/transactions',
        weight: amount - mean,
      });
    }
    return found;
  }

  /** Cả tháng này đang chi nhiều hơn hẳn so với trung bình các tháng trước. */
  private async highMonths(userId: number, names: Map<number, string>) {
    const today = todayIso();
    const month = monthOf(today);
    const [y, m] = month.split('-').map(Number);
    const day = Number(today.slice(8, 10));
    const fraction = day / new Date(y, m, 0).getDate();
    if (fraction < MIN_MONTH_FRACTION) return [];

    const totals = await monthlyTotals(this.tx, userId, shiftMonth(month, -3));
    const previous = [1, 2, 3].map((i) => shiftMonth(month, -i));

    const found: Found[] = [];
    for (const [categoryId, byMonth] of totals) {
      const spent = byMonth.get(month) ?? 0;
      const past = previous
        .map((p) => byMonth.get(p) ?? 0)
        .filter((v) => v > 0);
      if (past.length < 2) continue;

      const average = past.reduce((s, v) => s + v, 0) / past.length;
      const expected = average * fraction;
      if (
        spent < expected * MONTH_RATIO ||
        spent - expected < MONTH_MIN_EXTRA
      ) {
        continue;
      }

      const name = names.get(categoryId) ?? 'Khác';
      found.push({
        id: `anomaly-month-${categoryId}-${month}`,
        type: 'anomaly_month',
        title: `Chi tiêu "${name}" tháng này cao bất thường`,
        message:
          `Đã chi ${vnd(spent)} sau ${day} ngày, trong khi trung bình cả tháng ` +
          `của ${past.length} tháng gần nhất là ${vnd(average)}.`,
        link: '/transactions',
        weight: spent - expected,
      });
    }
    return found;
  }

  /** Tần suất giao dịch 7 ngày gần nhất tăng đột biến (nhiều đơn nhỏ lặp lại). */
  private async highFrequency(userId: number, names: Map<number, string>) {
    const today = todayIso();
    const recentFrom = shiftDate(today, -(RECENT_DAYS - 1));
    const historyFrom = shiftDate(recentFrom, -FREQ_WEEKS * 7);

    const rows = await this.tx
      .createQueryBuilder('t')
      .select('t.categoryId', 'categoryId')
      .addSelect(
        'SUM(CASE WHEN t.transactionDate >= :recentFrom THEN 1 ELSE 0 END)::int',
        'recentCount',
      )
      .addSelect(
        'SUM(CASE WHEN t.transactionDate >= :recentFrom THEN t.amount ELSE 0 END)::text',
        'recentSum',
      )
      .addSelect(
        'SUM(CASE WHEN t.transactionDate < :recentFrom THEN 1 ELSE 0 END)::int',
        'pastCount',
      )
      .where('t.userId = :userId', { userId })
      .andWhere("t.type = 'expense'")
      .andWhere('t.transactionDate >= :historyFrom', { historyFrom })
      .setParameter('recentFrom', recentFrom)
      .groupBy('t.categoryId')
      .getRawMany<{
        categoryId: number;
        recentCount: number;
        recentSum: string;
        pastCount: number;
      }>();

    const found: Found[] = [];
    for (const r of rows) {
      const recent = Number(r.recentCount);
      const past = Number(r.pastCount);
      if (recent < MIN_FREQ_RECENT || past < MIN_HISTORY) continue;

      const avgWeekly = past / FREQ_WEEKS;
      if (recent < avgWeekly * FREQ_RATIO) continue;

      const categoryId = Number(r.categoryId);
      const name = names.get(categoryId) ?? 'Khác';
      const avgLabel = avgWeekly.toLocaleString('vi-VN', {
        maximumFractionDigits: 1,
      });
      found.push({
        id: `anomaly-freq-${categoryId}`,
        type: 'anomaly_freq',
        title: `Tần suất chi "${name}" tăng cao tuần này`,
        message:
          `Có ${recent} giao dịch (${vnd(Number(r.recentSum))}) trong 7 ngày qua, ` +
          `gấp đôi mức thường lệ (${avgLabel} lần/tuần).`,
        link: `/transactions?categoryId=${categoryId}&from=${recentFrom}`,
        weight: Number(r.recentSum) * 0.5,
      });
    }
    return found;
  }
}
