export function apiBaseUrl(
  input: string | undefined,
  variable: string,
): string {
  if (!input) {
    throw new Error(
      `${variable} must be set to the API base URL ending in /api/v1.`,
    );
  }
  const url = new URL(input);
  if (
    !['http:', 'https:'].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    url.pathname.replace(/\/$/, '') !== '/api/v1'
  ) {
    throw new Error(`${variable} must be an HTTP(S) URL ending in /api/v1.`);
  }
  return url.toString().replace(/\/$/, '');
}
