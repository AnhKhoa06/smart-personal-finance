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
import { Wallet } from '../wallets/wallet.entity';
import { Goal } from './goal.entity';

/** Một lần góp tiền vào mục tiêu. wallet_id = null nghĩa là chỉ ghi nhận, không trừ ví nào. */
@Entity('goal_contributions')
@Check('"amount" > 0')
export class GoalContribution {
  @PrimaryGeneratedColumn()
  id: number;

  @Index()
  @Column({ name: 'goal_id', type: 'int' })
  goalId: number;

  @ManyToOne(() => Goal, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'goal_id' })
  goal: Goal;

  @Column({ name: 'user_id', type: 'int' })
  userId: number;

  @Column({ name: 'wallet_id', type: 'int', nullable: true })
  walletId: number | null;

  @ManyToOne(() => Wallet, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'wallet_id' })
  wallet: Wallet | null;

  @Column({
    type: 'decimal',
    precision: 15,
    scale: 2,
    transformer: decimalTransformer,
  })
  amount: number;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
