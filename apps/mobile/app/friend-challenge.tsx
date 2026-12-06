import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { randomUUID } from 'expo-crypto';
import { useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  changeFriendPreview,
  friendPreviewKey,
  friendPreviewQuestionCount,
  getFriendPreview,
  sampleChallengeFriends,
  type FriendPreview,
  type FriendPreviewAction,
} from '../src/data/friend-challenge-preview';
import { seniorWaecMock } from '../src/data/senior-waec-mock';
import { useAppSelector } from '../src/state/session';
import { FeatureRow } from '../src/ui/feature-page';
import { AnswerFeedback, AnswerOptions } from '../src/ui/study';
import {
  TimedButton,
  TimedPage,
  timedStyles as styles,
} from '../src/ui/timed-assessment';
import { PremiumLocked } from '../src/ui/premium-locked';
import { usePremium } from '../src/ui/use-premium';

type FriendId = (typeof sampleChallengeFriends)[number]['id'];

export default function FriendChallenge() {
  const ownerId = useAppSelector(
    (state) => state.student.session?.user.id ?? 'guest',
  );
  return <FriendChallengePreview key={ownerId} ownerId={ownerId} />;
}

function FriendChallengePreview({ ownerId }: { ownerId: string }) {
  const db = useSQLiteContext();
  const queryClient = useQueryClient();
  const router = useRouter();
  const key = friendPreviewKey(ownerId);
  const [pickingFriend, setPickingFriend] = useState(false);
  const [selectedFriend, setSelectedFriend] = useState<FriendId>();
  const access = usePremium();
  const preview = useQuery({
    queryKey: key,
    queryFn: () => getFriendPreview(db, ownerId),
    networkMode: 'always',
  });
  const action = useMutation({
    scope: { id: `friend-preview:${ownerId}` },
    networkMode: 'always',
    mutationFn: (request: FriendPreviewAction) =>
      changeFriendPreview(db, ownerId, request),
    onMutate: () => queryClient.cancelQueries({ queryKey: key }),
    onSuccess: (saved, request) => {
      queryClient.setQueryData(key, saved);
      if (request.kind === 'invite') {
        setPickingFriend(false);
        setSelectedFriend(undefined);
      }
    },
  });
  const saved = preview.data;
  const { mutate, isPending, isError } = action;

  if (saved?.status === 'playing') {
    return (
      <FriendQuestion
        key={`${saved.id}:${saved.index}`}
        run={saved}
        pending={isPending}
        failed={isError}
        onAnswer={(option) =>
          mutate({ kind: 'answer', id: saved.id, index: saved.index, option })
        }
      />
    );
  }

  if (saved?.status === 'completed' && !pickingFriend) {
    return (
      <FriendResult
        run={saved}
        onNewInvite={() => setPickingFriend(true)}
        onRankings={() =>
          router.push({
            pathname: '/leaderboards',
            params: { board: 'friends', exam: seniorWaecMock.exam },
          })
        }
      />
    );
  }

  const invitee = sampleChallengeFriends.find(
    (friend) => friend.id === selectedFriend,
  );
  const choosing = pickingFriend || !saved;
  const ready = saved?.status === 'ready';
  return (
    <TimedPage>
      <View style={styles.hero}>
        <Text style={styles.heroLabel}>Local preview · Senior WAEC</Text>
        <Text accessibilityRole="header" style={styles.heroTitle}>
          {seniorWaecMock.subject}
        </Text>
        <Text style={styles.heroDetail}>
          {friendPreviewQuestionCount} questions · Offline
        </Text>
      </View>

      {preview.isPending ? (
        <Text accessibilityLiveRegion="polite" style={styles.body}>
          Checking for a saved friend challenge…
        </Text>
      ) : preview.isError && saved === undefined ? (
        <View style={styles.card}>
          <Text accessibilityRole="alert" style={styles.error}>
            Could not load the friend challenge preview.
          </Text>
          <TimedButton label="Retry" onPress={() => void preview.refetch()} />
        </View>
      ) : choosing && access.state !== 'premium' ? (
        <PremiumLocked
          title="Starting a friend challenge is part of Premium"
          detail="Joining a friend’s invite and the weekly challenge stay free. Starting your own head-to-head challenge needs Premium."
          access={access}
        />
      ) : choosing ? (
        <View style={styles.card}>
          <Text accessibilityRole="header" style={styles.heading}>
            Choose a sample friend
          </Text>
          <Text style={styles.body}>
            The invite and the sample friend’s reply stay on this device.
          </Text>
          {sampleChallengeFriends.map((friend) => (
            <FeatureRow
              key={friend.id}
              title={friend.name}
              icon="person-outline"
              selected={selectedFriend === friend.id}
              disabled={isPending}
              onPress={() => {
                action.reset();
                setSelectedFriend(friend.id);
              }}
            />
          ))}
          {invitee && (
            <Text style={styles.body}>
              Invite {invitee.name} to a short Maths set.
            </Text>
          )}
          <TimedButton
            label={isPending ? 'Saving sample invite…' : 'Send sample invite'}
            disabled={!invitee || isPending}
            onPress={() => {
              if (invitee)
                mutate({
                  kind: 'invite',
                  id: randomUUID(),
                  friendId: invitee.id,
                });
            }}
          />
          {pickingFriend && (
            <TimedButton
              label="Back to result"
              variant="secondary"
              disabled={isPending}
              onPress={() => {
                action.reset();
                setPickingFriend(false);
                setSelectedFriend(undefined);
              }}
            />
          )}
        </View>
      ) : (
        <View style={styles.card}>
          <Text accessibilityRole="header" style={styles.heading}>
            {ready ? 'Sample invite accepted' : 'Sample invite sent'}
          </Text>
          <Text style={styles.body}>
            {ready
              ? `${saved.friend.name} is ready. Submit each answer to move to the next question.`
              : `Waiting for ${saved.friend.name} in this preview. Simulate a reply to continue.`}
          </Text>
          <TimedButton
            label={ready ? 'Start friend challenge' : 'Simulate acceptance'}
            disabled={isPending}
            onPress={() =>
              mutate({ kind: ready ? 'start' : 'accept', id: saved.id })
            }
          />
        </View>
      )}
      {isError && (
        <Text accessibilityRole="alert" style={styles.error}>
          Could not save this step. Try again.
        </Text>
      )}
    </TimedPage>
  );
}

