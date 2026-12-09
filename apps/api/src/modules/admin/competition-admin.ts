import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Get,
  HttpCode,
  Injectable,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  examSlugs,
  type AdminChallenge,
  type AdminLeaderboardRow,
  type AdminPage,
  type AdminWeeklyQuiz,
  type ExamSlug,
  type FriendChallengeState,
} from '@exam-prep/shared-types';
import {
  adminReasonSchema,
  weeklyQuizCreateSchema,
} from '@exam-prep/validation';
import { ApiContractBody, contractDto } from '../../common/http';
import { PrismaService } from '../../database/prisma.service';
import { Prisma } from '../../generated/prisma/client';
import { challengeState } from '../challenges/rules';
import { bankEntry, bankInclude, bankScope } from '../question-bank.service';
import { readQuestions } from '../weekly-quiz/rules';
import { AdminGuard, type AuthenticatedRequest } from '../session.guard';
import { overlaps, quizState, rankPlayers, weekStart } from './rules';

class ReasonDto extends contractDto(adminReasonSchema) {}
class WeeklyQuizDto extends contractDto(weeklyQuizCreateSchema) {}

const pageSize = 25;
const states: FriendChallengeState[] = [
  'waiting',
  'playing',
  'finished',
  'expired',
];
const examOf = (value: unknown) =>
  examSlugs.includes(value as ExamSlug) ? (value as ExamSlug) : undefined;
const nameOf = (user: { profile: { nickname: string } | null }) =>
  user.profile?.nickname ?? 'Student';

/** Friend challenges, weekly quiz schedule and challenge leaderboards. */
@Injectable()
export class CompetitionAdminService {
  constructor(private readonly database: PrismaService) {}

