'use server';

import { revalidatePath } from 'next/cache';
import { ApiError, callApi } from '@/lib/session';

export type AdminFormState = { error?: string; done?: string };

const text = (form: FormData, key: string) => String(form.get(key) ?? '').trim();

async function run(
  work: () => Promise<unknown>,
  done: string,
  paths: string[],
): Promise<AdminFormState> {
  try {
    await work();
  } catch (error) {
    return {
      error: error instanceof ApiError ? error.message : 'Something went wrong. Try again.',
    };
  }
  for (const path of paths) revalidatePath(path);
  return { done };
}

/** Validation errors arrive as a list in `details`; show the first. */
export async function grantPremium(_: AdminFormState, form: FormData) {
  const id = text(form, 'studentId');
  return run(
    () =>
      callApi(`admin/students/${encodeURIComponent(id)}/grant`, {
        auth: true,
        body: { days: Number(text(form, 'days')), note: text(form, 'note') },
      }),
    'Premium added.',
    [`/admin/students/${id}`, '/admin/subscriptions'],
  );
}

export async function revokeSubscription(_: AdminFormState, form: FormData) {
  const id = text(form, 'subscriptionId');
  return run(
    () =>
      callApi(`admin/subscriptions/${encodeURIComponent(id)}/revoke`, {
        auth: true,
        body: { reason: text(form, 'reason') },
      }),
    'Premium period revoked.',
    [`/admin/students/${text(form, 'studentId')}`, '/admin/subscriptions'],
  );
}

export async function refundPayment(_: AdminFormState, form: FormData) {
  const id = text(form, 'paymentId');
  return run(
    () =>
      callApi(`admin/payments/${encodeURIComponent(id)}/refund`, {
        auth: true,
        body: { reason: text(form, 'reason') },
      }),
    'Marked as refunded and Premium removed.',
    [`/admin/students/${text(form, 'studentId')}`, '/admin/payments', '/admin/subscriptions'],
  );
}

function planBody(form: FormData) {
  return {
    name: text(form, 'name'),
    description: text(form, 'description'),
    days: Number(text(form, 'days')),
    // Admins type naira; the API stores kobo.
    amountMinor: Math.round(Number(text(form, 'naira')) * 100),
    active: form.get('active') === 'on',
    sortOrder: Number(text(form, 'sortOrder') || '0'),
  };
}

export async function savePlan(_: AdminFormState, form: FormData) {
  const id = text(form, 'id');
  return run(
    () =>
      callApi(`admin/plans/${encodeURIComponent(id)}`, {
        auth: true,
        method: 'PATCH',
        body: planBody(form),
      }),
    'Saved. New checkouts use this price; paid time is unchanged.',
    ['/admin/plans', '/'],
  );
}

export async function createPlan(_: AdminFormState, form: FormData) {
  return run(
    () =>
      callApi('admin/plans', {
        auth: true,
        body: { id: text(form, 'id'), ...planBody(form) },
      }),
    'Plan created.',
    ['/admin/plans', '/'],
  );
}
