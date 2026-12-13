import Link from 'next/link';
import { examNames, examSlugs } from '@exam-prep/shared-types';
import { AnswerSheet } from '@/components/site/answer-sheet';
import { Faq } from '@/components/site/faq';
import { PhonePreview } from '@/components/site/phone-preview';
import { Pricing } from '@/components/site/pricing';
import { Reveal } from '@/components/site/reveal';
import { StoreButtons } from '@/components/site/store-buttons';
import { loadPlans } from '@/lib/plans';
import { currentAccount } from '@/lib/session';

export const dynamic = 'force-dynamic';

const features = [
  {
    title: 'Timed mock exams',
    body: 'Sit a full mock against the clock, like the real hall. Every answer is marked the moment you finish, with your time and score.',
    mark: '12:00',
  },
  {
    title: 'Worked solutions, step by step',
    body: 'Every question shows how to get the answer, not just which option it was — so a wrong answer becomes something you understand.',
    mark: '✓',
  },
  {
    title: 'Daily practice that adds up',
    body: 'Short practice sets you can finish on the bus. Five questions a day keeps your streak alive, and evening reminders nudge you if you forget.',
    mark: '5',
  },
  {
    title: 'Streaks and badges',
    body: 'Earn badges at 7, 30 and 100 days. Premium students get a weekly streak freeze for the day life gets in the way.',
    mark: '🔥',
  },
  {
    title: 'Challenge your friends',
    body: 'Send a code, answer the same questions and see who scores higher. Anyone can join a challenge for free.',
    mark: 'vs',
  },
  {
    title: 'Know your weak topics',
    body: 'Progress shows your scores over time and the topics that cost you marks, so you know exactly what to practise next.',
    mark: '%',
  },
];

