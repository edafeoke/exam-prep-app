import type { ExamSlug } from '@exam-prep/shared-types';

export function studentLaunchRoute(exam: ExamSlug | null, signedIn: boolean) {
  if (exam) return '/home';
  return signedIn ? '/exam-selection' : '/onboarding';
}
