import {
  Body,
  ConflictException,
  Controller,
  Get,
  Header,
  HttpCode,
  Injectable,
  Module,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiQuery, ApiTags } from '@nestjs/swagger';
import {
  examSlugs,
  type ExamSlug,
  type WeeklyQuizAttemptView,
  type WeeklyQuizPastResult,
  type WeeklyQuizSummary,
} from '@exam-prep/shared-types';
import {
  examSlugSchema,
  weeklyQuizAnswerSchema,
  weeklyQuizSubmitSchema,
} from '@exam-prep/validation';
import { ApiContractBody, ContractPipe, contractDto } from '../common/http';
import { PrismaService } from '../database/prisma.service';
import type { Prisma } from '../generated/prisma/client';
import { SessionGuard, type AuthenticatedRequest } from './session.guard';
import {
  attemptDeadline,
  normalizeAnswers,
  rankFor,
  readQuestions,
  scoreAnswers,
  submitGraceMs,
} from './weekly-quiz/rules';

class AnswerDto extends contractDto(weeklyQuizAnswerSchema) {}
class SubmitDto extends contractDto(weeklyQuizSubmitSchema) {}

const quizSelect = {
  id: true,
  startAt: true,
  endAt: true,
  durationMinutes: true,
  questions: true,
  exam: { select: { slug: true } },
} satisfies Prisma.WeeklyQuizSelect;
type LoadedQuiz = Prisma.WeeklyQuizGetPayload<{ select: typeof quizSelect }>;

interface AttemptRow {
  id: string;
  status: 'IN_PROGRESS' | 'SUBMITTED' | 'EXPIRED';
  score: number | null;
  answers: Prisma.JsonValue;
  deadline: Date | null;
  submittedAt: Date | null;
  createdAt: Date;
}

const attemptSelect = {
  id: true,
  status: true,
  score: true,
  answers: true,
  deadline: true,
  submittedAt: true,
  createdAt: true,
} satisfies Prisma.QuizAttemptSelect;

@Injectable()
export class WeeklyQuizService {
  constructor(private readonly database: PrismaService) {}

  capabilities() {
    return {
      feature: 'weekly-quiz',
      operations: [
        'current',
        'previous',
        'history',
        'attempt',
        'start',
        'answer',
        'submit',
      ],
    };
  }

  /**
   * The quiz running now for an exam, or the next one scheduled. Quizzes
   * without questions (scheduled before questions could be chosen) are left
   * out.
   */
  async current(
    exam: ExamSlug,
    now = new Date(),
  ): Promise<WeeklyQuizSummary | null> {
    const quizzes = await this.database.weeklyQuiz.findMany({
      where: { exam: { slug: exam }, endAt: { gt: now } },
      orderBy: { startAt: 'asc' },
      take: 5,
      select: quizSelect,
    });
    const quiz = quizzes.find((row) => readQuestions(row.questions).length);
    return quiz ? this.summary(quiz, now) : null;
  }

  /**
   * The most recent quiz for an exam that has closed, so students can see
   * their final place and the solutions after it ends.
   */
  async previous(
    exam: ExamSlug,
    now = new Date(),
  ): Promise<WeeklyQuizSummary | null> {
    const quizzes = await this.database.weeklyQuiz.findMany({
      where: { exam: { slug: exam }, endAt: { lte: now } },
      orderBy: { endAt: 'desc' },
      take: 5,
      select: quizSelect,
    });
    const quiz = quizzes.find((row) => readQuestions(row.questions).length);
    return quiz ? this.summary(quiz, now) : null;
  }

  /**
   * Your results in closed quizzes for an exam, newest first. Attempts
   * left running when time ran out are closed first, as on any read.
   */
  async history(
    userId: string,
    exam: ExamSlug,
    now = new Date(),
  ): Promise<WeeklyQuizPastResult[]> {
    const rows = await this.database.quizAttempt.findMany({
      where: { userId, quiz: { exam: { slug: exam }, endAt: { lte: now } } },
      select: { ...attemptSelect, quiz: { select: quizSelect } },
      orderBy: { quiz: { endAt: 'desc' } },
      take: 20,
    });
    const attempts = await Promise.all(
      rows.map(async ({ quiz, ...attempt }) => ({
        quiz,
        attempt: await this.closeIfLate(quiz, attempt, now),
      })),
    );
    const finished = await this.database.quizAttempt.findMany({
      where: {
        quizId: { in: attempts.map(({ quiz }) => quiz.id) },
        status: { not: 'IN_PROGRESS' },
      },
      select: { quizId: true, score: true },
    });
    return attempts
      .filter(({ attempt }) => attempt.status !== 'IN_PROGRESS')
      .map(({ quiz, attempt }) => {
        const scores = finished
          .filter((row) => row.quizId === quiz.id)
          .map((row) => row.score ?? 0);
        const score = attempt.score ?? 0;
        return {
          quizId: quiz.id,
          endAt: quiz.endAt.toISOString(),
          questionCount: readQuestions(quiz.questions).length,
          correctCount: score,
          rank: rankFor(score, scores),
          players: scores.length,
        };
      });
  }

