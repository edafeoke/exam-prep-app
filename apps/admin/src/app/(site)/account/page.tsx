import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { examNames, type PremiumStatus } from '@exam-prep/shared-types';
import { signOut } from '@/app/(auth)/actions';
import {
  CopyCode,
  DeleteAccount,
  ResendVerification,
} from '@/components/site/account-actions';
import { FormAlert } from '@/components/site/form';
import { StoreButtons } from '@/components/site/store-buttons';
import { formatMoney, loadPlans } from '@/lib/plans';
import { callApi, currentAccount } from '@/lib/session';

export const metadata: Metadata = { title: 'My account', robots: { index: false } };
export const dynamic = 'force-dynamic';

const longDate = new Intl.DateTimeFormat('en-NG', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

function Panel({
  label,
  title,
  children,
}: {
  label: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-[1.4rem] border border-noble-line bg-noble-paper p-6 sm:p-8">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-noble-gold-deep">{label}</p>
      <h2 className="mt-2 font-serif text-2xl text-noble-ink">{title}</h2>
      <div className="mt-5">{children}</div>
    </section>
  );
}

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ welcome?: string }>;
}) {
  const account = await currentAccount();
  if (!account) redirect('/sign-in?next=/account');
  if (account.role === 'ADMIN') redirect('/admin');
  const { welcome } = await searchParams;
  const [status, plans] = await Promise.all([
    callApi<PremiumStatus>('subscriptions/me', { method: 'GET', auth: true }).catch(() => null),
    loadPlans(),
  ]);
  const firstName = account.name.split(' ')[0] ?? account.name;

  return (
    <div className="mx-auto w-full max-w-4xl px-5 pb-24 pt-10 sm:px-8 sm:pt-16">
      <div className="hero-in">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-noble">My account</p>
        <h1 className="mt-3 font-serif text-[2.6rem] leading-[1.05] tracking-tight text-noble-ink sm:text-5xl">
          {welcome ? `Welcome, ${firstName}.` : `Hello, ${firstName}.`}
        </h1>
        {welcome && (
          <p className="mt-4 max-w-xl text-lg text-noble-muted">
            Your account is ready. Install the app and sign in with the same
            email to start practising.
          </p>
        )}
      </div>

      {!account.emailVerified && account.email && (
        <div className="mt-8 flex flex-col gap-3 rounded-2xl border border-noble-gold/60 bg-[#FDF6E3] p-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-noble-ink">
            Confirm <strong>{account.email}</strong> so you can reset your
            password if you forget it. We sent you a link.
          </p>
          <ResendVerification />
        </div>
      )}

      <div className="mt-8 grid gap-5 md:grid-cols-[1.25fr_1fr]">
        <Panel
          label="Premium"
          title={status?.premium ? `${status.plan ?? 'Premium'} is active` : 'You’re on the free plan'}
        >
          {!status ? (
            <FormAlert tone="info">We couldn’t load your Premium status. Refresh to try again.</FormAlert>
          ) : status.premium ? (
            <p className="text-noble-muted">
              Premium runs until{' '}
              <strong className="text-noble-ink">
                {status.expiresAt ? longDate.format(new Date(status.expiresAt)) : '—'}
              </strong>
              . Paying again adds the time on after that date. The app picks
              this up when you open it.
            </p>
          ) : (
            <p className="text-noble-muted">
              Upgrade for unlimited practice, timed mock exams and progress insights.
            </p>
          )}
          {plans && plans.length > 0 && status && (
            <ul className="mt-5 flex flex-col gap-2">
              {plans.map((plan) => (
                <li key={plan.id}>
                  <Link
                    href={`/pay?plan=${encodeURIComponent(plan.id)}`}
                    className="flex items-center justify-between rounded-xl border border-noble-line bg-white px-4 py-3 transition-colors hover:border-noble"
                  >
                    <span className="font-semibold text-noble-ink">
                      {status.premium ? 'Add' : 'Get'} {plan.name}
                    </span>
                    <span className="font-serif text-lg text-noble">
                      {formatMoney(plan.amountMinor, plan.currency)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {status && (
            <div className="mt-6 border-t border-noble-line pt-5">
              <p className="text-sm text-noble-muted">
                Student code — a parent can pay with this, without your password.
              </p>
              <div className="mt-2 flex items-center gap-3">
                <code className="font-mono text-xl font-semibold tracking-[0.12em] text-noble-ink">
                  {status.studentCode}
                </code>
                <CopyCode code={status.studentCode} />
              </div>
            </div>
          )}
        </Panel>

        <Panel label="Profile" title={account.name}>
          <dl className="flex flex-col gap-4 text-[0.95rem]">
            <div>
              <dt className="text-noble-muted">Email</dt>
              <dd className="font-semibold text-noble-ink">
                {account.email}{' '}
                {account.emailVerified && (
                  <span className="ml-1 rounded-full bg-noble-pale px-2 py-0.5 text-xs font-semibold text-noble">
                    Confirmed
                  </span>
                )}
              </dd>
            </div>
            <div>
              <dt className="text-noble-muted">Exam</dt>
              <dd className="font-semibold text-noble-ink">
                {account.exam ? examNames[account.exam] : 'Not set'}
              </dd>
              <dd className="text-sm text-noble-muted">Fixed for this account.</dd>
            </div>
            <div>
              <dt className="text-noble-muted">Sign in with</dt>
              <dd className="font-semibold text-noble-ink">
                {[
                  account.hasPassword !== false && 'Email and password',
                  account.signInMethods?.includes('google') && 'Google',
                ]
                  .filter(Boolean)
                  .join(' · ') || 'Email and password'}
              </dd>
            </div>
            <div>
              <dt className="text-noble-muted">Member since</dt>
              <dd className="font-semibold text-noble-ink">
                {longDate.format(new Date(account.createdAt))}
              </dd>
            </div>
          </dl>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/forgot-password" className="noble-button-quiet h-10 px-4 text-sm">
              {account.hasPassword === false ? 'Add a password' : 'Change password'}
            </Link>
            <form action={signOut}>
              <button className="noble-button-quiet h-10 px-4 text-sm">Sign out</button>
            </form>
          </div>
        </Panel>
      </div>

      <section className="mt-5 rounded-[1.4rem] border border-noble-line bg-noble-paper p-6 sm:p-8">
        <h2 className="font-serif text-2xl text-noble-ink">Get the app</h2>
        <p className="mt-2 text-noble-muted">Sign in with {account.email} and your Premium follows you.</p>
        <div className="mt-5">
          <StoreButtons />
        </div>
      </section>

      <section className="mt-12 border-t border-noble-line pt-8">
        <h2 className="text-lg font-semibold text-noble-ink">Delete account</h2>
        <p className="mb-4 mt-1 max-w-xl text-sm text-noble-muted">
          You can also do this in the app under Profile.
        </p>
        <DeleteAccount hasPassword={account.hasPassword !== false} />
      </section>
    </div>
  );
}
