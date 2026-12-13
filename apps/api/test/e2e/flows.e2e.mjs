/**
 * End-to-end checks against a running API: accounts, sessions, app sign-in
 * (PKCE), entitlements, admin Premium tools and account deletion, including
 * the ways each should fail.
 *
 *   E2E_API_URL=http://127.0.0.1:4000/api/v1 \
 *   E2E_ADMIN_EMAIL=… E2E_ADMIN_PASSWORD=… \
 *   [E2E_ADMIN_TOTP_SECRET=…]        # the owner's authenticator secret;
 *   [E2E_ADMIN_TOTP_FILE=…]          #   or a file to keep it in once set up
 *   [E2E_API_LOG=/path/to/api.log]   # reads email links from the log
 *   pnpm --filter @exam-prep/api test:e2e
 *
 * It creates throwaway accounts, so it refuses to run against anything but
 * a local API unless E2E_ALLOW_REMOTE=1. Paystack isn't called.
 */
import assert from 'node:assert/strict';
import { createHash, createHmac, randomBytes, randomUUID } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { after, before, describe, test } from 'node:test';

const api = (process.env.E2E_API_URL ?? 'http://127.0.0.1:4000/api/v1').replace(/\/$/, '');
const local = /^https?:\/\/(127\.0\.0\.1|localhost|\[::1\])(:\d+)?\//.test(`${api}/`);
if (!local && process.env.E2E_ALLOW_REMOTE !== '1')
  throw new Error(`Refusing to create test accounts on ${api}; set E2E_ALLOW_REMOTE=1`);
const adminEmail = process.env.E2E_ADMIN_EMAIL;
const adminPassword = process.env.E2E_ADMIN_PASSWORD;
const apiLog = process.env.E2E_API_LOG;
const totpFile = process.env.E2E_ADMIN_TOTP_FILE;
let adminTotpSecret =
  process.env.E2E_ADMIN_TOTP_SECRET ??
  (totpFile && existsSync(totpFile) ? readFileSync(totpFile, 'utf8').trim() : undefined);

