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
import { Category } from '../categories/category.entity';
import { decimalTransformer } from '../common/decimal.transformer';
import { User } from '../users/user.entity';

/** Hạn mức chi của một danh mục trong một tháng. Mỗi danh mục chỉ có một ngân sách mỗi tháng. */
@Entity('budgets')
@Index(['userId', 'categoryId', 'month'], { unique: true })
@Check('"amount" > 0')
export class Budget {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'user_id', type: 'int' })
  userId: number;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column({ name: 'category_id', type: 'int' })
  categoryId: number;

  @ManyToOne(() => Category, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'category_id' })
  category: Category;

  /** Tháng áp dụng, dạng 'YYYY-MM'. */
  @Column({ type: 'varchar', length: 7 })
  month: string;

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
