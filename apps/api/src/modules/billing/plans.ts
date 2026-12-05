/**
 * Premium plans sold on the payment website. Prices are in kobo and live on
 * the server only, so a page can never choose its own amount.
 */
export const premiumPlans = [
  {
    id: 'monthly',
    name: 'Monthly',
    description: 'Premium for 30 days.',
    days: 30,
    amountMinor: 150_000,
  },
  {
    id: 'exam-season',
    name: 'Exam season pass',
    description: 'Premium for 90 days, through JAMB and WAEC season.',
    days: 90,
    amountMinor: 400_000,
  },
] as const;

export type PremiumPlan = (typeof premiumPlans)[number];
export type PremiumPlanId = PremiumPlan['id'];

export const premiumCurrency = 'NGN';

export const premiumPlanIds = premiumPlans.map(({ id }) => id) as [
  PremiumPlanId,
  ...PremiumPlanId[],
];

export function findPremiumPlan(id: string) {
  return premiumPlans.find((plan) => plan.id === id);
}

const day = 24 * 60 * 60 * 1000;

/**
 * When a newly paid period starts and ends. Time still left on an active
 * subscription is kept: the new period starts when the current one ends.
 */
export function premiumPeriod(
  paidAt: Date,
  currentExpiry: Date | null,
  days: number,
) {
  const startsAt =
    currentExpiry && currentExpiry > paidAt ? currentExpiry : paidAt;
  return { startsAt, expiresAt: new Date(startsAt.getTime() + days * day) };
}