  /** Your attempt at a quiz, or null if you haven't started it. */
  async attempt(userId: string, quizId: string, now = new Date()) {
    const quiz = await this.quiz(quizId);
    const attempt = await this.database.quizAttempt.findUnique({
      where: { quizId_userId: { quizId, userId } },
      select: attemptSelect,
    });
    if (!attempt) return null;
    return this.view(quiz, await this.closeIfLate(quiz, attempt, now), now);
  }

  /** Starts your attempt, or returns the one you already have. */
  async start(userId: string, quizId: string, now = new Date()) {
    const quiz = await this.quiz(quizId);
    const questions = readQuestions(quiz.questions);
    const existing = await this.database.quizAttempt.findUnique({
      where: { quizId_userId: { quizId, userId } },
      select: attemptSelect,
    });
    if (existing)
      return this.view(quiz, await this.closeIfLate(quiz, existing, now), now);
    if (now < quiz.startAt)
      throw new ConflictException('This quiz hasn’t opened yet');
    if (now >= quiz.endAt) throw new ConflictException('This quiz has closed');
    if (!questions.length)
      throw new ConflictException('This quiz has no questions yet');
    const attempt = await this.database.quizAttempt.upsert({
      // Two taps at once both land on the same attempt.
      where: { quizId_userId: { quizId, userId } },
      create: {
        quizId,
        userId,
        deadline: attemptDeadline(now, quiz.durationMinutes, quiz.endAt),
        answers: questions.map(() => null),
      },
      update: {},
      select: attemptSelect,
    });
    return this.view(quiz, attempt, now);
  }

  /** Saves one answer while your time is running. */
  async answer(
    userId: string,
    quizId: string,
    input: AnswerDto,
    now = new Date(),
  ) {
    const quiz = await this.quiz(quizId);
    const question = readQuestions(quiz.questions)[input.question];
    if (!question || input.option >= question.options.length)
      throw new ConflictException('That answer isn’t part of this quiz');
    // One statement, so answers saved at the same moment don't overwrite
    // each other. Only a running attempt within its time changes.
    const saved = await this.database.$executeRaw`
      UPDATE "QuizAttempt"
      SET answers = jsonb_set(answers, ARRAY[${String(input.question)}], to_jsonb(${input.option}::int)),
          "updatedAt" = ${now}
      WHERE "quizId" = ${quizId}::uuid AND "userId" = ${userId}::uuid
        AND status = 'IN_PROGRESS' AND deadline > ${now}`;
    if (saved === 0) throw new ConflictException('This attempt has ended');
    return { saved: true };
  }

  /**
   * Finishes your attempt and scores it. Answers sent here count if they
   * arrive within a short grace period after your time; after that the
   * answers already saved are scored. Submitting twice returns the result.
   */
  async submit(
    userId: string,
    quizId: string,
    input: SubmitDto,
    now = new Date(),
  ) {
    const quiz = await this.quiz(quizId);
    const attempt = await this.database.quizAttempt.findUnique({
      where: { quizId_userId: { quizId, userId } },
      select: attemptSelect,
    });
    if (!attempt) throw new NotFoundException('Start the quiz first');
    if (attempt.status !== 'IN_PROGRESS') return this.view(quiz, attempt, now);
    const deadline = attempt.deadline ?? now;
    const onTime = now.getTime() <= deadline.getTime() + submitGraceMs;
    return this.view(
      quiz,
      await this.finish(
        quiz,
        attempt,
        onTime ? input.answers : attempt.answers,
        now > deadline ? deadline : now,
        now > deadline ? 'EXPIRED' : 'SUBMITTED',
      ),
      now,
    );
  }

  private async closeIfLate(quiz: LoadedQuiz, attempt: AttemptRow, now: Date) {
    if (
      attempt.status !== 'IN_PROGRESS' ||
      !attempt.deadline ||
      now.getTime() <= attempt.deadline.getTime() + submitGraceMs
    )
      return attempt;
    return this.finish(
      quiz,
      attempt,
      attempt.answers,
      attempt.deadline,
      'EXPIRED',
    );
  }

