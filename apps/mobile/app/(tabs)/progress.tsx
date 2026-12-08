import { examNames, type ExamSlug } from '@exam-prep/shared-types';
import { hasStudyContent, studyContentFor } from '../../src/data/study-content';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  checkMistakeAnswer,
  getMathsProgress,
  mathsProgressKey,
  type ReviewMistake,
} from '../../src/data/maths-progress';
import { useAppSelector } from '../../src/state/session';
import { ExplainAnswerButton } from '../../src/ui/answer-review';
import { color, radius, space, type } from '../../src/ui/theme';
import {
  AnswerFeedback,
  AnswerOptions,
  StudyButton,
  StudyPage,
} from '../../src/ui/study';
import { DecorativeIcon } from '../../src/ui/decorative-icon';
import { PremiumLocked } from '../../src/ui/premium-locked';
import { usePremium } from '../../src/ui/use-premium';

const dateFormat = new Intl.DateTimeFormat('en-NG', {
  timeZone: 'Africa/Lagos',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

export default function Progress() {
  const exam = useAppSelector((state) => state.student.exam);
  const ownerId = useAppSelector(
    (state) => state.student.session?.user.id ?? 'guest',
  );
  const router = useRouter();
  const access = usePremium();
  if (access.state !== 'premium') {
    return (
      <StudyPage title="Scores and weak topics">
        <PremiumLocked
          title="Progress is part of Premium"
          detail="See your scores over time, topic accuracy and the weak topics to revise next. Your daily streak stays on Home."
          access={access}
        />
      </StudyPage>
    );
  }
  if (!hasStudyContent(exam)) {
    return (
      <StudyPage title="Scores and weak topics">
        <Text style={styles.body}>
          {exam
            ? `Progress for ${examNames[exam]} appears once its questions are ready.`
            : 'Choose your exam to see your progress.'}
        </Text>
        {(!exam || ownerId === 'guest') && (
          <StudyButton
            label={exam ? 'Change exam' : 'Choose an exam'}
            onPress={() => router.push('/exam-selection')}
          />
        )}
      </StudyPage>
    );
  }
  return (
    <MathsProgress key={`${ownerId}:${exam}`} ownerId={ownerId} exam={exam} />
  );
}

function MathsProgress({ ownerId, exam }: { ownerId: string; exam: ExamSlug }) {
  const db = useSQLiteContext();
  const [session, setSession] = useState<ReviewMistake[] | null>(null);
  const progress = useQuery({
    queryKey: [...mathsProgressKey(ownerId), exam],
    queryFn: () => getMathsProgress(db, ownerId, Date.now(), exam),
    networkMode: 'always',
    refetchOnMount: 'always',
  });
  const data = progress.data;
  if (session) {
    return (
      <MistakeSession
        ownerId={ownerId}
        items={session}
        onExit={() => {
          setSession(null);
          void progress.refetch();
        }}
      />
    );
  }

  return (
    <StudyPage
      eyebrow={examNames[exam]}
      title={studyContentFor(exam)?.subject ?? ''}
    >
      {progress.isPending && (
        <Text accessibilityLiveRegion="polite" style={styles.body}>
          Reading saved results…
        </Text>
      )}
      {progress.isError && (
        <View style={styles.card}>
          <Text accessibilityRole="alert" style={styles.body}>
            Could not refresh your saved results.
          </Text>
          <StudyButton
            label="Try again"
            variant="secondary"
            onPress={() => void progress.refetch()}
          />
        </View>
      )}
      {data && (
        <>
          <View style={[styles.card, styles.reviewCard]}>
            <View style={styles.row}>
              <View style={styles.reviewIcon}>
                <DecorativeIcon name="refresh" size={22} color={color.forest} />
              </View>
              <View style={styles.flex}>
                <Text accessibilityRole="header" style={styles.heading}>
                  Mistake review
                </Text>
                <Text style={styles.body}>
                  {data.mistakes.length > 0
                    ? `${data.mistakes.length} ${data.mistakes.length === 1 ? 'question' : 'questions'} to retry from Practice and Mock Exams`
                    : 'No mistakes to retry yet.'}
                </Text>
              </View>
            </View>
            {data.mistakes.length > 0 && (
              <StudyButton
                label="Retry mistakes"
                disabled={progress.isFetching}
                onPress={() => setSession(data.mistakes.slice(0, 10))}
              />
            )}
          </View>
          <View style={styles.card}>
            <Text accessibilityRole="header" style={styles.heading}>
              Topic accuracy
            </Text>
            <Text style={styles.body}>From completed Practice sets</Text>
            {data.topics.length === 0 && (
              <Text style={styles.body}>
                Complete a set to see accuracy by topic.
              </Text>
            )}
            {data.topics.map(({ topic, correct, answered }) => {
              const percent = Math.round((100 * correct) / answered);
              return (
                <View key={topic} style={styles.metric}>
                  <View style={styles.row}>
                    <Text style={[styles.label, styles.flex]}>{topic}</Text>
                    <Text style={styles.score}>{percent}%</Text>
                  </View>
                  <View
                    style={styles.track}
                    accessibilityRole="progressbar"
                    accessibilityLabel={`${topic} accuracy`}
                    accessibilityValue={{ min: 0, now: percent, max: 100 }}
                  >
                    <View style={[styles.fill, { width: `${percent}%` }]} />
                  </View>
                  <Text style={styles.body}>
                    {correct} of {answered} correct
                  </Text>
                </View>
              );
            })}
          </View>
          <View style={styles.card}>
            <Text accessibilityRole="header" style={styles.heading}>
              Recent mock scores
            </Text>
            {data.recentMocks.length === 0 && (
              <Text style={styles.body}>
                Complete a mock to see your score here.
              </Text>
            )}
            {data.recentMocks.map(
              ({ id, correctCount, questionCount, submittedAt, expired }) => (
                <View key={id} style={[styles.row, styles.mockRow]}>
                  <View style={styles.flex}>
                    <Text style={styles.label}>
                      {dateFormat.format(submittedAt)}
                    </Text>
                    <Text style={styles.body}>
                      {expired ? 'Timed out' : 'Submitted'}
                    </Text>
                  </View>
                  <Text
                    style={styles.score}
                    accessibilityLabel={`${correctCount} out of ${questionCount}`}
                  >
                    {correctCount}/{questionCount}
                  </Text>
                </View>
              ),
            )}
          </View>
        </>
      )}
    </StudyPage>
  );
}

function MistakeSession({
  ownerId,
  items,
  onExit,
}: {
  ownerId: string;
  items: readonly ReviewMistake[];
  onExit: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const item = items[index];
  if (!item) {
    return (
      <StudyPage title="Review complete">
        <View style={[styles.card, styles.reviewCard]}>
          <Text accessibilityRole="header" style={styles.heading}>
            {correctCount} of {items.length} corrected
          </Text>
          <Text style={styles.body}>
            {correctCount === items.length
              ? 'These questions are cleared from your retry list.'
              : 'Questions you missed are still available to retry.'}
          </Text>
        </View>
        <StudyButton label="Back to progress" onPress={onExit} />
      </StudyPage>
    );
  }
  return (
    <RetryQuestion
      key={index}
      ownerId={ownerId}
      item={item}
      index={index}
      total={items.length}
      onExit={onExit}
      onNext={(correct) => {
        setCorrectCount(correctCount + Number(correct));
        setIndex(index + 1);
      }}
    />
  );
}

function RetryQuestion({
  ownerId,
  item,
  index,
  total,
  onNext,
  onExit,
}: {
  ownerId: string;
  item: ReviewMistake;
  index: number;
  total: number;
  onNext: (correct: boolean) => void;
  onExit: () => void;
}) {
  const db = useSQLiteContext();
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<number | null>(null);
  const check = useMutation({
    networkMode: 'always',
    mutationFn: (option: number) =>
      checkMistakeAnswer(db, ownerId, item, option),
    onSuccess: ({ correct }) => {
      if (correct)
        void queryClient.invalidateQueries({
          queryKey: mathsProgressKey(ownerId),
        });
    },
  });

  return (
    <StudyPage
      title="Retry mistakes"
      eyebrow={
        item.source === 'mock' ? 'Mock Exam' : (item.topic ?? 'Practice')
      }
    >
      <Text style={styles.body}>
        Question {index + 1} of {total}
      </Text>
      <Text accessibilityRole="header" style={styles.prompt}>
        {item.prompt}
      </Text>
      {check.data ? (
        <>
          <AnswerFeedback
            question={check.data.question}
            submitted={check.data.selected}
            celebrate
            action={
              <ExplainAnswerButton
                question={check.data.question}
                submitted={check.data.selected}
              />
            }
          />
          <StudyButton
            label={index + 1 === total ? 'Finish review' : 'Next question'}
            onPress={() => onNext(check.data.correct)}
          />
        </>
      ) : (
        <>
          <AnswerOptions
            options={item.options}
            selected={selected}
            disabled={check.isPending}
            onSelect={setSelected}
          />
          {check.isError && (
            <Text accessibilityRole="alert" style={styles.body}>
              Could not check this answer. Try again.
            </Text>
          )}
          <StudyButton
            label={check.isPending ? 'Checking answer…' : 'Check answer'}
            disabled={selected === null || check.isPending}
            onPress={() => {
              if (selected !== null) check.mutate(selected);
            }}
          />
        </>
      )}
      <StudyButton
        label="Back to progress"
        variant="secondary"
        disabled={check.isPending}
        onPress={onExit}
      />
    </StudyPage>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: {
    borderRadius: radius.lg - 4,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
    padding: space.md,
    gap: space.xs,
  },
  reviewCard: {
    backgroundColor: color.accentSurface,
    borderColor: color.warningBorder,
    gap: space.sm,
  },
  reviewIcon: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm + 2,
    backgroundColor: color.gold,
  },
  heading: { ...type.subheadline, fontSize: 18, color: color.text },
  body: { ...type.callout, color: color.textMuted },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  metric: { paddingTop: space.xs, gap: space.xxs },
  label: { ...type.label, color: color.text },
  score: { ...type.figure, fontSize: 20, lineHeight: 24, color: color.green },
  track: {
    height: 8,
    borderRadius: 4,
    backgroundColor: color.track,
    overflow: 'hidden',
  },
  fill: { height: '100%', borderRadius: 4, backgroundColor: color.green },
  mockRow: {
    paddingVertical: space.xs,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: color.borderStrong,
  },
  prompt: {
    ...type.headline,
    fontSize: 21,
    lineHeight: 29,
    fontWeight: '600',
    color: color.text,
    marginBottom: space.xxs,
  },
});
