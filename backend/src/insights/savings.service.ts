import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { BudgetsService } from '../budgets/budgets.service';
import { Category } from '../categories/category.entity';
import { normalize } from '../classifier/text';
import { GoalsService } from '../goals/goals.service';
import { Transaction } from '../transactions/transaction.entity';
import { monthlyTotals, monthOf, shiftMonth, todayIso } from './stats';

// Các khoản thiết yếu: không đề xuất cắt giảm. Thêm bớt tùy ý (viết không dấu).
const ESSENTIAL = [
  'nha o',
  'tien nha',
  'thue nha',
  'hoa don',
  'dien nuoc',
  'suc khoe',
  'y te',
  'giao duc',
  'hoc phi',
  'bao hiem',
  'tra no',
];

const SHORT_DEADLINE_DAYS = 30; // hạn dưới 30 ngày: cắt giảm chi tiêu không kịp bù
const DEFAULT_PCT = 15;
const MIN_PCT = 5;
const MAX_PCT = 30;
const PCT_STEP = 5;
const MIN_AVERAGE = 100_000; // danh mục chi quá ít thì không đáng gợi ý
const MAX_TIPS = 3;
const ROUND_TO = 10_000;

export type SavingsTip = {
  categoryId: number;
  categoryName: string;
  average: number; // trung bình mỗi tháng
  thisMonth: number; // đã chi tháng này
  saveAmount: number; // dành ra được mỗi tháng
  limit: number; // mức chi nên giữ dưới mỗi tháng
  budgetId: number | null; // ngân sách tháng này đã đặt cho mục này (nếu có)
  budgetAmount: number | null;
};

/** Mục tiêu còn đủ thời gian để bù bằng cách cắt giảm chi tiêu (có thể tích chọn). */
export type SavingsGoal = {
  id: number;
  name: string;
  daysLeft: number;
  remaining: number;
  monthlyNeeded: number;
};

/** Mục tiêu hạn dưới 30 ngày hoặc quá hạn: không tính vào kế hoạch cắt giảm. */
export type UrgentGoal = {
  id: number;
  name: string;
  daysLeft: number;
  remaining: number;
  status: string;
};

export type SavingsAdvice = {
  /** none = chưa có mục tiêu, short = chỉ còn mục tiêu gấp/quá hạn, normal = có gợi ý */
  mode: 'none' | 'short' | 'normal';
  goals: SavingsGoal[];
  selectedIds: number[];
  urgent: UrgentGoal[];
  tips: SavingsTip[];
  cutPercent: number;
  totalNeeded: number; // tổng số cần góp mỗi tháng của các mục tiêu đang chọn
  totalSaving: number;
  coverage: number | null;
  monthsUsed: number;
};

@Injectable()
export class SavingsService {
  constructor(
    @InjectRepository(Transaction) private readonly tx: Repository<Transaction>,
    @InjectRepository(Category)
    private readonly categories: Repository<Category>,
    private readonly goals: GoalsService,
    private readonly budgets: BudgetsService,
  ) {}

