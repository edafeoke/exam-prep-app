import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: { absolute: 'Join me on Exam Noble' },
  description:
    'Daily practice, timed mocks and streaks for Common Entrance, Junior WAEC, Senior WAEC and JAMB.',
  openGraph: {
    title: 'Join me on Exam Noble',
    description: 'Study a little every day and keep a streak going together.',
  },
};

/** Public landing page for invite links shared from the app. */
export default function JoinLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-muted/40">
      <header className="border-b border-border bg-card px-5 py-4 sm:px-10">
        <p className="font-heading text-lg font-semibold">Exam Noble</p>
      </header>
      <main className="mx-auto max-w-lg px-4 py-10 sm:py-16">{children}</main>
    </div>
  );
}
