import {
  Body,
  ConflictException,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  Injectable,
  Module,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  examNames,
  examSlugs,
  type ExamSlug,
  type FriendChallengeView,
} from '@exam-prep/shared-types';
import { z } from 'zod';
import { ApiContractBody, contractDto } from '../common/http';
import { PrismaService } from '../database/prisma.service';
import { Prisma } from '../generated/prisma/client';
import {
  maskedName,
  newStudentCode,
  normalizeStudentCode,
} from './billing/student-code';
import {
  challengeLifetimeMs,
  challengeState,
  isValidScore,
  maxChallengePlayers,
  maxChallengeQuestions,
  minChallengeQuestions,
} from './challenges/rules';
import { SessionGuard, type AuthenticatedRequest } from './session.guard';
import { StudentAuthAttempts } from './student-auth-rate-limit';
import {
  SubscriptionsModule,
  SubscriptionsService,
} from './subscriptions.module';

const createSchema = z.object({
  exam: z.enum(examSlugs),
  questionSet: z.string().regex(/^[a-z0-9-]{1,60}$/, 'Unknown question set'),
  questionIndices: z
    .array(z.number().int().min(0).max(9999))
    .min(minChallengeQuestions)
    .max(maxChallengeQuestions)
    .refine((list) => new Set(list).size === list.length, 'Repeated question'),
});
const joinSchema = z.object({
  code: z
    .string()
    .trim()
    .max(20)
    .transform((value, ctx) => {
      const code = normalizeStudentCode(value);
      if (!code) {
        ctx.addIssue({ code: 'custom', message: 'Enter a valid invite code' });
        return z.NEVER;
      }
      return code;
    }),
});
const scoreSchema = z.object({ score: z.number().int().min(0) });

class CreateDto extends contractDto(createSchema) {}
class JoinDto extends contractDto(joinSchema) {}
class ScoreDto extends contractDto(scoreSchema) {}

const challengeInclude = {
  exam: { select: { slug: true } },
  participants: {
    orderBy: { createdAt: 'asc' },
    select: {
      userId: true,
      score: true,
      finishedAt: true,
      user: {
        select: { profile: { select: { nickname: true, publicName: true } } },
      },
    },
  },
} satisfies Prisma.ChallengeSessionInclude;

type LoadedChallenge = Prisma.ChallengeSessionGetPayload<{
  include: typeof challengeInclude;
}>;

@Injectable()
export class ChallengesService {
  constructor(
    private readonly database: PrismaService,
    private readonly subscriptions: SubscriptionsService,
  ) {}

  /** Premium students start a challenge and get a code to share. */
  async create(userId: string, input: CreateDto, now = new Date()) {
    if (!(await this.subscriptions.activeExpiry(userId, now)))
      throw new ForbiddenException(
        'This account can join challenges using a friend’s code.',
      );
    const exam = await this.examCategory(input.exam);
    for (let attempt = 0; attempt < 5; attempt += 1) {
      try {
        const created = await this.database.challengeSession.create({
          data: {
            examId: exam.id,
            creatorId: userId,
            code: newStudentCode(),
            questionSet: input.questionSet,
            questionIndices: input.questionIndices,
            expiresAt: new Date(now.getTime() + challengeLifetimeMs),
            participants: { create: { userId } },
          },
          include: challengeInclude,
        });
        return this.view(created, userId, now);
      } catch (error) {
        // P2002: the generated code is taken; try another.
        if (
          !(error instanceof Prisma.PrismaClientKnownRequestError) ||
          error.code !== 'P2002'
        )
          throw error;
      }
    }
    throw new Error('Could not assign a challenge code');
  }

  /** Anyone signed in, free or Premium, can join with a code. */
  async join(userId: string, code: string, now = new Date()) {
    const id = await this.database.$transaction(async (tx) => {
      const challenge = await tx.challengeSession.findUnique({
        where: { code },
        select: { id: true },
      });
      if (!challenge) throw new NotFoundException('No challenge has that code');
      // Lock the challenge so two friends joining at once can't overfill it.
      await tx.$queryRaw`SELECT 1 FROM "ChallengeSession" WHERE id = ${challenge.id}::uuid FOR UPDATE`;
      const current = await tx.challengeSession.findUniqueOrThrow({
        where: { id: challenge.id },
        select: {
          expiresAt: true,
          participants: { select: { userId: true, finishedAt: true } },
        },
      });
      if (current.participants.some((player) => player.userId === userId))
        return challenge.id;
      const state = challengeState(
        current.expiresAt ?? now,
        current.participants,
        now,
      );
      if (state === 'expired')
        throw new ConflictException('This challenge has ended');
      if (state === 'finished')
        throw new ConflictException('This challenge has already finished');
      if (current.participants.length >= maxChallengePlayers)
        throw new ConflictException('This challenge is full');
      await tx.challengeParticipant.create({
        data: { challengeId: challenge.id, userId },
      });
      await tx.challengeSession.update({
        where: { id: challenge.id },
        data: { status: 'ACTIVE' },
      });
      return challenge.id;
    });
    return this.find(userId, id, now);
  }

