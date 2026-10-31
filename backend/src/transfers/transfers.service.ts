import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { isRealDate, todayVN, toCents } from '../common/money';
import { WalletsService } from '../wallets/wallets.service';
import { CreateTransferDto } from './dto/create-transfer.dto';
import { Transfer } from './transfer.entity';

@Injectable()
export class TransfersService {
  constructor(
    @InjectRepository(Transfer) private readonly repo: Repository<Transfer>,
    private readonly wallets: WalletsService,
    private readonly dataSource: DataSource,
  ) {}

  async list(userId: number, pageRaw?: number, limitRaw?: number) {
    const page = Math.max(1, Number(pageRaw) || 1);
    const limit = Math.min(100, Math.max(1, Number(limitRaw) || 20));

    const [items, total] = await this.repo
      .createQueryBuilder('t')
      .leftJoin('t.fromWallet', 'f')
      .addSelect(['f.id', 'f.name'])
      .leftJoin('t.toWallet', 'to')
      .addSelect(['to.id', 'to.name'])
      .where('t.userId = :userId', { userId })
      .orderBy('t.transferDate', 'DESC')
      .addOrderBy('t.id', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    return {
      items,
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  }

  async create(userId: number, dto: CreateTransferDto) {
    if (dto.fromWalletId === dto.toWalletId) {
      throw new BadRequestException('Ví nguồn và ví đích phải khác nhau');
    }
    if (dto.transferDate !== undefined && !isRealDate(dto.transferDate)) {
      throw new BadRequestException('Ngày không hợp lệ');
    }
    const cents = toCents(dto.amount);

    return this.dataSource.transaction(async (m) => {
      await this.wallets.adjustBalance(m, userId, dto.fromWalletId, -cents);
      await this.wallets.adjustBalance(m, userId, dto.toWalletId, cents);
      return m.save(
        m.create(Transfer, {
          userId,
          fromWalletId: dto.fromWalletId,
          toWalletId: dto.toWalletId,
          amount: dto.amount,
          note: dto.note || null,
          transferDate: dto.transferDate ?? todayVN(),
        }),
      );
    });
  }

  /** Xóa một lần chuyển tiền: hoàn lại số dư cho cả hai ví. */
  async remove(userId: number, id: number) {
    await this.dataSource.transaction(async (m) => {
      const t = await m.findOne(Transfer, {
        where: { id, userId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!t) throw new NotFoundException('Không tìm thấy lần chuyển tiền');
      const cents = toCents(t.amount);
      await this.wallets.adjustBalance(m, userId, t.toWalletId, -cents);
      await this.wallets.adjustBalance(m, userId, t.fromWalletId, cents);
      await m.delete(Transfer, { id, userId });
    });
  }
}
