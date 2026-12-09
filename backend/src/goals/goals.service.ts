import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { isUniqueViolation } from '../common/db-errors';
import { Wallet } from '../wallets/wallet.entity';
import { CreateGoalDto, DepositDto, UpdateGoalDto } from './dto/goal.dto';
import { GoalContribution } from './goal-contribution.entity';
import { Goal } from './goal.entity';

const NAME_TAKEN = 'Bạn đã có một mục tiêu tên này rồi';
const MS_PER_DAY = 86_400_000;

/** 'YYYY-MM-DD' -> số ngày tính từ mốc UTC, để trừ hai ngày mà không bị lệch múi giờ. */
const dayNumber = (iso: string) =>
  Math.floor(Date.parse(`${iso}T00:00:00Z`) / MS_PER_DAY);
const todayIso = () => new Date().toLocaleDateString('en-CA');

/** Làm tròn đến 2 chữ số thập phân. */
const round2 = (n: number) => Math.round(n * 100) / 100;

@Injectable()
export class GoalsService {
  constructor(
    @InjectRepository(Goal) private readonly repo: Repository<Goal>,
  ) {}

  /** Thêm các số liệu tiến độ tính từ dữ liệu đã lưu. */
  private present(goal: Goal) {
    const remaining = Math.max(0, round2(goal.targetAmount - goal.savedAmount));
    const completed = goal.savedAmount >= goal.targetAmount;
    const percent = Math.min(
      100,
      Math.floor((goal.savedAmount / goal.targetAmount) * 100),
    );
    const daysLeft = dayNumber(goal.deadline) - dayNumber(todayIso());
    const overdue = !completed && daysLeft < 0;

    // Cần góp bao nhiêu mỗi tháng (30 ngày) để kịp hạn; quá hạn hoặc đã xong thì không cần tính.
    let monthlyNeeded: number | null = null;
    if (!completed && daysLeft > 0) {
      monthlyNeeded = round2(remaining / Math.max(1, daysLeft / 30));
    }

    const status = completed ? 'completed' : overdue ? 'overdue' : 'active';
    return { ...goal, remaining, percent, daysLeft, monthlyNeeded, status };
  }

  async list(userId: number) {
    const goals = await this.repo.find({
      where: { userId },
      order: { deadline: 'ASC', id: 'ASC' },
    });
    const items = goals.map((g) => this.present(g));

    const sum = (key: 'targetAmount' | 'savedAmount') =>
      round2(goals.reduce((total, g) => total + g[key], 0));

    return {
      items,
      summary: {
        goalCount: items.length,
        completedCount: items.filter((g) => g.status === 'completed').length,
        totalTarget: sum('targetAmount'),
        totalSaved: sum('savedAmount'),
      },
    };
  }

  private async findOwned(userId: number, id: number) {
    const goal = await this.repo.findOne({ where: { id, userId } });
    if (!goal) throw new NotFoundException('Không tìm thấy mục tiêu');
    return goal;
  }

  async findOne(userId: number, id: number) {
    return this.present(await this.findOwned(userId, id));
  }

  async create(userId: number, dto: CreateGoalDto) {
    await this.assertNameFree(userId, dto.name);
    if ((dto.savedAmount ?? 0) > dto.targetAmount) {
      throw new BadRequestException(
        'Số tiền đã có không được lớn hơn số tiền mục tiêu',
      );
    }
    this.assertDeadlineNotPast(dto.deadline);
    try {
      const goal = await this.repo.save(
        this.repo.create({
          userId,
          name: dto.name,
          targetAmount: dto.targetAmount,
          savedAmount: dto.savedAmount ?? 0,
          deadline: dto.deadline,
        }),
      );
      return this.present(goal);
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException(NAME_TAKEN);
      throw error;
    }
  }