  /** exclude: các mục tiêu người dùng bỏ tích. Mục tiêu mới mặc định được tính. */
  async advice(userId: number, exclude: number[] = []): Promise<SavingsAdvice> {
    const { items } = await this.goals.list(userId);
    const open = items.filter((g) => g.status !== 'completed');

    const eligible: SavingsGoal[] = [];
    const urgent: UrgentGoal[] = [];
    for (const g of [...open].sort((a, b) => a.daysLeft - b.daysLeft)) {
      const need = g.monthlyNeeded !== null ? Math.ceil(g.monthlyNeeded) : 0;
      if (
        g.status === 'active' &&
        g.daysLeft >= SHORT_DEADLINE_DAYS &&
        need > 0
      ) {
        eligible.push({
          id: g.id,
          name: g.name,
          daysLeft: g.daysLeft,
          remaining: g.remaining,
          monthlyNeeded: need,
        });
      } else {
        urgent.push({
          id: g.id,
          name: g.name,
          daysLeft: g.daysLeft,
          remaining: g.remaining,
          status: g.status,
        });
      }
    }

    const base = {
      goals: eligible,
      urgent,
      selectedIds: [] as number[],
      tips: [] as SavingsTip[],
      cutPercent: 0,
      totalNeeded: 0,
      totalSaving: 0,
      coverage: null as number | null,
      monthsUsed: 0,
    };
    if (open.length === 0) return { mode: 'none', ...base };
    if (eligible.length === 0) return { mode: 'short', ...base };

    const selected = eligible.filter((g) => !exclude.includes(g.id));
    const selectedIds = selected.map((g) => g.id);
    if (selected.length === 0) return { mode: 'normal', ...base, selectedIds };

    const need = selected.reduce((s, g) => s + g.monthlyNeeded, 0);

    const month = monthOf(todayIso());
    const previous = [1, 2, 3].map((i) => shiftMonth(month, -i));
    const totals = await monthlyTotals(this.tx, userId, previous[2]);

    const cats = await this.categories.find({
      where: [{ userId: IsNull() }, { userId }],
    });
    const nameOf = new Map(cats.map((c) => [c.id, c.name]));

    let monthsUsed = 0;
    const candidates: {
      categoryId: number;
      categoryName: string;
      average: number;
      thisMonth: number;
    }[] = [];

    for (const [categoryId, byMonth] of totals) {
      const name = nameOf.get(categoryId);
      if (!name) continue;
      const key = normalize(name);
      if (ESSENTIAL.some((e) => key.includes(e))) continue;

      const past = previous
        .map((p) => byMonth.get(p) ?? 0)
        .filter((v) => v > 0);
      if (past.length === 0) continue;
      monthsUsed = Math.max(monthsUsed, past.length);

      const average = Math.round(past.reduce((s, v) => s + v, 0) / past.length);
      if (average < MIN_AVERAGE) continue;

      candidates.push({
        categoryId,
        categoryName: name,
        average,
        thisMonth: byMonth.get(month) ?? 0,
      });
    }

    const top = candidates
      .sort((a, b) => b.average - a.average)
      .slice(0, MAX_TIPS);
    const sumAverage = top.reduce((s, t) => s + t.average, 0);

    // Mức giảm nhỏ nhất (theo bước 5%) đủ để đạt tổng số cần góp, kẹp trong [5%, 30%]
    let cutPercent = DEFAULT_PCT;
    if (need > 0 && sumAverage > 0) {
      const raw = Math.ceil(((need / sumAverage) * 100) / PCT_STEP) * PCT_STEP;
      cutPercent = Math.min(MAX_PCT, Math.max(MIN_PCT, raw));
    }

    const budgetOf = new Map(
      (await this.budgets.list(userId)).items.map((b) => [
        b.categoryId,
        { id: b.id, amount: Number(b.amount) },
      ]),
    );

    const tips: SavingsTip[] = top
      .map((t) => {
        const saveAmount =
          Math.floor((t.average * cutPercent) / 100 / ROUND_TO) * ROUND_TO;
        const budget = budgetOf.get(t.categoryId);
        return {
          ...t,
          saveAmount,
          limit: t.average - saveAmount,
          budgetId: budget?.id ?? null,
          budgetAmount: budget?.amount ?? null,
        };
      })
      .filter((t) => t.saveAmount > 0);

    const totalSaving = tips.reduce((s, t) => s + t.saveAmount, 0);
    const coverage =
      need > 0 ? Math.min(100, Math.round((totalSaving / need) * 100)) : null;

    return {
      mode: 'normal',
      goals: eligible,
      urgent,
      selectedIds,
      tips,
      cutPercent,
      totalNeeded: need,
      totalSaving,
      coverage,
      monthsUsed,
    };
  }
}
