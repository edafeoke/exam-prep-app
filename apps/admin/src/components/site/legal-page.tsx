import type { ReactNode } from 'react';
import { site } from '@/lib/site';

/** Long-form legal text with a readable measure and numbered sections. */
export function LegalPage({
  title,
  intro,
  children,
}: {
  title: string;
  intro: ReactNode;
  children: ReactNode;
}) {
  return (
    <article className="mx-auto w-full max-w-3xl px-5 pb-24 pt-12 sm:px-8 sm:pt-20">
      <header className="hero-in border-b border-noble-line pb-8">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-noble">Legal</p>
        <h1 className="mt-3 font-serif text-[2.6rem] leading-[1.05] tracking-tight text-noble-ink sm:text-5xl">
          {title}
        </h1>
        <p className="mt-4 text-sm text-noble-muted">Last updated {site.policiesUpdated}</p>
        <div className="mt-6 text-lg leading-relaxed text-noble-muted">{intro}</div>
      </header>
      <div className="legal mt-10 flex flex-col gap-10 text-[1.02rem] leading-[1.75] text-noble-ink/90 [counter-reset:section]">
        {children}
      </div>
    </article>
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="[counter-increment:section]">
      <h2 className="mb-3 flex items-baseline gap-3 font-serif text-2xl text-noble-ink before:font-sans before:text-sm before:font-semibold before:text-noble-gold-deep before:content-[counter(section,decimal-leading-zero)]">
        {title}
      </h2>
      <div className="flex flex-col gap-3 [&_li]:ml-5 [&_li]:list-disc [&_li]:pl-1 [&_strong]:text-noble-ink [&_a]:font-semibold [&_a]:text-noble [&_a]:underline [&_a]:underline-offset-4">
        {children}
      </div>
    </section>
  );
}

export function Contact() {
  return <a href={`mailto:${site.supportEmail}`}>{site.supportEmail}</a>;
}
