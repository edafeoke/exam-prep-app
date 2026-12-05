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
