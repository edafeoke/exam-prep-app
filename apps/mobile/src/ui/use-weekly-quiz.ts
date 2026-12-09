import type {
  ExamSlug,
  WeeklyQuizAttemptView,
  WeeklyQuizSummary,
} from '@exam-prep/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../data/api';
import { withAnswer } from '../data/weekly-quiz';
import { useAppSelector } from '../state/session';

export const weeklyQuizKey = (exam: ExamSlug | null) =>
  ['weekly-quiz', exam] as const;
export const weeklyAttemptKey = (ownerId: string, quizId: string) =>
  ['weekly-quiz-attempt', ownerId, quizId] as const;

/** The weekly quiz open now for the student's exam, or the next one. */
export function useWeeklyQuiz(exam: ExamSlug | null) {
  return useQuery({
    queryKey: weeklyQuizKey(exam),
    enabled: Boolean(exam),
    queryFn: () =>
      apiRequest<WeeklyQuizSummary | null>(`weekly-quiz/current?exam=${exam}`),
    // Moves from "opens on…" to open without leaving the screen.
    refetchInterval: (query) => (query.state.data?.live ? false : 60_000),
  });
}

/** The last quiz for the exam that has closed, for its final results. */
export function usePreviousWeeklyQuiz(exam: ExamSlug | null) {
  return useQuery({
    queryKey: ['weekly-quiz-previous', exam] as const,
    enabled: Boolean(exam),
    queryFn: () =>
      apiRequest<WeeklyQuizSummary | null>(`weekly-quiz/previous?exam=${exam}`),
  });
}

/** Your attempt at a quiz, and the actions that change it. */
export function useWeeklyAttempt(quizId: string | undefined) {
  const session = useAppSelector((state) => state.student.session);
  const queryClient = useQueryClient();
  const ownerId = session?.user.id ?? 'guest';
  const token = session?.accessToken;
  const key = weeklyAttemptKey(ownerId, quizId ?? '');
  const send = <T>(path: string, body?: unknown) =>
    apiRequest<T>(path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  const attempt = useQuery({
    queryKey: key,
    enabled: Boolean(token && quizId),
    queryFn: () =>
      send<WeeklyQuizAttemptView | null>(`weekly-quiz/${quizId}/attempt`),
  });
  const remember = (view: WeeklyQuizAttemptView) =>
    queryClient.setQueryData(key, view);
  const start = useMutation({
    mutationFn: () =>
      send<WeeklyQuizAttemptView>(`weekly-quiz/${quizId}/start`, {}),
    onSuccess: remember,
  });
  const answer = useMutation({
    // Answers are saved one by one so leaving the app keeps them; submit
    // sends them all again in case one didn't get through.
    mutationFn: ({ question, option }: { question: number; option: number }) =>
      send(`weekly-quiz/${quizId}/answer`, { question, option }),
    onMutate: ({ question, option }) => {
      const current = queryClient.getQueryData<WeeklyQuizAttemptView | null>(
        key,
      );
      if (current) remember(withAnswer(current, question, option));
    },
  });
  const submit = useMutation({
    mutationFn: () => {
      const current = queryClient.getQueryData<WeeklyQuizAttemptView | null>(
        key,
      );
      return send<WeeklyQuizAttemptView>(`weekly-quiz/${quizId}/submit`, {
        answers: current?.answers ?? [],
      });
    },
    onSuccess: remember,
  });
  return { signedIn: Boolean(token), attempt, start, answer, submit };
}
