import { examNames } from '@exam-prep/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { randomUUID } from 'expo-crypto';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Text, View } from 'react-native';
import {
  beginMockAttempt,
  getMockOverview,
  loadMockResult,
  mockOverviewKey,
  saveMockAnswer,
  submitMockAttempt,
} from '../../src/data/mock-store';
import { currentMathsMock } from '../../src/data/question-pack-store';
import {
  studyContentFor,
  type ExamContent,
} from '../../src/data/study-content';
import type { TimedAttempt } from '../../src/data/timed-assessment';
import { useAppSelector } from '../../src/state/session';
import { color } from '../../src/ui/theme';
import {
  QuestionPackDownload,
  useInstalledQuestionPack,
} from '../../src/ui/question-pack-download';

import {
  TimedAttemptScreen,
  TimedButton,
  TimedPage,
  TimedResultScreen,
  timedStyles as styles,
} from '../../src/ui/timed-assessment';
import { DecorativeIcon } from '../../src/ui/decorative-icon';
import { PremiumLocked } from '../../src/ui/premium-locked';
import { usePremium } from '../../src/ui/use-premium';

type Attempt = TimedAttempt;
type MockAction =
  | { kind: 'open' }
  | { kind: 'answer'; id: string; question: number; option: number }
  | { kind: 'submit' | 'review'; id: string };

export default function MockExams() {
  const exam = useAppSelector((state) => state.student.exam);
  const ownerId = useAppSelector(
    (state) => state.student.session?.user.id ?? 'guest',
  );
  const router = useRouter();
  const access = usePremium();

  const content = studyContentFor(exam);
  if (!content) {
    return (
      <TimedPage>
        <Text accessibilityRole="header" style={styles.heading}>
          {exam ? `${examNames[exam]} mocks are coming` : 'Timed Maths mock'}
        </Text>
        <Text style={styles.body}>
          {exam
            ? `Mock exams for ${examNames[exam]} are on the way. Junior WAEC and Senior WAEC mocks are ready now.`
            : 'Choose your exam to try a timed mock offline.'}
        </Text>
        {(!exam || ownerId === 'guest') && (
          <TimedButton
            label={exam ? 'Change exam' : 'Choose an exam'}
            onPress={() => router.push('/exam-selection')}
          />
        )}
      </TimedPage>
    );
  }
  if (access.state !== 'premium') {
    return (
      <TimedPage>
        <Text accessibilityRole="header" style={styles.heading}>
          Timed {content.subject} mock
        </Text>
        <PremiumLocked
          title="Mock exams are part of Premium"
          detail="Sit full timed mocks under exam conditions and review every answer afterwards. Practice stays free every day."
          access={access}
        />
      </TimedPage>
    );
  }
  return (
    <ExamMock
      key={`${ownerId}:${content.exam}`}
      ownerId={ownerId}
      content={content}
    />
  );
}

