import { Injectable } from '@nestjs/common';
import { BudgetsService } from '../budgets/budgets.service';
import { GoalsService } from '../goals/goals.service';
import { AnomalyService } from '../insights/anomaly.service';

export type AppNotification = {
  id: string;
  type:
    | 'budget_over'
    | 'budget_warning'
    | 'goal_overdue'
    | 'goal_due'
    | 'anomaly_tx'
    | 'anomaly_month'
    | 'anomaly_freq';
  severity: 'danger' | 'warning';
  title: string;
  message: string;
  link: string;
};

const vnd = (n: number) => `${Math.round(n).toLocaleString('vi-VN')} ₫`;

@Injectable()
export class NotificationsService {
  constructor(
    private readonly budgets: BudgetsService,
    private readonly goals: GoalsService,
    private readonly anomalies: AnomalyService,
  ) {}

  async list(userId: number): Promise<AppNotification[]> {
    const [budgets, goals, anomalies] = await Promise.all([
      this.budgets.list(userId),
      this.goals.list(userId),
      this.anomalies.detect(userId).catch(() => []), // lỗi phân tích không làm hỏng cả trang thông báo
    ]);
    const items: AppNotification[] = [];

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

    // Nghiêm trọng lên trước
    return items.sort(
      (a, b) =>
        Number(b.severity === 'danger') - Number(a.severity === 'danger'),
    );
  }
}
