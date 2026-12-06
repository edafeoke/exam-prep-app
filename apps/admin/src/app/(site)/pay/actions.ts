'use server';

import { isPaystackUrl } from '@/lib/paystack-url';
import type { CheckoutSession } from '@exam-prep/shared-types';
import { redirect } from 'next/navigation';
import { ApiError, callApi } from '@/lib/session';

/** Starts Paystack checkout for the signed-in student's own account. */
export async function buyPremium(
  _: { error?: string },
  form: FormData,
): Promise<{ error?: string }> {
  let session: CheckoutSession;
  try {
    session = await callApi<CheckoutSession>('payments/checkout/account', {
      auth: true,
      body: { planId: String(form.get('plan') ?? '') },
    });
  } catch (error) {
    if (error instanceof ApiError && error.status === 401)
      redirect('/sign-in?next=/pay');
    return {
      error:
        error instanceof ApiError
          ? error.message
          : 'We couldn’t reach Paystack. Try again in a moment.',
    };
  }
  if (!isPaystackUrl(session.authorizationUrl))
    return { error: 'Payment link was not valid. Try again.' };
  redirect(session.authorizationUrl);
}
