import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import {
  base64Url,
  isStoredSession,
  needsRefresh,
  readSignInReturn,
  refreshDelay,
  signInUrl,
  toBase64Url,
  toStoredSession,
} from '../src/data/web-auth.ts';

test('base64url matches Node for every length', () => {
  for (let length = 0; length < 40; length += 1) {
    const bytes = new Uint8Array(length).map(
      (_, index) => (index * 37 + 11) % 256,
    );
    assert.equal(base64Url(bytes), Buffer.from(bytes).toString('base64url'));
  }
});

test('a PKCE challenge built the app way matches RFC 7636', () => {
  const verifier = 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk';
  const digest = createHash('sha256').update(verifier).digest('base64');
  assert.equal(
    toBase64Url(digest),
    'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
  );
});

test('sign-in opens the authorisation page; create account goes via registration', () => {
  const options = {
    website: 'https://site.test/',
    challenge: 'c'.repeat(43),
    state: 's1',
  };
  const signIn = new URL(signInUrl({ ...options, mode: 'sign-in' }));
  assert.equal(signIn.pathname, '/oauth/authorize');
  assert.equal(signIn.searchParams.get('client_id'), 'exam-noble-mobile');
  assert.equal(signIn.searchParams.get('redirect_uri'), 'examnoble://auth');
  assert.equal(signIn.searchParams.get('code_challenge_method'), 'S256');
  assert.equal(signIn.searchParams.get('state'), 's1');

  const register = new URL(signInUrl({ ...options, mode: 'register' }));
  assert.equal(register.pathname, '/register');
  const next = new URL(register.searchParams.get('next'), 'https://site.test');
  assert.equal(next.pathname, '/oauth/authorize');
  assert.equal(next.searchParams.get('state'), 's1');
});

test('the return address must carry the state we sent', () => {
  assert.deepEqual(
    readSignInReturn('examnoble://auth?code=abc&state=s1', 's1'),
    {
      kind: 'code',
      code: 'abc',
    },
  );
  assert.equal(
    readSignInReturn('examnoble://auth?code=abc&state=other', 's1').kind,
    'error',
  );
  assert.equal(
    readSignInReturn('examnoble://auth?error=access_denied&state=s1', 's1')
      .kind,
    'cancelled',
  );
  assert.equal(
    readSignInReturn('examnoble://auth?state=s1', 's1').kind,
    'error',
  );
});

test('tokens refresh a minute before they expire', () => {
  const now = 1_000_000;
  const session = toStoredSession(
    {
      accessToken: 'a',
      accessTokenExpiresIn: 900,
      refreshToken: 'r',
      refreshTokenExpiresAt: new Date(now + 90 * 86_400_000).toISOString(),
      user: { id: 'u', role: 'STUDENT' },
    },
    now,
  );
  assert.equal(session.accessExpiresAt, now + 900_000);
  assert.equal(needsRefresh(session, now), false);
  assert.equal(needsRefresh(session, now + 841_000), true);
  assert.equal(refreshDelay(session, now), 840_000);
  assert.equal(refreshDelay(session, now + 2_000_000), 0);
});

test('sessions from older versions are not accepted', () => {
  assert.equal(
    isStoredSession({ accessToken: 'a', user: { id: 'u', role: 'STUDENT' } }),
    false,
  );
  assert.equal(isStoredSession(null), false);
  assert.equal(
    isStoredSession({
      accessToken: 'a',
      refreshToken: 'r',
      accessExpiresAt: 1,
      refreshExpiresAt: 2,
      user: { id: 'u' },
    }),
    true,
  );
});
