import { examNames, type ExamSlug } from '@exam-prep/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { randomUUID } from 'expo-crypto';
import { useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  getPracticeTopics,
  getPracticeUsedToday,
  loadPracticeAttempt,
  openPracticeAttempt,
  type PracticeAttempt,
  practiceProgressKey,
  practiceTopicsKey,
  practiceUsageKey,
  recordPracticeAnswer,
} from '../data/practice-store';
import { PracticeLimitReached } from '../data/premium';
import { studyPlanKey } from '../data/study-plan';
import { ExplainAnswerButton } from './answer-review';
import { color, radius, space, type } from './theme';
import { QuestionPackDownload } from './question-pack-download';
import { hasStudyContent, studyContentFor } from '../data/study-content';
import { AnswerFeedback, AnswerOptions, StudyButton, StudyPage } from './study';
import { DecorativeIcon } from './decorative-icon';
import { usePremium } from './use-premium';

type PracticeView =
  | { page: 'topics' }
  | { page: 'opening-plan' }
  | {
      page: 'question';
      attempt: PracticeAttempt;
      index: number;
      reviewing: boolean;
    }
  | { page: 'results'; attempt: PracticeAttempt };

export function PracticeScreen({
  exam,
  ownerId,
  plannedSetId,
  onExit,
  exitLabel = 'Back to Home',
}: {
  exam: ExamSlug | null;
  ownerId: string;
  plannedSetId?: string;
  onExit?: () => void;
  exitLabel?: string;
}) {
  const db = useSQLiteContext();
  const router = useRouter();
  const queryClient = useQueryClient();
  const topicKey = practiceTopicsKey(ownerId, exam);
  const [view, setView] = useState<PracticeView>(() => ({
    page: plannedSetId ? 'opening-plan' : 'topics',
  }));
  const openedPlan = useRef(false);
  const [choice, setChoice] = useState<number | null>(null);
  const access = usePremium();
  const limit = access.practiceLimit;
  const subject = view.page === 'question' ? view.attempt.subject : null;
  const usage = useQuery({
    queryKey: [...practiceUsageKey(ownerId), subject],
    queryFn: () => getPracticeUsedToday(db, ownerId, subject ?? ''),
    enabled: subject !== null && limit !== null,
    networkMode: 'always',
  });

  const topics = useQuery({
    queryKey: topicKey,
    queryFn: () => getPracticeTopics(db, ownerId, exam),
    enabled: hasStudyContent(exam) && !plannedSetId,
    networkMode: 'always',
  });

  const open = useMutation({
    networkMode: 'always',
    mutationFn: (target: { setId: string } | { resultId: string }) =>
      'setId' in target
        ? openPracticeAttempt(db, ownerId, target.setId, randomUUID())
        : loadPracticeAttempt(db, ownerId, target.resultId),
    onSuccess: (attempt) => {
      setChoice(null);
      setView(
        attempt.completedAt
          ? { page: 'results', attempt }
          : {
              page: 'question',
              attempt,
              index: plannedSetId
                ? attempt.answers.length
                : Math.max(0, attempt.answers.length - 1),
              reviewing: false,
            },
      );
      void queryClient.invalidateQueries({ queryKey: topicKey });
      void queryClient.invalidateQueries({ queryKey: studyPlanKey(ownerId) });
    },
  });

  const { mutate: openSet } = open;
  useEffect(() => {
    if (!plannedSetId || !hasStudyContent(exam) || openedPlan.current) return;
    openedPlan.current = true;
    openSet({ setId: plannedSetId });
  }, [exam, openSet, plannedSetId]);

  const submit = useMutation({
    networkMode: 'always',
    mutationFn: ({
      attemptId,
      index,
      selected,
    }: {
      attemptId: string;
      index: number;
      selected: number;
    }) =>
      recordPracticeAnswer(
        db,
        ownerId,
        attemptId,
        index,
        selected,
        new Date(),
        limit,
      ),
    onSuccess: (attempt, { index }) => {
      setView({ page: 'question', attempt, index, reviewing: false });
      void queryClient.invalidateQueries({
        queryKey: practiceUsageKey(ownerId),
      });
      // Every answer moves today's streak progress.
      void queryClient.invalidateQueries({
        queryKey: practiceProgressKey(ownerId),
      });
      if (attempt.completedAt) {
        void queryClient.invalidateQueries({ queryKey: topicKey });
        void queryClient.invalidateQueries({ queryKey: studyPlanKey(ownerId) });
      }
    },
  });

  function showTopics() {
    open.reset();
    submit.reset();
    setChoice(null);
    setView({ page: 'topics' });
  }

  const content = studyContentFor(exam);
  if (!content) {
    return (
      <StudyPage title="Practice">
        <View style={styles.card}>
          <Text accessibilityRole="header" style={styles.cardTitle}>
            {exam
              ? `${examNames[exam]} practice is coming`
              : 'Choose your exam'}
          </Text>
          <Text style={styles.body}>
            {exam
              ? `Practice questions for ${examNames[exam]} are on the way. Junior WAEC and Senior WAEC Mathematics are ready now.`
              : 'Choose your exam to start practising offline.'}
          </Text>
          {(!exam || ownerId === 'guest') && (
            <StudyButton
              label={exam ? 'Change exam' : 'Choose an exam'}
              onPress={() => router.push('/exam-selection')}
            />
          )}
        </View>
      </StudyPage>
    );
  }

  if (view.page === 'opening-plan') {
    return (
      <StudyPage title="Today’s practice">
        {open.isError ? (
          <>
            <Text accessibilityRole="alert" style={styles.error}>
              Could not open the saved set.
            </Text>
            {plannedSetId && (
              <StudyButton
                label="Retry"
                onPress={() => openSet({ setId: plannedSetId })}
              />
            )}
            <StudyButton
              label={exitLabel}
              variant="secondary"
              onPress={onExit ?? showTopics}
            />
          </>
        ) : (
          <Text accessibilityLiveRegion="polite" style={styles.body}>
            Opening your saved set…
          </Text>
        )}
      </StudyPage>
    );
  }

  if (view.page === 'topics') {
    return (
      <StudyPage title={content.subject} eyebrow={examNames[content.exam]}>
        <View style={styles.intro}>
          <DecorativeIcon
            name="download-outline"
            size={21}
            color={color.green}
          />
          <Text style={[styles.body, styles.flex]}>
            Choose a saved set to practise offline.
          </Text>
        </View>
        {content.downloadablePack && <QuestionPackDownload />}
        <Text accessibilityRole="header" style={styles.sectionTitle}>
          Choose a topic
        </Text>
        {topics.isPending && (
          <Text style={styles.body}>Opening practice sets…</Text>
        )}
        {topics.isError && (
          <View style={styles.card}>
            <Text accessibilityRole="alert" style={styles.body}>
              Could not open the local sets.
            </Text>
            <StudyButton label="Retry" onPress={() => void topics.refetch()} />
          </View>
        )}
        {open.isError && (
          <Text accessibilityRole="alert" style={styles.error}>
            Could not open that set. Try again.
          </Text>
        )}
        {topics.data?.map((topic) => (
          <View key={topic.id} style={styles.card}>
            <View style={styles.topicTitle}>
              <View style={styles.topicIcon}>
                <DecorativeIcon
                  name="calculator-outline"
                  size={22}
                  color={color.green}
                />
              </View>
              <View style={styles.flex}>
                <Text accessibilityRole="header" style={styles.cardTitle}>
                  {topic.topic}
                </Text>
                <Text style={styles.small}>
                  {topic.questionCount} questions
                </Text>
              </View>
            </View>
            <Text style={styles.body}>{topic.description}</Text>
            {(topic.canStart || topic.hasActiveAttempt) && (
              <StudyButton
                label={topic.hasActiveAttempt ? 'Resume set' : 'Start set'}
                accessibilityLabel={`${topic.hasActiveAttempt ? 'Resume' : 'Start'} ${topic.topic} set`}
                disabled={open.isPending}
                onPress={() => open.mutate({ setId: topic.id })}
              />
            )}
            {topic.latestResultId && (
              <StudyButton
                label="Review last result"
                accessibilityLabel={`Review last ${topic.topic} result`}
                variant="secondary"
                disabled={open.isPending}
                onPress={() => {
                  if (topic.latestResultId)
                    open.mutate({ resultId: topic.latestResultId });
                }}
              />
            )}
          </View>
        ))}
      </StudyPage>
    );
  }

  if (view.page === 'results') {
    const { attempt } = view;
    const correct = attempt.correctCount ?? 0;
    const questionCount = attempt.questions.length;
    return (
      <StudyPage
        key={`result-${attempt.id}`}
        title="Set complete"
        eyebrow={attempt.topic}
      >
        <View style={[styles.card, styles.resultCard]}>
          <DecorativeIcon
            name="checkmark-circle"
            size={34}
            color={color.green}
          />
          <Text style={styles.score}>
            {correct} / {questionCount}
          </Text>
          <Text style={styles.body}>
            {Math.round((correct / questionCount) * 100)}% correct
          </Text>
          <Text style={styles.small}>Progress saved on this device</Text>
        </View>
        <StudyButton
          label="Review answers"
          onPress={() =>
            setView({ page: 'question', attempt, index: 0, reviewing: true })
          }
        />
        <StudyButton
          label={exitLabel}
          variant="secondary"
          onPress={onExit ?? (() => router.navigate('/home'))}
        />
        {!onExit && (
          <StudyButton
            label="Choose a topic"
            variant="secondary"
            onPress={showTopics}
          />
        )}
      </StudyPage>
    );
  }

  const { attempt, index, reviewing } = view;
  const question = attempt.questions[index];
  if (!question) {
    return (
      <StudyPage title="Practice">
        <Text accessibilityRole="alert" style={styles.error}>
          This question could not be opened.
        </Text>
        <StudyButton
          label={onExit ? exitLabel : 'Choose a topic'}
          onPress={onExit ?? showTopics}
        />
      </StudyPage>
    );
  }
  const submitted = attempt.answers[index];
  const lastQuestion = index + 1 === attempt.questions.length;
  const left =
    limit !== null && usage.data !== undefined
      ? Math.max(0, limit - usage.data)
      : null;
  if (
    submitted === undefined &&
    !reviewing &&
    (left === 0 || submit.error instanceof PracticeLimitReached)
  ) {
    return (
      <StudyPage title={attempt.topic} eyebrow={attempt.subject}>
        <View style={styles.card}>
          <DecorativeIcon name="moon-outline" size={26} color={color.green} />
          <Text accessibilityRole="header" style={styles.cardTitle}>
            That’s today’s {limit} free {attempt.subject} questions
          </Text>
          <Text style={styles.body}>
            Great work. Your answers are saved and this set will be waiting for
            you tomorrow. Unlimited daily practice is part of Premium.
          </Text>
        </View>
        <StudyButton
          label={onExit ? exitLabel : 'Back to topics'}
          onPress={() => {
            submit.reset();
            (onExit ?? showTopics)();
          }}
        />
      </StudyPage>
    );
  }
  return (
    <StudyPage
      key={`${attempt.id}-${index}-${reviewing}-${submitted !== undefined}`}
      title={attempt.topic}
      eyebrow={reviewing ? 'Answer review' : attempt.subject}
    >
      <Text style={styles.small}>
        Question {index + 1} of {attempt.questions.length}
        {left !== null && submitted === undefined && !reviewing
          ? ` · ${left} free ${left === 1 ? 'question' : 'questions'} left today`
          : ''}
      </Text>
      <View style={styles.questionTrack} accessible={false}>
        <View
          style={[
            styles.trackFill,
            { width: `${((index + 1) / attempt.questions.length) * 100}%` },
          ]}
        />
      </View>
      <Text accessibilityRole="header" style={styles.prompt}>
        {question.prompt}
      </Text>
      {submitted === undefined ? (
        <>
          <AnswerOptions
            options={question.options}
            selected={choice}
            disabled={submit.isPending}
            onSelect={setChoice}
          />
          {submit.isError && (
            <Text accessibilityRole="alert" style={styles.error}>
              Could not save your answer. Try again.
            </Text>
          )}
          <StudyButton
            label={submit.isPending ? 'Saving answer…' : 'Check answer'}
            disabled={choice === null || submit.isPending}
            onPress={() => {
              if (choice !== null)
                submit.mutate({
                  attemptId: attempt.id,
                  index,
                  selected: choice,
                });
            }}
          />
        </>
      ) : (
        <>
          <AnswerFeedback
            question={question}
            submitted={submitted}
            celebrate
            action={
              <ExplainAnswerButton question={question} submitted={submitted} />
            }
          />
          <StudyButton
            label={
              lastQuestion
                ? reviewing
                  ? 'Back to results'
                  : 'See results'
                : reviewing
                  ? 'Next answer'
                  : 'Next question'
            }
            onPress={() => {
              setChoice(null);
              setView(
                lastQuestion
                  ? { page: 'results', attempt }
                  : { ...view, index: index + 1 },
              );
            }}
          />
        </>
      )}
      {!(reviewing && lastQuestion) && (
        <StudyButton
          label={
            reviewing
              ? 'Back to results'
              : onExit
                ? exitLabel
                : 'Back to topics'
          }
          variant="secondary"
          disabled={submit.isPending}
          onPress={
            reviewing
              ? () => setView({ page: 'results', attempt })
              : (onExit ?? showTopics)
          }
        />
      )}
    </StudyPage>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  intro: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingVertical: space.xxs,
  },
  sectionTitle: { ...type.headline, color: color.text },
  card: {
    backgroundColor: color.surface,
    borderRadius: radius.lg - 4,
    borderWidth: 1,
    borderColor: color.border,
    padding: space.md,
    gap: space.sm,
  },
  topicTitle: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  topicIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.sm + 2,
    backgroundColor: color.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: { ...type.subheadline, fontSize: 18, color: color.text },
  body: { ...type.callout, color: color.textMuted },
  small: { ...type.footnote, fontWeight: '600', color: color.textMuted },
  questionTrack: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
    backgroundColor: color.track,
  },
  trackFill: { flex: 1, backgroundColor: color.green },
  prompt: {
    ...type.headline,
    fontSize: 21,
    lineHeight: 29,
    fontWeight: '600',
    color: color.text,
    marginBottom: space.xxs,
  },
  error: { ...type.callout, fontWeight: '600', color: color.danger },
  resultCard: { alignItems: 'center', paddingVertical: space.xl },
  score: {
    ...type.figure,
    fontSize: 52,
    lineHeight: 58,
    letterSpacing: -1.5,
    color: color.green,
  },
});
