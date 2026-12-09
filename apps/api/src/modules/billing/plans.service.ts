import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { AdminPlan, PremiumPlanSummary } from '@exam-prep/shared-types';
import type { z } from 'zod';
import type { planCreateSchema, planInputSchema } from '@exam-prep/validation';
import { PrismaService } from '../../database/prisma.service';
import { grantPlanId, grantPlanName } from './plans';

type PlanRow = {
  id: string;
  name: string;
  description: string;
  days: number;
  amountMinor: number;
  currency: string;
  active: boolean;
  sortOrder: number;
};

const toAdminPlan = (plan: PlanRow): AdminPlan => ({
  id: plan.id,
  name: plan.name,
  description: plan.description,
  days: plan.days,
  amountMinor: plan.amountMinor,
  currency: plan.currency,
  active: plan.active,
  sortOrder: plan.sortOrder,
});

/**
 * Premium plans live in the database so prices can change without a
 * release. Hidden plans stay readable: older subscriptions refer to them.
 */
@Injectable()
export class PlansService {
  constructor(private readonly database: PrismaService) {}

  async list(includeHidden = false): Promise<AdminPlan[]> {
    const plans = await this.database.plan.findMany({
      where: includeHidden ? {} : { active: true },
      orderBy: [{ sortOrder: 'asc' }, { amountMinor: 'asc' }],
    });
    return plans.map(toAdminPlan);
  }

  /** What the website shows and sells. */
  async forSale(): Promise<PremiumPlanSummary[]> {
    return (await this.list()).map(
      ({ id, name, description, days, amountMinor, currency }) => ({
        id,
        name,
        description,
        days,
        amountMinor,
        currency,
      }),
    );
  }

  /** A plan someone can buy now, or a 400 explaining why not. */
  async purchasable(id: string) {
    const plan = await this.database.plan.findUnique({ where: { id } });
    if (!plan || !plan.active)
      throw new BadRequestException(
        'That plan is no longer available. Choose another.',
      );
    return plan;
  }

  async find(id: string) {
    return this.database.plan.findUnique({ where: { id } });
  }

  /** Display names for a set of plan ids, including hidden plans. */
  async names(ids: string[]) {
    const unique = [...new Set(ids)].filter((id) => id !== grantPlanId);
    const plans = unique.length
      ? await this.database.plan.findMany({
          where: { id: { in: unique } },
          select: { id: true, name: true },
        })
      : [];
    const names = new Map(plans.map((plan) => [plan.id, plan.name]));
    names.set(grantPlanId, grantPlanName);
    return (id: string) => names.get(id) ?? id;
  }

  async create(input: z.infer<typeof planCreateSchema>, actorId: string) {
    if (input.id === grantPlanId)
      throw new BadRequestException('That id is reserved');
    if (await this.find(input.id))
      throw new ConflictException('A plan with that id already exists');
    const plan = await this.database.$transaction(async (tx) => {
      const created = await tx.plan.create({
        data: { ...input, currency: 'NGN' },
      });
      await tx.auditLog.create({
        data: {
          actorId,
          action: 'plan.create',
          target: created.id,
          metadata: { ...input },
        },
      });
      return created;
    });
    return toAdminPlan(plan);
  }

  async update(
    id: string,
    input: z.infer<typeof planInputSchema>,
    actorId: string,
  ) {
    const before = await this.find(id);
    if (!before) throw new NotFoundException('Plan not found');
    const plan = await this.database.$transaction(async (tx) => {
      const updated = await tx.plan.update({ where: { id }, data: input });
      await tx.auditLog.create({
        data: {
          actorId,
          action: 'plan.update',
          target: id,
          metadata: {
            before: toAdminPlan(before),
            after: toAdminPlan(updated),
          } as object,
        },
      });
      return updated;
    });
    return toAdminPlan(plan);
  }
}
