/**
 * Development sign-in runs locally, and on a hosted client demo that sets
 * DEMO_DEPLOYMENT=true (hosts such as Vercel always run with
 * NODE_ENV=production). It is never available on a production installation.
 */
export function developmentSignInAvailable() {
  if (process.env.APP_ENV !== 'development') return false;
  return (
    process.env.NODE_ENV !== 'production' ||
    process.env.DEMO_DEPLOYMENT === 'true'
  );
}

/**
 * Open sign-in lets anyone who can reach the admin sign in as an
 * administrator with one click. The admin server sends DEV_AUTH_TOKEN to the
 * API itself, so the token never reaches the browser. It needs
 * ADMIN_OPEN_SIGN_IN=true and only works where development sign-in does.
 */
export function openSignInEnabled() {
  return (
    developmentSignInAvailable() &&
    process.env.ADMIN_OPEN_SIGN_IN === 'true' &&
    Boolean(process.env.DEV_AUTH_TOKEN)
  );
}
