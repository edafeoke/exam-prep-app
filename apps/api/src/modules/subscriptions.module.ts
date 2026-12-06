import {
  Controller,
  Get,
  Injectable,
  Module,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { PremiumStatus } from '@exam-prep/shared-types';
import { PrismaService } from '../database/prisma.service';
import { Prisma } from '../generated/prisma/client';
import { featuresFor } from './billing/plans';
import { PlansService } from './billing/plans.service';
import { newStudentCode } from './billing/student-code';
import { SessionGuard, type AuthenticatedRequest } from './session.guard';

@Injectable()
export class SubscriptionsService {
  constructor(
    private readonly database: PrismaService,
    private readonly plans: PlansService,
  ) {}

  /** The latest end date among a student's paid periods, if any. */
  async activeExpiry(userId: string, now = new Date()) {
    const latest = await this.database.subscription.findFirst({
      where: { userId, status: 'ACTIVE', expiresAt: { gt: now } },
      orderBy: { expiresAt: 'desc' },
      select: { expiresAt: true, plan: true, source: true },
    });
    return latest;
  }

  async status(userId: string, now = new Date()): Promise<PremiumStatus> {
    const [latest, studentCode] = await Promise.all([
      this.activeExpiry(userId, now),
      this.ensureStudentCode(userId),
    ]);
    const name = latest ? (await this.plans.names([latest.plan]))(latest.plan) : null;
    return {
      premium: Boolean(latest),
      plan: name,
      expiresAt: latest?.expiresAt?.toISOString() ?? null,
      studentCode,
      features: featuresFor(Boolean(latest)),
      source: latest ? (latest.source === 'GRANT' ? 'grant' : 'payment') : null,
    };
  }

  /** Gives a student a code the first time one is needed. */
  async ensureStudentCode(userId: string) {
    const user = await this.database.user.findUniqueOrThrow({
      where: { id: userId },
      select: { studentCode: true },
    });
    if (user.studentCode) return user.studentCode;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      try {
        // Only fills an empty code, so two first requests can't both set one.
        await this.database.user.updateMany({
          where: { id: userId, studentCode: null },
          data: { studentCode: newStudentCode() },
        });
      } catch (error) {
        // P2002: the generated code is taken; try another.
        if (
          !(error instanceof Prisma.PrismaClientKnownRequestError) ||
          error.code !== 'P2002'
        )
          throw error;
        continue;
      }
      const current = await this.database.user.findUniqueOrThrow({
        where: { id: userId },
        select: { studentCode: true },
      });
      if (current.studentCode) return current.studentCode;
    }
    throw new Error('Could not assign a student code');
  }
}

@ApiTags('Subscriptions')
@ApiBearerAuth()
@UseGuards(SessionGuard)
@Controller('subscriptions')
class SubscriptionsController {
  constructor(private readonly service: SubscriptionsService) {}

  /**
   * The entitlements endpoint: whether the signed-in student has Premium,
   * until when, which features that unlocks, and their student code. The
   * app and the website both read this, so access always matches.
   */
  @Get('me')
  me(@Req() request: AuthenticatedRequest) {
    return this.service.status(request.user.id);
  }
}

@Module({
  providers: [SubscriptionsService, PlansService],
  controllers: [SubscriptionsController],
  exports: [SubscriptionsService, PlansService],
})
export class SubscriptionsModule {}
