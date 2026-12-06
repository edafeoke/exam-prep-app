import type { FriendChallengeView } from '@exam-prep/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../data/api';
import {
  challengeExam,
  defaultChallengeSet,
  pickChallengeQuestions,
} from '../data/friend-challenge';
import { useAppSelector } from '../state/session';

export const friendChallengesKey = (ownerId: string) =>
  ['friend-challenges', ownerId] as const;
export const friendChallengeKey = (ownerId: string, id: string) =>
  [...friendChallengesKey(ownerId), id] as const;

function useAuth() {
  const session = useAppSelector((state) => state.student.session);
  const ownerId = session?.user.id ?? 'guest';
  const token = session?.accessToken;
  const send = <T>(path: string, body?: unknown) =>
    apiRequest<T>(path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  return { ownerId, token, send };
}

/** Your latest friend challenges, newest first. */
export function useFriendChallenges() {
  const { ownerId, token, send } = useAuth();
  return useQuery({
    queryKey: friendChallengesKey(ownerId),
    enabled: Boolean(token),
    queryFn: () => send<FriendChallengeView[]>('challenges'),
  });
}

/** One challenge, refreshed while friends are still joining or playing. */
export function useFriendChallenge(id: string) {
  const { ownerId, token, send } = useAuth();
  return useQuery({
    queryKey: friendChallengeKey(ownerId, id),
    enabled: Boolean(token),
    queryFn: () => send<FriendChallengeView>(`challenges/${id}`),
    refetchInterval: (query) => {
      const state = query.state.data?.state;
      return state === 'waiting' || state === 'playing' ? 15_000 : false;
    },
  });
}

export function useFriendChallengeActions() {
  const queryClient = useQueryClient();
  const { ownerId, send } = useAuth();
  const remember = (challenge: FriendChallengeView) => {
    queryClient.setQueryData(
      friendChallengeKey(ownerId, challenge.id),
      challenge,
    );
    void queryClient.invalidateQueries({
      queryKey: friendChallengesKey(ownerId),
      exact: true,
    });
  };
  const create = useMutation({
    mutationFn: () =>
      send<FriendChallengeView>('challenges', {
        exam: challengeExam,
        questionSet: defaultChallengeSet,
        questionIndices: pickChallengeQuestions(),
      }),
    onSuccess: remember,
  });
  const join = useMutation({
    mutationFn: (code: string) =>
      send<FriendChallengeView>('challenges/join', { code }),
    onSuccess: remember,
  });
  const submitScore = useMutation({
    mutationFn: ({ id, score }: { id: string; score: number }) =>
      send<FriendChallengeView>(`challenges/${id}/score`, { score }),
    onSuccess: remember,
  });
  return { create, join, submitScore };
}