function FriendQuestion({
  run,
  pending,
  failed,
  onAnswer,
}: {
  run: Extract<FriendPreview, { status: 'playing' }>;
  pending: boolean;
  failed: boolean;
  onAnswer: (option: number) => void;
}) {
  const [option, setOption] = useState<number | null>(null);
  const lastQuestion = run.index + 1 === friendPreviewQuestionCount;
  return (
    <TimedPage>
      <View style={styles.card}>
        <Text style={styles.meta}>Preview with {run.friend.name}</Text>
        <Text style={styles.body}>
          Question {run.index + 1} of {friendPreviewQuestionCount}
        </Text>
        <Text accessibilityRole="header" style={styles.heading}>
          {run.question.prompt}
        </Text>
        <AnswerOptions
          options={run.question.options}
          selected={option}
          disabled={pending}
          onSelect={setOption}
        />
      </View>
      {failed && (
        <Text accessibilityRole="alert" style={styles.error}>
          Could not save this answer. Try again.
        </Text>
      )}
      <TimedButton
        label={lastQuestion ? 'Finish challenge' : 'Submit answer'}
        disabled={option === null || pending}
        onPress={() => {
          if (option !== null) onAnswer(option);
        }}
      />
    </TimedPage>
  );
}

const outcomeTitles = {
  win: 'You won the preview',
  draw: 'It’s a draw',
  loss: 'Sample friend wins',
};

function FriendResult({
  run,
  onNewInvite,
  onRankings,
}: {
  run: Extract<FriendPreview, { status: 'completed' }>;
  onNewInvite: () => void;
  onRankings: () => void;
}) {
  const total = run.questions.length;
  return (
    <TimedPage>
      <View style={styles.hero}>
        <Text style={styles.heroLabel}>Friend challenge preview</Text>
        <Text accessibilityRole="header" style={styles.heroTitle}>
          {outcomeTitles[run.outcome]}
        </Text>
      </View>
      <View style={styles.card}>
        <View style={scoreStyles.row}>
          <Text style={scoreStyles.label}>Your score</Text>
          <Text style={styles.meta}>
            {run.correctCount}/{total}
          </Text>
        </View>
        <View style={scoreStyles.row}>
          <Text style={scoreStyles.label}>
            {run.friend.name} · sample score
          </Text>
          <Text style={styles.meta}>
            {run.friendCorrectCount}/{total}
          </Text>
        </View>
      </View>
      <TimedButton label="View rankings" onPress={onRankings} />
      <TimedButton
        label="New sample invite"
        variant="secondary"
        onPress={onNewInvite}
      />
      <Text accessibilityRole="header" style={styles.heading}>
        Worked solutions
      </Text>
      {run.questions.map((question, index) => (
        <View key={question.prompt} style={scoreStyles.review}>
          <Text accessibilityRole="header" style={styles.heading}>
            {index + 1}. {question.prompt}
          </Text>
          <AnswerFeedback question={question} submitted={run.answers[index]!} />
        </View>
      ))}
    </TimedPage>
  );
}

const scoreStyles = StyleSheet.create({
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
