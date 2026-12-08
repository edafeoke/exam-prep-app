import type { AdminTeam } from '@exam-prep/shared-types';
import type { Metadata } from 'next';
import { day } from '@/components/admin/format';
import {
  AdminControls,
  BackupCodesForm,
  InviteForm,
  RevokeInvite,
  TransferOwnership,
} from '@/components/admin/team-forms';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { callApi, currentAccount } from '@/lib/session';

export const metadata: Metadata = { title: 'Admins and security' };
export const dynamic = 'force-dynamic';

export default async function TeamPage() {
  const [team, account] = await Promise.all([
    callApi<AdminTeam>('admin/team', { auth: true }),
    currentAccount(),
  ]);
  const isOwner = Boolean(account?.isOwner);
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-4xl sm:text-5xl">Admins and security</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          Every admin signs in with a password or Google, plus a code from an
          authenticator app. {isOwner
            ? 'As the owner, you invite and remove admins.'
            : 'Only the owner can invite or remove admins.'}{' '}
          Every change here is in the audit log.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Administrators</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col divide-y">
          {team.admins.map((admin) => (
            <div key={admin.id} className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="font-medium">
                  {admin.name}
                  {admin.isOwner && <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">Owner</span>}
                  {admin.id === account?.id && <span className="ml-2 text-xs text-muted-foreground">(you)</span>}
                </p>
                <p className="text-sm text-muted-foreground">{admin.email}</p>
                <p className="text-xs text-muted-foreground">
                  Since {day(admin.createdAt)} ·{' '}
                  {admin.twoFactorEnabled ? 'Two-factor on' : 'Two-factor not set up yet'}
                </p>
              </div>
              {isOwner && !admin.isOwner && <AdminControls admin={admin} />}
            </div>
          ))}
        </CardContent>
      </Card>

      {isOwner && (
        <Card>
          <CardHeader>
            <CardTitle>Invite an admin</CardTitle>
            <CardDescription>
              They get a link to create their admin account, then set up two-factor.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-6">
            <InviteForm />
            {team.invites.length > 0 && (
              <div className="flex flex-col divide-y rounded-lg border">
                {team.invites.map((invite) => (
                  <div key={invite.id} className="flex flex-wrap items-center justify-between gap-3 p-3">
                    <div>
                      <p className="text-sm font-medium">{invite.email}</p>
                      <p className="text-xs text-muted-foreground">
                        Invited by {invite.invitedBy} · works until {day(invite.expiresAt)}
                      </p>
                    </div>
                    <RevokeInvite id={invite.id} />
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Your backup codes</CardTitle>
          <CardDescription>
            Lost them, or used most? Make a new set; the old ones stop working.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <BackupCodesForm />
        </CardContent>
      </Card>

      {isOwner && (
        <Card>
          <CardHeader>
            <CardTitle>Hand over ownership</CardTitle>
          </CardHeader>
          <CardContent>
            <TransferOwnership admins={team.admins} />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
