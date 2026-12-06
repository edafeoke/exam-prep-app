import type { FriendChallengeView } from '@exam-prep/shared-types';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useRef, useState } from 'react';
import { Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { appName } from '../src/brand';
import {
  challengeInviteMessage,
  challengeInviteUrl,
  challengeOutcome,
  challengeQuestionCount,
  challengeQuestions,
  challengeScore,
  challengeSubject,
  normalizeInviteCode,
  playerLabels,
  readChallengeAnswers,
  saveChallengeAnswer,
} from '../src/data/friend-challenge';
import type { MockSolution } from '../src/data/senior-waec-mock';
import { useAppSelector } from '../src/state/session';
import { FeatureRow } from '../src/ui/feature-page';
import { haptic } from '../src/ui/motion';
import { AnswerFeedback, AnswerOptions } from '../src/ui/study';
import { color, radius, space, type } from '../src/ui/theme';
import {
  TimedButton,
  TimedPage,
  timedStyles as styles,
} from '../src/ui/timed-assessment';
import {
  useFriendChallenge,
  useFriendChallengeActions,
  useFriendChallenges,
} from '../src/ui/use-friend-challenges';
import { usePremium } from '../src/ui/use-premium';

const websiteUrl = process.env.EXPO_PUBLIC_WEBSITE_URL;

export default function FriendChallenge() {
  const params = useLocalSearchParams<{ code?: string; id?: string }>();
  const session = useAppSelector((state) => state.student.session);
  const [openId, setOpenId] = useState(params.id);
  // A new invite link opened while the screen is showing replaces the old one.
  useEffect(() => {
    if (params.code) setOpenId(undefined);
  }, [params.code]);

  if (!session) return <SignInFirst />;
  return openId ? (
    <ChallengeDetail
      key={openId}
      id={openId}
      ownerId={session.user.id}
      onBack={() => setOpenId(undefined)}
    />
  ) : (
    <ChallengeHome initialCode={params.code} onOpen={setOpenId} />
  );
}

function SignInFirst() {
  const router = useRouter();
  return (
    <TimedPage>
      <Hero label="Friend challenge" title="Play your friends" />
      <View style={styles.card}>
        <Text accessibilityRole="header" style={styles.heading}>
          Sign in to play with friends
        </Text>
        <Text style={styles.body}>
          Challenges are saved to your account so your friends can see the
          result.
        </Text>
        <TimedButton
          label="Sign in to your account"
          onPress={() => router.push('/auth')}
        />
      </View>
    </TimedPage>
  );
}

function Hero({ label, title }: { label: string; title: string }) {
  return (
    <View style={styles.hero}>
      <Text style={styles.heroLabel}>{label}</Text>
      <Text accessibilityRole="header" style={styles.heroTitle}>
        {title}
      </Text>
      <Text style={styles.heroDetail}>
        {challengeQuestionCount} {challengeSubject} questions · Same questions
        for everyone
      </Text>
    </View>
  );
}

const stateText = {
  waiting: 'Waiting for a friend to join',
  playing: 'Friends are playing',
  finished: 'Finished',
  expired: 'Ended',
} as const;

function ChallengeHome({
  initialCode,
  onOpen,
}: {
  initialCode?: string;
  onOpen: (id: string) => void;
}) {
  const router = useRouter();
  const access = usePremium();
  const list = useFriendChallenges();
  const { create, join } = useFriendChallengeActions();
  const [code, setCode] = useState(initialCode ?? '');
  const normalized = normalizeInviteCode(code);
  const premium = access.state === 'premium';

  return (
    <TimedPage>
      <Hero label="Friend challenge" title="Play your friends" />

      <View style={styles.card}>
        <Text accessibilityRole="header" style={styles.heading}>
          Join a friend’s challenge
        </Text>
        <Text style={styles.body}>
          Enter the code your friend sent you. Joining is free.
        </Text>
        <TextInput
          accessibilityLabel="Invite code"
          value={code}
          onChangeText={(value) => {
            join.reset();
            setCode(value);
          }}
          placeholder="ABCD-2345"
          placeholderTextColor={color.muted}
          selectionColor={color.brand}
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={12}
          returnKeyType="go"
          onSubmitEditing={() => {
            if (normalized)
              join.mutate(normalized, { onSuccess: (c) => onOpen(c.id) });
          }}
          style={local.input}
        />
        {join.isError && (
          <Text accessibilityRole="alert" style={styles.error}>
            {join.error.message}
          </Text>
        )}
        <TimedButton
          label={join.isPending ? 'Joining…' : 'Join challenge'}
          disabled={!normalized || join.isPending}
          onPress={() => {
            if (normalized)
              join.mutate(normalized, { onSuccess: (c) => onOpen(c.id) });
          }}
        />
      </View>

      <View style={styles.card}>
        <Text accessibilityRole="header" style={styles.heading}>
          Start a challenge
        </Text>
        {premium ? (
          <>
            <Text style={styles.body}>
              Get a code to send to your friends. They have 3 days to play.
            </Text>
            {create.isError && (
              <Text accessibilityRole="alert" style={styles.error}>
                {create.error.message}
              </Text>
            )}
            <TimedButton
              label={create.isPending ? 'Creating…' : 'Start a challenge'}
              disabled={create.isPending}
              onPress={() =>
                create.mutate(undefined, {
                  onSuccess: (challenge) => {
                    haptic.success();
                    onOpen(challenge.id);
                  },
                })
              }
            />
          </>
        ) : access.state === 'checking' ? (
          <Text accessibilityLiveRegion="polite" style={styles.body}>
            Checking your plan…
          </Text>
        ) : (
          <>
            <Text style={styles.body}>
              Starting your own challenge is part of Premium. Joining a friend’s
              challenge stays free.
            </Text>
            <TimedButton
              label="About Premium"
              variant="secondary"
              onPress={() => router.push('/subscription')}
            />
          </>
        )}
      </View>

      {list.data && list.data.length > 0 && (
        <>
          <Text accessibilityRole="header" style={styles.heading}>
            Your challenges
          </Text>
          {list.data.map((challenge) => (
            <FeatureRow
              key={challenge.id}
              title={`Code ${challenge.code}`}
              description={summary(challenge)}
              icon={
                challenge.state === 'finished'
                  ? 'trophy-outline'
                  : 'people-outline'
              }
              onPress={() => onOpen(challenge.id)}
            />
          ))}
        </>
      )}
      {list.isError && (
        <Text accessibilityRole="alert" style={styles.error}>
          Could not load your challenges. Check your connection.
        </Text>
      )}
    </TimedPage>
  );
}

function summary(challenge: FriendChallengeView) {
  const you = challenge.players.find((player) => player.you);
  const friends = challenge.players.length - 1;
  const people = friends === 1 ? '1 friend' : `${friends} friends`;
  if (challenge.state === 'finished') {
    const outcome = challengeOutcome(challenge.players);
    return outcome
      ? `${outcomeTitle(outcome, friends)} · ${people}`
      : 'Finished';
  }
  if (challenge.state === 'expired') return 'Ended';
  if (!you?.finished) return `Your turn · ${people}`;
  return `${stateText[challenge.state]} · ${people}`;
}

function ChallengeDetail({
  id,
  ownerId,
  onBack,
}: {
  id: string;
  ownerId: string;
  onBack: () => void;
}) {
  const db = useSQLiteContext();
  const queryClient = useQueryClient();
  const challenge = useFriendChallenge(id);
  const answersKey = ['friend-challenge-answers', ownerId, id];
  const answers = useQuery({
    queryKey: answersKey,
    queryFn: () => readChallengeAnswers(db, ownerId, id),
    networkMode: 'always',
  });
  const { submitScore } = useFriendChallengeActions();
  const view = challenge.data;
  const questions = view ? challengeQuestions(view) : null;
  const you = view?.players.find((player) => player.you);
  const given = answers.data ?? [];
  const canPlay =
    view && you && !you.finished && view.state !== 'expired' && questions;
  const allAnswered = questions ? given.length >= questions.length : false;

  // Send the score as soon as the last answer is saved.
  const sent = useRef(false);
  useEffect(() => {
    if (!canPlay || !allAnswered || !questions || sent.current) return;
    sent.current = true;
    // Sent once; after a failure the student retries with the button.
    submitScore.mutate({ id, score: challengeScore(questions, given) });
  }, [canPlay, allAnswered, questions, given, id, submitScore]);

  if (challenge.isPending || answers.isPending) {
    return (
      <TimedPage>
        <Text accessibilityLiveRegion="polite" style={styles.body}>
          Opening the challenge…
        </Text>
      </TimedPage>
    );
  }
  if (!view) {
    return (
      <TimedPage>
        <View style={styles.card}>
          <Text accessibilityRole="alert" style={styles.error}>
            Could not open this challenge. Check your connection.
          </Text>
          <TimedButton label="Retry" onPress={() => void challenge.refetch()} />
          <TimedButton label="Back" variant="secondary" onPress={onBack} />
        </View>
      </TimedPage>
    );
  }
  if (!questions) {
    return (
      <TimedPage>
        <View style={styles.card}>
          <Text accessibilityRole="header" style={styles.heading}>
            Update the app to play
          </Text>
          <Text style={styles.body}>
            This challenge uses questions that aren’t in your version of{' '}
            {appName} yet.
          </Text>
          <TimedButton label="Back" variant="secondary" onPress={onBack} />
        </View>
      </TimedPage>
    );
  }

  if (canPlay && !allAnswered) {
    return (
      <ChallengeQuestion
        key={given.length}
        question={questions[given.length]!}
        index={given.length}
        total={questions.length}
        onAnswer={async (option) => {
          const saved = await saveChallengeAnswer(
            db,
            ownerId,
            id,
            given.length,
            option,
          );
          queryClient.setQueryData(answersKey, saved);
        }}
      />
    );
  }

  if (canPlay && allAnswered) {
    return (
      <TimedPage>
        <View style={styles.card}>
          <Text accessibilityLiveRegion="polite" style={styles.heading}>
            {submitScore.isError
              ? 'Could not save your score'
              : 'Saving your score…'}
          </Text>
          {submitScore.isError && (
            <>
              <Text style={styles.body}>{submitScore.error.message}</Text>
              <TimedButton
                label="Try again"
                onPress={() =>
                  submitScore.mutate({
                    id,
                    score: challengeScore(questions, given),
                  })
                }
              />
            </>
          )}
        </View>
      </TimedPage>
    );
  }

  return (
    <ChallengeResult
      view={view}
      questions={questions}
      answers={given}
      onBack={onBack}
    />
  );
}

function ChallengeQuestion({
  question,
  index,
  total,
  onAnswer,
}: {
  question: MockSolution;
  index: number;
  total: number;
  onAnswer: (option: number) => Promise<void>;
}) {
  const [option, setOption] = useState<number | null>(null);
  const [state, setState] = useState<'idle' | 'saving' | 'failed'>('idle');
  return (
    <TimedPage>
      <View style={styles.card}>
        <Text style={styles.meta}>Friend challenge</Text>
        <Text style={styles.body}>
          Question {index + 1} of {total}
        </Text>
        <Text accessibilityRole="header" style={styles.heading}>
          {question.prompt}
        </Text>
        <AnswerOptions
          options={question.options}
          selected={option}
          disabled={state === 'saving'}
          onSelect={setOption}
        />
      </View>
      {state === 'failed' && (
        <Text accessibilityRole="alert" style={styles.error}>
          Could not save this answer. Try again.
        </Text>
      )}
      <TimedButton
        label={index + 1 === total ? 'Finish challenge' : 'Next question'}
        disabled={option === null || state === 'saving'}
        onPress={() => {
          if (option === null) return;
          setState('saving');
          onAnswer(option).catch(() => setState('failed'));
        }}
      />
    </TimedPage>
  );
}

const outcomeTitles = {
  win: 'You won',
  draw: 'It’s a draw',
  loss: 'Your friend won',
} as const;

function outcomeTitle(outcome: keyof typeof outcomeTitles, friends: number) {
  return outcome === 'loss' && friends > 1
    ? 'A friend won'
    : outcomeTitles[outcome];
}

function ChallengeResult({
  view,
  questions,
  answers,
  onBack,
}: {
  view: FriendChallengeView;
  questions: readonly MockSolution[];
  answers: readonly number[];
  onBack: () => void;
}) {
  const labels = playerLabels(view.players);
  const outcome =
    view.state === 'finished' ? challengeOutcome(view.players) : null;
  const you = view.players.find((player) => player.you);
  const open = view.state === 'waiting' || view.state === 'playing';
  const title = outcome
    ? outcomeTitle(outcome, view.players.length - 1)
    : view.state === 'expired'
      ? 'This challenge has ended'
      : view.state === 'waiting'
        ? 'Invite your friends'
        : 'Waiting for your friends';
  const message = challengeInviteMessage({
    appName,
    code: view.code,
    link: challengeInviteUrl(websiteUrl, view.code),
  });

  return (
    <TimedPage>
      <Hero label={`Code ${view.code}`} title={title} />
      {open && (
        <View style={styles.card}>
          <Text style={styles.body}>
            {view.state === 'waiting'
              ? 'Send this code to your friends. The result appears here when they’ve played.'
              : you?.finished
                ? 'You’ve played. Scores appear as your friends finish.'
                : 'Your friends are playing.'}
          </Text>
          <Text
            selectable
            accessibilityLabel={`Invite code ${view.code}`}
            style={local.code}
          >
            {view.code}
          </Text>
          <TimedButton
            label="Share invite"
            onPress={() => void Share.share({ message })}
          />
        </View>
      )}
      <View style={styles.card}>
        <Text accessibilityRole="header" style={styles.heading}>
          Players
        </Text>
        {view.players.map((player, index) => (
          <View key={index} style={local.row}>
            <Text style={local.label}>
              {labels[index]}
              {player.creator && !player.you ? ' · started it' : ''}
            </Text>
            <Text style={styles.meta}>
              {player.score !== null
                ? `${player.score}/${questions.length}`
                : player.finished
                  ? 'Played'
                  : 'Not played yet'}
            </Text>
          </View>
        ))}
      </View>
      <TimedButton
        label="All challenges"
        variant="secondary"
        onPress={onBack}
      />
      {answers.length === questions.length && (
        <>
          <Text accessibilityRole="header" style={styles.heading}>
            Worked solutions
          </Text>
          {questions.map((question, index) => (
            <View key={question.prompt} style={local.review}>
              <Text accessibilityRole="header" style={styles.heading}>
                {index + 1}. {question.prompt}
              </Text>
              <AnswerFeedback question={question} submitted={answers[index]!} />
            </View>
          ))}
        </>
      )}
    </TimedPage>
  );
}

const local = StyleSheet.create({
  input: {
    ...type.headline,
    color: color.text,
    letterSpacing: 2,
    textAlign: 'center',
    borderWidth: 1.5,
    borderColor: color.borderStrong,
    borderRadius: radius.sm,
    paddingVertical: space.sm,
    backgroundColor: color.surface,
  },
  code: {
    ...type.title,
    color: color.brand,
    letterSpacing: 3,
    textAlign: 'center',
    paddingVertical: space.xs,
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: 12,
    rowGap: 4,
  },
  label: { ...styles.body, flexShrink: 1 },
  review: { gap: 8 },
});
