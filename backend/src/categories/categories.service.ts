import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  OnApplicationBootstrap,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { isForeignKeyViolation } from '../common/db-errors';
import { Transaction } from '../transactions/transaction.entity';
import { Category, CategoryType } from './category.entity';
import { CreateCategoryDto, UpdateCategoryDto } from './dto/category.dto';
import { CategoryKeyword } from '../classifier/category-keyword.entity';
import { RULES } from '../classifier/keyword-rules';

const DEFAULT_CATEGORIES: { name: string; type: CategoryType; icon: string }[] =
  [
    { name: 'Ăn uống', type: 'expense', icon: 'utensils' },
    { name: 'Di chuyển', type: 'expense', icon: 'bus' },
    { name: 'Mua sắm', type: 'expense', icon: 'shopping-bag' },
    { name: 'Hóa đơn', type: 'expense', icon: 'receipt' },
    { name: 'Giải trí', type: 'expense', icon: 'film' },
    { name: 'Sức khỏe', type: 'expense', icon: 'heart-pulse' },
    { name: 'Giáo dục', type: 'expense', icon: 'graduation-cap' },
    { name: 'Khác', type: 'expense', icon: 'ellipsis' },
    { name: 'Lương', type: 'income', icon: 'banknote' },
    { name: 'Thưởng', type: 'income', icon: 'gift' },
    { name: 'Thu nhập khác', type: 'income', icon: 'plus-circle' },
  ];

const MAX_CUSTOM = 50;
const NAME_TAKEN = 'Đã có danh mục tên này trong cùng loại';
const IN_USE = 'Danh mục đã có giao dịch nên không xóa được';

@Injectable()
export class CategoriesService implements OnApplicationBootstrap {
  private readonly logger = new Logger(CategoriesService.name);

  constructor(
    @InjectRepository(Category) private readonly repo: Repository<Category>,
    @InjectRepository(Transaction)
    private readonly transactions: Repository<Transaction>,
    @InjectRepository(CategoryKeyword)
    private readonly keywords: Repository<CategoryKeyword>,
  ) {}

  /** Tạo bộ danh mục mặc định dùng chung (userId = null) nếu chưa có. */
  async onApplicationBootstrap() {
    const existing = await this.repo.count({ where: { userId: IsNull() } });
    if (existing > 0) return;
    await this.repo.save(
      DEFAULT_CATEGORIES.map((c) => this.repo.create({ ...c, userId: null })),
    );
    this.logger.log(`Đã tạo ${DEFAULT_CATEGORIES.length} danh mục mặc định`);
  }

  /** Danh mục mặc định (userId rỗng) cộng danh mục riêng của người dùng. */
  list(userId: number) {
    return this.repo.find({
      where: [{ userId: IsNull() }, { userId }],
      order: { id: 'ASC' },
    });
  }

  /** Số giao dịch của người dùng theo từng danh mục. */
  async usage(userId: number) {
    const rows = await this.transactions
      .createQueryBuilder('t')
      .select('t.categoryId', 'categoryId')
      .addSelect('COUNT(*)::int', 'count')
      .where('t.userId = :userId', { userId })
      .groupBy('t.categoryId')
      .getRawMany<{ categoryId: number; count: number }>();
    return rows.map((r) => ({
      categoryId: Number(r.categoryId),
      count: r.count,
    }));
  }

