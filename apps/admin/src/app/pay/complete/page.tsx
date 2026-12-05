import { PaymentResult } from '@/components/pay/payment-result';
import { publicApiBase } from '../api-base';

export const dynamic = 'force-dynamic';

/** Paystack sends the payer back here with ?reference=… after checkout. */
export default async function PaymentCompletePage({
  searchParams,
}: {
  searchParams: Promise<{ reference?: string; trxref?: string }>;
}) {
  const { reference, trxref } = await searchParams;
  return (
    <PaymentResult
      apiBase={publicApiBase()}
      reference={reference ?? trxref ?? null}
    />
  );
}
