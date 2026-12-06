import assert from 'node:assert/strict';
import { test } from 'node:test';
import { migrateLocalDatabase } from '../src/data/local-schema.ts';
import { getStudyDay } from '../src/data/study-calendar.ts';
import { getDailyStudyPlan } from '../src/data/study-plan.ts';
import { createDatabase } from './sqlite-fixture.mjs';

test('a countdown uses the Lagos day and only appears for a valid confirmed date', async () => {
  const { getExamCountdown } = await import('../src/data/exam-catalog.ts');
  const beforeMidnight = getStudyDay(new Date('2026-12-04T22:59:59Z'));
  const afterMidnight = getStudyDay(new Date('2026-12-04T23:00:00Z'));
  assert.equal(getExamCountdown('2026-12-05', beforeMidnight)?.daysUntil, 1);
  assert.equal(getExamCountdown('2026-12-05', afterMidnight)?.daysUntil, 0);
  assert.equal(getExamCountdown('2026-12-04', afterMidnight)?.daysUntil, -1);
  assert.equal(getExamCountdown('2027-02-29', afterMidnight), null);
  assert.equal(getExamCountdown('2026-12-05T00:00:00Z', afterMidnight), null);
  assert.equal(getExamCountdown(null, afterMidnight), null);
});

test('the offline exam catalog keeps a confirmed start and clears a withdrawn date', async (t) => {
  const { readCachedExamCatalog, saveExamCatalog } =
    await import('../src/data/exam-catalog.ts');
  const db = createDatabase(t);
  await migrateLocalDatabase(db);
  const senior = {
    slug: 'senior-waec',
    name: 'Senior WAEC',
    confirmedStartDate: '2027-06-01',
  };
  const cachedExams = async () =>
    (await readCachedExamCatalog(db)).map((exam) => ({ ...exam }));
  await saveExamCatalog(db, [
    { slug: 'junior-waec', name: 'Junior WAEC' },
    senior,
  ]);
  assert.deepEqual(await cachedExams(), [
    { slug: 'junior-waec', name: 'Junior WAEC', confirmedStartDate: null },
    senior,
  ]);
  await saveExamCatalog(db, [{ ...senior, confirmedStartDate: null }]);
  assert.deepEqual(await cachedExams(), [
    { ...senior, confirmedStartDate: null },
  ]);
});

test('the inbox keeps one reminder per Lagos day and persists its read state per profile', async (t) => {
  const { loadStudentInbox, markNotificationRead } =
    await import('../src/data/student-preferences.ts');
  const db = createDatabase(t);
  await migrateLocalDatabase(db);
  const day = '2026-12-04';
  assert.deepEqual(await loadStudentInbox(db, 'student', day), []);
  await getDailyStudyPlan(db, 'student', day);
  const [reminder] = await loadStudentInbox(db, 'student', day);
  assert.deepEqual(reminder, { studyDay: day, isRead: false });
  await markNotificationRead(db, 'guest', day);
  assert.deepEqual(await loadStudentInbox(db, 'student', day), [reminder]);
  await markNotificationRead(db, 'student', day);
  assert.deepEqual(await loadStudentInbox(db, 'student', day), [
    { studyDay: day, isRead: true },
  ]);
  assert.deepEqual(await loadStudentInbox(db, 'guest', day), []);
});

test('pausing study reminders preserves the inbox and new preferences apply to one profile', async (t) => {
  const { getStudentPreferences, setStudentPreference, loadStudentInbox } =
    await import('../src/data/student-preferences.ts');
  const db = createDatabase(t);
  await migrateLocalDatabase(db);
  const day = '2026-12-04';
  const nextDay = '2026-12-05';
  await getDailyStudyPlan(db, 'student', day);
  await loadStudentInbox(db, 'student', day);
  await setStudentPreference(db, 'student', 'studyReminders', false);
  await setStudentPreference(db, 'student', 'homeMotion', false);
  await getDailyStudyPlan(db, 'student', nextDay);
  assert.deepEqual(await loadStudentInbox(db, 'student', nextDay), [
    { studyDay: day, isRead: false },
  ]);
  assert.deepEqual(await getStudentPreferences(db, 'student'), {
    studyReminders: false,
    homeMotion: false,
  });
  assert.deepEqual(await getStudentPreferences(db, 'guest'), {
    studyReminders: true,
    homeMotion: true,
  });
  await setStudentPreference(db, 'student', 'studyReminders', true);
  assert.deepEqual(
    (await loadStudentInbox(db, 'student', nextDay)).map(
      ({ studyDay }) => studyDay,
    ),
    [nextDay, day],
  );
});

test('invite links carry only the streak and the message reads naturally', async () => {
  const { inviteMessage, inviteUrl } = await import('../src/data/invite.ts');
  assert.equal(
    inviteUrl('https://site.example', 12),
    'https://site.example/join?streak=12',
  );
  assert.equal(
    inviteUrl('https://site.example/', 0),
    'https://site.example/join',
  );
  assert.equal(inviteUrl(undefined, 3), null);
  assert.equal(
    inviteMessage({
      appName: 'Exam Noble',
      examName: 'Senior WAEC',
      streak: 12,
      link: 'https://x/join',
    }),
    "I'm on a 12-day study streak on Exam Noble 🔥\nJoin me for Senior WAEC and let's keep each other going.\nhttps://x/join",
  );
  assert.equal(
    inviteMessage({ appName: 'Exam Noble', link: null }),
    "I'm preparing with Exam Noble 📚\nJoin me and let's keep each other going.",
  );
});