  /** Số giao dịch (tổng) và số tiền, số giao dịch của một tháng, theo từng danh mục. */
  async stats(userId: number, month: string) {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
      throw new BadRequestException('Tháng không hợp lệ (YYYY-MM)');
    }
    const rows = await this.transactions
      .createQueryBuilder('t')
      .select('t.categoryId', 'categoryId')
      .addSelect('COUNT(*)::int', 'count')
      .addSelect(
        `COUNT(CASE WHEN TO_CHAR(t.transactionDate,'YYYY-MM') = :month THEN 1 END)::int`,
        'monthCount',
      )
      .addSelect(
        `COALESCE(SUM(CASE WHEN TO_CHAR(t.transactionDate,'YYYY-MM') = :month THEN t.amount ELSE 0 END),0)`,
        'monthTotal',
      )
      .where('t.userId = :userId', { userId })
      .setParameter('month', month)
      .groupBy('t.categoryId')
      .getRawMany<{
        categoryId: number;
        count: number;
        monthCount: number;
        monthTotal: string | number;
      }>();
    return rows.map((r) => ({
      categoryId: Number(r.categoryId),
      count: r.count,
      monthCount: r.monthCount,
      monthTotal: Number(r.monthTotal),
    }));
  }

  /** Từ khóa của một danh mục: cụm người dùng đã dạy + bộ từ khóa dựng sẵn (nếu là danh mục mặc định). */
  async keywordsOf(userId: number, id: number) {
    const category = await this.repo.findOne({ where: { id } });
    if (!category || (category.userId !== null && category.userId !== userId)) {
      throw new NotFoundException('Không tìm thấy danh mục');
    }
    const learned = await this.keywords.find({
      where: { userId, categoryId: id },
      order: { id: 'DESC' },
      take: 100,
      select: { id: true, keyword: true },
    });
    const builtin =
      category.userId === null
        ? (RULES.find(
            (r) => r.category === category.name && r.type === category.type,
          )?.keywords ?? [])
        : [];
    return { learned, builtin };
  }

  /** Xóa một cụm đã học (chỉ của chính người dùng). Giao dịch cũ không bị ảnh hưởng. */
  async removeKeyword(userId: number, id: number) {
    const res = await this.keywords.delete({ id, userId });
    if (!res.affected) throw new NotFoundException('Không tìm thấy từ khóa');
  }

  async create(userId: number, dto: CreateCategoryDto) {
    const mine = await this.repo.count({ where: { userId } });
    if (mine >= MAX_CUSTOM) {
      throw new BadRequestException(
        `Bạn chỉ được tạo tối đa ${MAX_CUSTOM} danh mục riêng`,
      );
    }
    await this.assertNameFree(userId, dto.type, dto.name);
    return this.repo.save(
      this.repo.create({ userId, name: dto.name, type: dto.type, icon: null }),
    );
  }

  async update(userId: number, id: number, dto: UpdateCategoryDto) {
    const category = await this.findCustom(userId, id);
    if (dto.name.toLowerCase() !== category.name.toLowerCase()) {
      await this.assertNameFree(userId, category.type, dto.name, id);
    }
    category.name = dto.name;
    return this.repo.save(category);
  }

  async remove(userId: number, id: number) {
    await this.findCustom(userId, id);
    if (await this.transactions.exists({ where: { categoryId: id } })) {
      throw new ConflictException(IN_USE);
    }
    try {
      // Ngân sách của danh mục này tự xóa theo (khóa ngoại CASCADE)
      await this.repo.delete({ id, userId });
    } catch (error) {
      // Có giao dịch được thêm vào đúng lúc đang xóa: khóa ngoại của DB là chốt chặn cuối.
      if (isForeignKeyViolation(error)) throw new ConflictException(IN_USE);
      throw error;
    }
  }

  /** Lấy danh mục riêng của chính người dùng. Danh mục mặc định thì cấm sửa/xóa. */
  private async findCustom(userId: number, id: number) {
    const category = await this.repo.findOne({ where: { id } });
    if (!category || (category.userId !== null && category.userId !== userId)) {
      throw new NotFoundException('Không tìm thấy danh mục');
    }
    if (category.userId === null) {
      throw new ForbiddenException('Không thể sửa hoặc xóa danh mục mặc định');
    }
    return category;
  }

  /** Tên không trùng trong cùng loại với danh mục mặc định và danh mục riêng của người dùng. */
  private async assertNameFree(
    userId: number,
    type: CategoryType,
    name: string,
    exceptId?: number,
  ) {
    const query = this.repo
      .createQueryBuilder('c')
      .where('c.type = :type', { type })
      .andWhere('(c.userId IS NULL OR c.userId = :userId)', { userId })
      .andWhere('LOWER(c.name) = LOWER(:name)', { name });
    if (exceptId !== undefined)
      query.andWhere('c.id <> :exceptId', { exceptId });
    if (await query.getExists()) throw new ConflictException(NAME_TAKEN);
  }
}
