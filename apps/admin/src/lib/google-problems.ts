/** Messages for `?google=` after a Google sign-in that didn't finish. */
export const googleProblems: Record<string, string> = {
  cancelled: 'Google sign-in was cancelled.',
  expired: 'Google sign-in took too long. Try again.',
  failed: 'Google sign-in didn’t finish. Try again.',
  unverified: 'Google hasn’t verified that account’s email. Use another account or your email and password.',
  unavailable: 'Google sign-in isn’t available right now. Use your email and password.',
};
