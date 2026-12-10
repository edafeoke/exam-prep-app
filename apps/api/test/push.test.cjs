const assert = require('node:assert/strict');
const { test } = require('node:test');

test('Expo push counts delivered messages and reports dead tokens', async (t) => {
  const { sendExpoPush } = require('../dist/integrations/expo-push.js');
  const sent = [];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    const batch = JSON.parse(init.body);
    sent.push({ url, size: batch.length, auth: init.headers.Authorization });
    return new Response(
      JSON.stringify({
        data: batch.map((message) =>
          message.to.includes('gone')
            ? { status: 'error', details: { error: 'DeviceNotRegistered' } }
            : { status: 'ok', id: 'x' },
        ),
      }),
      { status: 200 },
    );
  });
  const messages = Array.from({ length: 150 }, (_, i) => ({
    to: i === 3 ? 'ExponentPushToken[gone-aaaaaaaa]' : `ExponentPushToken[ok-${i}-aaaaaaaa]`,
    title: 'Hello',
    body: 'Body',
  }));
  const quiet = { warn() {} };
  const outcome = await sendExpoPush(messages, 'secret-token', quiet);
  assert.deepEqual(sent.map((s) => s.size), [100, 50]);
  assert.equal(sent[0].auth, 'Bearer secret-token');
  assert.equal(outcome.sent, 149);
  assert.deepEqual(outcome.gone, ['ExponentPushToken[gone-aaaaaaaa]']);
});

test('Expo push being down never fails a send', async (t) => {
  const { sendExpoPush } = require('../dist/integrations/expo-push.js');
  t.mock.method(globalThis, 'fetch', async () => {
    throw new Error('offline');
  });
  const outcome = await sendExpoPush(
    [{ to: 'ExponentPushToken[aaaaaaaaaaaa]', title: 't', body: 'b' }],
    undefined,
    { warn() {} },
  );
  assert.deepEqual(outcome, { sent: 0, gone: [] });
});

test('an admin message is pushed to the recipients’ phones and dead ones removed', async () => {
  const { AnnouncementsService } = require('../dist/modules/admin/announcements.js');
  let removed;
  let pushedMessages;
  const database = {
    user: { findMany: async () => [{ id: 'u1', profile: null }, { id: 'u2', profile: null }] },
    notification: { createMany: async () => ({}) },
    auditLog: { create: async () => ({}) },
    $transaction: async (work) => Promise.all(work),
    pushDevice: {
      findMany: async ({ where }) => {
        assert.deepEqual(where.userId.in, ['u1', 'u2']);
        return [{ token: 'A' }, { token: 'B' }];
      },
      deleteMany: async ({ where }) => {
        removed = where.token.in;
      },
    },
  };
  const push = {
    send: async (messages) => {
      pushedMessages = messages;
      return { sent: 1, gone: ['B'] };
    },
  };
  const service = new AnnouncementsService(database, push);
  const result = await service.send(
    { title: 'Mock this Saturday', body: 'x'.repeat(300), audience: { kind: 'all' } },
    'admin',
  );
  assert.equal(result.recipients, 2);
  assert.equal(result.pushed, 1);
  assert.deepEqual(removed, ['B']);
  assert.equal(pushedMessages[0].title, 'Mock this Saturday');
  assert.equal(pushedMessages[0].body.length, 158);
  assert.deepEqual(pushedMessages[0].data, { url: '/notifications' });
});

test('push tokens must look like Expo tokens', () => {
  const { pushDeviceSchema } = require('@exam-prep/validation');
  assert.equal(pushDeviceSchema.safeParse({ token: 'ExponentPushToken[abcdefghijkl]', platform: 'ios' }).success, true);
  assert.equal(pushDeviceSchema.safeParse({ token: 'https://evil.example', platform: 'ios' }).success, false);
  assert.equal(pushDeviceSchema.safeParse({ token: 'ExponentPushToken[abcdefghijkl]', platform: 'web' }).success, false);
});
