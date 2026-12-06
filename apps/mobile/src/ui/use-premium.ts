import type { PremiumStatus } from '@exam-prep/shared-types';
import { useQuery } from '@tanstack/react-query';
import { useSQLiteContext } from 'expo-sqlite';
import { apiRequest } from '../data/api';
import {
  freePracticeQuestionsPerDay,
  hasPremium,
  premiumStatusKey,
  readCachedPremium,
  writeCachedPremium,
} from '../data/premium';
import { useAppSelector } from '../state/session';

export interface PremiumAccess {
  /** `checking` only until the first answer, from the API or this device. */
  state: 'checking' | 'free' | 'premium';
  status: PremiumStatus | null;
  signedIn: boolean;
  /** Daily free practice allowance per subject, or null when unlimited. */
  practiceLimit: number | null;
  refresh: () => Promise<unknown>;
  refreshing: boolean;
  /** The last refresh could not reach the API. */
  offline: boolean;
}

/**
 * Premium is bought outside the app; this only asks the API whether it is
 * active, and keeps the last answer on the device for offline study.
 */
export function usePremium(): PremiumAccess {
  const db = useSQLiteContext();
  const session = useAppSelector((state) => state.student.session);
  const ownerId = session?.user.id ?? 'guest';
  const accessToken = session?.accessToken;
  const query = useQuery({
    queryKey: premiumStatusKey(ownerId),
    enabled: Boolean(accessToken),
    networkMode: 'always',
    staleTime: 5 * 60_000,
    retry: false,
    queryFn: async () => {
      try {
        const status = await apiRequest<PremiumStatus>('subscriptions/me', {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        await writeCachedPremium(db, ownerId, status);
        return { status, offline: false };
      } catch (error) {
        const cached = await readCachedPremium(db, ownerId);
        if (cached) return { status: cached, offline: true };
        throw error;
      }
    },
  });

  const status = query.data?.status ?? null;
  const premium = hasPremium(status);
  const state = !accessToken
    ? 'free'
    : query.isPending
      ? 'checking'
      : premium
        ? 'premium'
        : 'free';
  return {
    state,
    status,
    signedIn: Boolean(accessToken),
    practiceLimit: premium ? null : freePracticeQuestionsPerDay,
    refresh: query.refetch,
    refreshing: query.isFetching,
    offline: query.isError || Boolean(query.data?.offline),
  };
}