  /** Each player submits their number of correct answers once. */
  async submitScore(
    userId: string,
    id: string,
    score: number,
    now = new Date(),
  ) {
    const challenge = await this.load(userId, id);
    if (!isValidScore(score, challenge.questionIndices.length))
      throw new ConflictException('That score is not possible here');
    const state = challengeState(
      challenge.expiresAt ?? now,
      challenge.participants,
      now,
    );
    if (state === 'expired')
      throw new ConflictException('This challenge has ended');
    const saved = await this.database.challengeParticipant.updateMany({
      where: { challengeId: id, userId, finishedAt: null },
      data: { score, finishedAt: now },
    });
    if (saved.count === 0)
      throw new ConflictException('You have already played this challenge');
    const updated = await this.load(userId, id);
    if (
      challengeState(updated.expiresAt ?? now, updated.participants, now) ===
      'finished'
    ) {
      await this.database.challengeSession.update({
        where: { id },
        data: { status: 'COMPLETED' },
      });
    }
    return this.view(updated, userId, now);
  }

  async find(userId: string, id: string, now = new Date()) {
    return this.view(await this.load(userId, id), userId, now);
  }

  /** The student's latest challenges, newest first. */
  async mine(userId: string, now = new Date()) {
    const challenges = await this.database.challengeSession.findMany({
      where: { participants: { some: { userId } }, code: { not: null } },
      orderBy: { createdAt: 'desc' },
      take: 10,
      include: challengeInclude,
    });
    return challenges.map((challenge) => this.view(challenge, userId, now));
  }

  private async load(userId: string, id: string) {
    const challenge = await this.database.challengeSession.findFirst({
      // Only players can see a challenge, and an unknown id looks the same.
      where: { id, participants: { some: { userId } } },
      include: challengeInclude,
    });
    if (!challenge?.code) throw new NotFoundException('Challenge not found');
    return challenge;
  }

  private examCategory(slug: ExamSlug) {
    return this.database.examCategory.upsert({
      where: { slug },
      create: { slug, name: examNames[slug] },
      update: {},
      select: { id: true },
    });
  }

  private view(
    challenge: LoadedChallenge,
    userId: string,
    now: Date,
  ): FriendChallengeView {
    const expiresAt = challenge.expiresAt ?? now;
    const state = challengeState(expiresAt, challenge.participants, now);
    const youPlayed = challenge.participants.some(
      (player) => player.userId === userId && player.finishedAt,
    );
    // Scores stay hidden until you have played, so nobody can peek first.
    const showScores =
      youPlayed || (state !== 'waiting' && state !== 'playing');
    return {
      id: challenge.id,
      code: challenge.code!,
      exam: challenge.exam.slug as ExamSlug,
      questionSet: challenge.questionSet ?? '',
      questionIndices: challenge.questionIndices,
      state,
      expiresAt: expiresAt.toISOString(),
      players: challenge.participants.map((player) => ({
        // The name the student chose for others to see, if they chose one.
        name:
          player.user.profile?.publicName ??
          maskedName(player.user.profile?.nickname),
        score: player.finishedAt && showScores ? player.score : null,
        finished: Boolean(player.finishedAt),
        you: player.userId === userId,
        creator: player.userId === challenge.creatorId,
      })),
    };
  }
}

@ApiTags('Challenges')
@ApiBearerAuth()
@UseGuards(SessionGuard)
@Controller('challenges')
class ChallengesController {
  constructor(
    private readonly service: ChallengesService,
    private readonly attempts: StudentAuthAttempts,
  ) {}

  @Get()
  mine(@Req() request: AuthenticatedRequest) {
    return this.service.mine(request.user.id);
  }

  @Post()
  @ApiContractBody(createSchema)
  async create(@Req() request: AuthenticatedRequest, @Body() input: CreateDto) {
    await this.attempts.limit('challenge-create', request.user.id, 30, 86_400);
    return this.service.create(request.user.id, input);
  }

  @Post('join')
  @HttpCode(200)
  @ApiContractBody(joinSchema)
  async join(@Req() request: AuthenticatedRequest, @Body() input: JoinDto) {
    await this.attempts.limit('challenge-join', request.user.id, 30, 600);
    return this.service.join(request.user.id, input.code);
  }

  @Get(':id')
  find(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.find(request.user.id, id);
  }

  @Post(':id/score')
  @HttpCode(200)
  @ApiContractBody(scoreSchema)
  score(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: ScoreDto,
  ) {
    return this.service.submitScore(request.user.id, id, input.score);
  }
}

@Module({
  imports: [SubscriptionsModule],
  providers: [ChallengesService],
  controllers: [ChallengesController],
})
export class ChallengesModule {}
