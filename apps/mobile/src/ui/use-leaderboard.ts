import type {
  ExamSlug,
  Leaderboard,
  LeaderboardMe,
  LeaderboardPeriod,
} from '@exam-prep/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../data/api';
import { useAppSelector } from '../state/session';

/** The public list for an exam. Anyone can see it. */
export function useLeaderboard(
  exam: ExamSlug | null,
  period: LeaderboardPeriod,
) {
  return useQuery({
    queryKey: ['leaderboard', exam, period] as const,
    enabled: Boolean(exam),
    queryFn: () =>
      apiRequest<Leaderboard>(`leaderboards?exam=${exam}&period=${period}`),
  });
}

/** Your place and settings, and the action that changes them. */
export function useMyLeaderboard(
  exam: ExamSlug | null,
  period: LeaderboardPeriod,
) {
  const session = useAppSelector((state) => state.student.session);
  const queryClient = useQueryClient();
  const token = session?.accessToken;
  const ownerId = session?.user.id ?? 'guest';
  const me = useQuery({
    queryKey: ['leaderboard-me', ownerId, exam, period] as const,
    enabled: Boolean(token && exam),
    queryFn: () =>
      apiRequest<LeaderboardMe>(
        `leaderboards/me?exam=${exam}&period=${period}`,
        { headers: { Authorization: `Bearer ${token}` } },
      ),
  });
  const update = useMutation({
    mutationFn: (change: { optIn?: boolean; publicName?: string | null }) =>
      apiRequest<Pick<LeaderboardMe, 'optedIn' | 'publicName' | 'shownName'>>(
        'leaderboards/me',
        {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(change),
        },
      ),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['leaderboard-me'] }),
        queryClient.invalidateQueries({ queryKey: ['leaderboard'] }),
      ]),
  });
  return { signedIn: Boolean(token), me, update };
}
