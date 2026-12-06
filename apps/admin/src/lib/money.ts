/** Naira from kobo, e.g. 150000 → ₦1,500. Safe in client components. */
export function formatMoney(amountMinor: number, currency: string) {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(amountMinor / 100);
}
