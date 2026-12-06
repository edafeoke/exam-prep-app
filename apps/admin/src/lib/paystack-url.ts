/** True only for Paystack's own https checkout pages. */
export function isPaystackUrl(value: string) {
  try {
    const url = new URL(value);
    return (
      url.protocol === 'https:' &&
      (url.hostname === 'paystack.com' || url.hostname.endsWith('.paystack.com'))
    );
  } catch {
    return false;
  }
}
