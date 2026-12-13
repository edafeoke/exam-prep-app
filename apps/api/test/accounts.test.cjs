const assert = require('node:assert/strict');
const { test } = require('node:test');

test('email and Google registration accept JAMB as an exam choice', () => {
  const {
    accountRegistrationSchema,
    googleRegistrationSchema,
  } = require('@exam-prep/validation');
  const student = { name: 'Ada Student', exam: 'jamb' };
  const emailRegistration = accountRegistrationSchema.safeParse({
    ...student,
    email: 'ada@example.test',
    password: 'long-test-password',
  });
  const googleRegistration = googleRegistrationSchema.safeParse({
    ...student,
    ticket: 'test-ticket-for-registration',
  });
  assert.equal(emailRegistration.success, true);
  assert.equal(googleRegistration.success, true);
});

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
  assert.equal(
    isPkceVerifier('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk'),
    true,
  );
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

test('authenticator codes match RFC 6238 and work once', () => {
  const {
    base32Encode,
    base32Decode,
    totpCode,
    matchTotp,
    newBackupCodes,
  } = require('../dist/modules/accounts/two-factor.js');
  // RFC 6238 appendix B, SHA-1 secret "12345678901234567890"; the RFC shows
  // 8 digits, of which the last 6 are the code.
  const secret = base32Encode(Buffer.from('12345678901234567890'));
  assert.equal(secret, 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ');
  assert.equal(base32Decode(secret).toString(), '12345678901234567890');
  assert.equal(totpCode(secret, Math.floor(59 / 30)), '287082');
  assert.equal(totpCode(secret, Math.floor(1111111109 / 30)), '081804');
  assert.equal(totpCode(secret, Math.floor(2000000000 / 30)), '279037');

  const now = 1111111109 * 1000;
  const step = Math.floor(1111111109 / 30);
  assert.equal(matchTotp(secret, '081804', null, now), step);
  // One step of clock drift either way is allowed, no more.
  assert.equal(
    matchTotp(secret, totpCode(secret, step - 1), null, now),
    step - 1,
  );
  assert.equal(matchTotp(secret, totpCode(secret, step + 2), null, now), null);
  // A code already used (its step recorded) is refused.
  assert.equal(matchTotp(secret, '081804', step, now), null);
  assert.equal(matchTotp(secret, 'abcdef', null, now), null);

  const codes = newBackupCodes();
  assert.equal(codes.length, 10);
  assert.equal(new Set(codes).size, 10);
  for (const code of codes) assert.match(code, /^[a-z0-9]{10}$/);
});

test('authenticator secrets are stored encrypted and tamper-evident', () => {
  process.env.JWT_SECRET ??= 'x'.repeat(40);
  const {
    sealSecret,
    openSecret,
  } = require('../dist/modules/accounts/two-factor.js');
  const sealed = sealSecret('GEZDGNBVGY3TQOJQ');
  assert.doesNotMatch(sealed, /GEZDGNBVGY3TQOJQ/);
  assert.notEqual(
    sealSecret('GEZDGNBVGY3TQOJQ'),
    sealed,
    'a fresh IV each time',
  );
  assert.equal(openSecret(sealed), 'GEZDGNBVGY3TQOJQ');
  const [version, iv, body, tag] = sealed.split('.');
  const flipped = `${body[0] === 'A' ? 'B' : 'A'}${body.slice(1)}`;
  assert.throws(() => openSecret([version, iv, flipped, tag].join('.')));
});

test('Google ID token claims are read without trusting malformed input', () => {
  const { readIdToken } = require('../dist/modules/accounts/google.js');
  const payload = Buffer.from(
    JSON.stringify({ sub: '1', email: 'a@b.c' }),
  ).toString('base64url');
  assert.deepEqual(readIdToken(`h.${payload}.s`), { sub: '1', email: 'a@b.c' });
  assert.equal(readIdToken('nonsense'), null);
  assert.equal(
    readIdToken(`h.${Buffer.from('not json').toString('base64url')}.s`),
    null,
  );
  assert.equal(readIdToken(42), null);
});
