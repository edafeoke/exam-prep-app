import type { Metadata } from 'next';
import { PaymentResult } from '@/components/pay/payment-result';
import { currentAccount } from '@/lib/session';
import { publicApiBase } from '../api-base';

export const metadata: Metadata = { title: 'Payment', robots: { index: false } };
export const dynamic = 'force-dynamic';

/** Paystack sends the payer back here with ?reference=… after checkout. */
export default async function PaymentCompletePage({
  searchParams,
}: {
  searchParams: Promise<{ reference?: string; trxref?: string }>;
}) {
  const { reference, trxref } = await searchParams;
  const account = await currentAccount().catch(() => null);
  return (
    <div className="mx-auto w-full max-w-[30rem] px-5 pb-24 pt-14 sm:pt-20">
      <PaymentResult
        apiBase={publicApiBase()}
        reference={reference ?? trxref ?? null}
        signedIn={account?.role === 'STUDENT'}
      />
    </div>
  );
}
