import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { migrateLocalDatabase } from '../src/data/local-schema.ts';
import { createDatabase } from './sqlite-fixture.mjs';

test('a simulated upgrade survives reopening and applies only to that local profile', async (t) => {
  const { loadSubscriptionPreview, simulateUpgrade } =
    await import('../src/data/subscription-preview.ts');
  const directory = mkdtempSync(
    join(tmpdir(), 'exam-prep-subscription-preview-'),
  );
  const filename = join(directory, 'preview.db');
  const db = createDatabase(t, filename);
  await migrateLocalDatabase(db);

  assert.equal(await loadSubscriptionPreview(db, 'student'), null);
  await simulateUpgrade(db, 'student', 'monthly');
  const reopened = createDatabase(t, filename);
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  await migrateLocalDatabase(reopened);
  assert.equal(await loadSubscriptionPreview(reopened, 'student'), 'monthly');
  assert.equal(await loadSubscriptionPreview(reopened, 'guest'), null);
  assert.equal(
    (await reopened.getFirstAsync('SELECT count(*) AS total FROM outbox'))
      .total,
    0,
  );
});

test('invalid choices preserve the current preview and reset affects one profile', async (t) => {
  const { loadSubscriptionPreview, resetSubscriptionPreview, simulateUpgrade } =
    await import('../src/data/subscription-preview.ts');
  const db = createDatabase(t);
  await migrateLocalDatabase(db);
  await simulateUpgrade(db, 'guest', 'weekly');
  await simulateUpgrade(db, 'student', 'exam-season');

  await assert.rejects(
    simulateUpgrade(db, 'guest', 'unknown-plan'),
    /Unknown preview plan/,
  );
  assert.equal(await loadSubscriptionPreview(db, 'guest'), 'weekly');
  assert.equal(await simulateUpgrade(db, 'guest', 'monthly'), 'monthly');
  assert.equal(await loadSubscriptionPreview(db, 'guest'), 'monthly');
  await resetSubscriptionPreview(db, 'guest');
  assert.equal(await loadSubscriptionPreview(db, 'guest'), null);
  assert.equal(await loadSubscriptionPreview(db, 'student'), 'exam-season');
});
