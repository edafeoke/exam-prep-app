import type { FriendChallengeState } from '@exam-prep/shared-types';

/** How long friends have to join and play. */
export const challengeLifetimeMs = 3 * 24 * 60 * 60 * 1000;
/** A head-to-head with a few friends, not a public room. */
export const maxChallengePlayers = 8;
export const minChallengeQuestions = 3;
export const maxChallengeQuestions = 20;

/**
 * Where a challenge stands for its players. It is finished once at least two
 * players have joined and everyone who joined has played, and expires if that
 * hasn't happened in time.
 */
export function challengeState(
  expiresAt: Date,
  players: readonly { finishedAt: Date | null }[],
  now = new Date(),
): FriendChallengeState {
  const everyoneDone =
    players.length >= 2 && players.every((player) => player.finishedAt);
  if (everyoneDone) return 'finished';
  if (expiresAt.getTime() <= now.getTime()) return 'expired';
  return players.length >= 2 ? 'playing' : 'waiting';
}

/** A score must be a whole number of correct answers out of the set. */
export function isValidScore(score: number, questionCount: number) {
  return Number.isInteger(score) && score >= 0 && score <= questionCount;
}