function ExamMock({
  ownerId,
  content,
}: {
  ownerId: string;
  content: ExamContent;
}) {
  const { exam: supportedExam, subject } = content;
  const db = useSQLiteContext();
  const installed = useInstalledQuestionPack();
  const queryClient = useQueryClient();
  const router = useRouter();
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const key = mockOverviewKey(ownerId, supportedExam);
  const overview = useQuery({
    queryKey: key,
    queryFn: () => getMockOverview(db, ownerId, supportedExam),
    enabled: attempt === null,
    networkMode: 'always',
  });
  const { refetch } = overview;
  const inMenu = attempt === null;
  useFocusEffect(
    useCallback(() => {
      if (inMenu) void refetch();
    }, [inMenu, refetch]),
  );

  const action = useMutation({
    networkMode: 'always',
    scope: { id: `mock:${ownerId}` },
    mutationFn: (request: MockAction): Promise<Attempt> => {
      switch (request.kind) {
        case 'open':
          return beginMockAttempt(
            db,
            ownerId,
            randomUUID(),
            undefined,
            supportedExam,
          );
        case 'answer':
          return saveMockAnswer(
            db,
            ownerId,
            request.id,
            request.question,
            request.option,
          );
        case 'submit':
          return submitMockAttempt(db, ownerId, request.id);
        case 'review':
          return loadMockResult(db, ownerId, request.id);
      }
    },
    onSuccess: (saved, request) => {
      setAttempt(saved);
      if (
        request.kind === 'open' ||
        (request.kind !== 'review' && saved.status !== 'in-progress')
      ) {
        void queryClient.invalidateQueries({ queryKey: key });
      }
    },
  });
  const { mutate } = action;
  const activeId = attempt?.status === 'in-progress' ? attempt.id : null;
  const expire = useCallback(() => {
    if (activeId) mutate({ kind: 'submit', id: activeId });
  }, [activeId, mutate]);

  function showMenu() {
    action.reset();
    setAttempt(null);
  }

  if (attempt?.status === 'in-progress') {
    return (
      <TimedAttemptScreen
        key={attempt.id}
        attempt={attempt}
        pending={action.isPending}
        failedAction={
          action.isError
            ? action.variables?.kind === 'submit'
              ? 'submit'
              : 'answer'
            : undefined
        }
        onAnswer={(question, option) =>
          mutate({ kind: 'answer', id: attempt.id, question, option })
        }
        onSubmit={expire}
        onExit={showMenu}
      />
    );
  }
  if (attempt) {
    return (
      <TimedResultScreen
        key={attempt.id}
        attempt={attempt}
        subject={subject}
        finishedTitle="Mock complete"
        showAnswerReview
        returnLabel="Back to Mock Exams"
        primaryAction={{
          label: 'Back to Home',
          onPress: () => router.navigate('/home'),
        }}
        onExit={showMenu}
      />
    );
  }

  const { questions, durationMinutes } = currentMathsMock(
    installed.data,
    supportedExam,
  );
  const latest = overview.data?.latestScore;
  const hasActiveAttempt = overview.data?.hasActiveAttempt ?? false;

  return (
    <TimedPage>
      <View style={styles.hero}>
        <View style={styles.heroIcon}>
          <DecorativeIcon
            name="clipboard-outline"
            size={25}
            color={color.gold}
          />
        </View>
        <Text style={styles.heroLabel}>{examNames[supportedExam]}</Text>
        <Text accessibilityRole="header" style={styles.heroTitle}>
          {subject}
        </Text>
        <Text style={styles.heroDetail}>
          {questions.length} questions · {durationMinutes} minutes · Offline
        </Text>
      </View>
      <View style={styles.card}>
        <Text accessibilityRole="header" style={styles.heading}>
          Timed mock
        </Text>
        <Text style={styles.body}>
          Work through a short set of original questions. You can skip questions
          and change answers before submission.
        </Text>
        <Text style={styles.body}>
          The timer keeps running when you leave. Worked solutions appear after
          submission.
        </Text>
        {overview.isPending ? (
          <Text accessibilityLiveRegion="polite" style={styles.body}>
            Checking for saved attempts…
          </Text>
        ) : overview.isError ? (
          <>
            <Text accessibilityRole="alert" style={styles.error}>
              Could not load saved attempts.
            </Text>
            <TimedButton
              label="Retry"
              onPress={() => void overview.refetch()}
            />
          </>
        ) : (
          <TimedButton
            label={hasActiveAttempt ? 'Resume mock' : 'Start timed mock'}
            disabled={action.isPending}
            onPress={() => mutate({ kind: 'open' })}
          />
        )}
        {action.isError && (
          <Text accessibilityRole="alert" style={styles.error}>
            Could not open the mock. Try again.
          </Text>
        )}
      </View>
      {content.downloadablePack && <QuestionPackDownload />}
      {latest && (
        <View style={styles.card}>
          <Text accessibilityRole="header" style={styles.heading}>
            Latest result · {latest.correctCount}/{latest.questionCount}
          </Text>
          <TimedButton
            label="Review latest result"
            variant="secondary"
            disabled={action.isPending}
            onPress={() => mutate({ kind: 'review', id: latest.id })}
          />
        </View>
      )}
    </TimedPage>
  );
}
