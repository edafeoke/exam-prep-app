import { randomUUID } from 'node:crypto';
import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Injectable,
  Ip,
  Logger,
  Module,
  NotFoundException,
  Param,
  Post,
  Req,
  UnauthorizedException,
  type RawBodyRequest,
} from '@nestjs/common';
import { ApiExcludeEndpoint, ApiTags } from '@nestjs/swagger';
import type {
  CheckoutSession,
  PaymentStatusView,
  PremiumPlanSummary,
  StudentLookup,
} from '@exam-prep/shared-types';
import type { Request } from 'express';
import { z } from 'zod';
import { ApiContractBody, contractDto } from '../common/http';
import { readEnvironment } from '../config/environment';
import { PrismaService } from '../database/prisma.service';
import {
  IntegrationsModule,
  PaymentGateway,
} from '../integrations/integrations.module';
import {
  findPremiumPlan,
  premiumCurrency,
  premiumPeriod,
  premiumPlanIds,
  premiumPlans,
} from './billing/plans';
import { maskedName, normalizeStudentCode } from './billing/student-code';
import { StudentAuthAttempts } from './student-auth-rate-limit';
import {
  SubscriptionsModule,
  SubscriptionsService,
} from './subscriptions.module';

const provider = 'paystack';
const studentCode = z
  .string()
  .trim()
  .max(20)
  .transform((value, ctx) => {
    const code = normalizeStudentCode(value);
    if (!code) {
      ctx.addIssue({ code: 'custom', message: 'Enter a valid student code' });
      return z.NEVER;
    }
    return code;
  });

const lookupSchema = z.object({ studentCode });
const checkoutSchema = z.object({
  studentCode,
  planId: z.enum(premiumPlanIds),
  email: z.email().max(254),
});
const referenceSchema = z.string().regex(/^ep-[a-f0-9-]{36}$/);
const webhookSchema = z.object({
  event: z.string(),
  data: z.object({ reference: z.string() }).loose(),
});

