/** Only same-site paths, so a crafted link can't send people elsewhere. */
export function safeNext(value: unknown, fallback = '/account') {
  if (typeof value !== 'string') return fallback;
  if (
    !value.startsWith('/') ||
    value.startsWith('//') ||
    value.includes('\\') ||
    // Browsers drop tabs and newlines, so "/\t/evil.com" would become "//evil.com".
    [...value].some((char) => char.charCodeAt(0) < 0x20 || char.charCodeAt(0) === 0x7f)
  )
    return fallback;
  return value;
}

/** Sign-in pages opened from the app hand off to /oauth/authorize. */
export function isAppFlow(next: string | undefined) {
  return Boolean(next?.startsWith('/oauth/'));
}

export function registrationPlanId(plans: readonly { id: string }[], next?: string) {
  const [path, query] = (next ?? '').split('?');
  if (path !== '/pay') return '';
  const requested = new URLSearchParams(query).get('plan');
  return plans.find(({ id }) => id === requested)?.id ?? '';
}

export function afterRegistration(next: unknown, plan?: string) {
  const welcome = '/account?welcome=1';
  const destination = safeNext(next, welcome);
  if (isAppFlow(destination) || plan === undefined) return destination;
  if (/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(plan) && plan.length <= 40)
    return `/pay?${new URLSearchParams({ plan })}`;
  return destination.split('?')[0] === '/pay' ? welcome : destination;
}