  async challenges(
    query: { state?: string; exam?: string; page?: string },
    now = new Date(),
  ): Promise<AdminPage<AdminChallenge>> {
    const page = Math.max(1, Number.parseInt(query.page ?? '1', 10) || 1);
    const exam = examOf(query.exam);
    const state = states.find((value) => value === query.state);
    // State depends on players, so filter the open/closed split in the
    // database and the rest after loading.
    const where: Prisma.ChallengeSessionWhereInput = {
      ...(exam && { exam: { slug: exam } }),
      ...(state === 'waiting' || state === 'playing'
        ? { expiresAt: { gt: now } }
        : state === 'expired'
          ? { expiresAt: { lte: now } }
          : {}),
    };
    const rows = await this.database.challengeSession.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 500,
      select: {
        id: true,
        code: true,
        createdAt: true,
        expiresAt: true,
        questionIndices: true,
        exam: { select: { slug: true } },
        creator: {
          select: { id: true, profile: { select: { nickname: true } } },
        },
        participants: {
          orderBy: { createdAt: 'asc' },
          select: {
            score: true,
            finishedAt: true,
            user: {
              select: { id: true, profile: { select: { nickname: true } } },
            },
          },
        },
      },
    });
    const items = rows
      .map((row): AdminChallenge => ({
        id: row.id,
        code: row.code,
        exam: row.exam.slug as ExamSlug,
        state: challengeState(
          row.expiresAt ?? row.createdAt,
          row.participants,
          now,
        ),
        questions: row.questionIndices.length,
        createdAt: row.createdAt.toISOString(),
        expiresAt: row.expiresAt?.toISOString() ?? null,
        creator: { id: row.creator.id, name: nameOf(row.creator) },
        players: row.participants.map((player) => ({
          id: player.user.id,
          name: nameOf(player.user),
          score: player.score,
          finished: Boolean(player.finishedAt),
        })),
      }))
      .filter((item) => !state || item.state === state);
    return {
      items: items.slice((page - 1) * pageSize, page * pageSize),
      total: items.length,
    };
  }

  /** Ends a challenge now, for example one used to harass someone. */
  async closeChallenge(
    id: string,
    reason: string,
    actorId: string,
    now = new Date(),
  ) {
    const challenge = await this.database.challengeSession.findUnique({
      where: { id },
      select: {
        expiresAt: true,
        createdAt: true,
        participants: { select: { finishedAt: true } },
      },
    });
    if (!challenge) throw new NotFoundException('Challenge not found');
    const state = challengeState(
      challenge.expiresAt ?? challenge.createdAt,
      challenge.participants,
      now,
    );
    if (state === 'finished' || state === 'expired')
      throw new ConflictException('This challenge has already ended');
    await this.database.$transaction([
      this.database.challengeSession.update({
        where: { id },
        data: { expiresAt: now, status: 'EXPIRED' },
      }),
      this.database.auditLog.create({
        data: {
          actorId,
          action: 'challenge.closed',
          target: id,
          metadata: { reason },
        },
      }),
    ]);
    return { id, state: 'expired' as const };
  }

  async weeklyQuizzes(now = new Date()): Promise<AdminWeeklyQuiz[]> {
    const rows = await this.database.weeklyQuiz.findMany({
      orderBy: { startAt: 'desc' },
      take: 100,
      select: {
        id: true,
        startAt: true,
        endAt: true,
        durationMinutes: true,
        questions: true,
        exam: { select: { slug: true } },
        attempts: { select: { status: true, score: true } },
      },
    });
    return rows.map((row) => {
      const finished = row.attempts.filter(
        (attempt) => attempt.status !== 'IN_PROGRESS',
      );
      return {
        id: row.id,
        exam: row.exam.slug as ExamSlug,
        startAt: row.startAt.toISOString(),
        endAt: row.endAt.toISOString(),
        state: quizState(row.startAt, row.endAt, now),
        durationMinutes: row.durationMinutes,
        questionCount: readQuestions(row.questions).length,
        attempts: row.attempts.length,
        submitted: finished.length,
        topScore: finished.length
          ? Math.max(...finished.map((attempt) => attempt.score ?? 0))
          : null,
      };
    });
  }

  async scheduleQuiz(input: WeeklyQuizDto, actorId: string, now = new Date()) {
    const startAt = new Date(input.startAt);
    const endAt = new Date(input.endAt);
    if (endAt <= now)
      throw new BadRequestException('That time has already passed');
    const exam = await this.database.examCategory.findUnique({
      where: { slug: input.exam },
      select: { id: true },
    });
    if (!exam)
      throw new NotFoundException('That exam isn’t set up on the server');
    const nearby = await this.database.weeklyQuiz.findMany({
      where: {
        examId: exam.id,
        startAt: { lt: endAt },
        endAt: { gt: startAt },
      },
      select: { startAt: true, endAt: true },
    });
    if (nearby.some((quiz) => overlaps(quiz, { startAt, endAt })))
      throw new ConflictException(
        'Another quiz for this exam runs at the same time',
      );
    if (input.exam !== 'senior-waec')
      throw new BadRequestException(
        'Only Senior WAEC has questions in the bank so far',
      );
    const rows = await this.database.question.findMany({
      where: {
        ...bankScope,
        id: { in: input.questionIds },
        explanation: { reviewedAt: { not: null } },
      },
      include: bankInclude,
    });
    const byId = new Map(rows.map((row) => [row.id, row]));
    if (byId.size !== input.questionIds.length)
      throw new BadRequestException(
        'Some questions are missing or not reviewed yet. Reload and choose again.',
      );
    // Frozen now, so later edits in the bank don't change a running quiz.
    const questions = input.questionIds.map((id) => {
      const { prompt, options, answerIndex, steps } = bankEntry(byId.get(id)!);
      return { prompt, options, answerIndex, steps };
    });
    const quiz = await this.database.weeklyQuiz.create({
      data: {
        examId: exam.id,
        startAt,
        endAt,
        durationMinutes: input.durationMinutes,
        questions,
      },
      select: { id: true },
    });
    await this.database.auditLog.create({
      data: {
        actorId,
        action: 'weekly-quiz.scheduled',
        target: quiz.id,
        metadata: {
          exam: input.exam,
          startAt: input.startAt,
          endAt: input.endAt,
          durationMinutes: input.durationMinutes,
          questions: input.questionIds.length,
        },
      },
    });
    return quiz;
  }

  /** Cancels a quiz nobody has started. */
  async cancelQuiz(id: string, actorId: string) {
    const quiz = await this.database.weeklyQuiz.findUnique({
      where: { id },
      select: {
        _count: { select: { attempts: true } },
        startAt: true,
        exam: { select: { slug: true } },
      },
    });
    if (!quiz) throw new NotFoundException('Quiz not found');
    if (quiz._count.attempts)
      throw new ConflictException(
        'Students have already taken this quiz, so it can’t be cancelled',
      );
    await this.database.$transaction([
      this.database.weeklyQuiz.delete({ where: { id } }),
      this.database.auditLog.create({
        data: {
          actorId,
          action: 'weekly-quiz.cancelled',
          target: id,
          metadata: {
            exam: quiz.exam.slug,
            startAt: quiz.startAt.toISOString(),
          },
        },
      }),
    ]);
    return { id };
  }

  /**
   * Points: correct answers in friend challenges each student played and in
   * weekly quizzes they finished. `week` counts challenges and quizzes that
   * started since Monday (UTC).
   */
  async leaderboard(
    query: { exam?: string; period?: string },
    now = new Date(),
  ): Promise<AdminLeaderboardRow[]> {
    const exam = examOf(query.exam);
    const since = query.period === 'all' ? undefined : weekStart(now);
    const userSelect = {
      id: true,
      email: true,
      profile: { select: { nickname: true, leaderboardOptIn: true } },
    } satisfies Prisma.UserSelect;
    const [challenges, quizzes] = await Promise.all([
      this.database.challengeParticipant.findMany({
        where: {
          finishedAt: { not: null },
          challenge: {
            ...(exam && { exam: { slug: exam } }),
            ...(since && { createdAt: { gte: since } }),
          },
          user: { deletedAt: null },
        },
        select: { score: true, user: { select: userSelect } },
      }),
      this.database.quizAttempt.findMany({
        where: {
          status: { not: 'IN_PROGRESS' },
          quiz: {
            ...(exam && { exam: { slug: exam } }),
            ...(since && { startAt: { gte: since } }),
          },
          user: { deletedAt: null },
        },
        select: { score: true, user: { select: userSelect } },
      }),
    ]);
    const totals = new Map<string, Omit<AdminLeaderboardRow, 'rank'>>();
    const add = (
      kind: 'challenges' | 'quizzes',
      {
        score,
        user,
      }: { score: number | null; user: (typeof challenges)[number]['user'] },
    ) => {
      const row = totals.get(user.id) ?? {
        student: {
          id: user.id,
          name: user.profile?.nickname ?? 'Student',
          email: user.email,
        },
        points: 0,
        challenges: 0,
        quizzes: 0,
        played: 0,
        optedIn: user.profile?.leaderboardOptIn ?? false,
      };
      row.points += score ?? 0;
      row[kind] += 1;
      row.played += 1;
      totals.set(user.id, row);
    };
    for (const row of challenges) add('challenges', row);
    for (const row of quizzes) add('quizzes', row);
    return rankPlayers([...totals.values()], 100);
  }

  /** Clears a student's display name and takes them off leaderboards. */
  async resetNickname(studentId: string, reason: string, actorId: string) {
    const profile = await this.database.userProfile.findUnique({
      where: { userId: studentId },
      select: { nickname: true, user: { select: { role: true } } },
    });
    if (!profile || profile.user.role !== 'STUDENT')
      throw new NotFoundException('Student not found');
    await this.database.$transaction([
      this.database.userProfile.update({
        where: { userId: studentId },
        data: { nickname: 'Student', leaderboardOptIn: false },
      }),
      this.database.auditLog.create({
        data: {
          actorId,
          action: 'student.nickname-reset',
          target: studentId,
          metadata: { from: profile.nickname, reason },
        },
      }),
    ]);
    return { id: studentId };
  }
}

