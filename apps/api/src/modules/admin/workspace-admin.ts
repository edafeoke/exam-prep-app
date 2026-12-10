import {
  Controller,
  Get,
  Injectable,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type {
  AdminReport,
  AdminSettingCheck,
  AdminSettings,
  ExamSlug,
} from '@exam-prep/shared-types';
import { readEnvironment } from '../../config/environment';
import { PrismaService } from '../../database/prisma.service';
import { freeTrialDays } from '../billing/plans';
import { challengeState } from '../challenges/rules';
import { AdminGuard } from '../session.guard';
import { dailySeries, monthlyRevenue, seriesStart } from './rules';

const reportDays = [7, 30, 90] as const;

/** Counts finished practice sets and mocks sent from phones. */
export function studySummary(
  events: { userId: string; kind: string; payload: unknown }[],
): AdminReport['study'] {
  const mocks = events.filter(({ kind }) => kind === 'mock-finished');
  const percents = mocks.flatMap(({ payload }) => {
    const { questions, correct } = (payload ?? {}) as Record<string, unknown>;
    return typeof questions === 'number' &&
      typeof correct === 'number' &&
      questions > 0
      ? [(correct / questions) * 100]
      : [];
  });
  return {
    practiceSets: events.length - mocks.length,
    mocks: mocks.length,
    students: new Set(events.map(({ userId }) => userId)).size,
    mockAverage: percents.length
      ? Math.round(percents.reduce((sum, value) => sum + value, 0) / percents.length)
      : null,
  };
}

/** Reports and the service checklist. Read-only. */
@Injectable()
export class WorkspaceAdminService {
  constructor(private readonly database: PrismaService) {}

  async report(daysParam: unknown, now = new Date()): Promise<AdminReport> {
    const days = reportDays.find((value) => value === Number(daysParam)) ?? 30;
    const from = seriesStart(days, now);
    const trialFrom = new Date(
      now.getTime() - freeTrialDays * 24 * 60 * 60 * 1000,
    );
    const yearAgo = new Date(
      Date.UTC(now.getUTCFullYear() - 1, now.getUTCMonth(), 1),
    );
    const student = { role: 'STUDENT', deletedAt: null } as const;
    const active = {
      status: 'ACTIVE',
      expiresAt: { gt: now },
      revokedAt: null,
      user: student,
    } as const;

    const [
      students,
      joined,
      byExam,
      paying,
      granted,
      trial,
      payments,
      challenges,
      studied,
    ] = await this.database.$transaction([
      this.database.user.count({ where: student }),
      this.database.user.findMany({
        where: { ...student, createdAt: { gte: from } },
        select: { createdAt: true },
      }),
      this.database.user.groupBy({
        by: ['examSlug'],
        where: student,
        orderBy: { examSlug: 'asc' },
        _count: { _all: true },
      }),
      this.database.subscription.findMany({
        where: { ...active, source: 'PAYMENT' },
        distinct: ['userId'],
        select: { userId: true },
      }),
      this.database.subscription.findMany({
        where: { ...active, source: 'GRANT' },
        distinct: ['userId'],
        select: { userId: true },
      }),
      this.database.user.findMany({
        where: { ...student, createdAt: { gt: trialFrom } },
        select: { id: true },
      }),
      this.database.paymentTransaction.findMany({
        where: { status: 'SUCCEEDED', paidAt: { gte: yearAgo } },
        select: { paidAt: true, amountMinor: true, currency: true },
      }),
      this.database.challengeSession.findMany({
        where: { createdAt: { gte: from } },
        select: {
          expiresAt: true,
          createdAt: true,
          participants: { select: { finishedAt: true } },
        },
      }),
      this.database.syncEvent.findMany({
        where: {
          kind: { in: ['practice-finished', 'mock-finished'] },
          occurredAt: { gte: from },
          user: student,
        },
        select: { userId: true, kind: true, payload: true },
      }),
    ]);

    const premium = new Set([
      ...paying.map(({ userId }) => userId),
      ...granted.map(({ userId }) => userId),
      ...trial.map(({ id }) => id),
    ]);
    return {
      days,
      totals: {
        students,
        newStudents: joined.length,
        premiumNow: premium.size,
        payingNow: paying.length,
        grantedNow: granted.length,
        onTrial: trial.length,
      },
      signupsByDay: dailySeries(
        joined.map(({ createdAt }) => createdAt),
        days,
        now,
      ),
      studentsByExam: byExam
        .map((row) => ({
          exam: row.examSlug as ExamSlug | null,
          count: (row._count as { _all: number })._all,
        }))
        .sort((a, b) => b.count - a.count),
      revenueByMonth: monthlyRevenue(
        payments.flatMap(({ paidAt, ...rest }) =>
          paidAt ? [{ paidAt, ...rest }] : [],
        ),
      ),
      challenges: {
        created: challenges.length,
        finished: challenges.filter(
          ({ expiresAt, createdAt, participants }) =>
            challengeState(expiresAt ?? createdAt, participants, now) ===
            'finished',
        ).length,
        players: challenges.reduce(
          (sum, { participants }) => sum + participants.length,
          0,
        ),
      },
      study: studySummary(studied),
    };
  }

  async settings(apiOrigin: string): Promise<AdminSettings> {
    const env = readEnvironment();
    const [owner, admins] = await this.database.$transaction([
      this.database.user.count({
        where: { role: 'ADMIN', isOwner: true, deletedAt: null },
      }),
      this.database.user.findMany({
        where: { role: 'ADMIN', deletedAt: null, passwordHash: { not: null } },
        select: { twoFactorEnabledAt: true },
      }),
    ]);
    const without2fa = admins.filter(
      (admin) => !admin.twoFactorEnabledAt,
    ).length;
    const key = env.PAYSTACK_SECRET_KEY;
    const live = env.APP_ENV === 'production';
    const checks: AdminSettingCheck[] = [
      {
        key: 'owner',
        label: 'Owner account',
        state: owner ? 'ok' : 'missing',
        detail: owner
          ? 'An owner exists, so owner setup is closed.'
          : 'No owner yet. Anyone who opens /admin/setup can become the owner. Do it now.',
      },
      {
        key: 'two-factor',
        label: 'Administrator two-factor',
        state: without2fa ? 'warning' : 'ok',
        detail: without2fa
          ? `${without2fa} administrator${without2fa === 1 ? ' hasn’t' : 's haven’t'} finished two-factor setup yet and can’t use the panel.`
          : 'Every administrator uses an authenticator app.',
      },
      {
        key: 'email',
        label: 'Email sending (Resend)',
        state: env.RESEND_API_KEY ? 'ok' : 'missing',
        detail: env.RESEND_API_KEY
          ? `Emails go out from ${env.MAIL_FROM}.`
          : 'RESEND_API_KEY isn’t set, so confirmation, password-reset and invite emails aren’t sent.',
      },
      {
        key: 'paystack',
        label: 'Payments (Paystack)',
        state: !key
          ? 'missing'
          : key.startsWith('sk_live_') || !live
            ? 'ok'
            : 'warning',
        detail: !key
          ? 'PAYSTACK_SECRET_KEY isn’t set, so the payment page can’t take payments.'
          : key.startsWith('sk_live_')
            ? 'Live key: real payments are taken.'
            : live
              ? 'Test key in production: no real money is taken. Switch to the live key when you’re ready to sell.'
              : 'Test key: no real money is taken.',
      },
      {
        key: 'webhook',
        label: 'Paystack webhook',
        state: 'warning',
        detail: `Can’t be checked from here. In Paystack, set the webhook URL to ${apiOrigin}/api/v1/payments/paystack/webhook.`,
      },
      {
        key: 'google',
        label: 'Google sign-in',
        state:
          env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET ? 'ok' : 'missing',
        detail:
          env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
            ? 'The “Continue with Google” button is shown on the website.'
            : 'GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET aren’t both set, so Google sign-in is hidden.',
      },
      {
        key: 'website',
        label: 'Website address',
        state: env.WEBSITE_URL ? 'ok' : 'warning',
        detail: env.WEBSITE_URL
          ? `Emailed links and payments return to ${env.WEBSITE_URL}.`
          : `WEBSITE_URL isn’t set; links use ${env.PAYMENTS_SITE_URL ?? env.ADMIN_URL}.`,
      },
      {
        key: 'two-factor-key',
        label: 'Two-factor encryption key',
        state: env.TWO_FACTOR_KEY ? 'ok' : 'warning',
        detail: env.TWO_FACTOR_KEY
          ? 'Set separately, so the sign-in secret can be rotated safely.'
          : 'TWO_FACTOR_KEY isn’t set; it comes from JWT_SECRET, so changing JWT_SECRET would reset every administrator’s two-factor.',
      },
    ];
    return { checks, environment: env.APP_ENV };
  }
}

@ApiTags('Admin')
@ApiBearerAuth()
@UseGuards(AdminGuard)
@Controller('admin')
export class WorkspaceAdminController {
  constructor(private readonly workspace: WorkspaceAdminService) {}

  @Get('reports')
  report(@Query('days') days?: string) {
    return this.workspace.report(days);
  }

  @Get('settings')
  settings(@Req() request: Request) {
    const proto = String(
      request.headers['x-forwarded-proto'] ?? request.protocol,
    ).split(',')[0];
    return this.workspace.settings(
      `${proto}://${request.get('host') ?? 'your-api'}`,
    );
  }
}
