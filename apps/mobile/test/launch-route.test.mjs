import assert from 'node:assert/strict';
import { test } from 'node:test';

test('launch shows onboarding for a new guest and resumes returning profiles', async () => {
  const { studentLaunchRoute } = await import('../src/state/launch-route.ts');
  assert.equal(studentLaunchRoute(null, false), '/onboarding');
  assert.equal(studentLaunchRoute(null, true), '/exam-selection');
  assert.equal(studentLaunchRoute('senior-waec', true), '/home');
  assert.equal(studentLaunchRoute('common-entrance', false), '/home');
});
