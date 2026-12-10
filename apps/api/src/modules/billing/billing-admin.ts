import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  Injectable,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type {
  AdminAuditEntry,
  AdminPage,
  AdminPayment,
  AdminStudentDetail,
  AdminStudentSummary,
  AdminSubscription,
  ExamSlug,
} from '@exam-prep/shared-types';
import {
  adminReasonSchema,
  planCreateSchema,
  planInputSchema,
  premiumGrantSchema,
} from '@exam-prep/validation';
import { ApiContractBody, contractDto } from '../../common/http';
import { PrismaService } from '../../database/prisma.service';
import { Prisma } from '../../generated/prisma/client';
import { AdminGuard, type AuthenticatedRequest } from '../session.guard';
import { PaymentGateway } from '../../integrations/integrations.module';
import {
  currentPremiumEnd,
  grantPlanId,
  premiumPeriod,
  pullForward,
} from './plans';
import { PlansService } from './plans.service';

class PlanCreateDto extends contractDto(planCreateSchema) {}
class PlanInputDto extends contractDto(planInputSchema) {}
class GrantDto extends contractDto(premiumGrantSchema) {}
class ReasonDto extends contractDto(adminReasonSchema) {}

const pageSize = 25;
const lower = <T extends string>(value: T) =>
  value.toLowerCase() as Lowercase<T>;
const iso = (value: Date | null) => value?.toISOString() ?? null;
const pageOf = (value: unknown) =>
  Math.max(1, Math.min(10_000, Number.parseInt(String(value ?? '1'), 10) || 1));

const studentSelect = {
  id: true,
  email: true,
  examSlug: true,
  studentCode: true,
  createdAt: true,
  deletedAt: true,
  profile: { select: { nickname: true } },
} satisfies Prisma.UserSelect;

type StudentRow = Prisma.UserGetPayload<{ select: typeof studentSelect }>;

const subscriptionSelect = {
  id: true,
  plan: true,
  status: true,
  source: true,
  startsAt: true,
  expiresAt: true,
  note: true,
  revokedAt: true,
  revokeReason: true,
  createdAt: true,
  user: {
    select: { id: true, email: true, profile: { select: { nickname: true } } },
  },
} satisfies Prisma.SubscriptionSelect;

const paymentSelect = {
  id: true,
  reference: true,
  status: true,
  amountMinor: true,
  currency: true,
  paidAt: true,
  createdAt: true,
  subscription: { select: { plan: true } },
  user: {
    select: { id: true, email: true, profile: { select: { nickname: true } } },
  },
} satisfies Prisma.PaymentTransactionSelect;

const personOf = (user: {
  id: string;
  email: string | null;
  profile: { nickname: string } | null;
}) => ({
  id: user.id,
  name: user.profile?.nickname ?? 'Student',
  email: user.email,
});

/**
 * Premium operations for admins: plans and prices, students, payments, and
 * giving or taking back Premium. Every change writes an audit log row.
 */
@Injectable()
export class BillingAdminService {
  constructor(
    private readonly database: PrismaService,
    private readonly plans: PlansService,
    private readonly gateway: PaymentGateway,
  ) {}

