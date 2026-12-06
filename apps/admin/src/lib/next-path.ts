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