@ApiTags('Admin')
@ApiBearerAuth()
@UseGuards(AdminGuard)
@Controller('admin')
export class CompetitionAdminController {
  constructor(private readonly competition: CompetitionAdminService) {}

  @Get('challenges')
  challenges(
    @Query('state') state?: string,
    @Query('exam') exam?: string,
    @Query('page') page?: string,
  ) {
    return this.competition.challenges({ state, exam, page });
  }

  @Post('challenges/:id/close')
  @HttpCode(200)
  @ApiContractBody(adminReasonSchema)
  close(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: ReasonDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.competition.closeChallenge(id, body.reason, request.user.id);
  }

  @Get('weekly-quizzes')
  weeklyQuizzes() {
    return this.competition.weeklyQuizzes();
  }

  @Post('weekly-quizzes')
  @ApiContractBody(weeklyQuizCreateSchema)
  schedule(@Body() body: WeeklyQuizDto, @Req() request: AuthenticatedRequest) {
    return this.competition.scheduleQuiz(body, request.user.id);
  }

  @Post('weekly-quizzes/:id/cancel')
  @HttpCode(200)
  cancel(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.competition.cancelQuiz(id, request.user.id);
  }

  @Get('leaderboards')
  leaderboard(@Query('exam') exam?: string, @Query('period') period?: string) {
    return this.competition.leaderboard({ exam, period });
  }

  @Post('students/:id/reset-nickname')
  @HttpCode(200)
  @ApiContractBody(adminReasonSchema)
  resetNickname(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: ReasonDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.competition.resetNickname(id, body.reason, request.user.id);
  }
}
