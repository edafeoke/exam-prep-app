import { Controller, Get, Injectable, Module, Param } from '@nestjs/common';
import { ApiParam, ApiTags } from '@nestjs/swagger';
import { examSlugs, type ExamSlug } from '@exam-prep/shared-types';
import { examSlugSchema } from '@exam-prep/validation';
import { ContractPipe } from '../common/http';
import { PrismaService } from '../database/prisma.service';

@Injectable()
class SubjectsService {
  constructor(private readonly database: PrismaService) {}

  list(exam: ExamSlug) {
    return this.database.subject.findMany({
      where: { exam: { slug: exam } },
      select: { slug: true, name: true },
      orderBy: { name: 'asc' },
    });
  }
}

@ApiTags('Subjects')
@Controller('exams/:exam/subjects')
class SubjectsController {
  constructor(private readonly subjects: SubjectsService) {}

  @Get()
  @ApiParam({ name: 'exam', enum: [...examSlugs] })
  list(@Param('exam', new ContractPipe(examSlugSchema)) exam: ExamSlug) {
    return this.subjects.list(exam);
  }
}

@Module({ providers: [SubjectsService], controllers: [SubjectsController] })
export class SubjectsModule {}
