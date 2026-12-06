const assert = require('node:assert/strict');
const { test } = require('node:test');

test('PKCE challenges match RFC 7636 and verifiers are checked', () => {
  const {
    pkceChallenge,
    isPkceVerifier,
  } = require('../dist/modules/accounts/tokens.js');
  // Example from RFC 7636, appendix B.
  assert.equal(
    pkceChallenge('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk'),
    'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
  );
  assert.equal(isPkceVerifier('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk'), true);
  assert.equal(isPkceVerifier('too-short'), false);
  assert.equal(isPkceVerifier(`${'a'.repeat(43)} `), false);
});

test('refresh tokens split into a row id and a secret, and nothing else', () => {
  const {
    newSecret,
    splitRefreshToken,
  } = require('../dist/modules/accounts/tokens.js');
  const id = '0b8c2b67-2f5c-4d7a-9b0e-8f1a2c3d4e5f';
  const secret = newSecret();
  assert.deepEqual(splitRefreshToken(`${id}.${secret}`), { id, secret });
  assert.equal(splitRefreshToken(`${id}.short`), null);
  assert.equal(splitRefreshToken(`not-a-uuid.${secret}`), null);
  assert.equal(splitRefreshToken(`${id}.${secret}.extra`), null);
});

test('stored secrets are hashes, compared in constant time', () => {
  const {
    hashSecret,
    newSecret,
    sameHash,
  } = require('../dist/modules/accounts/tokens.js');
  const secret = newSecret();
  assert.notEqual(hashSecret(secret), secret);
  assert.equal(sameHash(hashSecret(secret), hashSecret(secret)), true);
  assert.equal(sameHash(hashSecret(secret), hashSecret(newSecret())), false);
  assert.equal(sameHash(hashSecret(secret), 'ab'), false);
});

test('only the app’s own addresses can receive a sign-in code', () => {
  const { appRedirectUris } = require('../dist/modules/accounts/tokens.js');
  assert.deepEqual(appRedirectUris, ['examnoble://auth', 'exam-prep://auth']);
});

test('account emails escape names and carry the link in text and HTML', () => {
  const { verificationEmail } = require('../dist/modules/accounts/emails.js');
  const email = verificationEmail(
    'ada@example.test',
    '<b>Ada</b>',
    'https://example.test/verify-email?token=abc',
  );
  assert.doesNotMatch(email.html, /<b>Ada<\/b>/);
  assert.match(email.html, /&lt;b&gt;Ada/);
  assert.match(email.text, /https:\/\/example\.test\/verify-email\?token=abc/);
});