  async update(userId: number, id: number, dto: UpdateGoalDto) {
    const goal = await this.findOwned(userId, id);

    const target = dto.targetAmount ?? goal.targetAmount;
    if (goal.savedAmount > target) {
      throw new BadRequestException(
        'Số tiền mục tiêu không được nhỏ hơn số tiền đã tiết kiệm',
      );
    }
    if (
      dto.name !== undefined &&
      dto.name.toLowerCase() !== goal.name.toLowerCase()
    ) {
      await this.assertNameFree(userId, dto.name, id);
    }
    if (dto.deadline !== undefined && dto.deadline !== goal.deadline) {
      this.assertDeadlineNotPast(dto.deadline);
    }
    if (dto.name !== undefined) goal.name = dto.name;
    if (dto.targetAmount !== undefined) goal.targetAmount = dto.targetAmount;
    if (dto.deadline !== undefined) goal.deadline = dto.deadline;

    try {
      return this.present(await this.repo.save(goal));
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException(NAME_TAKEN);
      throw error;
    }
  }

  /**
   * Góp thêm tiền. Nếu có walletId thì trừ số dư ví đó, tất cả trong một transaction
   * và khóa dòng mục tiêu / ví để hai lần góp cùng lúc không làm sai số.
   */
  async deposit(userId: number, id: number, dto: DepositDto) {
    await this.repo.manager.transaction(async (m) => {
      const goal = await m.findOne(Goal, {
        where: { id, userId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!goal) throw new NotFoundException('Không tìm thấy mục tiêu');

      const remaining = Math.max(
        0,
        round2(goal.targetAmount - goal.savedAmount),
      );
      if (dto.amount > remaining) {
        throw new BadRequestException(
          remaining === 0
            ? 'Mục tiêu đã đạt đủ số tiền'
            : `Số tiền góp vượt quá số còn thiếu (${remaining.toLocaleString('vi-VN')} ₫)`,
        );
      }

      if (dto.walletId !== undefined) {
        const wallet = await m.findOne(Wallet, {
          where: { id: dto.walletId, userId },
          lock: { mode: 'pessimistic_write' },
        });
        if (!wallet) throw new NotFoundException('Không tìm thấy ví');
        if (wallet.balance < dto.amount)
          throw new BadRequestException('Số dư ví không đủ');
        await m.update(
          Wallet,
          { id: wallet.id },
          { balance: round2(wallet.balance - dto.amount) },
        );
      }

      await m.update(
        Goal,
        { id },
        { savedAmount: round2(goal.savedAmount + dto.amount) },
      );
      await m.insert(GoalContribution, {
        goalId: id,
        userId,
        walletId: dto.walletId ?? null,
        amount: dto.amount,
      });
    });

    return this.findOne(userId, id);
  }

  /** Xóa mục tiêu: số tiền đã góp từ ví được hoàn lại đúng ví đó. */
  async remove(userId: number, id: number) {
    await this.repo.manager.transaction(async (m) => {
      const goal = await m.findOne(Goal, {
        where: { id, userId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!goal) throw new NotFoundException('Không tìm thấy mục tiêu');

      const refunds = await m
        .createQueryBuilder(GoalContribution, 'c')
        .select('c.walletId', 'walletId')
        .addSelect('SUM(c.amount)::text', 'total')
        .where('c.goalId = :id AND c.walletId IS NOT NULL', { id })
        .groupBy('c.walletId')
        .getRawMany<{ walletId: number; total: string }>();

      for (const r of refunds) {
        await m
          .createQueryBuilder()
          .update(Wallet)
          .set({ balance: () => '"balance" + :refund' })
          .setParameter('refund', Number(r.total))
          .where('id = :wid AND user_id = :userId', { wid: r.walletId, userId })
          .execute();
      }

      await m.delete(Goal, { id, userId });
    });
  }

  private assertDeadlineNotPast(deadline: string) {
    if (dayNumber(deadline) < dayNumber(todayIso())) {
      throw new BadRequestException('Hạn chót không được ở trong quá khứ');
    }
  }

  private async assertNameFree(
    userId: number,
    name: string,
    exceptId?: number,
  ) {
    const query = this.repo
      .createQueryBuilder('g')
      .where('g.userId = :userId', { userId })
      .andWhere('LOWER(g.name) = LOWER(:name)', { name });
    if (exceptId !== undefined)
      query.andWhere('g.id <> :exceptId', { exceptId });
    if (await query.getExists()) throw new ConflictException(NAME_TAKEN);
  }
}
