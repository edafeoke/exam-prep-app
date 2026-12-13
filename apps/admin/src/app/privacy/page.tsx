import type { Metadata } from 'next';
import Link from 'next/link';
import SiteLayout from '@/app/(site)/layout';
import { Contact, LegalPage, Section } from '@/components/site/legal-page';
import { site } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: 'What Exam Noble collects, why, who it is shared with and how to delete it.',
};

export default async function PrivacyPage({ searchParams }: {
  searchParams: Promise<{ app?: string }>;
}) {
  const appFlow = (await searchParams).app === '1';
  const content = (
    <LegalPage
      title="Privacy Policy"
      intro={
        <>
          {site.legalName} (“we”) runs Exam Noble, the app and this website.
          This policy explains what we collect, why, and what you can do
          about it. We collect only what we need to run the service. We don’t
          sell personal data and we don’t show ads.
        </>
      }
    >
      <Section title="What we collect">
        <ul>
          <li><strong>Account details:</strong> your name, email address, a hashed copy of your password (never the password itself) and the exam you chose.</li>
          <li><strong>Study activity:</strong> the questions you answer, your scores, mock exam results, bookmarks, streaks and progress by topic. This is what makes practice and your results work.</li>
          <li><strong>Friend challenges and leaderboards:</strong> the name you chose and your scores are shown to friends you challenge, and on leaderboards only if you turn that on.</li>
          <li><strong>Payments:</strong> the plan, amount, date, a payment reference and whether it succeeded. Card and bank details go straight to our payment provider, Paystack; we never see or store them. The email entered at checkout is sent to Paystack for the receipt.</li>
          <li><strong>Security data:</strong> IP addresses, kept for minutes to limit repeated sign-in attempts, records of when sessions were created, and a hash of a random app installation credential. We use it to link one installation to a student account. The link is cleared when support resets it or the account is deleted.</li>
        </ul>
        <p>Practice works offline, so the app also keeps your study data on your device until it syncs.</p>
      </Section>

      <Section title="How we use it">
        <ul>
          <li>To run your account, keep your progress across devices and unlock Premium when you pay.</li>
          <li>To send emails you need, such as confirming your address and resetting your password. Paystack emails payment receipts. We don’t send marketing email.</li>
          <li>To protect accounts, for example by stopping password guessing.</li>
          <li>To fix problems reported to us and correct questions.</li>
        </ul>
        <p>
          Under the Nigeria Data Protection Act 2023 our reasons are: providing
          the service you signed up for (contract), keeping it secure
          (legitimate interest), and meeting legal duties such as keeping
          payment records.
        </p>
      </Section>

      <Section title="Who we share it with">
        <p>Only the services that run Exam Noble for us, under agreements that limit them to that work:</p>
        <ul>
          <li><strong>Paystack</strong>, to take payments.</li>
          <li><strong>Hosting and database providers</strong> (Vercel and Neon), which store and serve our data.</li>
          <li><strong>An email delivery provider</strong>, to send account emails.</li>
          <li><strong>Apple and Google</strong>, which deliver the app and any notifications you allow.</li>
        </ul>
        <p>Some of these providers process data outside Nigeria, with safeguards the Act requires. We share data with authorities only when the law requires it.</p>
      </Section>

      <Section title="Students under 18">
        <p>
          Exam Noble is made for secondary school students, many under 18. A
          student under 18 should have a parent or guardian’s permission
          before creating an account. A parent can ask us to see or delete
          their child’s data by writing to <Contact />.
        </p>
      </Section>

      <Section title="Cookies">
        <p>
          The website uses two cookies, only to keep you signed in. There are
          no advertising or tracking cookies, so there’s nothing to opt out of.
        </p>
      </Section>

      <Section title="How long we keep it">
        <ul>
          <li>Account and study data: until you delete your account.</li>
          <li>Payment records: as long as tax and accounting law requires, without your name or email once your account is deleted.</li>
          <li>Password reset and sign-in links: they expire within 48 hours and are deleted with your account.</li>
        </ul>
      </Section>

      <Section title="Your rights">
        <p>
          You can see and correct your details on your{' '}
          {appFlow ? 'account page' : <Link href="/account">account page</Link>}. You can delete your
          account there or in the app under Profile; this removes your
          details and study history straight away. You can also ask for a
          copy of your data, object to how we use it or complain to us at{' '}
          <Contact />. If you’re not satisfied, you can complain to the
          Nigeria Data Protection Commission.
        </p>
      </Section>

      <Section title="Security">
        <p>
          Connections are encrypted. Passwords are hashed, sign-in tokens are
          short-lived, and links and codes are stored only as one-way hashes.
          No system is perfectly secure; if a breach affects you, we’ll tell
          you and the Commission as the law requires.
        </p>
      </Section>

      <Section title="Changes and contact">
        <p>
          If we change this policy in a way that matters, we’ll say so in the
          app or by email before it applies. Questions: <Contact />.
        </p>
      </Section>
    </LegalPage>
  );
  return appFlow ? <div className="site">{content}</div> : <SiteLayout>{content}</SiteLayout>;
}
