'use client';

import type {
  CheckoutSession,
  PremiumPlanSummary,
  StudentLookup,
} from '@exam-prep/shared-types';
import { type FormEvent, useEffect, useState } from 'react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { formatDate, naira, paymentsApi } from './payments-api';

export function PayForm({ apiBase }: { apiBase: string }) {
  const [plans, setPlans] = useState<PremiumPlanSummary[]>();
  const [code, setCode] = useState('');
  const [student, setStudent] = useState<StudentLookup>();
  const [planId, setPlanId] = useState<string>();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  useEffect(() => {
    paymentsApi<PremiumPlanSummary[]>(apiBase, 'plans')
      .then((list) => {
        setPlans(list);
        setPlanId(list.at(-1)?.id);
      })
      .catch((reason: Error) => setError(reason.message));
  }, [apiBase]);

  async function findStudent(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      setStudent(
        await paymentsApi<StudentLookup>(apiBase, 'lookup', {
          studentCode: code,
        }),
      );
    } catch (reason) {
      setError((reason as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function pay(event: FormEvent) {
    event.preventDefault();
    if (!student || !planId) return;
    setBusy(true);
    setError(undefined);
    try {
      const session = await paymentsApi<CheckoutSession>(apiBase, 'checkout', {
        studentCode: student.studentCode,
        planId,
        email,
      });
      window.location.assign(session.authorizationUrl);
    } catch (reason) {
      setError((reason as Error).message);
      setBusy(false);
    }
  }

  const plan = plans?.find(({ id }) => id === planId);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-2xl">Get Premium</CardTitle>
        <CardDescription>
          Unlock timed mock exams, friend challenges and progress tracking.
          Parents can pay for their child.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {!student ? (
          <form onSubmit={findStudent} className="space-y-3">
            <Label htmlFor="student-code">Student code</Label>
            <Input
              id="student-code"
              autoComplete="off"
              autoCapitalize="characters"
              placeholder="e.g. K7QM-4X2P"
              value={code}
              onChange={(event) => setCode(event.target.value)}
              required
              className="h-11 font-mono text-lg tracking-widest uppercase"
            />
            <p className="text-sm text-muted-foreground">
              The student finds their code in the app under Profile.
            </p>
            <Button type="submit" className="h-11 w-full" disabled={busy}>
              {busy ? 'Checking…' : 'Continue'}
            </Button>
          </form>
        ) : (
          <form onSubmit={pay} className="space-y-6">
            <div className="flex items-center justify-between rounded-lg border bg-muted/50 p-4">
              <div>
                <p className="text-sm text-muted-foreground">Paying for</p>
                <p className="text-lg font-semibold">{student.displayName}</p>
                <p className="font-mono text-sm text-muted-foreground">
                  {student.studentCode}
                </p>
                {student.premiumUntil && (
                  <p className="mt-1 text-sm text-emerald-700">
                    Premium until {formatDate(student.premiumUntil)}. New time
                    is added on top.
                  </p>
                )}
              </div>
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setStudent(undefined);
                  setError(undefined);
                }}
              >
                Change
              </Button>
            </div>

            <fieldset className="space-y-3">
              <legend className="mb-3 text-sm font-medium">
                Choose a plan
              </legend>
              {plans?.map((option) => (
                <label
                  key={option.id}
                  className={cn(
                    'flex cursor-pointer items-center justify-between gap-4 rounded-lg border p-4 transition-colors',
                    option.id === planId
                      ? 'border-primary bg-primary/5 ring-1 ring-primary'
                      : 'hover:bg-muted/50',
                  )}
                >
                  <span className="flex items-center gap-3">
                    <input
                      type="radio"
                      name="plan"
                      value={option.id}
                      aria-label={`${option.name}, ${naira.format(option.amountMinor / 100)}`}
                      checked={option.id === planId}
                      onChange={() => setPlanId(option.id)}
                      className="size-4 accent-primary"
                    />
                    <span>
                      <span className="block font-semibold">{option.name}</span>
                      <span className="block text-sm text-muted-foreground">
                        {option.description}
                      </span>
                    </span>
                  </span>
                  <span className="text-lg font-semibold tabular-nums">
                    {naira.format(option.amountMinor / 100)}
                  </span>
                </label>
              ))}
            </fieldset>

            <div className="space-y-2">
              <Label htmlFor="payer-email">Your email</Label>
              <Input
                id="payer-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
                className="h-11"
              />
              <p className="text-sm text-muted-foreground">
                Paystack sends your receipt here.
              </p>
            </div>

            <Button
              type="submit"
              className="h-12 w-full text-base"
              disabled={busy || !plan}
            >
              {busy
                ? 'Opening Paystack…'
                : plan
                  ? `Pay ${naira.format(plan.amountMinor / 100)} with Paystack`
                  : 'Pay with Paystack'}
            </Button>
            <p className="text-center text-xs text-muted-foreground">
              Card, bank transfer or USSD. Payments are processed securely by
              Paystack.
            </p>
          </form>
        )}

        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
      </CardContent>
    </Card>
  );
}
