import assert from 'node:assert/strict';
import { test } from 'node:test';
import { reconcileExam } from '../src/data/exam-lock.ts';

/** A fake account that keeps one exam, set once like the server. */
function account(initial, local) {
  const state = { remote: initial, local, saved: [] };
  return {
    state,
    options: {
      local,
      fetchRemote: async () => state.remote,
      lockRemote: async (exam) => {
        state.remote ??= exam;
        if (state.remote !== exam) throw new Error('Set to another exam');
        return exam;
      },
      saveLocal: async (exam) => {
        state.saved.push(exam);
      },
    },
  };
}

test('the account exam replaces a different exam on this phone', async () => {
  const { state, options } = account('junior-waec', 'senior-waec');
  assert.equal(await reconcileExam(options), 'junior-waec');
  assert.deepEqual(state.saved, ['junior-waec']);
});

test('an exam chosen on this phone is saved to an account without one', async () => {
  const { state, options } = account(null, 'senior-waec');
  assert.equal(await reconcileExam(options), 'senior-waec');
  assert.equal(state.remote, 'senior-waec');
  assert.deepEqual(state.saved, []);
});

test('if another phone set the exam first, that exam wins', async () => {
  const { state, options } = account(null, 'senior-waec');
  options.fetchRemote = async () => {
    // First check: empty. By the time this phone locks, another phone has.
    const value = state.remote;
    state.remote = 'common-entrance';
    return value;
  };
  assert.equal(await reconcileExam(options), 'common-entrance');
  assert.deepEqual(state.saved, ['common-entrance']);
});

test('a new account with no exam anywhere still has to choose', async () => {
  const { options } = account(null, null);
  assert.equal(await reconcileExam(options), null);
});

test('offline, this phone keeps its exam', async () => {
  const { state, options } = account('junior-waec', 'senior-waec');
  options.fetchRemote = async () => {
    throw new TypeError('Network request failed');
  };
  assert.equal(await reconcileExam(options), 'senior-waec');
  assert.deepEqual(state.saved, []);
});
