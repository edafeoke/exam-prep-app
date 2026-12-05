import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Providers } from '@/components/providers';
import './globals.css';
import { IBM_Plex_Sans, Source_Sans_3 } from 'next/font/google';
import { cn } from '@/lib/utils';

const sourceSans3Heading = Source_Sans_3({
  subsets: ['latin'],
  variable: '--font-heading',
});

const ibmPlexSans = IBM_Plex_Sans({
  subsets: ['latin'],
  variable: '--font-sans',
});

export const metadata: Metadata = {
  title: { default: 'Exam Prep Admin', template: '%s | Exam Prep Admin' },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en-NG"
      className={cn(
        'font-sans',
        ibmPlexSans.variable,
        sourceSans3Heading.variable,
      )}
    >
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
