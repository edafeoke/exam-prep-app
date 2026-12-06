import type { ReactNode } from 'react';
import { Wordmark } from './wordmark';

/**
 * A quiet frame for sign-in pages. Inside the app's sign-in browser it has
 * no links to the rest of the site.
 */
export function AuthShell({
  title,
  intro,
  appFlow = false,
  children,
  aside,
}: {
  title: string;
  intro?: ReactNode;
  appFlow?: boolean;
  children: ReactNode;
  aside?: ReactNode;
}) {
  return (
    <div className="site flex min-h-screen flex-col">
      <header className="mx-auto flex w-full max-w-6xl items-center px-5 py-6 sm:px-8">
        <Wordmark linked={!appFlow} />
      </header>
      <main id="main" className="flex flex-1 items-start justify-center px-5 pb-16 pt-4 sm:pt-10">
        <div className="hero-in w-full max-w-[27rem]">
          <h1 className="font-serif text-[2.4rem] leading-[1.05] tracking-tight text-noble-ink">
            {title}
          </h1>
          {intro && (
            <div className="mt-3 text-[1.02rem] leading-relaxed text-noble-muted">
              {intro}
            </div>
          )}
          <div className="mt-8">{children}</div>
          {aside && <div className="mt-8 text-center text-noble-muted">{aside}</div>}
        </div>
      </main>
    </div>
  );
}
