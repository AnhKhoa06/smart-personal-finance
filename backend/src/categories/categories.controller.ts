import { Controller, Get, UseGuards } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import {
  CurrentUser,
  type AuthUser,
} from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { Category } from './category.entity';

@Controller('categories')
@UseGuards(JwtAuthGuard)
export class CategoriesController {
  constructor(
    @InjectRepository(Category) private readonly repo: Repository<Category>,
  ) {}

  /** Danh mục mặc định (userId rỗng) cộng danh mục riêng của người dùng. */
  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.repo.find({
      where: [{ userId: IsNull() }, { userId: user.id }],
      order: { id: 'ASC' },
    });
  }
}
