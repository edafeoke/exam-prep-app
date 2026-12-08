import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  juniorWaecMathSets,
  juniorWaecMock,
} from '../src/data/junior-waec-math.ts';
import {
  commonEntranceMathSets,
  commonEntranceMock,
} from '../src/data/common-entrance-math.ts';
import { migrateLocalDatabase } from '../src/data/local-schema.ts';
import { getPracticeTopics } from '../src/data/practice-store.ts';
import { beginMockAttempt, getMockOverview } from '../src/data/mock-store.ts';
import { getDailyStudyPlan } from '../src/data/study-plan.ts';
import { createDatabase } from './sqlite-fixture.mjs';

test('Junior WAEC sets give the intended answers with feedback for every wrong option', () => {
  assert.deepEqual(
    juniorWaecMathSets.map((set) =>
      set.questions.map((question) => question.options[question.answerIndex]),
    ),
    [
      ['17/12', '5.6 × 10⁻⁴', '11', '25%', '2'],
      ['5', '2a + 4b', '13', '3(2x + 3)', '14'],
      ['65°', '84 cm²', '540°', '10 cm', '60 cm³'],
      ['6', '9', '6', '3/8', '1/3'],
    ],
  );
  for (const { exam, questions } of juniorWaecMathSets) {
    assert.equal(exam, 'junior-waec');
    for (const question of questions) {
      assert.ok(question.steps.length >= 2);
      assert.equal(new Set(question.options).size, question.options.length);
      for (const [index] of question.options.entries()) {
        if (index !== question.answerIndex) assert.ok(question.feedback[index]);
      }
    }
  }
  assert.deepEqual(
    juniorWaecMock.questions.map((q) => q.options[q.answerIndex]),
    ['1', '0.047', '10111', '5', '5x − 12', '8', '44 cm', '₦600', '10', '25'],
  );
  for (const question of juniorWaecMock.questions) {
    assert.equal(new Set(question.options).size, question.options.length);
    assert.ok(question.steps.length >= 2);
  }
});

test('a device on schema 9 gets the Junior WAEC and Common Entrance sets on upgrade', async (t) => {
  const db = createDatabase(t);
  await migrateLocalDatabase(db);
  await db.runAsync(
    "DELETE FROM practice_sets WHERE exam_slug IN ('junior-waec', 'common-entrance')",
  );
  await db.execAsync('PRAGMA user_version = 9;');
  assert.deepEqual(await getPracticeTopics(db, 'guest', 'junior-waec'), []);
  await migrateLocalDatabase(db);
  assert.deepEqual(
    (await getPracticeTopics(db, 'guest', 'junior-waec')).map((s) => s.topic),
    [
      'Algebra',
      'Geometry and mensuration',
      'Number and numeration',
      'Statistics and probability',
    ],
  );
  assert.equal(
    (await getPracticeTopics(db, 'guest', 'common-entrance')).length,
    4,
  );
});

test('a Junior WAEC mock uses Junior questions and is kept apart from Senior', async (t) => {
  const db = createDatabase(t);
  await migrateLocalDatabase(db);
  const start = Date.parse('2026-12-08T10:00:00Z');
  const junior = await beginMockAttempt(
    db,
    'guest',
    'j1',
    start,
    'junior-waec',
  );
  assert.equal(junior.questions.length, juniorWaecMock.questions.length);
  assert.equal(junior.deadline, start + 15 * 60_000);
  assert.equal(
    (await getMockOverview(db, 'guest', 'junior-waec', start + 1))
      .hasActiveAttempt,
    true,
  );
  assert.equal(
    (await getMockOverview(db, 'guest', 'senior-waec', start + 1))
      .hasActiveAttempt,
    false,
  );
});

test('the study plan follows the current exam', async (t) => {
  const db = createDatabase(t);
  await migrateLocalDatabase(db);
  const day = '2026-12-08';
  const senior = await getDailyStudyPlan(db, 'guest', day, 'senior-waec');
  const junior = await getDailyStudyPlan(db, 'guest', day, 'junior-waec');
  assert.match(senior.setId, /^senior-waec-/);
  assert.match(junior.setId, /^junior-waec-/);
  const entrance = await getDailyStudyPlan(db, 'guest', day, 'common-entrance');
  assert.match(entrance.setId, /^common-entrance-/);
});

test('Common Entrance sets give the intended answers with feedback for every wrong option', () => {
  assert.deepEqual(
    commonEntranceMathSets.map((set) =>
      set.questions.map((question) => question.options[question.answerIndex]),
    ),
    [
      ['70,000', '12', '4,800', '29', '6'],
      ['5/6', '0.75', '2/3', '10', '24'],
      ['36 cm', '2,400 m', '30 cm²', '11:20 a.m.', '90°'],
      ['₦550', '18', '15', '₦200', '210 km'],
    ],
  );
  for (const { exam, questions } of commonEntranceMathSets) {
    assert.equal(exam, 'common-entrance');
    for (const question of questions) {
      assert.ok(question.steps.length >= 2);
      assert.equal(new Set(question.options).size, question.options.length);
      for (const [index] of question.options.entries()) {
        if (index !== question.answerIndex) assert.ok(question.feedback[index]);
      }
    }
  }
  assert.deepEqual(
    commonEntranceMock.questions.map((q) => q.options[q.answerIndex]),
    ['6,245', '614', '1,000', '3/5', '19', '150', '6 cm', '₦1,800', '2/3', '8'],
  );
  for (const question of commonEntranceMock.questions) {
    assert.equal(new Set(question.options).size, question.options.length);
    assert.ok(question.steps.length >= 2);
  }
});
