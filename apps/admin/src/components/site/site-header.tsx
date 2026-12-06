import Link from 'next/link';
import type { AccountProfile } from '@exam-prep/shared-types';
import { Wordmark } from './wordmark';

const sections = [
  { href: '/#features', label: 'Features' },
  { href: '/#how-it-works', label: 'How it works' },
  { href: '/#pricing', label: 'Pricing' },
  { href: '/#faq', label: 'FAQ' },
];

export function SiteHeader({ account }: { account: AccountProfile | null }) {
  const accountLink =
    account?.role === 'ADMIN'
      ? { href: '/admin', label: 'Admin' }
      : { href: '/account', label: 'My account' };
  return (
    <header className="sticky top-0 z-40 border-b border-noble-line/80 bg-noble-cream/92 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-6 px-5 sm:px-8">
        <Wordmark />
        <nav aria-label="Main" className="hidden items-center gap-7 md:flex">
          {sections.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-[0.95rem] text-noble-muted transition-colors hover:text-noble-ink"
            >
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          {account ? (
            <Link href={accountLink.href} className="noble-button-primary">
              {accountLink.label}
            </Link>
          ) : (
            <>
              <Link
                href="/sign-in"
                className="hidden rounded-full px-4 py-2 text-[0.95rem] font-medium text-noble-ink transition-colors hover:bg-noble-pale sm:inline-flex"
              >
                Sign in
              </Link>
              <Link href="/register" className="noble-button-primary">
                Get started
              </Link>
            </>
          )}
          <details className="group relative md:hidden">
            <summary
              aria-label="Menu"
              className="flex size-10 cursor-pointer list-none items-center justify-center rounded-full text-noble-ink hover:bg-noble-pale [&::-webkit-details-marker]:hidden"
            >
              <svg aria-hidden viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                <path d="M4 8h16M4 16h16" className="group-open:hidden" />
                <path d="M6 6l12 12M18 6 6 18" className="hidden group-open:block" />
              </svg>
            </summary>
            <nav
              aria-label="Mobile"
              className="absolute right-0 mt-2 flex w-56 flex-col rounded-2xl border border-noble-line bg-noble-paper p-2 shadow-[0_18px_40px_-20px_rgb(24_48_37/0.45)]"
            >
              {sections.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="rounded-xl px-3 py-2.5 text-noble-ink hover:bg-noble-pale"
                >
                  {link.label}
                </Link>
              ))}
              {!account && (
                <Link
                  href="/sign-in"
                  className="rounded-xl px-3 py-2.5 text-noble-ink hover:bg-noble-pale"
                >
                  Sign in
                </Link>
              )}
            </nav>
          </details>
        </div>
      </div>
    </header>
  );
}
