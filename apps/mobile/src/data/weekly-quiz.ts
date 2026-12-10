import type {
  WeeklyQuizAttemptView,
  WeeklyQuizPastResult,
  WeeklyQuizSummary,
} from '@exam-prep/shared-types';
import type { TimedAttempt } from './timed-assessment.ts';

/** The server's attempt in the shape the timed quiz screens use. */
export function toTimedAttempt(view: WeeklyQuizAttemptView): TimedAttempt {
  const base = {
    id: view.quizId,
    deadline: Date.parse(view.deadline),
    answers: view.answers,
  };
  if (view.status === 'in-progress')
    return { ...base, status: 'in-progress', questions: view.questions };
  return {
    ...base,
    status: view.status,
    questions: view.questions,
    submittedAt: Date.parse(view.submittedAt),
    correctCount: view.correctCount,
  };
}

/** The same attempt with one answer changed, for an instant tick. */
export function withAnswer(
  view: WeeklyQuizAttemptView,
  question: number,
  option: number,
): WeeklyQuizAttemptView {
  if (view.status !== 'in-progress') return view;
  const answers = [...view.answers];
  answers[question] = option;
  return { ...view, answers };
}

export function placeLabel(
  view: Extract<WeeklyQuizAttemptView, { rank: number }>,
) {
  const ordinal = ordinalOf(view.rank);
  const players = `${view.players} ${view.players === 1 ? 'student' : 'students'}`;
  return view.quizLive
    ? `${ordinal} of ${players} so far`
    : `${ordinal} of ${players}`;
}

/** "7/10 · 2nd of 14 students" for a row in the past quizzes list. */
export function pastLabel(result: WeeklyQuizPastResult) {
  const players = `${result.players} ${result.players === 1 ? 'student' : 'students'}`;
  return `${result.correctCount}/${result.questionCount} · ${ordinalOf(result.rank)} of ${players}`;
}

export function ordinalOf(value: number) {
  const tens = value % 100;
  const suffix =
    tens >= 11 && tens <= 13
      ? 'th'
      : (({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[
          value % 10
        ] ?? 'th');
  return `${value}${suffix}`;
}

const dayTime = (timeZone?: string) =>
  new Intl.DateTimeFormat('en-NG', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone,
  });

/** "Opens Sun 14 Mar, 6:00 am" or "Closes Sun 14 Mar, 10:00 pm". */
export function closedLabel(
  quiz: Pick<WeeklyQuizSummary, 'endAt'>,
  timeZone?: string,
) {
  return `Closed ${dayTime(timeZone).format(new Date(quiz.endAt))}`;
}

export function windowLabel(quiz: WeeklyQuizSummary, timeZone?: string) {
  const format = dayTime(timeZone);
  return quiz.live
    ? `Closes ${format.format(new Date(quiz.endAt))}`
    : `Opens ${format.format(new Date(quiz.startAt))}`;
}
