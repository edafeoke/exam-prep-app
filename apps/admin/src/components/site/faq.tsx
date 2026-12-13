import { site } from '@/lib/site';

const questions: { group: string; items: { q: string; a: string }[] }[] = [
  {
    group: 'Your account',
    items: [
      {
        q: 'How do I create an account?',
        a: 'Choose Get started, enter your name, email and a password, and pick the exam you’re preparing for. Then download the app and sign in with the same email.',
      },
      {
        q: 'Can I change my exam later?',
        a: 'No. Each account is set to one exam when it’s created, so every student needs their own account. If you chose the wrong exam, contact us and we’ll help.',
      },
      {
        q: 'How do I delete my account?',
        a: 'Sign in, open My account and choose Delete account. You can also do it in the app under Profile. Your sign-in details and personal information are removed straight away.',
      },
    ],
  },
  {
    group: 'Plans and payments',
    items: [
      {
        q: 'How do I pay for Premium?',
        a: 'On this website. Choose a plan under Pricing, sign in, and pay securely with Paystack by card, bank transfer or USSD. Your Premium starts as soon as the payment is confirmed.',
      },
      {
        q: 'Can a parent pay for a student?',
        a: 'Yes. Every student has a student code in the app (Profile → Premium). Open Pay for a student, enter the code and pay — no need to sign in to the student’s account.',
      },
      {
        q: 'Does Premium renew automatically?',
        a: 'No. You pay for a fixed number of days and we never charge you again without asking. Paying again before it ends adds the new days on top.',
      },
      {
        q: 'Can I get a refund?',
        a: 'See our Refund Policy. If something went wrong with a payment, email us within 7 days and we’ll put it right.',
      },
    ],
  },
  {
    group: 'Premium and the app',
    items: [
      {
        q: 'I paid. How do I unlock Premium in the app?',
        a: 'Open the app signed in with the same account. Premium unlocks by itself; if it doesn’t, tap Check again on any Premium screen.',
      },
      {
        q: 'Which exams and subjects are available?',
        a: 'The app has Mathematics practice, timed mocks and worked solutions for Common Entrance, Junior WAEC and Senior WAEC. You can select JAMB when you register. JAMB study materials are pending.',
      },
      {
        q: 'Does the app work without data?',
        a: 'Yes. Questions you’ve downloaded, your streak and your answers work offline, and sync when you’re back online.',
      },
    ],
  },
];

export function Faq() {
  return (
    <div className="grid gap-10 md:grid-cols-3">
      {questions.map((group) => (
        <div key={group.group}>
          <h3 className="font-serif text-xl text-noble">{group.group}</h3>
          <div className="mt-4 divide-y divide-noble-line border-y border-noble-line">
            {group.items.map((item) => (
              <details key={item.q} className="group py-4">
                <summary className="flex cursor-pointer list-none items-start justify-between gap-4 font-semibold text-noble-ink [&::-webkit-details-marker]:hidden">
                  {item.q}
                  <span aria-hidden className="mt-0.5 text-noble transition-transform duration-200 group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 leading-relaxed text-noble-muted">{item.a}</p>
              </details>
            ))}
          </div>
        </div>
      ))}
      <p className="text-noble-muted md:col-span-3">
        Still stuck? Email{' '}
        <a className="font-semibold text-noble underline underline-offset-4" href={`mailto:${site.supportEmail}`}>
          {site.supportEmail}
        </a>
        .
      </p>
    </div>
  );
}
