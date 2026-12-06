/**
 * End-to-end checks against a running API: accounts, sessions, app sign-in
 * (PKCE), entitlements, admin Premium tools and account deletion, including
 * the ways each should fail.
 *
 *   E2E_API_URL=http://127.0.0.1:4000/api/v1 \
 *   E2E_ADMIN_EMAIL=… E2E_ADMIN_PASSWORD=… \
 *   [E2E_API_LOG=/path/to/api.log]   # reads email links from the log
 *   pnpm --filter @exam-prep/api test:e2e
 *
 * It creates throwaway accounts, so it refuses to run against anything but
 * a local API unless E2E_ALLOW_REMOTE=1. Paystack isn't called.
 */
import assert from 'node:assert/strict';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { after, before, describe, test } from 'node:test';

const api = (process.env.E2E_API_URL ?? 'http://127.0.0.1:4000/api/v1').replace(/\/$/, '');
const local = /^https?:\/\/(127\.0\.0\.1|localhost|\[::1\])(:\d+)?\//.test(`${api}/`);
if (!local && process.env.E2E_ALLOW_REMOTE !== '1')
  throw new Error(`Refusing to create test accounts on ${api}; set E2E_ALLOW_REMOTE=1`);
const adminEmail = process.env.E2E_ADMIN_EMAIL;
const adminPassword = process.env.E2E_ADMIN_PASSWORD;
const apiLog = process.env.E2E_API_LOG;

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
    const exam = await call('auth/register', { body: { ...student, exam: 'jamb' } });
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
    const signedIn = await call('auth/sign-in', { body: { email: student.email, password: student.password, client: 'mobile' } });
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
      token: session.accessToken,
      body: { clientId, redirectUri, codeChallenge: challenge, codeChallengeMethod: 'S256', ...overrides.body },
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
        body: { grantType: 'authorization_code', clientId, redirectUri, code: issued.data.code, codeVerifier: pair.verifier, ...overrides },
      });
    assert.equal((await exchange({ codeVerifier: pkce().verifier })).status, 400, 'wrong verifier');
    // One attempt per code, right or wrong, so a stolen code can't be retried.
    const afterGuess = await exchange();
    assert.equal(afterGuess.status, 400, 'code is spent after a wrong verifier');

    const second = pkce();
    const fresh = await authorize({ pair: second });
    const good = await call('auth/token', {
      body: { grantType: 'authorization_code', clientId, redirectUri, code: fresh.data.code, codeVerifier: second.verifier },
    });
    assert.equal(good.status, 200);
    assert.equal(good.data.user.id, session.user.id);
    const reuse = await call('auth/token', {
      body: { grantType: 'authorization_code', clientId, redirectUri, code: fresh.data.code, codeVerifier: second.verifier },
    });
    assert.equal(reuse.status, 400);
  });

  test('the return address must match the one the code was issued for', async () => {
    const pair = pkce();
    const issued = await authorize({ pair });
    const other = await call('auth/token', {
      body: { grantType: 'authorization_code', clientId, redirectUri: 'exam-prep://auth', code: issued.data.code, codeVerifier: pair.verifier },
    });
    assert.equal(other.status, 400);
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
    const signedIn = await call('auth/sign-in', { body: { email: adminEmail, password: adminPassword } });
    assert.equal(signedIn.status, 200, 'admin sign-in');
    admin = signedIn.data.accessToken;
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
    const signedIn = await call('auth/sign-in', { body: { email: student.email, password: student.password, client: 'mobile' } });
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