class LookupDto extends contractDto(lookupSchema) {}
class CheckoutDto extends contractDto(checkoutSchema) {}

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger('Payments');

  constructor(
    private readonly database: PrismaService,
    private readonly gateway: PaymentGateway,
    private readonly subscriptions: SubscriptionsService,
  ) {}

  plans(): PremiumPlanSummary[] {
    return premiumPlans.map(({ id, name, description, days, amountMinor }) => ({
      id,
      name,
      description,
      days,
      amountMinor,
      currency: premiumCurrency,
    }));
  }

  async lookup(code: string): Promise<StudentLookup> {
    const student = await this.findStudent(code);
    const latest = await this.subscriptions.activeExpiry(student.id);
    return {
      studentCode: code,
      displayName: maskedName(student.profile?.nickname),
      premiumUntil: latest?.expiresAt?.toISOString() ?? null,
    };
  }

  async checkout(input: CheckoutDto): Promise<CheckoutSession> {
    const student = await this.findStudent(input.studentCode);
    const plan = findPremiumPlan(input.planId)!;
    const reference = `ep-${randomUUID()}`;
    const env = readEnvironment();
    const site = env.PAYMENTS_SITE_URL ?? env.ADMIN_URL;

    const payment = await this.database.$transaction(async (tx) => {
      const subscription = await tx.subscription.create({
        data: { userId: student.id, plan: plan.id },
        select: { id: true },
      });
      return tx.paymentTransaction.create({
        data: {
          userId: student.id,
          subscriptionId: subscription.id,
          provider,
          reference,
          amountMinor: plan.amountMinor,
          currency: premiumCurrency,
        },
        select: { id: true, subscriptionId: true },
      });
    });

    try {
      const { url } = await this.gateway.createCheckout({
        reference,
        amountMinor: plan.amountMinor,
        currency: premiumCurrency,
        email: input.email,
        callbackUrl: new URL('/pay/complete', site).toString(),
        // Only what support needs to trace a payment; no personal details.
        metadata: { studentCode: input.studentCode, plan: plan.id },
      });
      return { reference, authorizationUrl: url };
    } catch (error) {
      await this.markFailed(payment.id, payment.subscriptionId);
      throw error;
    }
  }

  async status(reference: string): Promise<PaymentStatusView> {
    await this.settle(reference);
    const payment = await this.database.paymentTransaction.findUnique({
      where: { provider_reference: { provider, reference } },
      select: {
        status: true,
        userId: true,
        subscription: { select: { plan: true } },
        user: { select: { profile: { select: { nickname: true } } } },
      },
    });
    if (!payment) throw new NotFoundException('Payment not found');
    const latest = await this.subscriptions.activeExpiry(payment.userId);
    return {
      reference,
      status:
        payment.status === 'SUCCEEDED'
          ? 'succeeded'
          : payment.status === 'PENDING'
            ? 'pending'
            : 'failed',
      planName:
        findPremiumPlan(payment.subscription?.plan ?? '')?.name ?? 'Premium',
      displayName: maskedName(payment.user.profile?.nickname),
      premiumUntil: latest?.expiresAt?.toISOString() ?? null,
    };
  }

  async webhook(rawBody: Buffer | undefined, signature: string | undefined) {
    if (!rawBody || !this.gateway.isWebhookSignature(rawBody, signature))
      throw new UnauthorizedException('Invalid signature');
    const event = webhookSchema.safeParse(JSON.parse(rawBody.toString('utf8')));
    if (event.success && event.data.event === 'charge.success')
      await this.settle(event.data.data.reference);
    return { received: true };
  }

  /**
   * Confirms a pending payment with Paystack and, once paid, activates the
   * student's Premium. Safe to call any number of times, from the webhook and
   * from the payer's return page at once: only one call can claim a payment.
   */
  private async settle(reference: string) {
    const payment = await this.database.paymentTransaction.findUnique({
      where: { provider_reference: { provider, reference } },
      select: {
        id: true,
        userId: true,
        status: true,
        amountMinor: true,
        currency: true,
        subscriptionId: true,
        subscription: { select: { plan: true } },
      },
    });
    if (!payment || payment.status !== 'PENDING') return;

    const verified = await this.gateway.verify(reference);
    if (verified.status === 'failed') {
      await this.markFailed(payment.id, payment.subscriptionId);
      return;
    }
    if (verified.status !== 'success') return;
    if (
      verified.amountMinor !== payment.amountMinor ||
      verified.currency !== payment.currency
    ) {
      this.logger.error(`Paid amount does not match payment ${payment.id}`);
      await this.markFailed(payment.id, payment.subscriptionId);
      return;
    }
    const plan = findPremiumPlan(payment.subscription?.plan ?? '');
    if (!plan || !payment.subscriptionId) {
      this.logger.error(`Payment ${payment.id} has no known plan`);
      return;
    }

    const paidAt = new Date();
    await this.database.$transaction(async (tx) => {
      // One student's payments settle one at a time, so stacked periods
      // never overlap.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${payment.userId}::text))`;
      const claimed = await tx.paymentTransaction.updateMany({
        where: { id: payment.id, status: 'PENDING' },
        data: { status: 'SUCCEEDED', paidAt },
      });
      if (claimed.count === 0) return;
      const current = await tx.subscription.findFirst({
        where: {
          userId: payment.userId,
          status: 'ACTIVE',
          expiresAt: { gt: paidAt },
        },
        orderBy: { expiresAt: 'desc' },
        select: { expiresAt: true },
      });
      await tx.subscription.update({
        where: { id: payment.subscriptionId! },
        data: {
          status: 'ACTIVE',
          ...premiumPeriod(paidAt, current?.expiresAt ?? null, plan.days),
        },
      });
    });
  }

  private async markFailed(id: string, subscriptionId: string | null) {
    await this.database.$transaction([
      this.database.paymentTransaction.updateMany({
        where: { id, status: 'PENDING' },
        data: { status: 'FAILED' },
      }),
      ...(subscriptionId
        ? [
            this.database.subscription.updateMany({
              where: { id: subscriptionId, status: 'PENDING' },
              data: { status: 'CANCELLED' },
            }),
          ]
        : []),
    ]);
  }

  private async findStudent(code: string) {
    const student = await this.database.user.findUnique({
      where: { studentCode: code },
      select: { id: true, role: true, profile: { select: { nickname: true } } },
    });
    if (!student || student.role !== 'STUDENT')
      throw new NotFoundException('No student has that code');
    return student;
  }
}

/**
 * Public endpoints for the payment website. Students never pay inside the
 * app; parents and students pay here with Paystack.
 */
@ApiTags('Payments')
@Controller('payments')
class PaymentsController {
  constructor(
    private readonly service: PaymentsService,
    private readonly attempts: StudentAuthAttempts,
  ) {}

  @Get('plans')
  plans() {
    return this.service.plans();
  }

  @Post('lookup')
  @HttpCode(200)
  @ApiContractBody(lookupSchema)
  async lookup(@Body() input: LookupDto, @Ip() ip: string) {
    await this.attempts.limit('payment-lookup', ip, 20, 600);
    return this.service.lookup(input.studentCode);
  }

  @Post('checkout')
  @HttpCode(200)
  @ApiContractBody(checkoutSchema)
  async checkout(@Body() input: CheckoutDto, @Ip() ip: string) {
    await this.attempts.limit('payment-checkout', ip, 10, 600);
    return this.service.checkout(input);
  }

  @Get('status/:reference')
  async status(@Param('reference') reference: string, @Ip() ip: string) {
    if (!referenceSchema.safeParse(reference).success)
      throw new NotFoundException('Payment not found');
    await this.attempts.limit('payment-status', ip, 60, 600);
    return this.service.status(reference);
  }

  @Post('paystack/webhook')
  @HttpCode(200)
  @ApiExcludeEndpoint()
  webhook(
    @Req() request: RawBodyRequest<Request>,
    @Headers('x-paystack-signature') signature: string | undefined,
  ) {
    return this.service.webhook(request.rawBody, signature);
  }
}

@Module({
  imports: [IntegrationsModule, SubscriptionsModule],
  providers: [PaymentsService],
  controllers: [PaymentsController],
})
export class PaymentsModule {}
