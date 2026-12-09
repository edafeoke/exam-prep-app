import {
  Controller,
  Get,
  Header,
  Injectable,
  Module,
  Query,
} from '@nestjs/common';
import { ApiQuery, ApiTags } from '@nestjs/swagger';
import { examSlugs, type ExamSlug } from '@exam-prep/shared-types';
import { examSlugSchema } from '@exam-prep/validation';
import { ContractPipe } from '../common/http';
import { PrismaService } from '../database/prisma.service';

@Injectable()
class WeeklyQuizService {
  constructor(private readonly database: PrismaService) {}

  capabilities() {
    return { feature: 'weekly-quiz', operations: ['current'] };
  }

  /** The quiz running now for an exam, or the next one scheduled. */
  async current(exam: ExamSlug, now = new Date()) {
    const quiz = await this.database.weeklyQuiz.findFirst({
      where: { exam: { slug: exam }, endAt: { gt: now } },
      orderBy: { startAt: 'asc' },
      select: { id: true, startAt: true, endAt: true },
    });
    return quiz
      ? {
          id: quiz.id,
          startAt: quiz.startAt.toISOString(),
          endAt: quiz.endAt.toISOString(),
          live: quiz.startAt <= now,
        }
      : null;
  }
}

@ApiTags('WeeklyQuiz')
@Controller('weekly-quiz')
class WeeklyQuizController {
  constructor(private readonly service: WeeklyQuizService) {}

  @Get('capabilities')
  capabilities() {
    return this.service.capabilities();
  }

  @Get('current')
  @Header('Cache-Control', 'no-store')
  @ApiQuery({ name: 'exam', enum: [...examSlugs] })
  current(@Query('exam', new ContractPipe(examSlugSchema)) exam: ExamSlug) {
    return this.service.current(exam);
  }
}

@Module({ providers: [WeeklyQuizService], controllers: [WeeklyQuizController] })
export class WeeklyQuizModule {}
