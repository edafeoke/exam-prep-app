import Link from 'next/link';
import { site } from '@/lib/site';
import { StoreButtons } from './store-buttons';
import { Wordmark } from './wordmark';

export function SiteFooter() {
  const year = new Date().getFullYear();
  return (
    <footer className="bg-noble-ink text-noble-paper">
      <div className="mx-auto grid max-w-6xl gap-12 px-5 py-16 sm:px-8 md:grid-cols-[1.3fr_1fr_1fr]">
        <div className="flex flex-col gap-5">
          <Wordmark tone="light" />
          <p className="max-w-sm text-[0.95rem] leading-relaxed text-noble-paper/70">
            {site.name} helps students across Nigeria practise a little every
            day and walk into Common Entrance and WAEC ready.
          </p>
          <StoreButtons tone="light" />
        </div>
        <nav aria-label="Company" className="flex flex-col gap-3 text-[0.95rem]">
          <p className="font-serif text-lg text-noble-gold">Exam Noble</p>
          <Link href="/#features" className="text-noble-paper/75 hover:text-noble-paper">Features</Link>
          <Link href="/#pricing" className="text-noble-paper/75 hover:text-noble-paper">Pricing</Link>
          <Link href="/#faq" className="text-noble-paper/75 hover:text-noble-paper">Questions</Link>
          <Link href="/pay" className="text-noble-paper/75 hover:text-noble-paper">Pay for a student</Link>
          <Link href="/account" className="text-noble-paper/75 hover:text-noble-paper">My account</Link>
        </nav>
        <div className="flex flex-col gap-3 text-[0.95rem]">
          <p className="font-serif text-lg text-noble-gold">Contact</p>
          <a href={`mailto:${site.supportEmail}`} className="text-noble-paper/75 hover:text-noble-paper">
            {site.supportEmail}
          </a>
          {site.supportPhone && (
            <a href={`tel:${site.supportPhone.replace(/\s/g, '')}`} className="text-noble-paper/75 hover:text-noble-paper">
              {site.supportPhone}
            </a>
          )}
          {site.social.length > 0 && (
            <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-2">
              {site.social.map((link) => (
                <li key={link.label}>
                  <a href={link.url} rel="noopener" className="text-noble-paper/75 underline-offset-4 hover:text-noble-paper hover:underline">
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      <div className="border-t border-noble-paper/10">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-6 text-sm text-noble-paper/60 sm:px-8">
          <p>© {year} {site.legalName}. All rights reserved.</p>
          <nav aria-label="Legal" className="flex flex-wrap gap-x-6 gap-y-2">
            <Link href="/privacy" className="hover:text-noble-paper">Privacy Policy</Link>
            <Link href="/terms" className="hover:text-noble-paper">Terms and Conditions</Link>
            <Link href="/refunds" className="hover:text-noble-paper">Refund Policy</Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}
