import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { MoreThanOrEqual, Repository } from 'typeorm';
import { BudgetsService } from '../budgets/budgets.service';
import { GoalsService } from '../goals/goals.service';
import { AnomalyService } from '../insights/anomaly.service';
import { Transaction } from '../transactions/transaction.entity';

export type AppNotification = {
  id: string;
  type:
    | 'budget_over'
    | 'budget_warning'
    | 'goal_overdue'
    | 'goal_due'
    | 'anomaly_tx'
    | 'anomaly_month'
    | 'anomaly_freq'
    | 'bank_sync';
  severity: 'danger' | 'warning' | 'info';
  title: string;
  message: string;
  link: string;
  unseen?: boolean;
};

const vnd = (n: number) => `${Math.round(n).toLocaleString('vi-VN')} ₫`;

@Injectable()
export class NotificationsService {
  constructor(
    @InjectRepository(Transaction)
    private readonly transactions: Repository<Transaction>,
    private readonly budgets: BudgetsService,
    private readonly goals: GoalsService,
    private readonly anomalies: AnomalyService,
  ) {}

  async list(userId: number): Promise<AppNotification[]> {
    const since = new Date(Date.now() - 7 * 86_400_000);
    const [budgets, goals, anomalies, synced] = await Promise.all([
      this.budgets.list(userId),
      this.goals.list(userId),
      this.anomalies.detect(userId).catch(() => []), // lỗi phân tích không làm hỏng cả trang thông báo
      this.transactions.find({
        where: {
          userId,
          source: 'gpmpay',
          createdAt: MoreThanOrEqual(since),
        },
        relations: { wallet: true, category: true },
        order: { createdAt: 'DESC', id: 'DESC' },
        take: 10,
      }),
    ]);
    const items: AppNotification[] = [];

    for (const tx of synced) {
      const walletLabel = tx.wallet?.name ?? 'Ví ngân hàng';
      const isIncome = tx.type === 'income';
      const catLabel = tx.category?.name ?? (isIncome ? 'Thu nhập' : 'Chi tiêu');
      const desc = tx.description ? ` · ${tx.description}` : '';
      items.push({
        id: `bank-sync-${tx.id}`,
        type: 'bank_sync',
        severity: 'info',
        title: isIncome
          ? `Tự động ghi nhận thu +${vnd(tx.amount)} vào ${walletLabel}`
          : `Tự động ghi nhận chi ${vnd(tx.amount)} từ ${walletLabel}`,
        message: `Danh mục: ${catLabel}${desc}`,
        link: '/transactions',
        unseen: !tx.bankSyncSeen,
      });
    }

    for (const b of budgets.items) {
      const name = b.category.name;
      if (b.status === 'over') {
        items.push({
          id: `budget-over-${b.id}`,
          type: 'budget_over',
          severity: 'danger',
          title: `Đã vượt ngân sách "${name}"`,
          message: `Đã chi ${vnd(b.spent)} trên hạn mức ${vnd(b.amount)}, vượt ${vnd(-b.remaining)}.`,
          link: '/budgets',
        });
      } else if (b.status === 'warning') {
        items.push({
          id: `budget-warning-${b.id}`,
          type: 'budget_warning',
          severity: 'warning',
          title: `Sắp hết ngân sách "${name}"`,
          message: `Đã dùng ${b.percent}% hạn mức, còn lại ${vnd(b.remaining)}.`,
          link: '/budgets',
        });
      }
    }

    for (const g of goals.items) {
      if (g.status === 'overdue') {
        items.push({
          id: `goal-overdue-${g.id}`,
          type: 'goal_overdue',
          severity: 'danger',
          title: `Mục tiêu "${g.name}" đã quá hạn`,
          message: `Quá hạn ${Math.abs(g.daysLeft)} ngày, còn thiếu ${vnd(g.remaining)}.`,
          link: '/goals',
        });
      } else if (g.status === 'active' && g.daysLeft <= 7) {
        items.push({
          id: `goal-due-${g.id}`,
          type: 'goal_due',
          severity: 'warning',
          title: `Mục tiêu "${g.name}" sắp đến hạn`,
          message:
            (g.daysLeft === 0
              ? 'Hạn chót là hôm nay'
              : `Còn ${g.daysLeft} ngày`) + `, còn thiếu ${vnd(g.remaining)}.`,
          link: '/goals',
        });
      }
    }

    for (const a of anomalies) {
      items.push({ ...a, severity: 'warning' });
    }

    // Ưu tiên thông báo giao dịch ngân hàng mới nhất lên đầu, rồi tới mức độ nghiêm trọng
    const rank = (n: AppNotification) =>
      n.type === 'bank_sync'
        ? 3
        : n.severity === 'danger'
          ? 2
          : n.severity === 'warning'
            ? 1
            : 0;
    return items.sort((a, b) => rank(b) - rank(a));
  }

  async markBankSyncSeen(userId: number) {
    await this.transactions.update(
      { userId, source: 'gpmpay', bankSyncSeen: false },
      { bankSyncSeen: true },
    );
    return { ok: true };
  }
}
