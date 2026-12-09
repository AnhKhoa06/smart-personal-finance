import {
  ConflictException,
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { isForeignKeyViolation, isUniqueViolation } from '../common/db-errors';
import { Transaction } from '../transactions/transaction.entity';
import { Transfer } from '../transfers/transfer.entity';
import type { WalletSetupDto } from '../users/dto/setup.dto';
import { CreateWalletDto } from './dto/create-wallet.dto';
import { UpdateWalletDto } from './dto/update-wallet.dto';
import { Wallet, WALLET_TYPES, type WalletType } from './wallet.entity';

const NAME_TAKEN = 'Bạn đã có một ví tên này rồi';
const WALLET_IN_USE = 'Ví đã có giao dịch hoặc chuyển tiền nên không xóa được';

@Injectable()
export class WalletsService {
  constructor(
    @InjectRepository(Wallet) private readonly repo: Repository<Wallet>,
    @InjectRepository(Transaction)
    private readonly transactions: Repository<Transaction>,
    @InjectRepository(Transfer)
    private readonly transfers: Repository<Transfer>,
  ) {}

  /** Tạo ví đầu tiên trong cùng transaction với việc đăng ký / thiết lập. */
  createInitial(manager: EntityManager, userId: number, dto: WalletSetupDto) {
    return manager.save(
      manager.create(Wallet, {
        userId,
        name: dto.name,
        type: dto.type,
        balance: dto.balance,
      }),
    );
  }

  /** Danh sách ví kèm tổng số dư, và tổng theo từng loại cho ba ô số liệu đầu trang. */
  async list(userId: number) {
    const items = await this.repo.find({
      where: { userId },
      order: { createdAt: 'ASC', id: 'ASC' },
    });

    // Cộng tiền ngay trong SQL để không bị sai số khi cộng số thực trong JavaScript.
    const rows = await this.repo
      .createQueryBuilder('w')
      .select('w.type', 'type')
      .addSelect('COUNT(*)::int', 'count')
      .addSelect('COALESCE(SUM(w.balance), 0)::text', 'balance')
      .where('w.userId = :userId', { userId })
      .groupBy('w.type')
      .getRawMany<{ type: WalletType; count: number; balance: string }>();

    const total = await this.repo
      .createQueryBuilder('w')
      .select('COALESCE(SUM(w.balance), 0)::text', 'total')
      .where('w.userId = :userId', { userId })
      .getRawOne<{ total: string }>();

    const byType = Object.fromEntries(
      WALLET_TYPES.map((type) => [type, { balance: 0, count: 0 }]),
    ) as Record<WalletType, { balance: number; count: number }>;
    for (const row of rows) {
      byType[row.type] = { balance: Number(row.balance), count: row.count };
    }

    return {
      items,
      summary: {
        totalBalance: Number(total?.total ?? 0),
        walletCount: items.length,
        byType,
      },
    };
  }

  /** Lấy ví của chính người dùng. Ví của người khác cũng báo "không tìm thấy" để không lộ nó có tồn tại. */
  async findOwned(userId: number, id: number) {
    const wallet = await this.repo.findOne({ where: { id, userId } });
    if (!wallet) throw new NotFoundException('Không tìm thấy ví');
    return wallet;
  }

  private normalizeBankFields(
    type: WalletType,
    bankCode?: string | null,
    bankAccountNumber?: string | null,
    autoSyncEnabled?: boolean,
  ) {
    if (type !== 'bank') {
      return {
        bankCode: null,
        bankAccountNumber: null,
        autoSyncEnabled: false,
      };
    }
    const code = bankCode?.trim() ? bankCode.trim().toUpperCase() : null;
    const acc = bankAccountNumber?.trim()
      ? bankAccountNumber.trim().replace(/\s+/g, '')
      : null;
    return {
      bankCode: code,
      bankAccountNumber: acc,
      autoSyncEnabled: Boolean(autoSyncEnabled && acc),
    };
  }

  async create(userId: number, dto: CreateWalletDto) {
    await this.assertNameFree(userId, dto.name);
    const bank = this.normalizeBankFields(
      dto.type,
      dto.bankCode,
      dto.bankAccountNumber,
      dto.autoSyncEnabled,
    );
    try {
      return await this.repo.save(
        this.repo.create({
          userId,
          name: dto.name,
          type: dto.type,
          balance: dto.balance ?? 0,
          ...bank,
        }),
      );
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException(NAME_TAKEN);
      throw error;
    }
  }

  async update(userId: number, id: number, dto: UpdateWalletDto) {
    const wallet = await this.findOwned(userId, id);

    if (
      dto.name !== undefined &&
      dto.name.toLowerCase() !== wallet.name.toLowerCase()
    ) {
      await this.assertNameFree(userId, dto.name, id);
    }
    if (dto.name !== undefined) wallet.name = dto.name;
    if (dto.type !== undefined) wallet.type = dto.type;

    const bank = this.normalizeBankFields(
      wallet.type,
      dto.bankCode !== undefined ? dto.bankCode : wallet.bankCode,
      dto.bankAccountNumber !== undefined
        ? dto.bankAccountNumber
        : wallet.bankAccountNumber,
      dto.autoSyncEnabled !== undefined
        ? dto.autoSyncEnabled
        : wallet.autoSyncEnabled,
    );
    wallet.bankCode = bank.bankCode;
    wallet.bankAccountNumber = bank.bankAccountNumber;
    wallet.autoSyncEnabled = bank.autoSyncEnabled;

    try {
      return await this.repo.save(wallet);
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException(NAME_TAKEN);
      throw error;
    }
  }

  async remove(userId: number, id: number) {
    await this.findOwned(userId, id);

    const used =
      (await this.transactions.exists({ where: { walletId: id } })) ||
      (await this.transfers.exists({
        where: [{ fromWalletId: id }, { toWalletId: id }],
      }));
    if (used) throw new ConflictException(WALLET_IN_USE);

    try {
      await this.repo.delete({ id, userId });
    } catch (error) {
      // Có giao dịch được thêm vào đúng lúc đang xóa: khóa ngoại của DB là chốt chặn cuối.
      if (isForeignKeyViolation(error))
        throw new ConflictException(WALLET_IN_USE);
      throw error;
    }
  }

  /**
   * Cộng/trừ số dư ngay trong SQL (nguyên tử). deltaCents là số nguyên, đơn vị 1/100.
   * Không cho số dư âm. Phải gọi bên trong một transaction DB (manager).
   */
  async adjustBalance(
    manager: EntityManager,
    userId: number,
    walletId: number,
    deltaCents: number,
  ) {
    const wallet = await manager.findOne(Wallet, {
      where: { id: walletId, userId },
    });
    if (!wallet) throw new NotFoundException('Không tìm thấy ví');
    if (deltaCents === 0) return;

    const res = await manager
      .createQueryBuilder()
      .update(Wallet)
      .set({ balance: () => 'balance + CAST(:delta AS numeric)' })
      .where(
        'id = :id AND user_id = :userId AND balance + CAST(:delta AS numeric) >= 0',
        {
          id: walletId,
          userId,
          delta: (deltaCents / 100).toFixed(2),
        },
      )
      .execute();
    if (!res.affected)
      throw new BadRequestException(`Số dư ví "${wallet.name}" không đủ`);
  }

  /** Tên ví không được trùng trong cùng một người dùng, không phân biệt hoa thường. */
  private async assertNameFree(
    userId: number,
    name: string,
    exceptId?: number,
  ) {
    const query = this.repo
      .createQueryBuilder('w')
      .where('w.userId = :userId', { userId })
      .andWhere('LOWER(w.name) = LOWER(:name)', { name });
    if (exceptId !== undefined)
      query.andWhere('w.id <> :exceptId', { exceptId });

    if (await query.getExists()) throw new ConflictException(NAME_TAKEN);
  }
}
