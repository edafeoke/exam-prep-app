import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { appSignInClient } from '@exam-prep/shared-types';
import { signOut } from '@/app/(auth)/actions';
import { AuthShell } from '@/components/site/auth-shell';
import { AuthorizeApp } from '@/components/site/authorize-app';
import { FormAlert } from '@/components/site/form';
import { currentAccount } from '@/lib/session';

export const metadata: Metadata = { title: 'Sign in to the app', robots: { index: false } };
export const dynamic = 'force-dynamic';

type Params = {
  client_id?: string;
  redirect_uri?: string;
  code_challenge?: string;
  code_challenge_method?: string;
  state?: string;
};

const allowedRedirects: readonly string[] = appSignInClient.redirectUris;

/**
 * The app opens this page in a sign-in browser (OAuth 2 code flow with
 * PKCE). The person signs in on the website; the app gets back a one-time
 * code, never a password or token in a URL.
 */
export default async function AuthorizePage({
  searchParams,
}: {
  searchParams: Promise<Params>;
}) {
  const params = await searchParams;
  const redirectUri = params.redirect_uri ?? '';
  const challenge = params.code_challenge ?? '';
  const state = (params.state ?? '').slice(0, 200);
  const valid =
    params.client_id === appSignInClient.clientId &&
    allowedRedirects.includes(redirectUri) &&
    /^[\w-]{43}$/.test(challenge) &&
    (params.code_challenge_method ?? 'S256') === 'S256';

  if (!valid)
    return (
      <AuthShell title="This sign-in link isn’t valid" appFlow>
        <FormAlert>
          Close this window and tap <strong>Sign in</strong> in the Exam Noble
          app again.
        </FormAlert>
      </AuthShell>
    );

  const here = `/oauth/authorize?${new URLSearchParams(
    Object.entries(params).filter(([, value]) => typeof value === 'string') as [string, string][],
  )}`;
  const account = await currentAccount();
  if (!account) redirect(`/sign-in?next=${encodeURIComponent(here)}`);

  const cancel = new URL(redirectUri);
  cancel.searchParams.set('error', 'access_denied');
  if (state) cancel.searchParams.set('state', state);

  if (account.role !== 'STUDENT')
    return (
      <AuthShell title="Use a student account" appFlow>
        <FormAlert>
          You’re signed in as {account.email}, a staff account. The app is for
          student accounts.
        </FormAlert>
        <form action={signOut} className="mt-5">
          <input type="hidden" name="next" value={`/sign-in?next=${encodeURIComponent(here)}`} />
          <button className="noble-button-quiet h-12 w-full">Use a different account</button>
        </form>
      </AuthShell>
    );

  return (
    <AuthShell
      title="Continue to the app"
      intro={
        <>
          You’re signed in as <strong className="text-noble-ink">{account.name}</strong>{' '}
          ({account.email}).
        </>
      }
      appFlow
    >
      <AuthorizeApp
        name={account.name.split(' ')[0] ?? account.name}
        clientId={appSignInClient.clientId}
        redirectUri={redirectUri}
        codeChallenge={challenge}
        state={state}
      />
      <div className="mt-4 grid grid-cols-2 gap-3">
        <form action={signOut}>
          <input type="hidden" name="next" value={`/sign-in?next=${encodeURIComponent(here)}`} />
          <button className="noble-button-quiet h-11 w-full text-sm">Different account</button>
        </form>
        <a href={cancel.toString()} className="noble-button-quiet h-11 w-full text-sm">
          Cancel
        </a>
      </div>
    </AuthShell>
  );
}
