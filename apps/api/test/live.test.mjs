import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';

const baseUrl =
  process.env.TEST_API_URL ??
  `http://127.0.0.1:${process.env.API_PORT ?? 4000}/api/v1`;

test('the live health endpoint reports readiness for PostgreSQL, Redis and storage', async () => {
  const response = await fetch(`${baseUrl}/health`);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    data: { status: 'ok', postgres: 'ok', redis: 'ok', storage: 'ok' },
  });
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
  assert.ok(response.headers.get('x-request-id'));
});

test('OpenAPI exposes prefixed routes', async () => {
  const response = await fetch(new URL('/api/docs-json', baseUrl));
  assert.equal(response.status, 200);
  const { paths } = await response.json();
  assert.ok(paths['/api/v1/health']);
  assert.equal(
    paths['/api/v1/auth/dev-session'].post.requestBody.content[
      'application/json'
    ].schema.properties.token.minLength,
    32,
  );
  assert.equal(
    paths['/api/v1/sync/events'].post.requestBody.content['application/json']
      .schema.properties.events.maxItems,
    50,
  );
});

test('the exam catalog exposes all supported categories including JAMB', async () => {
  const response = await fetch(`${baseUrl}/exams`);
  assert.equal(response.status, 200);
  const { data } = await response.json();
  assert.deepEqual(data.map(({ slug }) => slug).sort(), [
    'common-entrance',
    'jamb',
    'junior-waec',
    'senior-waec',
  ]);
  assert.equal(data.find(({ slug }) => slug === 'jamb').name, 'JAMB');
});

test('development sign-in rejects invalid payloads and credentials', async () => {
  const signIn = (token) =>
    fetch(`${baseUrl}/auth/dev-session`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ token, role: 'STUDENT' }),
    });
  const validation = await signIn('short');
  assert.equal(validation.status, 400);
  assert.equal((await validation.json()).error.code, 'VALIDATION_ERROR');
  assert.equal((await signIn(randomUUID())).status, 401);
});

test('a student can retry the same sync event, and an admin route rejects a student token', async () => {
  const login = await fetch(`${baseUrl}/auth/dev-session`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      token: process.env.DEV_AUTH_TOKEN,
      role: 'STUDENT',
    }),
  });
  assert.equal(login.status, 200);
  const { data } = await login.json();
  const headers = {
    authorization: `Bearer ${data.accessToken}`,
    'content-type': 'application/json',
  };
  const event = {
    id: randomUUID(),
    kind: 'exam-selected',
    payload: { exam: 'jamb' },
    occurredAt: new Date().toISOString(),
  };
  const send = () =>
    fetch(`${baseUrl}/sync/events`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ events: [event] }),
    });
  for (const response of [await send(), await send()]) {
    assert.equal(response.status, 200);
    assert.deepEqual((await response.json()).data.accepted, [event.id]);
  }

  assert.equal(
    (await fetch(`${baseUrl}/admin/overview`, { headers })).status,
    403,
  );
});
