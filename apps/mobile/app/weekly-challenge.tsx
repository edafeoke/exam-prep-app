import { examNames, type ExamSlug } from '@exam-prep/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { randomUUID } from 'expo-crypto';
import { useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { seniorWaecMock } from '../src/data/senior-waec-mock';
import {
  changeWeeklyPreview,
  getWeeklyPreview,
  sampleWeeklyResult,
  weeklyPreviewDurationMinutes,
  weeklyPreviewKey,
  weeklyPreviewQuestionCount,
  type WeeklyPreviewAction,
} from '../src/data/weekly-challenge-preview';
import type { TimedResult } from '../src/data/timed-assessment';
import {
  closedLabel,
  pastLabel,
  placeLabel,
  toTimedAttempt,
  windowLabel,
} from '../src/data/weekly-quiz';
import { useAppSelector } from '../src/state/session';
import {
  useWeeklyAttempt,
  useWeeklyQuiz,
  useWeeklyQuizHistory,
} from '../src/ui/use-weekly-quiz';
import { color, radius, space, type } from '../src/ui/theme';
import {
  TimedAttemptScreen,
  TimedButton,
  TimedPage,
  TimedResultScreen,
  timedStyles as styles,
} from '../src/ui/timed-assessment';
import { DecorativeIcon } from '../src/ui/decorative-icon';
import { PressableScale } from '../src/ui/pressable-scale';

const previewStates = ['Scheduled', 'Open', 'Completed'] as const;
type PreviewState = (typeof previewStates)[number];

export default function WeeklyChallenge() {
  const ownerId = useAppSelector(
    (state) => state.student.session?.user.id ?? 'guest',
  );
  const [practice, setPractice] = useState(false);
  if (practice)
    return (
      <WeeklyPreview
        key={ownerId}
        ownerId={ownerId}
        onLeave={() => setPractice(false)}
      />
    );
  return <WeeklyQuiz key={ownerId} onPractice={() => setPractice(true)} />;
}

function WeeklyQuiz({ onPractice }: { onPractice: () => void }) {
  const router = useRouter();
  const exam = useAppSelector((state) => state.student.exam);
  const quiz = useWeeklyQuiz(exam);
  const summary = quiz.data ?? null;
  const { signedIn, attempt, start, answer, submit } = useWeeklyAttempt(
    summary?.live ? summary.id : undefined,
  );
  const history = useWeeklyQuizHistory(signedIn ? exam : null);
  const past = history.data ?? [];
  const [pastId, setPastId] = useState<string>();
  const opened = useWeeklyAttempt(pastId).attempt;
  const pastResult =
    opened.data && opened.data.status !== 'in-progress' ? opened.data : null;
  const [view, setView] = useState<
    'entry' | 'attempt' | 'result' | 'past-result'
  >('entry');
  const current = attempt.data ?? null;
  const { mutate: submitNow } = submit;
  const finish = useCallback(
    () => submitNow(undefined, { onSuccess: () => setView('result') }),
    [submitNow],
  );
  const examName = exam ? examNames[exam] : 'Your exam';

  if (view === 'attempt' && current?.status === 'in-progress') {
    const timed = toTimedAttempt(current);
    if (timed.status === 'in-progress')
      return (
        <TimedAttemptScreen
          key={current.quizId}
          attempt={timed}
          kind="challenge"
          pending={submit.isPending}
          failedAction={submit.isError ? 'submit' : undefined}
          onAnswer={(question, option) => answer.mutate({ question, option })}
          onSubmit={finish}
          onExit={() => setView('entry')}
        />
      );
  }
  if (view === 'result' && current && current.status !== 'in-progress')
    return (
      <TimedResultScreen
        key={current.quizId}
        attempt={toTimedAttempt(current) as TimedResult}
        subject={`${examName} · Weekly Challenge`}
        finishedTitle="Challenge complete"
        resultDetail={placeLabel(current)}
        returnLabel="Back to Weekly Challenge"
        onExit={() => setView('entry')}
      />
    );
  if (view === 'past-result' && pastResult)
    return (
      <TimedResultScreen
        key={pastResult.quizId}
        attempt={toTimedAttempt(pastResult) as TimedResult}
        subject={`${examName} · Past weekly quiz`}
        finishedTitle="Final result"
        resultDetail={placeLabel(pastResult)}
        returnLabel="Back to Weekly Challenge"
        onExit={() => setView('entry')}
      />
    );

  return (
    <TimedPage>
      <View style={styles.hero}>
        <View style={styles.heroIcon}>
          <DecorativeIcon name="trophy-outline" size={25} color={color.gold} />
        </View>
        <Text style={styles.heroLabel}>{examName}</Text>
        <Text accessibilityRole="header" style={styles.heroTitle}>
          Weekly Challenge
        </Text>
        <Text style={styles.heroDetail}>
          {summary
            ? `${summary.questionCount} questions · ${summary.durationMinutes} minutes · Same questions for everyone`
            : 'Same questions for every student, once a week'}
        </Text>
      </View>

      <View style={styles.card}>
        <QuizStatus
          exam={exam}
          quiz={quiz}
          signedIn={signedIn}
          attempt={attempt}
          starting={start.isPending}
          startError={start.isError ? start.error.message : null}
          onChooseExam={() => router.push('/exam-selection')}
          onSignIn={() => router.push('/auth')}
          onStart={() =>
            start.mutate(undefined, {
              onSuccess: (started) =>
                setView(
                  started.status === 'in-progress' ? 'attempt' : 'result',
                ),
            })
          }
          onResume={() => setView('attempt')}
          onResult={() => setView('result')}
        />
      </View>

      {past.length > 0 && (
        <View style={styles.card}>
          <Text accessibilityRole="header" style={styles.heading}>
            Past quizzes
          </Text>
          <Text style={styles.body}>
            Final scores and places. Open one to see the answers and
            solutions.
          </Text>
          <View style={entryStyles.pastList}>
            {past.map((result) => {
              const loading = pastId === result.quizId && opened.isFetching;
              return (
                <PressableScale
                  key={result.quizId}
                  feedback="selection"
                  pressedScale={0.98}
                  accessibilityRole="button"
                  accessibilityLabel={`${closedLabel(result)}. ${pastLabel(result)}. See answers and solutions`}
                  accessibilityState={{ busy: loading }}
                  style={entryStyles.pastRow}
                  onPress={() => {
                    setPastId(result.quizId);
                    setView('past-result');
                  }}
                >
                  <View style={entryStyles.pastText}>
                    <Text style={entryStyles.schedule}>{pastLabel(result)}</Text>
                    <Text style={entryStyles.pastDate}>
                      {loading ? 'Opening…' : closedLabel(result)}
                    </Text>
                  </View>
                  <DecorativeIcon
                    name="chevron-forward"
                    size={18}
                    color={color.textMuted}
                  />
                </PressableScale>
              );
            })}
          </View>
          {opened.isError && (
            <Text style={entryStyles.pastError}>
              That result couldn’t be opened. Check your connection and try
              again.
            </Text>
          )}
        </View>
      )}

      <View style={styles.card}>
        <Text accessibilityRole="header" style={styles.heading}>
          Practice round
        </Text>
        <Text style={styles.body}>
          Try a timed General Mathematics round offline. Practice scores stay on
          this device and don’t count.
        </Text>
        <TimedButton
          label="Try a practice round"
          variant="secondary"
          onPress={onPractice}
        />
      </View>
    </TimedPage>
  );
}

function QuizStatus({
  exam,
  quiz,
  signedIn,
  attempt,
  starting,
  startError,
  onChooseExam,
  onSignIn,
  onStart,
  onResume,
  onResult,
}: {
  exam: ExamSlug | null;
  quiz: ReturnType<typeof useWeeklyQuiz>;
  signedIn: boolean;
  attempt: ReturnType<typeof useWeeklyAttempt>['attempt'];
  starting: boolean;
  startError: string | null;
  onChooseExam: () => void;
  onSignIn: () => void;
  onStart: () => void;
  onResume: () => void;
  onResult: () => void;
}) {
  if (!exam)
    return (
      <>
        <Text accessibilityRole="header" style={styles.heading}>
          Choose your exam
        </Text>
        <Text style={styles.body}>
          Weekly quizzes are set for each exam. Choose yours to see this week’s.
        </Text>
        <TimedButton label="Choose your exam" onPress={onChooseExam} />
      </>
    );
  if (quiz.isPending)
    return (
      <Text accessibilityLiveRegion="polite" style={styles.body}>
        Checking for this week’s quiz…
      </Text>
    );
  if (quiz.isError)
    return (
      <>
        <Text accessibilityRole="alert" style={styles.error}>
          Couldn’t check for this week’s quiz. Check your connection.
        </Text>
        <TimedButton label="Retry" onPress={() => void quiz.refetch()} />
      </>
    );
  const summary = quiz.data;
  if (!summary)
    return (
      <>
        <Text accessibilityRole="header" style={styles.heading}>
          No quiz scheduled yet
        </Text>
        <Text style={styles.body}>
          The next {examNames[exam]} weekly quiz will appear here when it’s
          announced.
        </Text>
      </>
    );
  if (!summary.live)
    return (
      <>
        <Text accessibilityRole="header" style={styles.heading}>
          Next quiz
        </Text>
        <Text style={entryStyles.schedule}>{windowLabel(summary)}</Text>
        <Text style={styles.body}>
          Come back when it opens. You’ll have {summary.durationMinutes} minutes
          from when you start.
        </Text>
      </>
    );
  const closes = (
    <Text style={entryStyles.schedule}>{windowLabel(summary)}</Text>
  );
  if (!signedIn)
    return (
      <>
        <Text accessibilityRole="header" style={styles.heading}>
          The quiz is open
        </Text>
        {closes}
        <Text style={styles.body}>
          Sign in to take part. Your score is saved to your account and counts
          towards the rankings.
        </Text>
        <TimedButton label="Sign in to your account" onPress={onSignIn} />
      </>
    );
  if (attempt.isPending)
    return (
      <Text accessibilityLiveRegion="polite" style={styles.body}>
        Checking your attempt…
      </Text>
    );
  if (attempt.isError)
    return (
      <>
        <Text accessibilityRole="alert" style={styles.error}>
          Couldn’t load your attempt. Check your connection.
        </Text>
        <TimedButton label="Retry" onPress={() => void attempt.refetch()} />
      </>
    );
  const mine = attempt.data;
  if (!mine)
    return (
      <>
        <Text accessibilityRole="header" style={styles.heading}>
          The quiz is open
        </Text>
        {closes}
        <Text style={styles.body}>
          You get one attempt. The {summary.durationMinutes}-minute timer starts
          when you tap Start and keeps running if you leave.
        </Text>
        <Text style={styles.body}>
          You can skip questions and change answers before submitting. Answers
          and worked solutions appear when you finish.
        </Text>
        <TimedButton
          label={starting ? 'Starting…' : 'Start the quiz'}
          disabled={starting}
          onPress={onStart}
        />
        {startError && (
          <Text accessibilityRole="alert" style={styles.error}>
            {startError}
          </Text>
        )}
      </>
    );
  if (mine.status === 'in-progress')
    return (
      <>
        <Text accessibilityRole="header" style={styles.heading}>
          Your attempt is running
        </Text>
        <Text style={styles.body}>
          {mine.answers.filter((value) => value !== null).length} of{' '}
          {mine.questions.length} answered. The timer kept running while you
          were away.
        </Text>
        <TimedButton label="Resume the quiz" onPress={onResume} />
      </>
    );
  return (
    <>
      <Text accessibilityRole="header" style={styles.heading}>
        You’ve taken this week’s quiz
      </Text>
      <Text style={entryStyles.schedule}>
        {mine.correctCount}/{mine.questions.length} · {placeLabel(mine)}
      </Text>
      <TimedButton label="See your answers" onPress={onResult} />
    </>
  );
}

function WeeklyPreview({
  ownerId,
  onLeave,
}: {
  ownerId: string;
  onLeave: () => void;
}) {
  const db = useSQLiteContext();
  const router = useRouter();
  const queryClient = useQueryClient();
  const key = weeklyPreviewKey(ownerId);
  const [selected, setSelected] = useState<PreviewState>();
  const [view, setView] = useState<'entry' | 'attempt' | 'result' | 'sample'>(
    'entry',
  );
  const preview = useQuery({
    queryKey: key,
    queryFn: () => getWeeklyPreview(db, ownerId),
    enabled: view === 'entry',
    refetchOnMount: 'always',
    networkMode: 'always',
  });
  const action = useMutation({
    networkMode: 'always',
    scope: { id: `weekly-preview:${ownerId}` },
    mutationFn: (request: WeeklyPreviewAction) =>
      changeWeeklyPreview(db, ownerId, request),
    onMutate: () => queryClient.cancelQueries({ queryKey: key }),
    onSuccess: (saved) => {
      queryClient.setQueryData(key, saved);
      if (saved.status === 'in-progress') {
        setSelected('Open');
        setView('attempt');
      } else {
        setSelected('Completed');
        setView('result');
      }
    },
  });
  const { mutate, reset } = action;
  const active = preview.data?.status === 'in-progress' ? preview.data : null;
  const result =
    preview.data && preview.data.status !== 'in-progress' ? preview.data : null;
  const activeId = active?.id;
  const submit = useCallback(() => {
    if (activeId) mutate({ kind: 'submit', id: activeId });
  }, [activeId, mutate]);
  const mode = selected ?? (result ? 'Completed' : 'Open');

  function showEntry() {
    reset();
    setSelected(undefined);
    setView('entry');
  }

  if (view === 'attempt' && active) {
    return (
      <TimedAttemptScreen
        key={active.id}
        attempt={active}
        kind="challenge"
        previewLabel="Practice round"
        pending={action.isPending}
        failedAction={
          action.isError
            ? action.variables?.kind === 'submit'
              ? 'submit'
              : 'answer'
            : undefined
        }
        onAnswer={(question, option) =>
          mutate({ kind: 'answer', id: active.id, question, option })
        }
        onSubmit={submit}
        onExit={showEntry}
      />
    );
  }

  const shownResult =
    view === 'sample' ? sampleWeeklyResult : view === 'result' ? result : null;
  if (shownResult) {
    return (
      <TimedResultScreen
        key={shownResult.id}
        attempt={shownResult}
        subject={`Senior WAEC · ${seniorWaecMock.subject}`}
        finishedTitle={
          view === 'sample' ? 'Sample result' : 'Challenge complete'
        }
        resultDetail={
          view === 'sample' ? 'Example score' : 'Local preview score'
        }
        primaryAction={{
          label: 'View rankings',
          onPress: () => router.push('/leaderboards'),
        }}
        returnLabel="Back to practice round"
        onExit={showEntry}
      />
    );
  }

  return (
    <TimedPage>
      <View style={styles.hero}>
        <View style={styles.heroIcon}>
          <DecorativeIcon name="trophy-outline" size={25} color={color.gold} />
        </View>
        <Text style={styles.heroLabel}>Senior WAEC</Text>
        <Text accessibilityRole="header" style={styles.heroTitle}>
          {seniorWaecMock.subject}
        </Text>
        <Text style={styles.heroDetail}>
          {weeklyPreviewQuestionCount} questions ·{' '}
          {weeklyPreviewDurationMinutes} minutes · Offline
        </Text>
      </View>

      <View style={styles.card}>
        <Text accessibilityRole="header" style={styles.heading}>
          Practice round
        </Text>
        <Text style={styles.body}>
          See how the Weekly Challenge works. Practice scores stay on this
          device and don’t count.
        </Text>
        <View accessibilityRole="tablist" style={entryStyles.tabs}>
          {previewStates.map((state) => (
            <PressableScale
              feedback="selection"
              pressedScale={0.97}
              key={state}
              accessibilityRole="tab"
              accessibilityState={{
                selected: mode === state,
                disabled: action.isPending,
              }}
              disabled={action.isPending}
              onPress={() => {
                reset();
                setSelected(state);
              }}
              style={[
                entryStyles.tab,
                mode === state && entryStyles.selectedTab,
              ]}
            >
              <Text
                style={[
                  entryStyles.tabLabel,
                  mode === state && entryStyles.selectedLabel,
                ]}
              >
                {state}
              </Text>
            </PressableScale>
          ))}
        </View>
      </View>

      <View style={styles.card}>
        <Text accessibilityRole="header" style={styles.heading}>
          {mode === 'Scheduled'
            ? 'Before the challenge opens'
            : mode === 'Open'
              ? 'Challenge rules'
              : 'Challenge results'}
        </Text>
        {mode === 'Scheduled' && (
          <>
            <Text style={entryStyles.schedule}>
              Sample schedule · Sunday, 6 AM–10 PM WAT
            </Text>
            <Text style={styles.body}>
              When a live challenge opens, students can start during its
              scheduled window.
            </Text>
          </>
        )}
        {mode === 'Open' && (
          <>
            <Text style={styles.body}>
              You can skip questions and change answers before submitting. The
              timer keeps running when you leave.
            </Text>
            <Text style={styles.body}>
              Your score and worked solutions appear after you submit or the
              timer runs out.
            </Text>
          </>
        )}
        {mode !== 'Scheduled' &&
          (preview.isPending ? (
            <Text accessibilityLiveRegion="polite" style={styles.body}>
              Checking for a saved preview…
            </Text>
          ) : preview.isError ? (
            <>
              <Text accessibilityRole="alert" style={styles.error}>
                Could not load the saved preview.
              </Text>
              <TimedButton
                label="Retry"
                onPress={() => void preview.refetch()}
              />
            </>
          ) : mode === 'Completed' ? (
            <>
              <Text style={styles.body}>
                {result
                  ? `Your preview score · ${result.correctCount}/${result.questions.length}`
                  : 'See an example score and worked solutions.'}
              </Text>
              <TimedButton
                label={result ? 'View preview result' : 'View sample result'}
                onPress={() => setView(result ? 'result' : 'sample')}
              />
            </>
          ) : (
            <TimedButton
              label={
                active
                  ? 'Resume preview'
                  : result
                    ? 'Start a new preview'
                    : 'Start timed preview'
              }
              disabled={action.isPending}
              onPress={() =>
                mutate({ kind: result ? 'restart' : 'open', id: randomUUID() })
              }
            />
          ))}
        {action.isError && (
          <Text accessibilityRole="alert" style={styles.error}>
            Could not open the preview. Try again.
          </Text>
        )}
      </View>
      <TimedButton
        label="Back to Weekly Challenge"
        variant="secondary"
        onPress={onLeave}
      />
    </TimedPage>
  );
}

const entryStyles = StyleSheet.create({
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs - 2 },
  tab: {
    flexGrow: 1,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: space.sm,
    paddingVertical: space.xxs,
    borderRadius: radius.sm,
    backgroundColor: color.surface,
    borderColor: color.border,
    borderWidth: 1,
  },
  selectedTab: { backgroundColor: color.brand, borderColor: color.brand },
  tabLabel: { ...type.label, fontSize: 13, color: color.text },
  selectedLabel: { color: color.textOnBrand },
  schedule: {
    ...type.label,
    fontSize: 14,
    lineHeight: 20,
    color: color.warmInk,
  },
  pastList: { gap: space.xs - 2 },
  pastRow: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.sm,
    paddingVertical: space.xs,
    borderRadius: radius.sm,
    backgroundColor: color.surfaceMuted,
  },
  pastText: { flex: 1, gap: 2 },
  pastDate: { ...type.body, fontSize: 13, lineHeight: 18, color: color.textMuted },
  pastError: { ...type.body, fontSize: 13, color: color.danger },
});
