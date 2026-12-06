import { appSignInClient } from '@exam-prep/shared-types';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

/** A random, URL-safe secret for links, refresh tokens and codes. */
export function newSecret(bytes = 32) {
  return randomBytes(bytes).toString('base64url');
}

/** Tokens are stored as hashes, so a database leak can't be used to sign in. */
export function hashSecret(secret: string) {
  return createHash('sha256').update(secret).digest('hex');
}

/**
 * Refresh tokens are `<row id>.<secret>`: the id finds the row and the
 * secret proves possession. Returns null for anything malformed.
 */
export function splitRefreshToken(token: string) {
  const match =
    /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.([\w-]{43})$/.exec(
      token,
    );
  return match ? { id: match[1]!, secret: match[2]! } : null;
}

export function sameHash(a: string, b: string) {
  const left = Buffer.from(a, 'hex');
  const right = Buffer.from(b, 'hex');
  return left.length === right.length && timingSafeEqual(left, right);
}

/** PKCE (RFC 7636): the S256 challenge for a verifier. */
export function pkceChallenge(verifier: string) {
  return createHash('sha256').update(verifier).digest('base64url');
}

/** Verifiers are 43–128 characters from the unreserved URL set. */
export function isPkceVerifier(verifier: string) {
  return /^[A-Za-z0-9\-._~]{43,128}$/.test(verifier);
}

/** Only these addresses can receive an app sign-in code. */
export const appClientId = appSignInClient.clientId;
export const appRedirectUris: readonly string[] = appSignInClient.redirectUris;
