import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from "typeorm";
import { decimalTransformer } from "../common/decimal.transformer";
import { User } from "../users/user.entity";

@Entity("goals")
@Index(["userId", "name"], { unique: true })
@Check('"target_amount" > 0')
@Check('"saved_amount" >= 0')
export class Goal {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: "user_id", type: "int" })
  userId: number;

  @ManyToOne(() => User, { onDelete: "CASCADE" })
  @JoinColumn({ name: "user_id" })
  user: User;

  @Column({ type: "varchar", length: 100 })
  name: string;

  @Column({
    name: "target_amount",
    type: "decimal",
    precision: 15,
    scale: 2,
    transformer: decimalTransformer,
  })
  targetAmount: number;

  /** Số tiền đã góp. Chỉ thay đổi qua API góp tiền. */
  @Column({
    name: "saved_amount",
    type: "decimal",
    precision: 15,
    scale: 2,
    default: 0,
    transformer: decimalTransformer,
  })
  savedAmount: number;

  /** Hạn chót, dạng 'YYYY-MM-DD'. */
  @Column({ type: "date" })
  deadline: string;

  @CreateDateColumn({ name: "created_at" })
  createdAt: Date;
}
