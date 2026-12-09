import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Category } from '../categories/category.entity';
import { User } from '../users/user.entity';

/** Cụm từ ghi chú mà người dùng đã gắn với một danh mục, để lần sau tự gợi ý đúng. */
@Entity('category_keywords')
@Index(['userId', 'keyword'], { unique: true })
export class CategoryKeyword {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'user_id', type: 'int' })
  userId: number;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  /** Ghi chú đã chuẩn hóa (không dấu, viết thường). */
  @Column({ type: 'varchar', length: 60 })
  keyword: string;

  @Column({ name: 'category_id', type: 'int' })
  categoryId: number;

  @ManyToOne(() => Category, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'category_id' })
  category: Category;
}
