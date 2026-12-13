'use client';

import type { AdminPlan } from '@exam-prep/shared-types';
import { useActionState, useEffect, useRef } from 'react';
import { useFormStatus } from 'react-dom';
import {
  type AdminFormState,
  createPlan,
  grantPremium,
  refundPayment,
  resetStudentDevice,
  revokeSubscription,
  savePlan,
} from '@/app/admin/(panel)/actions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

export function Submit({
  children,
  pending,
  variant = 'default',
}: {
  children: string;
  pending: string;
  variant?: 'default' | 'destructive' | 'outline';
}) {
  const status = useFormStatus();
  return (
    <Button type="submit" variant={variant} disabled={status.pending}>
      {status.pending ? pending : children}
    </Button>
  );
}

export function Result({ state }: { state: AdminFormState }) {
  if (state.error)
    return (
      <p role="alert" className="text-sm text-destructive">
        {state.error}
      </p>
    );
  if (state.done)
    return (
      <p role="status" className="text-sm font-medium text-primary">
        {state.done}
      </p>
    );
  return null;
}

export function ResetStudentDeviceForm({ studentId }: { studentId: string }) {
  const [state, action] = useActionState<AdminFormState, FormData>(resetStudentDevice, {});
  if (state.done) return <Result state={state} />;
  return (
    <details className="max-w-md">
      <summary className="cursor-pointer text-sm font-medium text-destructive">Reset linked phone</summary>
      <form action={action} className="mt-3 grid gap-3">
        <input type="hidden" name="studentId" value={studentId} />
        <p className="text-sm text-muted-foreground">
          Confirm the student’s identity first. A reset signs out the linked
          phone. The next successful mobile sign-in links a phone again.
        </p>
        <Label htmlFor="device-reset-reason">Reason</Label>
        <Input id="device-reset-reason" name="reason" minLength={3} maxLength={200} required />
        <Submit pending="Resetting…" variant="destructive">Reset phone link</Submit>
        <Result state={state} />
      </form>
    </details>
  );
}

/** Clears the form after a success so the same grant isn't sent twice. */
export function useResetOnDone(state: AdminFormState) {
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.done) form.current?.reset();
  }, [state]);
  return form;
}

export function GrantForm({ studentId }: { studentId: string }) {
  const [state, action] = useActionState<AdminFormState, FormData>(
    grantPremium,
    {},
  );
  const form = useResetOnDone(state);
  return (
    <form ref={form} action={action} className="flex flex-col gap-4">
      <input type="hidden" name="studentId" value={studentId} />
      <div className="grid gap-4 sm:grid-cols-[8rem_1fr]">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="grant-days">Days</Label>
          <Input
            id="grant-days"
            name="days"
            type="number"
            min={1}
            max={366}
            defaultValue={30}
            required
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="grant-note">Reason (kept in the audit log)</Label>
          <Input
            id="grant-note"
            name="note"
            minLength={3}
            maxLength={200}
            placeholder="e.g. Payment went through but didn’t unlock"
            required
          />
        </div>
      </div>
      <div className="flex items-center gap-4">
        <Submit pending="Adding…">Give Premium</Submit>
        <Result state={state} />
      </div>
      <p className="text-xs text-muted-foreground">
        Added after any Premium the student already has.
      </p>
    </form>
  );
}

/** A small "are you sure, and why" form for revoking or refunding. */
export function ReasonAction({
  kind,
  id,
  studentId,
}: {
  kind: 'revoke' | 'refund';
  id: string;
  studentId: string;
}) {
  const [state, action] = useActionState<AdminFormState, FormData>(
    kind === 'revoke' ? revokeSubscription : refundPayment,
    {},
  );
  if (state.done) return <Result state={state} />;
  return (
    <details className="group">
      <summary className="cursor-pointer list-none text-sm font-medium text-destructive underline-offset-4 hover:underline [&::-webkit-details-marker]:hidden">
        {kind === 'revoke' ? 'Revoke' : 'Refund'}
      </summary>
      <form
        action={action}
        className="mt-3 flex w-72 flex-col gap-2 rounded-md border bg-card p-3 shadow-sm"
      >
        <input
          type="hidden"
          name={kind === 'revoke' ? 'subscriptionId' : 'paymentId'}
          value={id}
        />
        <input type="hidden" name="studentId" value={studentId} />
        <Label htmlFor={`reason-${id}`}>Reason</Label>
        <Input
          id={`reason-${id}`}
          name="reason"
          minLength={3}
          maxLength={200}
          required
        />
        <p className="text-xs text-muted-foreground">
          {kind === 'revoke'
            ? 'Ends this Premium period now. Any Premium bought after it starts earlier, so the student loses only this period.'
            : 'Sends the full amount back to the payer through Paystack and removes the Premium it paid for. This can’t be undone. Paystack takes a few days to return the money.'}
        </p>
        <Submit
          pending={kind === 'revoke' ? 'Saving…' : 'Refunding…'}
          variant="destructive"
        >
          {kind === 'revoke' ? 'Revoke Premium' : 'Refund payment'}
        </Submit>
        <Result state={state} />
      </form>
    </details>
  );
}

export function PlanForm({ plan }: { plan?: AdminPlan }) {
  const [state, action] = useActionState<AdminFormState, FormData>(
    plan ? savePlan : createPlan,
    {},
  );
  const field = (name: string) => `${plan?.id ?? 'new'}-${name}`;
  return (
    <form action={action} className="flex flex-col gap-4">
      {plan ? (
        <input type="hidden" name="id" value={plan.id} />
      ) : (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={field('id')}>Id (permanent, used in links)</Label>
          <Input
            id={field('id')}
            name="id"
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            maxLength={40}
            placeholder="e.g. term-pass"
            required
          />
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={field('name')}>Name</Label>
          <Input
            id={field('name')}
            name="name"
            defaultValue={plan?.name}
            minLength={2}
            maxLength={40}
            required
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={field('description')}>Description</Label>
          <Input
            id={field('description')}
            name="description"
            defaultValue={plan?.description}
            minLength={2}
            maxLength={160}
            required
          />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={field('naira')}>Price (₦)</Label>
          <Input
            id={field('naira')}
            name="naira"
            type="number"
            min={100}
            step={1}
            defaultValue={plan ? plan.amountMinor / 100 : undefined}
            required
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={field('days')}>Days of Premium</Label>
          <Input
            id={field('days')}
            name="days"
            type="number"
            min={1}
            max={730}
            defaultValue={plan?.days}
            required
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={field('sortOrder')}>Order on the site</Label>
          <Input
            id={field('sortOrder')}
            name="sortOrder"
            type="number"
            min={0}
            max={100}
            defaultValue={plan?.sortOrder ?? 0}
          />
        </div>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          name="active"
          defaultChecked={plan?.active ?? true}
          className="size-4 accent-primary"
        />
        On sale (shown on the website)
      </label>
      <div className={cn('flex flex-wrap items-center gap-4')}>
        <Submit pending="Saving…">
          {plan ? 'Save changes' : 'Create plan'}
        </Submit>
        <Result state={state} />
      </div>
    </form>
  );
}
