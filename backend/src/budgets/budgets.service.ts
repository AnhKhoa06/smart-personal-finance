import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Category } from '../categories/category.entity';
import { isUniqueViolation } from '../common/db-errors';
import { Transaction } from '../transactions/transaction.entity';
import { Budget } from './budget.entity';
import { CopyBudgetsDto, CreateBudgetDto } from './dto/budget.dto';

const EXISTS = 'Danh mục này đã có ngân sách trong tháng đó';
const round2 = (n: number) => Math.round(n * 100) / 100;

const currentMonth = () => new Date().toLocaleDateString('en-CA').slice(0, 7);

/** Ngày đầu của tháng và ngày đầu của tháng sau, dạng 'YYYY-MM-DD'. */
function monthRange(month: string) {
  const [y, m] = month.split('-').map(Number);
  const next =
    m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`;
  return { start: `${month}-01`, end: `${next}-01` };
}

@Injectable()
export class BudgetsService {
  constructor(
    @InjectRepository(Budget) private readonly repo: Repository<Budget>,
    @InjectRepository(Category)
    private readonly categories: Repository<Category>,
    @InjectRepository(Transaction)
    private readonly transactions: Repository<Transaction>,
  ) {}

  /** Tổng chi theo danh mục trong tháng, tính ngay trong SQL. */
  private async spentByCategory(userId: number, month: string) {
    const { start, end } = monthRange(month);
    const rows = await this.transactions
      .createQueryBuilder('t')
      .select('t.categoryId', 'categoryId')
      .addSelect('COALESCE(SUM(t.amount), 0)::text', 'spent')
      .where('t.userId = :userId', { userId })
      .andWhere("t.type = 'expense'")
      .andWhere('t.transactionDate >= :start AND t.transactionDate < :end', {
        start,
        end,
      })
      .groupBy('t.categoryId')
      .getRawMany<{ categoryId: number; spent: string }>();
    return new Map(rows.map((r) => [Number(r.categoryId), Number(r.spent)]));
  }

  private present(budget: Budget, spent: number) {
    const remaining = round2(budget.amount - spent);
    const percent = Math.floor((spent / budget.amount) * 100);
    const status =
      spent >= budget.amount ? 'over' : percent >= 80 ? 'warning' : 'ok';
    return { ...budget, spent, remaining, percent, status };
  }

  async list(userId: number, month = currentMonth()) {
    const budgets = await this.repo.find({
      where: { userId, month },
      relations: { category: true },
      order: { id: 'ASC' },
    });
    const spentMap = await this.spentByCategory(userId, month);
    const items = budgets.map((b) =>
      this.present(b, spentMap.get(b.categoryId) ?? 0),
    );

    const totalBudget = round2(items.reduce((s, b) => s + b.amount, 0));
    const totalSpent = round2(items.reduce((s, b) => s + b.spent, 0));
    return {
      month,
      items,
      summary: {
        budgetCount: items.length,
        totalBudget,
        totalSpent,
        overCount: items.filter((b) => b.status === 'over').length,
      },
    };
  }

  private async findOwned(userId: number, id: number) {
    const budget = await this.repo.findOne({
      where: { id, userId },
      relations: { category: true },
    });
    if (!budget) throw new NotFoundException('Không tìm thấy ngân sách');
    return budget;
  }

  async create(userId: number, dto: CreateBudgetDto) {
    // Danh mục phải là danh mục chi tiêu, mặc định hoặc của chính người dùng.
    const category = await this.categories.findOne({
      where: [{ id: dto.categoryId }],
    });
    if (!category || (category.userId !== null && category.userId !== userId)) {
      throw new NotFoundException('Không tìm thấy danh mục');
    }
    if (category.type !== 'expense') {
      throw new BadRequestException('Chỉ đặt ngân sách cho danh mục chi tiêu');
    }

    const exists = await this.repo.exists({
      where: { userId, categoryId: dto.categoryId, month: dto.month },
    });
    if (exists) throw new ConflictException(EXISTS);

    try {
      const saved = await this.repo.save(
        this.repo.create({
          userId,
          categoryId: dto.categoryId,
          month: dto.month,
          amount: dto.amount,
        }),
      );
      return await this.detail(userId, saved.id);
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException(EXISTS);
      throw error;
    }
  }

  async update(userId: number, id: number, amount: number) {
    const budget = await this.findOwned(userId, id);
    budget.amount = amount;
    await this.repo.save(budget);
    return this.detail(userId, id);
  }

  /** Sao chép các ngân sách của tháng `from` sang tháng `to`, bỏ qua danh mục đã có ngân sách. */
  async copy(userId: number, dto: CopyBudgetsDto) {
    if (dto.from === dto.to) {
      throw new BadRequestException('Tháng nguồn và tháng đích phải khác nhau');
    }
    const source = await this.repo.find({ where: { userId, month: dto.from } });
    const existing = await this.repo.find({ where: { userId, month: dto.to } });
    const taken = new Set(existing.map((b) => b.categoryId));
    const toCreate = source.filter((b) => !taken.has(b.categoryId));

    if (toCreate.length > 0) {
      try {
        await this.repo.insert(
          toCreate.map((b) => ({
            userId,
            categoryId: b.categoryId,
            month: dto.to,
            amount: b.amount,
          })),
        );
      } catch (error) {
        if (isUniqueViolation(error)) throw new ConflictException(EXISTS);
        throw error;
      }
    }
    return {
      copied: toCreate.length,
      skipped: source.length - toCreate.length,
    };
  }

  async remove(userId: number, id: number) {
    await this.findOwned(userId, id);
    await this.repo.delete({ id, userId });
  }

  private async detail(userId: number, id: number) {
    const budget = await this.findOwned(userId, id);
    const spent =
      (await this.spentByCategory(userId, budget.month)).get(
        budget.categoryId,
      ) ?? 0;
    return this.present(budget, spent);
  }
}