  async students(
    query: string,
    page: number,
  ): Promise<AdminPage<AdminStudentSummary>> {
    const search = query.trim().slice(0, 80);
    const where: Prisma.UserWhereInput = {
      role: 'STUDENT',
      ...(search
        ? {
            OR: [
              { email: { contains: search, mode: 'insensitive' } },
              {
                studentCode: {
                  contains: search.toUpperCase().replace(/[^A-Z0-9]/g, ''),
                },
              },
              {
                profile: {
                  nickname: { contains: search, mode: 'insensitive' },
                },
              },
            ],
          }
        : {}),
    };
    const [rows, total] = await this.database.$transaction([
      this.database.user.findMany({
        where,
        select: studentSelect,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.database.user.count({ where }),
    ]);
    const expiry = await this.premiumUntil(rows.map(({ id }) => id));
    return {
      items: rows.map((row) => this.summary(row, expiry.get(row.id))),
      total,
    };
  }

  async student(id: string): Promise<AdminStudentDetail> {
    const row = await this.database.user.findFirst({
      where: { id, role: 'STUDENT' },
      select: studentSelect,
    });
    if (!row) throw new NotFoundException('Student not found');
    const [subscriptions, payments, audit, expiry] = await Promise.all([
      this.database.subscription.findMany({
        where: { userId: id, NOT: { status: 'PENDING', source: 'PAYMENT' } },
        select: subscriptionSelect,
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
      this.database.paymentTransaction.findMany({
        where: { userId: id },
        select: paymentSelect,
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
      this.database.auditLog.findMany({
        where: { target: id },
        select: {
          id: true,
          action: true,
          metadata: true,
          createdAt: true,
          actor: { select: { email: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
      this.premiumUntil([id]),
    ]);
    const names = await this.plans.names([
      ...subscriptions.map(({ plan }) => plan),
      ...payments.map(({ subscription }) => subscription?.plan ?? ''),
    ]);
    return {
      student: this.summary(row, expiry.get(id)),
      subscriptions: subscriptions.map((item) =>
        this.subscription(item, names),
      ),
      payments: payments.map((item) => this.payment(item, names)),
      audit: audit.map((entry): AdminAuditEntry => ({
        id: entry.id,
        action: entry.action,
        actor: entry.actor?.email ?? null,
        metadata: (entry.metadata as Record<string, unknown> | null) ?? null,
        createdAt: entry.createdAt.toISOString(),
      })),
    };
  }

  async subscriptions(page: number): Promise<AdminPage<AdminSubscription>> {
    const where: Prisma.SubscriptionWhereInput = {
      NOT: { status: 'PENDING', source: 'PAYMENT' },
    };
    const [rows, total] = await this.database.$transaction([
      this.database.subscription.findMany({
        where,
        select: subscriptionSelect,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.database.subscription.count({ where }),
    ]);
    const names = await this.plans.names(rows.map(({ plan }) => plan));
    return {
      items: rows.map((row) => ({
        ...this.subscription(row, names),
        student: personOf(row.user),
      })),
      total,
    };
  }

  async payments(
    status: string,
    page: number,
  ): Promise<AdminPage<AdminPayment>> {
    const wanted = status.toUpperCase();
    const where: Prisma.PaymentTransactionWhereInput =
      wanted === 'PENDING' ||
      wanted === 'SUCCEEDED' ||
      wanted === 'FAILED' ||
      wanted === 'REFUNDED'
        ? { status: wanted }
        : {};
    const [rows, total] = await this.database.$transaction([
      this.database.paymentTransaction.findMany({
        where,
        select: paymentSelect,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.database.paymentTransaction.count({ where }),
    ]);
    const names = await this.plans.names(
      rows.map(({ subscription }) => subscription?.plan ?? ''),
    );
    return { items: rows.map((row) => this.payment(row, names)), total };
  }

  /** Adds Premium for a number of days, after any time already owned. */
  async grant(userId: string, input: GrantDto, actorId: string) {
    const student = await this.database.user.findFirst({
      where: { id: userId, role: 'STUDENT', deletedAt: null },
      select: { id: true },
    });
    if (!student) throw new NotFoundException('Student not found');
    const now = new Date();
    return this.database.$transaction(async (tx) => {
      // Same lock as payments, so a grant and a payment can't overlap.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${userId}::text))`;
      const [current, account] = await Promise.all([
        tx.subscription.findFirst({
          where: { userId, status: 'ACTIVE', expiresAt: { gt: now } },
          orderBy: { expiresAt: 'desc' },
          select: { expiresAt: true },
        }),
        tx.user.findUniqueOrThrow({
          where: { id: userId },
          select: { createdAt: true },
        }),
      ]);
      const period = premiumPeriod(
        now,
        currentPremiumEnd(current?.expiresAt, account.createdAt, now),
        input.days,
      );
      const subscription = await tx.subscription.create({
        data: {
          userId,
          plan: grantPlanId,
          status: 'ACTIVE',
          source: 'GRANT',
          days: input.days,
          note: input.note,
          grantedById: actorId,
          ...period,
        },
        select: { id: true },
      });
      await tx.auditLog.create({
        data: {
          actorId,
          action: 'premium.grant',
          target: userId,
          metadata: {
            subscriptionId: subscription.id,
            days: input.days,
            note: input.note,
            expiresAt: period.expiresAt.toISOString(),
          },
        },
      });
      return {
        subscriptionId: subscription.id,
        expiresAt: period.expiresAt.toISOString(),
      };
    });
  }

  /**
   * Ends one Premium period now. Periods stacked after it move earlier, so
   * the student loses exactly this period.
   */
  async revoke(subscriptionId: string, reason: string, actorId: string) {
    const subscription = await this.database.subscription.findUnique({
      where: { id: subscriptionId },
      select: { userId: true, status: true },
    });
    if (!subscription) throw new NotFoundException('Subscription not found');
    if (subscription.status !== 'ACTIVE')
      throw new BadRequestException('Only active Premium can be revoked');
    await this.database.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${subscription.userId}::text))`;
      const moved = await this.endPeriod(
        tx,
        subscriptionId,
        subscription.userId,
        reason,
        actorId,
      );
      if (moved === null)
        throw new BadRequestException('Only active Premium can be revoked');
      await tx.auditLog.create({
        data: {
          actorId,
          action: 'premium.revoke',
          target: subscription.userId,
          metadata: { subscriptionId, reason, movedEarlier: moved },
        },
      });
    });
    return { revoked: true };
  }

  /**
   * Refunds a payment through Paystack, then takes back the Premium it paid
   * for. The payment is marked refunded first so two clicks can't refund
   * twice; if Paystack refuses, it goes back to succeeded.
   */
  async refund(paymentId: string, reason: string, actorId: string) {
    const payment = await this.database.paymentTransaction.findUnique({
      where: { id: paymentId },
      select: {
        userId: true,
        status: true,
        reference: true,
        subscriptionId: true,
      },
    });
    if (!payment) throw new NotFoundException('Payment not found');
    if (payment.status !== 'SUCCEEDED')
      throw new BadRequestException('Only successful payments can be refunded');
    const claimed = await this.database.paymentTransaction.updateMany({
      where: { id: paymentId, status: 'SUCCEEDED' },
      data: { status: 'REFUNDED' },
    });
    if (claimed.count === 0) throw new BadRequestException('Already refunded');
    let refund: { status: string };
    try {
      refund = await this.gateway.refund(payment.reference, reason);
    } catch (error) {
      await this.database.paymentTransaction.updateMany({
        where: { id: paymentId, status: 'REFUNDED' },
        data: { status: 'SUCCEEDED' },
      });
      throw error;
    }
    await this.database.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${payment.userId}::text))`;
      const moved = payment.subscriptionId
        ? await this.endPeriod(
            tx,
            payment.subscriptionId,
            payment.userId,
            `Refunded: ${reason}`,
            actorId,
          )
        : null;
      await tx.auditLog.create({
        data: {
          actorId,
          action: 'payment.refund',
          target: payment.userId,
          metadata: {
            paymentId,
            reference: payment.reference,
            reason,
            paystackStatus: refund.status,
            movedEarlier: moved ?? 0,
          },
        },
      });
    });
    return { refunded: true, paystackStatus: refund.status };
  }

  /**
   * Cancels an active period and moves later ones earlier. Returns how
   * many periods moved, or null if the period wasn't active.
   */
  private async endPeriod(
    tx: Prisma.TransactionClient,
    id: string,
    userId: string,
    reason: string,
    actorId: string,
  ) {
    const now = new Date();
    const removed = await tx.subscription.findFirst({
      where: { id, status: 'ACTIVE' },
      select: { id: true, startsAt: true, expiresAt: true },
    });
    if (!removed) return null;
    await tx.subscription.update({
      where: { id },
      data: {
        status: 'CANCELLED',
        revokedAt: now,
        revokedById: actorId,
        revokeReason: reason,
      },
    });
    const later = await tx.subscription.findMany({
      where: { userId, status: 'ACTIVE', NOT: { id } },
      select: { id: true, startsAt: true, expiresAt: true },
    });
    const moves = pullForward(removed, later, now);
    for (const move of moves)
      await tx.subscription.update({
        where: { id: move.id },
        data: { startsAt: move.startsAt, expiresAt: move.expiresAt },
      });
    return moves.length;
  }

  private async premiumUntil(userIds: string[]) {
    if (userIds.length === 0) return new Map<string, Date>();
    const rows = await this.database.subscription.groupBy({
      by: ['userId'],
      where: {
        userId: { in: userIds },
        status: 'ACTIVE',
        expiresAt: { gt: new Date() },
      },
      _max: { expiresAt: true },
    });
    return new Map(
      rows.flatMap((row) =>
        row._max.expiresAt ? [[row.userId, row._max.expiresAt] as const] : [],
      ),
    );
  }

  private summary(row: StudentRow, premiumUntil?: Date): AdminStudentSummary {
    return {
      id: row.id,
      name: row.profile?.nickname ?? 'Student',
      email: row.email,
      exam: (row.examSlug as ExamSlug | null) ?? null,
      studentCode: row.studentCode,
      premiumUntil: iso(premiumUntil ?? null),
      createdAt: row.createdAt.toISOString(),
      deleted: Boolean(row.deletedAt),
    };
  }

  private subscription(
    row: Prisma.SubscriptionGetPayload<{ select: typeof subscriptionSelect }>,
    names: (id: string) => string,
  ): AdminSubscription {
    const expired =
      row.status === 'ACTIVE' &&
      row.expiresAt !== null &&
      row.expiresAt <= new Date();
    return {
      id: row.id,
      planName: names(row.plan),
      status: expired ? 'expired' : lower(row.status),
      source: lower(row.source),
      startsAt: iso(row.startsAt),
      expiresAt: iso(row.expiresAt),
      note: row.note,
      revokedAt: iso(row.revokedAt),
      revokeReason: row.revokeReason,
      createdAt: row.createdAt.toISOString(),
    };
  }

  private payment(
    row: Prisma.PaymentTransactionGetPayload<{ select: typeof paymentSelect }>,
    names: (id: string) => string,
  ): AdminPayment {
    return {
      id: row.id,
      reference: row.reference,
      status: lower(row.status),
      amountMinor: row.amountMinor,
      currency: row.currency,
      planName: row.subscription ? names(row.subscription.plan) : 'Premium',
      paidAt: iso(row.paidAt),
      createdAt: row.createdAt.toISOString(),
      student: personOf(row.user),
    };
  }
}

@ApiTags('Admin')
@ApiBearerAuth()
@UseGuards(AdminGuard)
@Controller('admin')
export class BillingAdminController {
  constructor(
    private readonly billing: BillingAdminService,
    private readonly plans: PlansService,
  ) {}

  @Get('plans')
  listPlans() {
    return this.plans.list(true);
  }

  @Get('plans/history')
  planHistory() {
    return this.plans.history();
  }

  @Post('plans')
  @ApiContractBody(planCreateSchema)
  createPlan(
    @Req() request: AuthenticatedRequest,
    @Body() input: PlanCreateDto,
  ) {
    return this.plans.create(input, request.user.id);
  }

  @Patch('plans/:id')
  @ApiContractBody(planInputSchema)
  updatePlan(
    @Req() request: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() input: PlanInputDto,
  ) {
    return this.plans.update(id, input, request.user.id);
  }

  @Get('students')
  students(@Query('q') query?: string, @Query('page') page?: string) {
    return this.billing.students(query ?? '', pageOf(page));
  }

  @Get('students/:id')
  student(@Param('id', ParseUUIDPipe) id: string) {
    return this.billing.student(id);
  }

  @Post('students/:id/grant')
  @HttpCode(200)
  @ApiContractBody(premiumGrantSchema)
  grant(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: GrantDto,
  ) {
    return this.billing.grant(id, input, request.user.id);
  }

  @Get('subscriptions')
  subscriptions(@Query('page') page?: string) {
    return this.billing.subscriptions(pageOf(page));
  }

  @Post('subscriptions/:id/revoke')
  @HttpCode(200)
  @ApiContractBody(adminReasonSchema)
  revoke(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: ReasonDto,
  ) {
    return this.billing.revoke(id, input.reason, request.user.id);
  }

  @Get('payments')
  payments(@Query('status') status?: string, @Query('page') page?: string) {
    return this.billing.payments(status ?? '', pageOf(page));
  }

  @Post('payments/:id/refund')
  @HttpCode(200)
  @ApiContractBody(adminReasonSchema)
  refund(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: ReasonDto,
  ) {
    return this.billing.refund(id, input.reason, request.user.id);
  }
}