/** RFC 6238 code for a base32 secret at a 30-second step. */
function totp(secret, step = Math.floor(Date.now() / 30_000)) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = 0;
  let value = 0;
  const bytes = [];
  for (const character of secret) {
    value = (value << 5) | alphabet.indexOf(character);
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const digest = createHmac('sha1', Buffer.from(bytes)).update(counter).digest();
  const offset = digest[digest.length - 1] & 15;
  return String((digest.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}

/** Each code works once; when this step's code was used, wait for the next. */
async function withFreshCode(attempt) {
  const first = await attempt(totp(adminTotpSecret));
  if (first.status !== 400 && first.status !== 401) return first;
  const wait = 30_000 - (Date.now() % 30_000) + 500;
  await new Promise((resolve) => setTimeout(resolve, wait));
  return attempt(totp(adminTotpSecret));
}

/**
 * Signs the test admin in, setting up two-factor the first time (the secret
 * is kept in E2E_ADMIN_TOTP_FILE for later runs).
 */
async function adminSignIn() {
  const signedIn = await call('auth/sign-in', { body: { email: adminEmail, password: adminPassword } });
  assert.equal(signedIn.status, 200, 'admin sign-in');
  if (signedIn.data.kind === 'session') {
    const setup = await call('auth/2fa/setup', { token: signedIn.data.accessToken, method: 'POST' });
    assert.equal(setup.status, 200, 'two-factor set-up');
    adminTotpSecret = setup.data.secret;
    if (totpFile) writeFileSync(totpFile, adminTotpSecret, { mode: 0o600 });
    const enabled = await call('auth/2fa/enable', {
      token: signedIn.data.accessToken,
      body: { code: totp(adminTotpSecret) },
    });
    assert.equal(enabled.status, 200, 'two-factor enabled');
    return enabled.data.session;
  }
  assert.equal(signedIn.data.kind, 'two-factor');
  assert.ok(adminTotpSecret, 'set E2E_ADMIN_TOTP_SECRET or E2E_ADMIN_TOTP_FILE');
  const verified = await withFreshCode((code) =>
    call('auth/2fa/verify', { body: { challenge: signedIn.data.challenge, code } }),
  );
  assert.equal(verified.status, 200, 'two-factor code accepted');
  return verified.data;
}

async function call(path, { body, token, method } = {}) {
  const response = await fetch(`${api}/${path}`, {
    method: method ?? (body ? 'POST' : 'GET'),
    headers: {
      ...(body && { 'Content-Type': 'application/json' }),
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const payload = await response.json().catch(() => null);
  return { status: response.status, data: payload?.data, error: payload?.error };
}

const base64url = (buffer) => buffer.toString('base64url');
const pkce = () => {
  const verifier = base64url(randomBytes(32));
  return { verifier, challenge: base64url(createHash('sha256').update(verifier).digest()) };
};
const redirectUri = 'examnoble://auth';
const clientId = 'exam-noble-mobile';
const deviceSecret = base64url(randomBytes(32));

/** The newest link of a kind the API logged (no email provider locally). */
function lastLogLink(path, email) {
  if (!apiLog) return null;
  const log = readFileSync(apiLog, 'utf8');
  const start = log.lastIndexOf(`Email to ${email}`);
  if (start < 0) return null;
  const match = new RegExp(`${path}\\?token=([\\w%-]+)`).exec(log.slice(start));
  return match ? decodeURIComponent(match[1]) : null;
}

const run = randomUUID().slice(0, 8);
const student = {
  name: 'E2E Student',
  email: `e2e-${run}@example.test`,
  password: `e2e-pass-${run}-x`,
  exam: 'senior-waec',
};
let session;
let admin;

before(async () => {
  const health = await fetch(`${api}/payments/plans`).catch(() => null);
  assert.ok(health?.ok, `API not reachable at ${api}`);
});

describe('registration and sign-in', () => {
  test('rejects bad input', async () => {
    const weak = await call('auth/register', { body: { ...student, password: 'short' } });
    assert.equal(weak.status, 400);
    const exam = await call('auth/register', { body: { ...student, exam: 'unknown-exam' } });
    assert.equal(exam.status, 400);
    const extra = await call('auth/register', { body: { ...student, role: 'ADMIN' } });
    assert.equal(extra.status, 400, 'unknown fields such as role are refused');
  });

  test('creates the account with a session', async () => {
    const created = await call('auth/register', { body: student });
    assert.equal(created.status, 201);
    session = created.data;
    assert.equal(session.user.role, 'STUDENT');
    assert.equal(session.accessTokenExpiresIn, 900);
    assert.match(session.refreshToken, /^[0-9a-f-]{36}\.[\w-]{43}$/);
  });

  test('refuses a second account with the same email', async () => {
    const again = await call('auth/register', { body: { ...student, email: student.email.toUpperCase() } });
    assert.equal(again.status, 409);
  });

  test('the account has the exam it registered with, fixed', async () => {
    const me = await call('auth/me', { token: session.accessToken });
    assert.equal(me.status, 200);
    assert.equal(me.data.exam, 'senior-waec');
    assert.equal(me.data.emailVerified, false);
    const change = await call('users/me/exam', { token: session.accessToken, body: { exam: 'junior-waec' } });
    assert.equal(change.status, 409);
  });

  test('wrong and unknown sign-ins get the same answer', async () => {
    const wrong = await call('auth/sign-in', { body: { email: student.email, password: 'not-the-password' } });
    const unknown = await call('auth/sign-in', { body: { email: `nobody-${run}@example.test`, password: 'whatever-123' } });
    assert.equal(wrong.status, 401);
    assert.equal(unknown.status, 401);
    assert.equal(wrong.error.message, unknown.error.message);
  });

  test('requests without a valid token are refused', async () => {
    assert.equal((await call('auth/me')).status, 401);
    assert.equal((await call('auth/me', { token: 'not.a.jwt' })).status, 401);
    const forged = `${session.accessToken.slice(0, -4)}AAAA`;
    assert.equal((await call('auth/me', { token: forged })).status, 401);
  });

  test('email confirmation link works once', { skip: !apiLog && 'set E2E_API_LOG' }, async () => {
    const token = lastLogLink('verify-email', student.email);
    assert.ok(token, 'verification email in the log');
    assert.equal((await call('auth/verify-email', { body: { token } })).status, 200);
    assert.equal((await call('auth/verify-email', { body: { token } })).status, 400);
    const me = await call('auth/me', { token: session.accessToken });
    assert.equal(me.data.emailVerified, true);
  });
});

describe('sessions', () => {
  test('refresh tokens rotate, and a replay ends that sign-in', async () => {
    const signedIn = await call('auth/sign-in', { body: { email: student.email, password: student.password } });
    assert.equal(signedIn.status, 200);
    const first = signedIn.data.refreshToken;
    const second = await call('auth/refresh', { body: { refreshToken: first } });
    assert.equal(second.status, 200);
    assert.notEqual(second.data.refreshToken, first);
    const replay = await call('auth/refresh', { body: { refreshToken: first } });
    assert.equal(replay.status, 401);
    // The replay revoked the whole family, including the newest token.
    const after = await call('auth/refresh', { body: { refreshToken: second.data.refreshToken } });
    assert.equal(after.status, 401);
  });

  test('sign-out ends the refresh token', async () => {
    const signedIn = await call('auth/sign-in', { body: { email: student.email, password: student.password } });
    assert.equal((await call('auth/sign-out', { body: { refreshToken: signedIn.data.refreshToken } })).status, 200);
    assert.equal((await call('auth/refresh', { body: { refreshToken: signedIn.data.refreshToken } })).status, 401);
  });

  test('malformed refresh tokens are refused', async () => {
    assert.equal((await call('auth/refresh', { body: { refreshToken: 'garbage' } })).status, 401);
    assert.equal((await call('auth/refresh', { body: { refreshToken: `${randomUUID()}.${base64url(randomBytes(32))}` } })).status, 401);
  });
});

describe('app sign-in (authorisation code + PKCE)', () => {
  const authorize = (overrides = {}) => {
    const { challenge } = overrides.pair ?? pkce();
    return call('auth/authorize', {
      token: overrides.token ?? session.accessToken,
      body: { clientId, redirectUri, codeChallenge: challenge, codeChallengeMethod: 'S256', ...overrides.body },
    });
  };

  const exchangeFor = async (webToken, secret) => {
    const pair = pkce();
    const issued = await authorize({ pair, token: webToken });
    assert.equal(issued.status, 200);
    return call('auth/token', {
      body: { grantType: 'authorization_code', clientId, redirectUri, code: issued.data.code, codeVerifier: pair.verifier, deviceSecret: secret },
    });
  };

  test('only the app and its own return addresses get codes', async () => {
    assert.equal((await authorize({ body: { redirectUri: 'https://evil.example/cb' } })).status, 400);
    assert.equal((await authorize({ body: { clientId: 'someone-else' } })).status, 400);
    assert.equal((await authorize({ body: { codeChallengeMethod: 'plain' } })).status, 400);
    const anonymous = await call('auth/authorize', { body: { clientId, redirectUri, codeChallenge: pkce().challenge, codeChallengeMethod: 'S256' } });
    assert.equal(anonymous.status, 401);
  });

  test('a code needs the right verifier and works once', async () => {
    const pair = pkce();
    const issued = await authorize({ pair });
    assert.equal(issued.status, 200);
    const exchange = (overrides = {}) =>
      call('auth/token', {
        body: { grantType: 'authorization_code', clientId, redirectUri, code: issued.data.code, codeVerifier: pair.verifier, deviceSecret, ...overrides },
      });
    assert.equal((await exchange({ codeVerifier: pkce().verifier })).status, 400, 'wrong verifier');
    // One attempt per code, right or wrong, so a stolen code can't be retried.
    const afterGuess = await exchange();
    assert.equal(afterGuess.status, 400, 'code is spent after a wrong verifier');

    const second = pkce();
    const fresh = await authorize({ pair: second });
    const good = await call('auth/token', {
      body: { grantType: 'authorization_code', clientId, redirectUri, code: fresh.data.code, codeVerifier: second.verifier, deviceSecret },
    });
    assert.equal(good.status, 200);
    assert.equal(good.data.user.id, session.user.id);
    const reuse = await call('auth/token', {
      body: { grantType: 'authorization_code', clientId, redirectUri, code: fresh.data.code, codeVerifier: second.verifier, deviceSecret },
    });
    assert.equal(reuse.status, 400);
  });

  test('the return address must match the one the code was issued for', async () => {
    const pair = pkce();
    const issued = await authorize({ pair });
    const other = await call('auth/token', {
      body: { grantType: 'authorization_code', clientId, redirectUri: 'exam-prep://auth', code: issued.data.code, codeVerifier: pair.verifier, deviceSecret },
    });
    assert.equal(other.status, 400);
  });

  test('one installation is bound to one account across sign-ins and refreshes', async () => {
    const direct = await call('auth/sign-in', { body: { email: student.email, password: student.password, client: 'mobile' } });
    assert.equal(direct.status, 400);
    const anotherDevice = base64url(randomBytes(32));
    const first = await exchangeFor(session.accessToken, deviceSecret);
    assert.equal(first.status, 200);
    assert.equal((await exchangeFor(session.accessToken, anotherDevice)).status, 409);
    assert.equal((await exchangeFor(session.accessToken, undefined)).status, 400);
    const { refreshToken } = first.data;
    assert.equal((await call('auth/refresh', { body: { refreshToken } })).status, 401);
    assert.equal((await call('auth/refresh', { body: { refreshToken, deviceSecret: anotherDevice } })).status, 401);
    assert.equal((await call('auth/refresh', { body: { refreshToken, deviceSecret } })).status, 200);

    const other = await call('auth/register', { body: { ...student, email: `other-${run}@example.test`, exam: 'jamb' } });
    assert.equal(other.status, 201);
    assert.equal((await exchangeFor(other.data.accessToken, deviceSecret)).status, 409);
    const exam = await call('users/me/exam', { token: other.data.accessToken });
    assert.equal(exam.data.exam, 'jamb');
    await call('auth/me/delete', { token: other.data.accessToken, body: { password: student.password } });
  });

  test('a support reset ends the previous app sessions and allows a replacement phone', {
    skip: !process.env.DEV_AUTH_TOKEN && 'set DEV_AUTH_TOKEN for the local API',
  }, async () => {
    const first = await exchangeFor(session.accessToken, deviceSecret);
    const path = `admin/students/${session.user.id}/reset-mobile-device`;
    const body = { reason: 'Verified replacement phone request' };
    assert.equal((await call(path, { token: session.accessToken, body })).status, 403);
    const operator = await call('auth/dev-session', {
      body: { token: process.env.DEV_AUTH_TOKEN, role: 'ADMIN' },
    });
    assert.equal(operator.status, 200);
    assert.equal((await call(path, { token: operator.data.accessToken, body })).status, 200);
    assert.equal((await call('auth/me', { token: first.data.accessToken })).status, 401);
    assert.equal((await call('auth/refresh', { body: { refreshToken: first.data.refreshToken, deviceSecret } })).status, 401);
    assert.equal((await call('auth/me', { token: session.accessToken })).status, 200);
    const replacement = base64url(randomBytes(32));
    assert.equal((await exchangeFor(session.accessToken, replacement)).status, 200);
    assert.equal((await exchangeFor(session.accessToken, deviceSecret)).status, 409);
    const record = await call(`admin/students/${session.user.id}`, { token: operator.data.accessToken });
    assert.ok(record.data.audit.some((entry) => entry.action === 'student.mobile-device.reset' && entry.metadata.reason === body.reason));
  });
});

describe('password reset', () => {
  test('unknown and known emails get the same answer', async () => {
    const known = await call('auth/password/forgot', { body: { email: student.email } });
    const unknown = await call('auth/password/forgot', { body: { email: `nobody-${run}@example.test` } });
    assert.equal(known.status, 200);
    assert.equal(unknown.status, 200);
    assert.deepEqual(known.data, unknown.data);
  });

  test('a made-up reset token is refused', async () => {
    const bad = await call('auth/password/reset', { body: { token: base64url(randomBytes(32)), password: 'new-password-123' } });
    assert.equal(bad.status, 400);
  });

  test('a reset signs out every device', { skip: !apiLog && 'set E2E_API_LOG' }, async () => {
    const token = lastLogLink('reset-password', student.email);
    assert.ok(token, 'reset email in the log');
    const before = await call('auth/sign-in', { body: { email: student.email, password: student.password } });
    student.password = `${student.password}-new`;
    assert.equal((await call('auth/password/reset', { body: { token, password: student.password } })).status, 200);
    assert.equal((await call('auth/password/reset', { body: { token, password: 'another-pass-123' } })).status, 400, 'link works once');
    assert.equal((await call('auth/refresh', { body: { refreshToken: before.data.refreshToken } })).status, 401);
    const again = await call('auth/sign-in', { body: { email: student.email, password: student.password } });
    assert.equal(again.status, 200);
    session = again.data;
  });
});

describe('entitlements and admin tools', { skip: !(adminEmail && adminPassword) && 'set E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD' }, () => {
  before(async () => {
    admin = (await adminSignIn()).accessToken;
  });

  test('a new account is on the free plan with no features', async () => {
    const status = await call('subscriptions/me', { token: session.accessToken });
    assert.equal(status.status, 200);
    assert.equal(status.data.premium, false);
    assert.deepEqual(status.data.features, []);
    assert.match(status.data.studentCode, /^[A-Z0-9]{4}-[A-Z0-9]{4}$/);
  });

  test('students and visitors cannot use admin routes', async () => {
    assert.equal((await call('admin/plans', { token: session.accessToken })).status, 403);
    assert.equal((await call('admin/plans')).status, 401);
    const grant = await call(`admin/students/${session.user.id}/grant`, { token: session.accessToken, body: { days: 30, note: 'self-grant' } });
    assert.equal(grant.status, 403);
  });

  test('a grant unlocks Premium, stacks, and is logged', async () => {
    assert.equal((await call(`admin/students/${session.user.id}/grant`, { token: admin, body: { days: 0, note: '' } })).status, 400);
    const one = await call(`admin/students/${session.user.id}/grant`, { token: admin, body: { days: 10, note: 'E2E first' } });
    const two = await call(`admin/students/${session.user.id}/grant`, { token: admin, body: { days: 5, note: 'E2E second' } });
    assert.equal(one.status, 200);
    const gap = Date.parse(two.data.expiresAt) - Date.parse(one.data.expiresAt);
    assert.ok(Math.abs(gap - 5 * 86_400_000) < 5_000, 'second grant starts when the first ends');
    const status = await call('subscriptions/me', { token: session.accessToken });
    assert.equal(status.data.premium, true);
    assert.equal(status.data.source, 'grant');
    assert.ok(status.data.features.includes('mock-exams'));
    const detail = await call(`admin/students/${session.user.id}`, { token: admin });
    assert.equal(detail.data.audit.filter((entry) => entry.action === 'premium.grant').length, 2);
  });

  test('revoking needs a reason and works once', async () => {
    const detail = await call(`admin/students/${session.user.id}`, { token: admin });
    const target = detail.data.subscriptions.find((item) => item.note === 'E2E second');
    assert.equal((await call(`admin/subscriptions/${target.id}/revoke`, { token: admin, body: { reason: '' } })).status, 400);
    assert.equal((await call(`admin/subscriptions/${target.id}/revoke`, { token: admin, body: { reason: 'E2E check' } })).status, 200);
    assert.equal((await call(`admin/subscriptions/${target.id}/revoke`, { token: admin, body: { reason: 'E2E check' } })).status, 400);
  });

  test('a hidden plan is not for sale', async () => {
    const plans = await call('admin/plans', { token: admin });
    const plan = plans.data.find((item) => item.active);
    const { id, currency, ...fields } = plan;
    const hide = await call(`admin/plans/${id}`, { token: admin, method: 'PATCH', body: { ...fields, active: false } });
    try {
      assert.equal(hide.status, 200);
      const forSale = await call('payments/plans');
      assert.ok(!forSale.data.some((item) => item.id === id));
      const checkout = await call('payments/checkout/account', { token: session.accessToken, body: { planId: id } });
      assert.equal(checkout.status, 400);
    } finally {
      await call(`admin/plans/${id}`, { token: admin, method: 'PATCH', body: { ...fields, active: true } });
    }
    assert.ok((await call('payments/plans')).data.some((item) => item.id === id), 'plan restored');
  });

  test('prices are validated', async () => {
    const plans = await call('admin/plans', { token: admin });
    const { id, currency, ...fields } = plans.data[0];
    const cheap = await call(`admin/plans/${id}`, { token: admin, method: 'PATCH', body: { ...fields, amountMinor: 50 } });
    assert.equal(cheap.status, 400);
    const reserved = await call('admin/plans', { token: admin, body: { ...fields, id: 'complimentary' } });
    assert.equal(reserved.status, 400);
  });

  test('unknown students and plans are reported, not crashed on', async () => {
    assert.equal((await call(`admin/students/${randomUUID()}`, { token: admin })).status, 404);
    assert.equal((await call('admin/students/not-a-uuid', { token: admin })).status, 400);
    const checkout = await call('payments/checkout/account', { token: session.accessToken, body: { planId: 'no-such-plan' } });
    assert.equal(checkout.status, 400);
  });
});

describe('account deletion', () => {
  test('needs the password, then removes the account everywhere', async () => {
    const signedIn = await call('auth/sign-in', { body: { email: student.email, password: student.password } });
    const token = signedIn.data.accessToken;
    assert.equal((await call('auth/me/delete', { token, body: { password: 'wrong-password' } })).status, 401);
    assert.equal((await call('auth/me/delete', { token, body: { password: student.password } })).status, 200);
    assert.equal((await call('auth/sign-in', { body: { email: student.email, password: student.password } })).status, 401);
    assert.equal((await call('auth/refresh', { body: { refreshToken: signedIn.data.refreshToken } })).status, 401);
    // The email is free again.
    const reused = await call('auth/register', { body: { ...student, email: student.email } });
    assert.equal(reused.status, 201);
    await call('auth/me/delete', { token: reused.data.accessToken, body: { password: student.password } });
  });
});

after(() => {
  // Accounts created here are deleted by the last test; grants stay in the
  // audit log against the deleted account, as they would in production.
});

describe('administrators: owner, two-factor and invitations', { skip: !(adminEmail && adminPassword) && 'set E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD' }, () => {
  let owner;
  const invited = {
    name: 'E2E Admin',
    email: `e2e-admin-${run}@example.test`,
    password: `e2e-admin-${run}-pass`,
  };
  let invitedId;
  let invitedSecret;
  let backupCodes;

  before(async () => {
    owner = await adminSignIn();
  });

  test('first-admin set-up is closed once an admin exists', async () => {
    const status = await call('auth/admin-setup');
    assert.equal(status.data.open, false);
    const attempt = await call('auth/admin-setup', {
      body: { name: 'Intruder', email: `intruder-${run}@example.test`, password: 'intruder-pass-1' },
    });
    assert.equal(attempt.status, 403);
  });

  test('an admin session without two-factor can’t use admin routes', async () => {
    // The owner's two-factor session works...
    assert.equal(owner.user.twoFactor, true);
    assert.equal((await call('admin/team', { token: owner.accessToken })).status, 200);
    // ...and students are refused (the earlier student may be deleted by now,
    // so use a fresh one).
    const other = await call('auth/register', { body: { name: 'E2E Plain', email: `e2e-plain-${run}@example.test`, password: `e2e-plain-${run}-x`, exam: 'senior-waec' } });
    assert.equal((await call('admin/team', { token: other.data.accessToken })).status, 403);
    assert.equal((await call('auth/2fa/setup', { token: other.data.accessToken, method: 'POST' })).status, 403);
  });

  test('only the owner invites; a student email can’t be invited', async () => {
    const existing = { name: 'E2E Other', email: `e2e-other-${run}@example.test`, password: `e2e-other-${run}-x`, exam: 'junior-waec' };
    assert.equal((await call('auth/register', { body: existing })).status, 201);
    const taken = await call('admin/team/invites', { token: owner.accessToken, body: { email: existing.email } });
    assert.equal(taken.status, 409);
    const created = await call('admin/team/invites', { token: owner.accessToken, body: { email: invited.email } });
    assert.equal(created.status, 201);
    assert.match(created.data.link, /\/admin\/invite\?token=/);
    invited.token = decodeURIComponent(new URL(created.data.link).searchParams.get('token'));
    const details = await call('auth/admin-invites/lookup', { body: { token: invited.token } });
    assert.equal(details.status, 200);
    assert.equal(details.data.email, invited.email);
  });

  test('a new invitation replaces the old link, and a link works once', async () => {
    const again = await call('admin/team/invites', { token: owner.accessToken, body: { email: invited.email } });
    const oldToken = invited.token;
    invited.token = decodeURIComponent(new URL(again.data.link).searchParams.get('token'));
    assert.equal((await call('auth/admin-invites/lookup', { body: { token: oldToken } })).status, 404);
    const accepted = await call('auth/admin-invites/accept', {
      body: { token: invited.token, name: invited.name, password: invited.password },
    });
    assert.equal(accepted.status, 200);
    assert.equal(accepted.data.kind, 'session');
    assert.equal(accepted.data.user.role, 'ADMIN');
    assert.equal(accepted.data.user.twoFactor, false);
    invitedId = accepted.data.user.id;
    invited.session = accepted.data;
    const reused = await call('auth/admin-invites/accept', {
      body: { token: invited.token, name: 'Second', password: 'another-pass-1' },
    });
    assert.equal(reused.status, 404);
  });

  test('the new admin must set up two-factor before using the admin', async () => {
    const token = invited.session.accessToken;
    assert.equal((await call('admin/plans', { token })).status, 403);
    const me = await call('auth/me', { token });
    assert.equal(me.data.twoFactorEnabled, false);
    assert.equal(me.data.isOwner, false);
    const setup = await call('auth/2fa/setup', { token, method: 'POST' });
    invitedSecret = setup.data.secret;
    assert.match(setup.data.uri, /^otpauth:\/\/totp\//);
    assert.equal((await call('auth/2fa/enable', { token, body: { code: '000000' } })).status, 400);
    const enabled = await call('auth/2fa/enable', { token, body: { code: totp(invitedSecret) } });
    assert.equal(enabled.status, 200);
    assert.equal(enabled.data.backupCodes.length, 10);
    backupCodes = enabled.data.backupCodes;
    assert.equal(enabled.data.session.user.twoFactor, true);
    assert.equal((await call('admin/plans', { token: enabled.data.session.accessToken })).status, 200);
    // The session from before two-factor was ended.
    assert.equal((await call('auth/refresh', { body: { refreshToken: invited.session.refreshToken } })).status, 401);
  });

  test('sign-in asks for the code; a used code and wrong codes are refused', async () => {
    const signIn = () => call('auth/sign-in', { body: { email: invited.email, password: invited.password } });
    const first = await signIn();
    assert.equal(first.data.kind, 'two-factor');
    assert.equal(first.data.accessToken, undefined, 'no session before the code');
    // The code used to turn two-factor on can't be used again.
    const replay = await call('auth/2fa/verify', { body: { challenge: first.data.challenge, code: totp(invitedSecret) } });
    assert.equal(replay.status, 401);
    const wrong = await call('auth/2fa/verify', { body: { challenge: first.data.challenge, code: '123456' } });
    assert.equal(wrong.status, 401);
    // A backup code works once.
    const backup = await call('auth/2fa/verify', { body: { challenge: first.data.challenge, code: backupCodes[0] } });
    assert.equal(backup.status, 200);
    assert.equal(backup.data.user.twoFactor, true);
    // A challenge works once.
    assert.equal((await call('auth/2fa/verify', { body: { challenge: first.data.challenge, code: backupCodes[1] } })).status, 401);
    const second = await signIn();
    const reusedBackup = await call('auth/2fa/verify', { body: { challenge: second.data.challenge, code: backupCodes[0] } });
    assert.equal(reusedBackup.status, 401);
    // Refreshing keeps the two-factor mark.
    const refreshed = await call('auth/refresh', { body: { refreshToken: backup.data.refreshToken } });
    assert.equal(refreshed.data.user.twoFactor, true);
    invited.session = refreshed.data;
  });

  test('other admins can’t manage admins', async () => {
    const token = invited.session.accessToken;
    assert.equal((await call('admin/team', { token })).status, 200);
    assert.equal((await call('admin/team/invites', { token, body: { email: `x-${run}@example.test` } })).status, 403);
    assert.equal((await call(`admin/team/${owner.user.id}/remove`, { token, method: 'POST' })).status, 403);
  });

  test('the owner can reset an admin’s two-factor, then remove them', async () => {
    const reset = await call(`admin/team/${invitedId}/reset-2fa`, { token: owner.accessToken, method: 'POST' });
    assert.equal(reset.status, 200);
    assert.equal((await call('auth/refresh', { body: { refreshToken: invited.session.refreshToken } })).status, 401);
    const signIn = await call('auth/sign-in', { body: { email: invited.email, password: invited.password } });
    assert.equal(signIn.data.kind, 'session', 'set up again after a reset');
    assert.equal(signIn.data.user.twoFactor, false);
    assert.equal((await call(`admin/team/${owner.user.id}/remove`, { token: owner.accessToken, method: 'POST' })).status, 400, 'not yourself');
    const removed = await call(`admin/team/${invitedId}/remove`, { token: owner.accessToken, method: 'POST' });
    assert.equal(removed.status, 200);
    assert.equal((await call('auth/sign-in', { body: { email: invited.email, password: invited.password } })).status, 401);
    const team = await call('admin/team', { token: owner.accessToken });
    assert.ok(!team.data.admins.some((admin) => admin.id === invitedId));
  });

  test('Google sign-in is off until configured, and its inputs are checked', async () => {
    const providers = await call('auth/providers');
    assert.equal(providers.status, 200);
    if (providers.data.google) return;
    const attempt = await call('auth/google', {
      body: { code: 'x'.repeat(20), codeVerifier: 'v'.repeat(43), nonce: 'n'.repeat(20), redirectUri: 'https://evil.example/cb' },
    });
    assert.equal(attempt.status, 404);
    const ticket = await call('auth/google/register', { body: { ticket: 'not-a-ticket-at-all-x', name: 'X Y', exam: 'senior-waec' } });
    assert.equal(ticket.status, 400);
  });
});
