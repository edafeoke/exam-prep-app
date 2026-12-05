import type { SQLiteDatabase } from 'expo-sqlite';

export const premiumPreviewPlans = [
  {
    id: 'weekly',
    name: 'Weekly Premium',
    period: '7 days',
    amountMinor: 50_000,
  },
  {
    id: 'monthly',
    name: 'Monthly Premium',
    period: '1 month',
    amountMinor: 150_000,
  },
  {
    id: 'exam-season',
    name: 'Exam Season Premium',
    period: '1 exam season',
    amountMinor: 400_000,
  },
] as const;

export type PremiumPreviewPlan = (typeof premiumPreviewPlans)[number];

const naira = new Intl.NumberFormat('en-NG', {
  style: 'currency',
  currency: 'NGN',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

export function formatPreviewPrice(amountMinor: number) {
  return naira.format(amountMinor / 100);
}

export function findPremiumPreviewPlan(planId: unknown) {
  return premiumPreviewPlans.find(({ id }) => id === planId);
}

export const subscriptionPreviewKey = (ownerId: string) =>
  ['subscription-preview', ownerId] as const;
const settingKey = (ownerId: string) => `subscription-preview-v1:${ownerId}`;

export async function loadSubscriptionPreview(
  db: SQLiteDatabase,
  ownerId: string,
) {
  const saved = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM settings WHERE key = ?',
    settingKey(ownerId),
  );
  return findPremiumPreviewPlan(saved?.value)?.id ?? null;
}

export async function simulateUpgrade(
  db: SQLiteDatabase,
  ownerId: string,
  planId: string,
) {
  const plan = findPremiumPreviewPlan(planId);
  if (!plan) throw new Error('Unknown preview plan');

  await db.runAsync(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value',
    settingKey(ownerId),
    plan.id,
  );
  return plan.id;
}

export async function resetSubscriptionPreview(
  db: SQLiteDatabase,
  ownerId: string,
) {
  await db.runAsync('DELETE FROM settings WHERE key = ?', settingKey(ownerId));
  return null;
}
