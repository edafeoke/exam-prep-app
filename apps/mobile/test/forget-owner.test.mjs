import assert from 'node:assert/strict';
import { test } from 'node:test';
import { forgetOwner } from '../src/data/forget-owner.ts';
import { createDatabase } from './sqlite-fixture.mjs';

test('deleting an account removes only that account’s rows on the phone', async (t) => {
  const db = createDatabase(t);
  await db.execAsync(`
    CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE outbox (id INTEGER PRIMARY KEY, user_id TEXT NOT NULL);
    CREATE TABLE practice_attempts (id INTEGER PRIMARY KEY, owner_id TEXT NOT NULL);
    CREATE TABLE exam_catalog (slug TEXT PRIMARY KEY);
    INSERT INTO settings VALUES ('selected-exam:gone-1', 'x'), ('selected-exam:guest', 'y');
    INSERT INTO outbox (user_id) VALUES ('gone-1'), ('other');
    INSERT INTO practice_attempts (owner_id) VALUES ('gone-1'), ('gone-1'), ('guest');
    INSERT INTO exam_catalog VALUES ('senior-waec');
  `);
  await forgetOwner(db, 'gone-1');
  assert.deepEqual(
    (await db.getAllAsync('SELECT key FROM settings')).map((r) => r.key),
    ['selected-exam:guest'],
  );
  assert.deepEqual(
    (await db.getAllAsync('SELECT user_id FROM outbox')).map((r) => r.user_id),
    ['other'],
  );
  assert.deepEqual(
    (await db.getAllAsync('SELECT owner_id FROM practice_attempts')).map(
      (r) => r.owner_id,
    ),
    ['guest'],
  );
  assert.equal((await db.getAllAsync('SELECT * FROM exam_catalog')).length, 1);
});
