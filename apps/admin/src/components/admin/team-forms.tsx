'use client';

import type { AdminMember } from '@exam-prep/shared-types';
import { useActionState, useState } from 'react';
import { useFormStatus } from 'react-dom';
import {
  type AdminFormState,
  type BackupCodesState,
  type InviteFormState,
  inviteAdmin,
  removeAdmin,
  replaceBackupCodes,
  resetAdminTwoFactor,
  revokeAdminInvite,
  transferOwnership,
} from '@/app/admin/(panel)/actions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

function Submit({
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

function Result({ state }: { state: AdminFormState }) {
  if (state.error)
    return <p role="alert" className="text-sm text-destructive">{state.error}</p>;
  if (state.done)
    return <p role="status" className="text-sm font-medium text-primary">{state.done}</p>;
  return null;
}

export function InviteForm() {
  const [state, action] = useActionState<InviteFormState, FormData>(inviteAdmin, {});
  const [copied, setCopied] = useState(false);
  return (
    <form action={action} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="invite-email">Email</Label>
        <div className="flex flex-col gap-3 sm:flex-row">
          <Input id="invite-email" name="email" type="email" required placeholder="name@example.com" className="sm:max-w-sm" />
          <Submit pending="Inviting…">Send invitation</Submit>
        </div>
      </div>
      <Result state={state} />
      {state.link && (
        <div className="flex flex-col gap-2 rounded-lg border bg-muted/40 p-3">
          <code className="break-all text-xs">{state.link}</code>
          <Button
            type="button"
            variant="outline"
            className="self-start"
            onClick={() => {
              void navigator.clipboard.writeText(state.link!);
              setCopied(true);
            }}
          >
            {copied ? 'Copied' : 'Copy link'}
          </Button>
          <p className="text-xs text-muted-foreground">
            It works once, for 7 days. Anyone with the link can use it, so send it only to them.
          </p>
        </div>
      )}
    </form>
  );
}

export function RevokeInvite({ id }: { id: string }) {
  const [state, action] = useActionState<AdminFormState, FormData>(revokeAdminInvite, {});
  return (
    <form action={action} className="flex items-center gap-3">
      <input type="hidden" name="id" value={id} />
      <Submit pending="Cancelling…" variant="outline">Cancel</Submit>
      <Result state={state} />
    </form>
  );
}

/** Owner's controls for another admin: reset two-factor, remove. */
export function AdminControls({ admin }: { admin: AdminMember }) {
  const [reset, resetAction] = useActionState<AdminFormState, FormData>(resetAdminTwoFactor, {});
  const [removed, removeAction] = useActionState<AdminFormState, FormData>(removeAdmin, {});
  const [confirming, setConfirming] = useState(false);
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-3">
        {admin.twoFactorEnabled && (
          <form action={resetAction}>
            <input type="hidden" name="id" value={admin.id} />
            <Submit pending="Resetting…" variant="outline">Reset two-factor</Submit>
          </form>
        )}
        {!confirming && (
          <Button type="button" variant="outline" onClick={() => setConfirming(true)}>
            Remove admin
          </Button>
        )}
      </div>
      {confirming && (
        <form action={removeAction} className="flex flex-col gap-2 rounded-lg border border-destructive/30 p-3">
          <input type="hidden" name="id" value={admin.id} />
          <p className="text-sm">
            {admin.name} loses access straight away and the account is closed.
          </p>
          <Label htmlFor={`remove-${admin.id}`}>Type REMOVE to confirm</Label>
          <div className="flex flex-wrap gap-3">
            <Input id={`remove-${admin.id}`} name="confirm" autoComplete="off" className="max-w-40" required />
            <Submit pending="Removing…" variant="destructive">Remove</Submit>
            <Button type="button" variant="outline" onClick={() => setConfirming(false)}>Keep</Button>
          </div>
        </form>
      )}
      <Result state={reset} />
      <Result state={removed} />
    </div>
  );
}

export function TransferOwnership({ admins }: { admins: AdminMember[] }) {
  const [state, action] = useActionState<AdminFormState, FormData>(transferOwnership, {});
  const eligible = admins.filter((admin) => !admin.isOwner && admin.twoFactorEnabled);
  if (eligible.length === 0)
    return (
      <p className="text-sm text-muted-foreground">
        Another admin with two-factor turned on is needed before you can hand over ownership.
      </p>
    );
  return (
    <form action={action} className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-[1fr_10rem]">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="transfer-admin">New owner</Label>
          <select id="transfer-admin" name="adminId" required className="h-9 rounded-md border bg-background px-3 text-sm">
            {eligible.map((admin) => (
              <option key={admin.id} value={admin.id}>{admin.name} ({admin.email})</option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="transfer-code">Your 6-digit code</Label>
          <Input id="transfer-code" name="code" autoComplete="one-time-code" inputMode="numeric" required />
        </div>
      </div>
      <div className="flex items-center gap-3">
        <Submit pending="Handing over…" variant="destructive">Hand over ownership</Submit>
        <Result state={state} />
      </div>
      <p className="text-xs text-muted-foreground">
        You stay an admin, but only the new owner can invite or remove admins.
      </p>
    </form>
  );
}

export function BackupCodesForm() {
  const [state, action] = useActionState<BackupCodesState, FormData>(replaceBackupCodes, {});
  return (
    <form action={action} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="backup-code">6-digit code from your app</Label>
        <div className="flex flex-col gap-3 sm:flex-row">
          <Input id="backup-code" name="code" autoComplete="one-time-code" inputMode="numeric" required className="sm:max-w-40" />
          <Submit pending="Making…" variant="outline">Make new backup codes</Submit>
        </div>
      </div>
      <Result state={state} />
      {state.codes && (
        <ul className="grid grid-cols-2 gap-2 rounded-lg border bg-muted/40 p-4 font-mono text-sm sm:grid-cols-5">
          {state.codes.map((code) => (
            <li key={code}>{code.replace(/(.{5})/, '$1-')}</li>
          ))}
        </ul>
      )}
    </form>
  );
}
