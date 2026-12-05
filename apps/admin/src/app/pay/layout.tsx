import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: { absolute: 'Exam Prep Premium' },
  description: 'Pay for Exam Prep Premium with Paystack.',
  robots: { index: false },
};

/** Public payment pages for students and parents; no admin sign-in. */
export default function PayLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-muted/40">
      <header className="border-b border-border bg-card px-5 py-4 sm:px-10">
        <p className="font-heading text-lg font-semibold">
          Exam Prep <span className="text-muted-foreground">Premium</span>
        </p>
      </header>
      <main className="mx-auto max-w-lg px-4 py-10 sm:py-16">{children}</main>
    </div>
  );
}