const steps = [
  {
    title: 'Create your account',
    body: 'Sign up here with your name and email, and choose the exam you’re preparing for.',
  },
  {
    title: 'Choose a plan',
    body: 'Start free, or pick Premium for unlimited practice, mocks and progress. Parents can pay with a student code.',
  },
  {
    title: 'Practise every day',
    body: 'Download the app, sign in, and work through practice, mocks and challenges — online or offline.',
  },
  {
    title: 'Manage it all here',
    body: 'Your plan, payments and account live on this website. The app picks up any change straight away.',
  },
];

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ deleted?: string }>;
}) {
  const [plans, account, { deleted }] = await Promise.all([
    loadPlans(),
    currentAccount().catch(() => null),
    searchParams,
  ]);

  return (
    <>
      {deleted && (
        <p role="status" className="border-b border-noble-line bg-noble-pale px-5 py-3 text-center text-[0.95rem] text-noble-ink">
          Your account has been deleted and you’ve been signed out everywhere.
        </p>
      )}
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="mx-auto grid max-w-6xl items-center gap-14 px-5 pb-20 pt-14 sm:px-8 md:pt-20 lg:grid-cols-[1.08fr_1fr] lg:pb-28">
          <div>
            <p
              className="hero-in inline-flex items-center gap-2 rounded-full border border-noble-line bg-noble-paper px-3.5 py-1.5 text-sm text-noble-muted"
              style={{ '--delay': '0ms' } as React.CSSProperties}
            >
              <span className="size-1.5 rounded-full bg-noble" />
              {examSlugs.map((slug) => examNames[slug]).join(' · ')}
            </p>
            <h1
              className="hero-in mt-6 font-serif text-[clamp(2.7rem,6.4vw,4.9rem)] leading-[0.98] tracking-[-0.025em] text-noble-ink"
              style={{ '--delay': '90ms' } as React.CSSProperties}
            >
              Walk into the exam hall{' '}
              <em className="relative whitespace-nowrap text-noble">
                ready
                <svg aria-hidden viewBox="0 0 200 14" className="absolute -bottom-2 left-0 w-full text-noble-gold" preserveAspectRatio="none">
                  <path d="M2 9c40-6 110-8 196-3" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
                </svg>
              </em>
              .
            </h1>
            <p
              className="hero-in mt-7 max-w-xl text-lg leading-relaxed text-noble-muted"
              style={{ '--delay': '180ms' } as React.CSSProperties}
            >
              Exam Noble turns a few minutes a day into real exam confidence:
              timed mocks, worked solutions for every question, and a streak
              that keeps you coming back.
            </p>
            <div
              className="hero-in mt-9 flex flex-wrap items-center gap-3"
              style={{ '--delay': '270ms' } as React.CSSProperties}
            >
              <Link href={account ? '/account' : '/register'} className="noble-button-primary px-6 py-3 text-base">
                {account ? 'Go to my account' : 'Get started — it’s free'}
              </Link>
              <Link href="#download" className="noble-button-quiet px-6 py-3 text-base">
                Download the app
              </Link>
            </div>
            <ul
              className="hero-in mt-9 flex flex-wrap gap-x-6 gap-y-2 text-sm text-noble-muted"
              style={{ '--delay': '360ms' } as React.CSSProperties}
            >
              <li>✓ Works offline</li>
              <li>✓ Worked solutions</li>
              <li>✓ Pay with Paystack</li>
            </ul>
          </div>
          <div className="relative flex min-h-[30rem] items-center justify-center">
            <div aria-hidden className="absolute inset-x-6 bottom-6 top-10 -rotate-3 rounded-[2rem] bg-noble-pale" />
            <div className="hero-in relative -rotate-2 sm:mr-44 lg:mr-52" style={{ '--delay': '200ms' } as React.CSSProperties}>
              <AnswerSheet />
            </div>
            <div className="hero-in absolute -bottom-4 right-0 hidden rotate-3 sm:block lg:-right-6" style={{ '--delay': '420ms' } as React.CSSProperties}>
              <PhonePreview />
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="scroll-mt-20 border-y border-noble-line bg-noble-paper">
        <div className="mx-auto max-w-6xl px-5 py-24 sm:px-8">
          <Reveal className="max-w-2xl">
            <p className="text-sm font-semibold tracking-[0.18em] text-noble">WHAT YOU GET</p>
            <h2 className="mt-3 font-serif text-[clamp(2rem,4vw,3.1rem)] leading-tight tracking-tight">
              Everything a serious candidate needs, in your pocket.
            </h2>
          </Reveal>
          <ol className="mt-14 grid gap-x-12 gap-y-12 md:grid-cols-2">
            {features.map((feature, index) => (
              <Reveal as="li" key={feature.title} delay={(index % 2) * 90} className="grid grid-cols-[3.5rem_1fr] gap-4">
                <span className="font-serif text-2xl italic text-[rgb(201_77_61/0.85)]">
                  Q{index + 1}.
                </span>
                <div className="border-t border-noble-line pt-4">
                  <div className="flex items-start justify-between gap-4">
                    <h3 className="font-serif text-2xl leading-snug">{feature.title}</h3>
                    <span aria-hidden className="flex size-11 shrink-0 items-center justify-center rounded-full border border-noble-line font-serif text-sm text-noble">
                      {feature.mark}
                    </span>
                  </div>
                  <p className="mt-2 leading-relaxed text-noble-muted">{feature.body}</p>
                </div>
              </Reveal>
            ))}
          </ol>
          <Reveal className="mt-14 rounded-2xl border border-noble-line bg-noble-cream px-5 py-4 text-noble-muted">
            <strong className="text-noble-ink">In the app:</strong> Mathematics
            practice and mocks for Common Entrance, Junior WAEC and Senior
            WAEC. JAMB study materials are pending.
          </Reveal>
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="scroll-mt-20">
        <div className="mx-auto max-w-6xl px-5 py-24 sm:px-8">
          <div className="grid gap-12 lg:grid-cols-[0.9fr_1.1fr]">
            <Reveal>
              <p className="text-sm font-semibold tracking-[0.18em] text-noble">HOW IT WORKS</p>
              <h2 className="mt-3 font-serif text-[clamp(2rem,4vw,3.1rem)] leading-tight tracking-tight">
                Four steps from sign-up to exam day.
              </h2>
              <p className="mt-5 max-w-md leading-relaxed text-noble-muted">
                Your account, plan and payments live here on the website. Your
                studying happens in the app, wherever you are.
              </p>
            </Reveal>
            <Reveal delay={100} className="ruled rounded-[1.6rem] border border-noble-line bg-noble-paper py-8 pl-24 pr-7">
              <p className="mb-6 text-xs font-bold tracking-[0.22em] text-noble-muted">
                INSTRUCTIONS TO CANDIDATES
              </p>
              <ol className="flex flex-col gap-7">
                {steps.map((step, index) => (
                  <li key={step.title} className="relative">
                    <span className="absolute -left-16 top-0 flex size-9 items-center justify-center rounded-full bg-noble font-serif text-lg text-noble-paper">
                      {index + 1}
                    </span>
                    <h3 className="font-serif text-xl">{step.title}</h3>
                    <p className="mt-1 leading-relaxed text-noble-muted">{step.body}</p>
                  </li>
                ))}
              </ol>
            </Reveal>
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="scroll-mt-20 border-y border-noble-line bg-noble-paper">
        <div className="mx-auto max-w-6xl px-5 py-24 sm:px-8">
          <Reveal className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-semibold tracking-[0.18em] text-noble">PRICING</p>
            <h2 className="mt-3 font-serif text-[clamp(2rem,4vw,3.1rem)] leading-tight tracking-tight">
              Start free. Go Premium when it counts.
            </h2>
            <p className="mt-4 text-noble-muted">
              One-off payments in naira. No automatic renewals, no surprises.
            </p>
          </Reveal>
          <div className="mt-14">
            <Pricing plans={plans} signedIn={Boolean(account)} />
          </div>
          <p className="mt-8 text-center text-sm text-noble-muted">
            Paying for your child?{' '}
            <Link href="/pay" className="font-semibold text-noble underline underline-offset-4">
              Pay with their student code
            </Link>
            .
          </p>
        </div>
      </section>

      {/* Download */}
      <section id="download" className="scroll-mt-20">
        <div className="mx-auto max-w-6xl px-5 py-24 sm:px-8">
          <Reveal className="relative overflow-hidden rounded-[2rem] bg-noble px-7 py-14 text-noble-paper sm:px-14">
            <svg aria-hidden viewBox="0 0 400 400" className="absolute -right-16 -top-16 size-80 text-noble-deep">
              <circle cx="200" cy="200" r="160" fill="none" stroke="currentColor" strokeWidth="38" />
            </svg>
            <div className="relative max-w-xl">
              <h2 className="font-serif text-[clamp(2rem,4vw,3rem)] leading-tight tracking-tight">
                Take Exam Noble everywhere.
              </h2>
              <p className="mt-4 text-lg text-noble-paper/80">
                Practise on the way to school, sit a mock at the weekend, and
                keep your streak going — even without data.
              </p>
              <StoreButtons tone="light" className="mt-8" />
            </div>
          </Reveal>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="scroll-mt-20 border-t border-noble-line bg-noble-paper">
        <div className="mx-auto max-w-6xl px-5 py-24 sm:px-8">
          <Reveal className="max-w-2xl">
            <p className="text-sm font-semibold tracking-[0.18em] text-noble">QUESTIONS</p>
            <h2 className="mt-3 font-serif text-[clamp(2rem,4vw,3.1rem)] leading-tight tracking-tight">
              Answers before you ask.
            </h2>
          </Reveal>
          <div className="mt-12">
            <Faq />
          </div>
        </div>
      </section>
    </>
  );
}
