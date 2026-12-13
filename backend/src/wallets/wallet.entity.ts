import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { decimalTransformer } from '../common/decimal.transformer';
import { User } from '../users/user.entity';

export const WALLET_TYPES = ['cash', 'bank', 'e_wallet'] as const;
export type WalletType = (typeof WALLET_TYPES)[number];

// Một người dùng không có hai ví trùng tên. Chỉ mục này cũng giúp tra cứu ví theo người dùng nhanh.
@Entity('wallets')
@Index(['userId', 'name'], { unique: true })
export class Wallet {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'user_id', type: 'int' })
  userId: number;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column({ type: 'varchar', length: 100 })
  name: string;

  @Column({ type: 'varchar', length: 20 })
  type: WalletType;

  /** Mã ngân hàng (VD: MB, BIDV) và số tài khoản liên kết cho ví ngân hàng. */
  @Column({ name: 'bank_code', type: 'varchar', length: 20, nullable: true })
  bankCode: string | null;

  @Index()
  @Column({
    name: 'bank_account_number',
    type: 'varchar',
    length: 40,
    nullable: true,
  })
  bankAccountNumber: string | null;

  /** Bật/tắt tự động ghi nhận giao dịch chi tiêu & thông báo khi nhận webhook ngân hàng. */
  @Column({ name: 'auto_sync_enabled', type: 'boolean', default: false })
  autoSyncEnabled: boolean;

  /** Secret HMAC riêng của ví (tạo tự động khi kết nối GPMPay OAuth2). */
  @Column({
    name: 'webhook_secret',
    type: 'varchar',
    length: 128,
    nullable: true,
    select: false,
  })
  webhookSecret: string | null;

  /** Số dư hiện tại. Khi tạo ví, đây chính là số dư ban đầu người dùng nhập. */
  @Column({
    type: 'decimal',
    precision: 15,
    scale: 2,
    default: 0,
    transformer: decimalTransformer,
  })
  balance: number;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
