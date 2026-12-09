import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { Category, CategoryType } from '../categories/category.entity';
import { CategoryKeyword } from './category-keyword.entity';
import { RULES } from './keyword-rules';
import { LlmClassifierService } from './llm-classifier.service';
import { containsPhrase, normalize } from './text';

export type Suggestion = {
  categoryId: number | null;
  /** learned = từ lịch sử người dùng, rule = từ khóa dựng sẵn, llm = mô hình ngôn ngữ */
  source: 'learned' | 'rule' | 'llm' | null;
};

const NONE: Suggestion = { categoryId: null, source: null };
const MAX_KEYWORD_LENGTH = 60;

@Injectable()
export class ClassifierService {
  constructor(
    @InjectRepository(CategoryKeyword)
    private readonly keywords: Repository<CategoryKeyword>,
    @InjectRepository(Category)
    private readonly categories: Repository<Category>,
    private readonly llm: LlmClassifierService,
  ) {}

  /** Gợi ý danh mục cho một ghi chú. Trả về rỗng nếu không chắc, để người dùng tự chọn. */
  async suggest(
    userId: number,
    text: string,
    type: CategoryType,
  ): Promise<Suggestion> {
    const norm = normalize(text);
    if (!norm) return NONE;

    const visible = await this.categories.find({
      where: [
        { userId: IsNull(), type },
        { userId, type },
      ],
    });
    if (visible.length === 0) return NONE;
    const visibleIds = new Set(visible.map((c) => c.id));

    // 1) Điều người dùng đã dạy: ưu tiên cụm dài (cụ thể) hơn
    const learned = await this.keywords.find({ where: { userId } });
    let bestLearned: CategoryKeyword | undefined;
    for (const k of learned) {
      if (!visibleIds.has(k.categoryId) || !containsPhrase(norm, k.keyword))
        continue;
      if (!bestLearned || k.keyword.length > bestLearned.keyword.length)
        bestLearned = k;
    }
    if (bestLearned)
      return { categoryId: bestLearned.categoryId, source: 'learned' };

    // 2) Bộ từ khóa dựng sẵn cho danh mục mặc định
    let best: { category: string; length: number } | undefined;
    for (const rule of RULES) {
      if (rule.type !== type) continue;
      for (const kw of rule.keywords) {
        if (containsPhrase(norm, kw) && (!best || kw.length > best.length)) {
          best = { category: rule.category, length: kw.length };
        }
      }
    }
    if (best) {
      const match = visible.find(
        (c) => c.userId === null && c.name === best.category,
      );
      if (match) return { categoryId: match.id, source: 'rule' };
    }

    // 3) Luật không nhận ra: hỏi LLM (nếu đã cấu hình), chỉ được chọn trong danh mục hiện có
    if (this.llm.enabled) {
      const name = await this.llm.classify(
        userId,
        text,
        type,
        visible.map((c) => c.name),
      );
      const match = name ? visible.find((c) => c.name === name) : undefined;
      if (match) return { categoryId: match.id, source: 'llm' };
    }
    return NONE;
  }

  /** Ghi nhớ: ghi chú này thuộc danh mục này. Gọi mỗi khi người dùng chọn hoặc sửa danh mục. */
  async learn(userId: number, text: string, categoryId: number) {
    const keyword = normalize(text);
    if (keyword.length < 2 || keyword.length > MAX_KEYWORD_LENGTH) return;

    const category = await this.categories.findOne({
      where: { id: categoryId },
    });
    if (!category || (category.userId !== null && category.userId !== userId)) {
      throw new NotFoundException('Không tìm thấy danh mục');
    }
    await this.keywords.upsert({ userId, keyword, categoryId }, [
      'userId',
      'keyword',
    ]);
  }
}
