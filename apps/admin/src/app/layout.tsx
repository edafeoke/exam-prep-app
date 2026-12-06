import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Providers } from '@/components/providers';
import './globals.css';
import {
  IBM_Plex_Sans,
  Instrument_Sans,
  Newsreader,
  Source_Sans_3,
} from 'next/font/google';
import { site } from '@/lib/site';
import { cn } from '@/lib/utils';

const sourceSans3Heading = Source_Sans_3({
  subsets: ['latin'],
  variable: '--font-heading',
});

const ibmPlexSans = IBM_Plex_Sans({
  subsets: ['latin'],
  variable: '--font-sans',
});

// The public site: an editorial serif for headings, a warm grotesque for text.
const newsreader = Newsreader({
  subsets: ['latin'],
  variable: '--font-serif',
  style: ['normal', 'italic'],
});
const instrumentSans = Instrument_Sans({
  subsets: ['latin'],
  variable: '--font-site',
});

export const metadata: Metadata = {
  metadataBase: site.url ? new URL(site.url) : undefined,
  applicationName: site.name,
  title: {
    default: `${site.name} — exam preparation for Nigerian students`,
    template: `%s · ${site.name}`,
  },
  description: site.description,
  openGraph: {
    type: 'website',
    siteName: site.name,
    title: `${site.name} — walk into the exam hall ready`,
    description: site.description,
    locale: 'en_NG',
  },
  twitter: { card: 'summary_large_image' },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en-NG"
      className={cn(
        'font-sans',
        ibmPlexSans.variable,
        sourceSans3Heading.variable,
        newsreader.variable,
        instrumentSans.variable,
      )}
    >
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
