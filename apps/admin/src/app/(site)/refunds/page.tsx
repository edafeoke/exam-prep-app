import type { Metadata } from 'next';
import { Contact, LegalPage, Section } from '@/components/site/legal-page';

export const metadata: Metadata = {
  title: 'Refund Policy',
  description: 'When and how Exam Noble refunds Premium payments.',
};

export default function RefundsPage() {
  return (
    <LegalPage
      title="Refund Policy"
      intro="Premium is a one-off payment for a fixed period. It never renews or charges you again by itself."
    >
      <Section title="When we refund in full">
        <ul>
          <li>You were charged twice for the same purchase.</li>
          <li>You paid but Premium wasn’t added to the account within 24 hours, and we can’t fix it.</li>
          <li>You ask within 7 days of paying and haven’t used Premium features since paying.</li>
          <li>Someone paid using your card or account without your permission.</li>
        </ul>
      </Section>

      <Section title="When we don’t">
        <p>
          After 7 days, or once Premium features have been used, payments
          aren’t refundable, except where the law says otherwise. We don’t
          refund unused time when an account is deleted or closed for
          breaking our terms.
        </p>
      </Section>

      <Section title="How to ask">
        <p>
          Email <Contact /> from the account’s email address with the payment
          reference from your receipt. Parents who paid with a student code
          can write from the email used at checkout. We reply within 3
          working days.
        </p>
        <p>
          Approved refunds go back to the original card or bank account
          through Paystack, usually within 5–10 working days depending on
          your bank. The Premium time from that payment is removed.
        </p>
      </Section>
    </LegalPage>
  );
}
