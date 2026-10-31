import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { Category, type CategoryType } from '../categories/category.entity';
import { isRealDate, todayVN, toCents } from '../common/money';
import { WalletsService } from '../wallets/wallets.service';
import { CreateTransactionDto } from './dto/create-transaction.dto';
import { ListTransactionsQuery } from './dto/list-transactions.query';
import { UpdateTransactionDto } from './dto/update-transaction.dto';
import { Transaction } from './transaction.entity';

/** Ảnh hưởng của một giao dịch lên số dư ví, đơn vị 1/100: thu là cộng, chi là trừ. */
const effect = (type: CategoryType, amount: number) =>
  (type === 'income' ? 1 : -1) * toCents(amount);

function checkDate(date?: string) {
  if (date !== undefined && !isRealDate(date))
    throw new BadRequestException('Ngày không hợp lệ');
}

@Injectable()
export class TransactionsService {
  constructor(
    @InjectRepository(Transaction)
    private readonly repo: Repository<Transaction>,
    @InjectRepository(Category)
    private readonly categories: Repository<Category>,
    private readonly wallets: WalletsService,
    private readonly dataSource: DataSource,
  ) {}

  /** Danh mục dùng được: của chính người dùng hoặc danh mục mặc định (userId rỗng). */
  private async getCategory(userId: number, id: number) {
    const category = await this.categories.findOne({ where: { id } });
    if (!category || (category.userId !== null && category.userId !== userId)) {
      throw new NotFoundException('Không tìm thấy danh mục');
    }
    return category;
  }

  async list(userId: number, q: ListTransactionsQuery) {
    const page = Math.max(1, Number(q.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(q.limit) || 20));
    checkDate(q.from);
    checkDate(q.to);

    const qb = this.repo
      .createQueryBuilder('t')
      .leftJoinAndSelect('t.category', 'c')
      .leftJoin('t.wallet', 'w')
      .addSelect(['w.id', 'w.name', 'w.type'])
      .where('t.userId = :userId', { userId });

    if (q.walletId)
      qb.andWhere('t.walletId = :walletId', { walletId: Number(q.walletId) });
    if (q.categoryId)
      qb.andWhere('t.categoryId = :categoryId', {
        categoryId: Number(q.categoryId),
      });
    if (q.type) qb.andWhere('t.type = :type', { type: q.type });
    if (q.from) qb.andWhere('t.transactionDate >= :from', { from: q.from });
    if (q.to) qb.andWhere('t.transactionDate <= :to', { to: q.to });
    if (q.q) {
      const like = `%${q.q.replace(/[\\%_]/g, '\\$&')}%`;
      qb.andWhere('t.description ILIKE :like', { like });
    }

    const [items, total] = await qb
      .clone()
      .orderBy('t.transactionDate', 'DESC')
      .addOrderBy('t.id', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    // Tổng thu/chi của toàn bộ kết quả lọc (không chỉ trang hiện tại), cộng ngay trong SQL.
    const sums = await qb
      .clone()
      .select(
        `COALESCE(SUM(CASE WHEN t.type = 'income' THEN t.amount END), 0)::text`,
        'income',
      )
      .addSelect(
        `COALESCE(SUM(CASE WHEN t.type = 'expense' THEN t.amount END), 0)::text`,
        'expense',
      )
      .getRawOne<{ income: string; expense: string }>();

    return {
      items,
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      summary: {
        income: Number(sums?.income ?? 0),
        expense: Number(sums?.expense ?? 0),
      },
    };
  }

  /** Tổng thu/chi từng ngày trong một tháng (month dạng YYYY-MM). */
  async daily(userId: number, month: string) {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month ?? ''))
      throw new BadRequestException('Tháng phải có dạng YYYY-MM');
    const [y, m] = month.split('-').map(Number);
    const from = `${month}-01`;
    const to = `${month}-${String(new Date(y, m, 0).getDate()).padStart(2, '0')}`;

    const rows = await this.repo
      .createQueryBuilder('t')
      .select(`to_char(t.transactionDate, 'YYYY-MM-DD')`, 'date')
      .addSelect(
        `COALESCE(SUM(CASE WHEN t.type = 'expense' THEN t.amount END), 0)::text`,
        'expense',
      )
      .addSelect(
        `COALESCE(SUM(CASE WHEN t.type = 'income' THEN t.amount END), 0)::text`,
        'income',
      )
      .where('t.userId = :userId', { userId })
      .andWhere('t.transactionDate BETWEEN :from AND :to', { from, to })
      .groupBy('date')
      .orderBy('date', 'ASC')
      .getRawMany<{ date: string; expense: string; income: string }>();

    return rows.map((r) => ({
      date: r.date,
      expense: Number(r.expense),
      income: Number(r.income),
    }));
  }

  async findOwned(userId: number, id: number) {
    const tx = await this.repo
      .createQueryBuilder('t')
      .leftJoinAndSelect('t.category', 'c')
      .leftJoin('t.wallet', 'w')
      .addSelect(['w.id', 'w.name', 'w.type'])
      .where('t.id = :id AND t.userId = :userId', { id, userId })
      .getOne();
    if (!tx) throw new NotFoundException('Không tìm thấy giao dịch');
    return tx;
  }

  async create(userId: number, dto: CreateTransactionDto) {
    checkDate(dto.transactionDate);
    const category = await this.getCategory(userId, dto.categoryId);

    const saved = await this.dataSource.transaction(async (m) => {
      await this.wallets.adjustBalance(
        m,
        userId,
        dto.walletId,
        effect(category.type, dto.amount),
      );
      return m.save(
        m.create(Transaction, {
          userId,
          walletId: dto.walletId,
          categoryId: category.id,
          type: category.type,
          amount: dto.amount,
          description: dto.description || null,
          transactionDate: dto.transactionDate ?? todayVN(),
        }),
      );
    });
    return this.findOwned(userId, saved.id);
  }

  async update(userId: number, id: number, dto: UpdateTransactionDto) {
    checkDate(dto.transactionDate);
    const category = dto.categoryId
      ? await this.getCategory(userId, dto.categoryId)
      : null;

    await this.dataSource.transaction(async (m) => {
      const old = await m.findOne(Transaction, {
        where: { id, userId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!old) throw new NotFoundException('Không tìm thấy giao dịch');

      const walletId = dto.walletId ?? old.walletId;
      const type = category?.type ?? old.type;
      const amount = dto.amount ?? old.amount;
      const oldEffect = effect(old.type, old.amount);
      const newEffect = effect(type, amount);

      if (walletId === old.walletId) {
        await this.wallets.adjustBalance(
          m,
          userId,
          walletId,
          newEffect - oldEffect,
        );
      } else {
        await this.wallets.adjustBalance(m, userId, old.walletId, -oldEffect);
        await this.wallets.adjustBalance(m, userId, walletId, newEffect);
      }

      old.walletId = walletId;
      old.type = type;
      old.amount = amount;
      if (category) old.categoryId = category.id;
      if (dto.description !== undefined)
        old.description = dto.description || null;
      if (dto.transactionDate !== undefined)
        old.transactionDate = dto.transactionDate;
      await m.save(old);
    });
    return this.findOwned(userId, id);
  }

  async remove(userId: number, id: number) {
    await this.dataSource.transaction(async (m) => {
      const old = await m.findOne(Transaction, {
        where: { id, userId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!old) throw new NotFoundException('Không tìm thấy giao dịch');
      await this.wallets.adjustBalance(
        m,
        userId,
        old.walletId,
        -effect(old.type, old.amount),
      );
      await m.delete(Transaction, { id, userId });
    });
  }
}
