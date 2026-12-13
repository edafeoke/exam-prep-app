import type { Metadata } from 'next';
import Link from 'next/link';
import SiteLayout from '@/app/(site)/layout';
import { Contact, LegalPage, Section } from '@/components/site/legal-page';
import { site } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Terms of Service',
  description: 'The agreement between you and Exam Noble.',
};

export default async function TermsPage({ searchParams }: {
  searchParams: Promise<{ app?: string }>;
}) {
  const appFlow = (await searchParams).app === '1';
  const content = (
    <LegalPage
      title="Terms of Service"
      intro={
        <>
          These terms are the agreement between you and {site.legalName} for
          using Exam Noble. By creating an account you accept them. If you’re
          under 18, a parent or guardian should read them with you.
        </>
      }
    >
      <Section title="Your account">
        <ul>
          <li>One account is for one student. The exam you choose when you sign up is fixed for the account.</li>
          <li>The first mobile sign-in links your app installation to your account. Contact support if you need to link a replacement phone.</li>
          <li>Keep your password private. You’re responsible for what happens in your account.</li>
          <li>Give a real email address, so you can recover your account.</li>
        </ul>
      </Section>

      <Section title="Free and Premium">
        <p>
          The free plan is free for as long as we offer it. Premium unlocks
          more and is paid on this website for a fixed period shown before you
          pay. It does not renew by itself: when the period ends, your
          account goes back to the free plan and keeps your progress. Paying
          again before it ends adds the new period on after the current one.
        </p>
        <p>
          Prices are in Naira and include any charges we must collect. We
          may change prices for future purchases; a change never affects
          time you’ve already paid for. Refunds are covered by our{' '}
          {appFlow ? 'Refund Policy' : <Link href="/refunds">Refund Policy</Link>}.
        </p>
      </Section>

      <Section title="Fair use">
        <p>Please don’t:</p>
        <ul>
          <li>share or sell your account, or Premium access, to other students;</li>
          <li>copy, scrape or republish our questions, explanations or other content;</li>
          <li>cheat in challenges or on leaderboards, or try to break or overload the service;</li>
          <li>use a name that is offensive or pretends to be someone else.</li>
        </ul>
        <p>If you do, we may remove scores, suspend or close the account. Where we can, we’ll warn you first.</p>
      </Section>

      <Section title="Our content">
        <p>
          Questions, explanations, designs and the app belong to us or our
          licensors. You may use them for your own study. Past-question
          material is used for education and remains the property of the
          relevant examination bodies. Exam Noble is not connected to or
          endorsed by WAEC, NECO or any examination body.
        </p>
      </Section>

      <Section title="No guarantee of results">
        <p>
          We work hard to make questions accurate and useful, but we can’t
          promise any particular exam result. If you find a mistake in a
          question, tell us and we’ll fix it.
        </p>
      </Section>

      <Section title="Availability and liability">
        <p>
          We aim to keep Exam Noble available but can’t promise it will never
          be interrupted. As far as the law allows, our liability to you is
          limited to what you paid us in the 12 months before the claim.
          Nothing here removes rights you have under Nigerian consumer law.
        </p>
      </Section>

      <Section title="Ending your account">
        <p>
          You can delete your account at any time on your{' '}
          {appFlow ? 'account page' : <Link href="/account">account page</Link>} or in the app. We may
          close accounts that break these terms. Unused Premium time is lost
          when an account is deleted.
        </p>
      </Section>

      <Section title="Changes, law and contact">
        <p>
          We’ll tell you about important changes before they apply. These
          terms are governed by the laws of the Federal Republic of Nigeria.
          Questions: <Contact />.
        </p>
      </Section>
    </LegalPage>
  );
  return appFlow ? <div className="site">{content}</div> : <SiteLayout>{content}</SiteLayout>;
}
