import crypto from 'node:crypto';
import {
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, IsNull, Repository } from 'typeorm';
import { Category } from '../categories/category.entity';
import { ClassifierService } from '../classifier/classifier.service';
import { isUniqueViolation } from '../common/db-errors';
import { isRealDate, todayVN, toCents } from '../common/money';
import { BankSyncEventsService } from '../notifications/bank-sync-events.service';
import { Transaction } from '../transactions/transaction.entity';
import { Wallet } from '../wallets/wallet.entity';
import { WalletsService } from '../wallets/wallets.service';

export type GpmPayWebhookPayload = {
  id?: string;
  gateway?: string;
  transactionDate?: string;
  accountNumber?: string;
  subAccount?: string | null;
  content?: string;
  description?: string;
  transferType?: 'in' | 'out' | string;
  transferAmount?: number;
  accumulated?: number | null;
  referenceCode?: string;
  counterAccount?: string | null;
  counterName?: string | null;
  counterBankBin?: string | null;
  source?: 'REAL' | 'SIMULATED' | string;
  test?: boolean;
};

function toVNDate(iso?: string): string {
  if (!iso) return todayVN();
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return todayVN();
  const formatted = parsed.toLocaleDateString('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
  });
  return isRealDate(formatted) ? formatted : todayVN();
}

