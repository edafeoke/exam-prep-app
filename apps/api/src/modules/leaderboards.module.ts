import {
  Body,
  Controller,
  Get,
  Header,
  Injectable,
  Module,
  Patch,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiQuery, ApiTags } from '@nestjs/swagger';
import {
  examSlugs,
  leaderboardPeriods,
  type ExamSlug,
  type Leaderboard,
  type LeaderboardMe,
  type LeaderboardPeriod,
} from '@exam-prep/shared-types';
import {
  examSlugSchema,
  leaderboardSettingsSchema,
} from '@exam-prep/validation';
import { ApiContractBody, ContractPipe, contractDto } from '../common/http';
import { PrismaService } from '../database/prisma.service';
import { weekStart } from './admin/rules';
import { collectPoints, rankAll } from './leaderboard/points';
import { publicEntries, shownName } from './leaderboard/rules';
import { SessionGuard, type AuthenticatedRequest } from './session.guard';

class SettingsDto extends contractDto(leaderboardSettingsSchema) {}

const periodOf = (value?: string): LeaderboardPeriod =>
  value === 'all' ? 'all' : 'week';

@Injectable()
export class LeaderboardsService {
  constructor(private readonly database: PrismaService) {}

  capabilities() {
    return { feature: 'leaderboards', operations: ['board', 'me', 'settings'] };
  }

  private ranking(exam: ExamSlug, period: LeaderboardPeriod, now: Date) {
    return collectPoints(
      this.database,
      exam,
      period === 'week' ? weekStart(now) : undefined,
    ).then(rankAll);
  }

  /** The top of the public list for an exam. */
  async board(
    exam: ExamSlug,
    period: LeaderboardPeriod,
    now = new Date(),
  ): Promise<Leaderboard> {
    const ranked = await this.ranking(exam, period, now);
    return {
      exam,
      period,
      players: ranked.length,
      entries: publicEntries(ranked).map((row) => ({
        rank: row.rank,
        name: shownName(row.id, row.publicName),
        points: row.points,
      })),
    };
  }

  /** Your place (even if you left the public list) and your settings. */
  async me(
    userId: string,
    exam: ExamSlug,
    period: LeaderboardPeriod,
    now = new Date(),
  ): Promise<LeaderboardMe> {
    const [ranked, profile] = await Promise.all([
      this.ranking(exam, period, now),
      this.database.userProfile.findUnique({
        where: { userId },
        select: { publicName: true, leaderboardOptIn: true },
      }),
    ]);
    const mine = ranked.find((row) => row.id === userId);
    const publicName = profile?.publicName ?? null;
    return {
      optedIn: profile?.leaderboardOptIn ?? true,
      publicName,
      shownName: shownName(userId, publicName),
      rank: mine?.rank ?? null,
      players: ranked.length,
      points: mine?.points ?? 0,
    };
  }

  /** Changes your public name or whether you appear on the list. */
  async update(userId: string, input: SettingsDto) {
    const data = {
      ...(input.optIn !== undefined && { leaderboardOptIn: input.optIn }),
      ...(input.publicName !== undefined && { publicName: input.publicName }),
    };
    const profile = await this.database.userProfile.upsert({
      where: { userId },
      create: { userId, nickname: 'Student', ...data },
      update: data,
      select: { publicName: true, leaderboardOptIn: true },
    });
    return {
      optedIn: profile.leaderboardOptIn,
      publicName: profile.publicName,
      shownName: shownName(userId, profile.publicName),
    };
  }
}

@ApiTags('Leaderboards')
@Controller('leaderboards')
class LeaderboardsController {
  constructor(private readonly service: LeaderboardsService) {}

  @Get('capabilities')
  capabilities() {
    return this.service.capabilities();
  }

  @Get()
  @Header('Cache-Control', 'no-store')
  @ApiQuery({ name: 'exam', enum: [...examSlugs] })
  @ApiQuery({ name: 'period', enum: [...leaderboardPeriods], required: false })
  board(
    @Query('exam', new ContractPipe(examSlugSchema)) exam: ExamSlug,
    @Query('period') period?: string,
  ) {
    return this.service.board(exam, periodOf(period));
  }

  @Get('me')
  @Header('Cache-Control', 'no-store')
  @ApiBearerAuth()
  @UseGuards(SessionGuard)
  @ApiQuery({ name: 'exam', enum: [...examSlugs] })
  @ApiQuery({ name: 'period', enum: [...leaderboardPeriods], required: false })
  me(
    @Req() request: AuthenticatedRequest,
    @Query('exam', new ContractPipe(examSlugSchema)) exam: ExamSlug,
    @Query('period') period?: string,
  ) {
    return this.service.me(request.user.id, exam, periodOf(period));
  }

  @Patch('me')
  @ApiBearerAuth()
  @UseGuards(SessionGuard)
  @ApiContractBody(leaderboardSettingsSchema)
  update(@Req() request: AuthenticatedRequest, @Body() input: SettingsDto) {
    return this.service.update(request.user.id, input);
  }
}

@Module({
  providers: [LeaderboardsService],
  controllers: [LeaderboardsController],
})
export class LeaderboardsModule {}
