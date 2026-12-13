'use client';

import type {
  CheckoutSession,
  PremiumPlanSummary,
  StudentLookup,
} from '@exam-prep/shared-types';
import { type FormEvent, useState } from 'react';
import { Field, FormAlert } from '@/components/site/form';
import { formatMoney } from '@/lib/money';
import { formatDate, paymentsApi } from './payments-api';
import { PlanOptions } from './plan-options';
import { isPaystackUrl } from '@/lib/paystack-url';
import { checkoutPlanId } from '@/lib/pricing-options';

/** Paying for a student with their code, without their password. */
export function PayForm({
  apiBase,
  plans,
  initialCode = '',
  initialPlan,
}: {
  apiBase: string;
  plans: PremiumPlanSummary[];
  initialCode?: string;
  initialPlan?: string;
}) {
  const [code, setCode] = useState(initialCode);
  const [student, setStudent] = useState<StudentLookup>();
  const [planId, setPlanId] = useState(() => checkoutPlanId(plans, initialPlan));
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  async function findStudent(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      setStudent(
        await paymentsApi<StudentLookup>(apiBase, 'lookup', { studentCode: code }),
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
      if (!isPaystackUrl(session.authorizationUrl))
        throw new Error('Payment link was not valid. Try again.');
      window.location.assign(session.authorizationUrl);
    } catch (reason) {
      setError((reason as Error).message);
      setBusy(false);
    }
  }

  const plan = plans.find(({ id }) => id === planId);
  const button = 'noble-button-primary h-12 w-full text-base disabled:cursor-wait disabled:opacity-70';

  return (
    <div className="flex flex-col gap-6">
      {error && <FormAlert>{error}</FormAlert>}
      {!student ? (
        <form onSubmit={findStudent} className="flex flex-col gap-5">
          <Field
            label="Student code"
            name="code"
            autoComplete="off"
            autoCapitalize="characters"
            placeholder="e.g. K7QM-4X2P"
            value={code}
            onChange={(event) => setCode(event.target.value)}
            required
            inputClassName="font-mono text-lg uppercase tracking-[0.18em] placeholder:font-sans placeholder:text-base placeholder:normal-case placeholder:tracking-normal"
            hint="The student finds it in the app under Profile → Premium, or on their account page."
          />
          <button type="submit" className={button} disabled={busy}>
            {busy ? 'Checking…' : 'Continue'}
          </button>
        </form>
      ) : (
        <form onSubmit={pay} className="flex flex-col gap-6">
          <div className="flex items-start justify-between gap-4 rounded-2xl border border-noble-line bg-white p-5">
            <div>
              <p className="text-sm text-noble-muted">Paying for</p>
              <p className="font-serif text-2xl text-noble-ink">{student.displayName}</p>
              <p className="font-mono text-sm tracking-widest text-noble-muted">{student.studentCode}</p>
              {student.premiumUntil && (
                <p className="mt-2 text-sm font-semibold text-noble">
                  Premium until {formatDate(student.premiumUntil)}. New time is added after that.
                </p>
              )}
            </div>
            <button
              type="button"
              className="noble-button-quiet h-9 px-3 text-sm"
              onClick={() => {
                setStudent(undefined);
                setError(undefined);
              }}
            >
              Change
            </button>
          </div>
          <PlanOptions plans={plans} value={planId} onChange={setPlanId} />
          <Field
            label="Your email"
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
            hint="Paystack sends the receipt here."
          />
          <button type="submit" className={button} disabled={busy || !plan}>
            {busy
              ? 'Opening Paystack…'
              : plan
                ? `Pay ${formatMoney(plan.amountMinor, plan.currency)} with Paystack`
                : 'Pay with Paystack'}
          </button>
          <p className="text-center text-sm text-noble-muted">
            Card, bank transfer or USSD, processed by Paystack. One payment, no
            automatic renewal.
          </p>
        </form>
      )}
    </div>
  );
}
