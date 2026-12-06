import type { ExamSlug } from '@exam-prep/shared-types';

/**
 * Decides which exam this phone uses. The account's exam wins; an exam
 * chosen on this phone before the account had one is saved to it. When the
 * API can't be reached, this phone's copy stands until the next check.
 */
export async function reconcileExam({
  local,
  fetchRemote,
  lockRemote,
  saveLocal,
}: {
  local: ExamSlug | null;
  fetchRemote: () => Promise<ExamSlug | null>;
  lockRemote: (exam: ExamSlug) => Promise<ExamSlug>;
  saveLocal: (exam: ExamSlug) => Promise<void>;
}) {
  try {
    const remote = await fetchRemote();
    if (remote) {
      if (remote !== local) await saveLocal(remote);
      return remote;
    }
    if (local) {
      // Another phone may have set it a moment ago; then that one wins.
      const saved = await lockRemote(local).catch(() => fetchRemote());
      if (saved && saved !== local) await saveLocal(saved);
      return saved ?? local;
    }
  } catch {
    // Offline or the API is starting.
  }
  return local;
}
