import type { AdminInviteDetails, SignInProviders } from '@exam-prep/shared-types';
import type { Metadata } from 'next';
import Link from 'next/link';
import { cookies } from 'next/headers';
import {
  AcceptInviteForm,
  GoogleButton,
  OrDivider,
} from '@/components/site/admin-access-forms';
import { AuthShell } from '@/components/site/auth-shell';
import { ApiError, callApi } from '@/lib/session';
import { googleProblems } from '@/lib/google-problems';
import { googleTicketCookie, readTicket } from '@/lib/sign-in-steps';

export const metadata: Metadata = { title: 'Accept invitation', robots: { index: false } };
export const dynamic = 'force-dynamic';

export default async function AcceptInvitePage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; google?: string }>;
}) {
  const { token, google: fromGoogle } = await searchParams;
  let invite: AdminInviteDetails | null = null;
  let problem: string | undefined;
  if (token)
    invite = await callApi<AdminInviteDetails>('auth/admin-invites/lookup', {
      body: { token },
    }).catch((error: unknown) => {
      problem =
        error instanceof ApiError ? error.message : 'Something went wrong. Try again.';
      return null;
    });
  if (!token || !invite)
    return (
      <AuthShell title="This invitation can’t be used">
        <p className="text-noble-muted">
          {problem ?? 'The link is incomplete. Open it again from the email.'}
        </p>
        <Link href="/sign-in" className="noble-button-quiet mt-6 h-12 w-full">
          Go to sign in
        </Link>
      </AuthShell>
    );
  const [providers, jar] = await Promise.all([
    callApi<SignInProviders>('auth/providers').catch(() => ({ google: null })),
    cookies(),
  ]);
  const google = fromGoogle === '1' ? readTicket(jar.get(googleTicketCookie)?.value) : null;
  const googleProblem = fromGoogle ? googleProblems[fromGoogle] : undefined;
  const wrongGoogle = google && google.email !== invite.email.toLowerCase();
  return (
    <AuthShell
      title="Join the Exam Noble team"
      intro={
        <>
          {invite.invitedBy} invited <strong className="text-noble-ink">{invite.email}</strong>{' '}
          to be an administrator. After this you’ll set up two-factor authentication.
        </>
      }
    >
      {googleProblem && (
        <p role="alert" className="mb-5 rounded-xl border border-[#EBC3B8] bg-[#FBE9E4] px-4 py-3 text-[0.95rem] text-[#7D2A17]">
          {googleProblem}
        </p>
      )}
      {wrongGoogle && (
        <p role="alert" className="mb-5 rounded-xl border border-[#EBC3B8] bg-[#FBE9E4] px-4 py-3 text-[0.95rem] text-[#7D2A17]">
          You continued with {google.email}, but this invitation is for {invite.email}.
          Use that Google account, or choose a password below.
        </p>
      )}
      <AcceptInviteForm
        token={token}
        email={invite.email}
        google={google && !wrongGoogle ? google : null}
      />
      {providers.google && !(google && !wrongGoogle) && (
        <>
          <OrDivider />
          <GoogleButton
            href={`/auth/google/start?intent=invite&invite=${encodeURIComponent(token)}`}
          />
        </>
      )}
    </AuthShell>
  );
}
