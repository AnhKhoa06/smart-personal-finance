import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Category, type CategoryType } from '../categories/category.entity';
import { decimalTransformer } from '../common/decimal.transformer';
import { User } from '../users/user.entity';
import { Wallet } from '../wallets/wallet.entity';

/**
 * Một khoản thu hoặc chi. amount luôn dương, thu hay chi do cột type quyết định.
 * Ví và danh mục dùng RESTRICT: không xóa được khi còn giao dịch tham chiếu,
 * để không vô tình mất lịch sử thu chi.
 */
@Entity('transactions')
@Index(['userId', 'transactionDate'])
@Check('"amount" > 0')
export class Transaction {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'user_id', type: 'int' })
  userId: number;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Index()
  @Column({ name: 'wallet_id', type: 'int' })
  walletId: number;

  @ManyToOne(() => Wallet, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'wallet_id' })
  wallet: Wallet;

  @Index()
  @Column({ name: 'category_id', type: 'int' })
  categoryId: number;

  @ManyToOne(() => Category, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'category_id' })
  category: Category;

  @Column({ type: 'varchar', length: 10 })
  type: CategoryType;

  @Column({
    type: 'decimal',
    precision: 15,
    scale: 2,
    transformer: decimalTransformer,
  })
  amount: number;

  @Column({ type: 'varchar', length: 255, nullable: true })
  description: string | null;

  /** Cột kiểu date nên TypeORM trả về chuỗi 'YYYY-MM-DD', không bị lệch múi giờ. */
  @Column({ name: 'transaction_date', type: 'date' })
  transactionDate: string;

  @Column({ name: 'is_auto_categorized', type: 'boolean', default: false })
  isAutoCategorized: boolean;

  /** ID giao dịch từ nguồn ngoài (VD: UUID của GPMPay) để chống ghi trùng khi retry webhook. */
  @Index({ unique: true })
  @Column({ name: 'external_id', type: 'varchar', length: 120, nullable: true })
  externalId: string | null;

  /** Nguồn tạo giao dịch tự động (VD: 'gpmpay'). */
  @Column({ type: 'varchar', length: 30, nullable: true })
  source: string | null;

  /** Đã hiện thông báo bật lên cho người dùng xem khi mở app hay chưa. */
  @Column({ name: 'bank_sync_seen', type: 'boolean', default: true })
  bankSyncSeen: boolean;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