  private async finish(
    quiz: LoadedQuiz,
    attempt: AttemptRow,
    rawAnswers: unknown,
    submittedAt: Date,
    status: 'SUBMITTED' | 'EXPIRED',
  ) {
    const questions = readQuestions(quiz.questions);
    const answers = normalizeAnswers(rawAnswers, questions);
    await this.database.quizAttempt.updateMany({
      where: { id: attempt.id, status: 'IN_PROGRESS' },
      data: {
        answers,
        score: scoreAnswers(questions, answers),
        status,
        submittedAt,
      },
    });
    // Whoever finished first wins; read back what was stored.
    return this.database.quizAttempt.findUniqueOrThrow({
      where: { id: attempt.id },
      select: attemptSelect,
    });
  }

  private async quiz(id: string) {
    const quiz = await this.database.weeklyQuiz.findUnique({
      where: { id },
      select: quizSelect,
    });
    if (!quiz) throw new NotFoundException('Quiz not found');
    return quiz;
  }

  private summary(quiz: LoadedQuiz, now: Date): WeeklyQuizSummary {
    return {
      id: quiz.id,
      exam: quiz.exam.slug as ExamSlug,
      startAt: quiz.startAt.toISOString(),
      endAt: quiz.endAt.toISOString(),
      live: quiz.startAt <= now && now < quiz.endAt,
      questionCount: readQuestions(quiz.questions).length,
      durationMinutes: quiz.durationMinutes,
    };
  }

  private async view(
    quiz: LoadedQuiz,
    attempt: AttemptRow,
    now: Date,
  ): Promise<WeeklyQuizAttemptView> {
    const questions = readQuestions(quiz.questions);
    const answers = normalizeAnswers(attempt.answers, questions);
    const deadline = (attempt.deadline ?? attempt.createdAt).toISOString();
    if (attempt.status === 'IN_PROGRESS') {
      return {
        quizId: quiz.id,
        status: 'in-progress',
        deadline,
        answers,
        // No answers or solutions until the attempt is over.
        questions: questions.map(({ prompt, options }) => ({
          prompt,
          options,
        })),
      };
    }
    const finished = await this.database.quizAttempt.findMany({
      where: { quizId: quiz.id, status: { not: 'IN_PROGRESS' } },
      select: { score: true },
    });
    const score = attempt.score ?? 0;
    return {
      quizId: quiz.id,
      status: attempt.status === 'EXPIRED' ? 'expired' : 'submitted',
      deadline,
      submittedAt: (attempt.submittedAt ?? now).toISOString(),
      answers,
      questions,
      correctCount: score,
      rank: rankFor(
        score,
        finished.map((row) => row.score ?? 0),
      ),
      players: finished.length,
      quizLive: now < quiz.endAt,
    };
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

  @Get('previous')
  @Header('Cache-Control', 'no-store')
  @ApiQuery({ name: 'exam', enum: [...examSlugs] })
  previous(@Query('exam', new ContractPipe(examSlugSchema)) exam: ExamSlug) {
    return this.service.previous(exam);
  }

  @Get('history')
  @Header('Cache-Control', 'no-store')
  @ApiBearerAuth()
  @UseGuards(SessionGuard)
  @ApiQuery({ name: 'exam', enum: [...examSlugs] })
  history(
    @Req() request: AuthenticatedRequest,
    @Query('exam', new ContractPipe(examSlugSchema)) exam: ExamSlug,
  ) {
    return this.service.history(request.user.id, exam);
  }

  @Get(':id/attempt')
  @Header('Cache-Control', 'no-store')
  @ApiBearerAuth()
  @UseGuards(SessionGuard)
  attempt(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.attempt(request.user.id, id);
  }

  @Post(':id/start')
  @HttpCode(200)
  @ApiBearerAuth()
  @UseGuards(SessionGuard)
  start(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.start(request.user.id, id);
  }

  @Post(':id/answer')
  @HttpCode(200)
  @ApiBearerAuth()
  @UseGuards(SessionGuard)
  @ApiContractBody(weeklyQuizAnswerSchema)
  answer(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: AnswerDto,
  ) {
    return this.service.answer(request.user.id, id, input);
  }

  @Post(':id/submit')
  @HttpCode(200)
  @ApiBearerAuth()
  @UseGuards(SessionGuard)
  @ApiContractBody(weeklyQuizSubmitSchema)
  submit(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: SubmitDto,
  ) {
    return this.service.submit(request.user.id, id, input);
  }
}

@Module({ providers: [WeeklyQuizService], controllers: [WeeklyQuizController] })
export class WeeklyQuizModule {}
