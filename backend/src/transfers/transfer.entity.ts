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
import { decimalTransformer } from '../common/decimal.transformer';
import { User } from '../users/user.entity';
import { Wallet } from '../wallets/wallet.entity';

/** Chuyển tiền giữa hai ví của cùng một người dùng. */
@Entity('transfers')
@Index(['userId', 'transferDate'])
@Check('"amount" > 0')
@Check('"from_wallet_id" <> "to_wallet_id"')
export class Transfer {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'user_id', type: 'int' })
  userId: number;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Index()
  @Column({ name: 'from_wallet_id', type: 'int' })
  fromWalletId: number;

  @ManyToOne(() => Wallet, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'from_wallet_id' })
  fromWallet: Wallet;

  @Index()
  @Column({ name: 'to_wallet_id', type: 'int' })
  toWalletId: number;

  @ManyToOne(() => Wallet, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'to_wallet_id' })
  toWallet: Wallet;

  @Column({
    type: 'decimal',
    precision: 15,
    scale: 2,
    transformer: decimalTransformer,
  })
  amount: number;

  @Column({ type: 'varchar', length: 255, nullable: true })
  note: string | null;

  @Column({ name: 'transfer_date', type: 'date' })
  transferDate: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
