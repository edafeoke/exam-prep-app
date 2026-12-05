import { Controller, Get, Injectable, Module } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  examSlugs,
  type ExamCategory,
  type ExamSlug,
} from '@exam-prep/shared-types';
import { PrismaService } from '../database/prisma.service';

@Injectable()
class ExamsService {
  constructor(private readonly database: PrismaService) {}

  async list(): Promise<ExamCategory[]> {
    const rows = await this.database.examCategory.findMany({
      where: { slug: { in: [...examSlugs] } },
      select: { slug: true, name: true, confirmedStartDate: true },
      orderBy: { name: 'asc' },
    });
    return rows.map(({ slug, name, confirmedStartDate }) => ({
      slug: slug as ExamSlug,
      name,
      confirmedStartDate:
        confirmedStartDate?.toISOString().slice(0, 10) ?? null,
    }));
  }
}

@ApiTags('Exams')
@Controller('exams')
class ExamsController {
  constructor(private readonly exams: ExamsService) {}

  @Get()
  list() {
    return this.exams.list();
  }
}

@Module({ providers: [ExamsService], controllers: [ExamsController] })
export class ExamsModule {}
