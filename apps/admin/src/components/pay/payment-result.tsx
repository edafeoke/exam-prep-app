'use client';

import type { PaymentStatusView } from '@exam-prep/shared-types';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { FormAlert } from '@/components/site/form';
import { formatDate, paymentsApi } from './payments-api';

const pollEveryMs = 3000;
const giveUpAfter = 20;

export function PaymentResult({
  apiBase,
  reference,
  signedIn,
}: {
  apiBase: string;
  reference: string | null;
  /** The payer is the signed-in student, so offer their account page. */
  signedIn: boolean;
}) {
  const [payment, setPayment] = useState<PaymentStatusView>();
  const [error, setError] = useState<string>();
  const [attempts, setAttempts] = useState(0);

  useEffect(() => {
    if (!reference) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    async function check(count: number) {
      try {
        const result = await paymentsApi<PaymentStatusView>(
          apiBase,
          `status/${encodeURIComponent(reference!)}`,
        );
        if (cancelled) return;
        setPayment(result);
        setAttempts(count);
        if (result.status === 'pending' && count < giveUpAfter)
          timer = setTimeout(() => void check(count + 1), pollEveryMs);
      } catch (reason) {
        if (!cancelled) setError((reason as Error).message);
      }
    }
    void check(1);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [apiBase, reference]);

  const heading = (text: string) => (
    <h1 className="font-serif text-[2.4rem] leading-[1.05] tracking-tight text-noble-ink">{text}</h1>
  );

  if (!reference || error)
    return (
      <div className="flex flex-col gap-5">
        {heading('We couldn’t find that payment')}
        <FormAlert>{error ?? 'This payment link is incomplete.'}</FormAlert>
      </div>
    );

  if (!payment || payment.status === 'pending')
    return (
      <div className="flex flex-col gap-4" aria-live="polite">
        {heading('Confirming your payment…')}
        <p className="text-lg text-noble-muted">
          {attempts >= giveUpAfter
            ? 'Paystack is still confirming this payment. You can close this page: Premium switches on as soon as it’s confirmed.'
            : 'This usually takes a few seconds. Please keep this page open.'}
        </p>
        <span aria-hidden className="mt-2 h-1 w-full overflow-hidden rounded-full bg-noble-line">
          <span className="block h-full w-1/3 animate-pulse rounded-full bg-noble" />
        </span>
      </div>
    );

  if (payment.status === 'failed')
    return (
      <div className="flex flex-col gap-5">
        {heading('Payment not completed')}
        <p className="text-lg text-noble-muted">No money was taken for Premium. You can try again.</p>
        <Link href="/pay" className="noble-button-primary h-12 w-full text-base">
          Try again
        </Link>
      </div>
    );

  return (
    <div className="flex flex-col gap-5" aria-live="polite">
      <span className="score-stamp inline-flex size-16 items-center justify-center rounded-full border-2 border-noble-gold bg-[#FDF6E3] font-serif text-2xl text-noble-gold-deep">
        ✓
      </span>
      {heading('Premium is active')}
      <p className="text-lg text-noble-muted">
        {payment.planName} for <strong className="text-noble-ink">{payment.displayName}</strong>
        {payment.premiumUntil ? `, until ${formatDate(payment.premiumUntil)}.` : '.'}
      </p>
      <p className="text-noble-muted">
        Open Exam Noble on the student’s phone. Premium unlocks the next time the
        app opens or refreshes.
      </p>
      {signedIn && (
        <Link href="/account" className="noble-button-primary h-12 w-full text-base">
          Go to my account
        </Link>
      )}
      <p className="font-mono text-xs text-noble-muted">Reference: {payment.reference}</p>
    </div>
  );
}