function safeEqualText(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

@Injectable()
export class WebhooksService {
  private readonly logger = new Logger(WebhooksService.name);
  private readonly gpmSecret?: string;

  constructor(
    config: ConfigService,
    @InjectRepository(Wallet)
    private readonly walletsRepo: Repository<Wallet>,
    @InjectRepository(Transaction)
    private readonly txRepo: Repository<Transaction>,
    @InjectRepository(Category)
    private readonly categoriesRepo: Repository<Category>,
    private readonly wallets: WalletsService,
    private readonly classifier: ClassifierService,
    private readonly dataSource: DataSource,
    private readonly events: BankSyncEventsService,
  ) {
    this.gpmSecret = config.get<string>('GPMPAY_WEBHOOK_SECRET')?.trim() || undefined;
  }

  private async collectCandidateSecrets(
    rawBody: string,
    walletIdParam?: string,
  ): Promise<string[]> {
    const secrets: string[] = [];

    const parsedWalletId = walletIdParam ? Number(walletIdParam) : NaN;
    if (Number.isInteger(parsedWalletId) && parsedWalletId > 0) {
      const wallet = await this.walletsRepo
        .createQueryBuilder('w')
        .addSelect('w.webhookSecret')
        .where('w.id = :id', { id: parsedWalletId })
        .getOne();
      if (wallet?.webhookSecret) {
        secrets.push(wallet.webhookSecret);
      }
    } else {
      try {
        const parsed = JSON.parse(rawBody) as { accountNumber?: unknown };
        const accountNumber =
          typeof parsed.accountNumber === 'string'
            ? parsed.accountNumber.trim().replace(/\s+/g, '')
            : '';
        if (accountNumber) {
          const wallets = await this.walletsRepo
            .createQueryBuilder('w')
            .addSelect('w.webhookSecret')
            .where('w.type = :type', { type: 'bank' })
            .andWhere('w.bankAccountNumber = :accountNumber', { accountNumber })
            .getMany();
          for (const w of wallets) {
            if (w.webhookSecret) secrets.push(w.webhookSecret);
          }
        }
      } catch {
        // Bỏ qua nếu rawBody không phải JSON hợp lệ
      }
    }

    if (this.gpmSecret) {
      secrets.push(this.gpmSecret);
    }

    return [...new Set(secrets)];
  }

  /**
   * Xác thực chữ ký HMAC-SHA256 (X-GPMPay-Signature: t=...,v1=...)
   * hoặc API KEY (Authorization: <secret>) theo tài liệu GPMPay.
   */
  async verifyGpmPayRequest(
    rawBody: string,
    signatureHeader?: string,
    authHeader?: string,
    walletIdParam?: string,
  ) {
    const secrets = await this.collectCandidateSecrets(rawBody, walletIdParam);
    if (secrets.length === 0) {
      throw new ServiceUnavailableException(
        'GPMPAY_WEBHOOK_SECRET chưa được cấu hình trên server',
      );
    }

    if (signatureHeader) {
      const parts = Object.fromEntries(
        signatureHeader
          .split(',')
          .map((part) => part.trim().split('='))
          .filter((pair): pair is [string, string] => pair.length === 2),
      );
      const t = Number(parts.t);
      const v1 = parts.v1 ?? '';
      if (!Number.isFinite(t) || !v1) {
        throw new UnauthorizedException('Header X-GPMPay-Signature không hợp lệ');
      }
      if (Math.abs(Date.now() / 1000 - t) > 300) {
        throw new UnauthorizedException('Chữ ký webhook đã quá hạn');
      }
      const actualBuf = Buffer.from(v1, 'hex');
      const matched = secrets.some((secret) => {
        const expected = crypto
          .createHmac('sha256', secret)
          .update(`${t}.${rawBody}`)
          .digest('hex');
        const expectedBuf = Buffer.from(expected, 'hex');
        return (
          expectedBuf.length > 0 &&
          expectedBuf.length === actualBuf.length &&
          crypto.timingSafeEqual(expectedBuf, actualBuf)
        );
      });
      if (!matched) {
        throw new UnauthorizedException('Chữ ký HMAC webhook không khớp');
      }
      return;
    }

    if (
      authHeader &&
      secrets.some((secret) => safeEqualText(authHeader.trim(), secret))
    ) {
      return;
    }

    throw new UnauthorizedException('Thiếu hoặc sai thông tin xác thực webhook');
  }

  private async pickCategoryId(
    userId: number,
    description: string,
    txType: 'expense' | 'income',
  ): Promise<{ categoryId: number; isAuto: boolean } | null> {
    const suggestion = await this.classifier
      .suggest(userId, description, txType)
      .catch(() => ({ categoryId: null, source: null }));
    if (suggestion.categoryId !== null) {
      return { categoryId: suggestion.categoryId, isAuto: true };
    }

    const visible = await this.categoriesRepo.find({
      where: [
        { userId: IsNull(), type: txType },
        { userId, type: txType },
      ],
      order: { id: 'ASC' },
    });
    if (visible.length === 0) return null;

    const fallback =
      visible.find((c) => c.name === 'Khác') ??
      visible.find((c) => c.name === (txType === 'income' ? 'Lương' : 'Hóa đơn')) ??
      visible[0];
    return { categoryId: fallback.id, isAuto: false };
  }

  async handleGpmPay(payload: GpmPayWebhookPayload) {
    if (payload.test === true) {
      return { ok: true, test: true };
    }

    const transferType = payload.transferType?.trim().toLowerCase();
    if (transferType !== 'out' && transferType !== 'in') {
      return { ok: true, ignored: 'unsupported_transfer_type' };
    }
    const txType: 'expense' | 'income' =
      transferType === 'in' ? 'income' : 'expense';

    const amount = Math.round(Number(payload.transferAmount));
    if (!Number.isFinite(amount) || amount <= 0) {
      return { ok: true, ignored: 'invalid_amount' };
    }

    const accountNumber = payload.accountNumber?.trim().replace(/\s+/g, '');
    if (!accountNumber) {
      return { ok: true, ignored: 'missing_account_number' };
    }
    const gateway = payload.gateway?.trim().toUpperCase() ?? '';

    const candidates = await this.walletsRepo.find({
      where: {
        type: 'bank',
        bankAccountNumber: accountNumber,
      },
    });

    const activeWallets = candidates.filter((w) => {
      if (!w.autoSyncEnabled) return false;
      if (!w.bankCode || !gateway) return true;
      return w.bankCode.trim().toUpperCase() === gateway;
    });

    if (activeWallets.length === 0) {
      return { ok: true, ignored: 'no_active_wallet' };
    }

    const rawExternalId = payload.id?.trim() || payload.referenceCode?.trim();
    if (!rawExternalId) {
      return { ok: true, ignored: 'missing_external_id' };
    }

    const rawDesc = (payload.content ?? payload.description ?? '')
      .replace(/\s+/g, ' ')
      .trim();
    const defaultLabel = txType === 'income' ? 'Thu nhập' : 'Chi tiêu';
    const description = (rawDesc || `${defaultLabel} ${gateway || 'ngân hàng'}`).slice(
      0,
      255,
    );
    const transactionDate = toVNDate(payload.transactionDate);
    const balanceDelta = txType === 'income' ? toCents(amount) : -toCents(amount);

    let createdCount = 0;
    let duplicateCount = 0;

    for (const wallet of activeWallets) {
      const externalId = `gpmpay:${wallet.id}:${rawExternalId}`;
      const existed = await this.txRepo.findOne({
        where: { externalId },
        select: { id: true },
      });
      if (existed) {
        duplicateCount += 1;
        continue;
      }

      const cat = await this.pickCategoryId(wallet.userId, description, txType);
      if (!cat) {
        this.logger.warn(
          `User ${wallet.userId} chưa có danh mục ${txType === 'income' ? 'thu nhập' : 'chi tiêu'} để lưu giao dịch tự động`,
        );
        continue;
      }

      try {
        await this.dataSource.transaction(async (m) => {
          await this.wallets.adjustBalance(
            m,
            wallet.userId,
            wallet.id,
            balanceDelta,
          );
          await m.save(
            m.create(Transaction, {
              userId: wallet.userId,
              walletId: wallet.id,
              categoryId: cat.categoryId,
              type: txType,
              amount,
              description,
              transactionDate,
              isAutoCategorized: cat.isAuto,
              externalId,
              source: 'gpmpay',
              bankSyncSeen: false,
            }),
          );
        });
        this.events.emit(wallet.userId, {
          date: transactionDate,
          amount,
          type: txType,
        });
        createdCount += 1;
      } catch (err) {
        if (isUniqueViolation(err)) {
          duplicateCount += 1;
          continue;
        }
        throw err;
      }
    }

    return {
      ok: true,
      created: createdCount,
      duplicate: duplicateCount,
    };
  }
}
