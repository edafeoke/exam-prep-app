'use client';

import type { PaymentStatusView } from '@exam-prep/shared-types';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { buttonVariants } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { formatDate, paymentsApi } from './payments-api';

const pollEveryMs = 3000;
const giveUpAfter = 20;

export function PaymentResult({
  apiBase,
  reference,
}: {
  apiBase: string;
  reference: string | null;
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

  if (!reference || error)
    return (
      <Alert variant="destructive">
        <AlertDescription>
          {error ?? 'This payment link is incomplete.'}
        </AlertDescription>
      </Alert>
    );

  if (!payment || payment.status === 'pending')
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl">Confirming your payment…</CardTitle>
          <CardDescription>
            {attempts >= giveUpAfter
              ? 'Paystack is still confirming this payment. You can close this page; Premium switches on as soon as it is confirmed.'
              : 'This usually takes a few seconds. Please keep this page open.'}
          </CardDescription>
        </CardHeader>
      </Card>
    );

  if (payment.status === 'failed')
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl">Payment not completed</CardTitle>
          <CardDescription>
            No money was taken for Premium. You can try again.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Link
            href="/pay"
            className={buttonVariants({ className: 'h-11 w-full' })}
          >
            Try again
          </Link>
        </CardContent>
      </Card>
    );

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-2xl">Premium is active 🎉</CardTitle>
        <CardDescription>
          {payment.planName} for {payment.displayName}
          {payment.premiumUntil
            ? `, until ${formatDate(payment.premiumUntil)}.`
            : '.'}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-2 text-sm text-muted-foreground">
        <p>
          Open Exam Prep on the student&apos;s phone. Premium features unlock
          automatically.
        </p>
        <p className="font-mono text-xs">Reference: {payment.reference}</p>
      </CardContent>
    </Card>
  );
}
