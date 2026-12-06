import { useQuery } from '@tanstack/react-query';
import { useSQLiteContext } from 'expo-sqlite';
import { practiceProgressKey } from '../data/practice-store';
import { getStreakSummary } from '../data/streak';
import { usePremium } from './use-premium';

/** Keyed under practice progress, so every saved answer refreshes it. */
export const streakKey = (ownerId: string, premium: boolean) =>
  [...practiceProgressKey(ownerId), 'streak', premium] as const;

export function useStreak(ownerId: string) {
  const db = useSQLiteContext();
  const access = usePremium();
  const premium = access.state === 'premium';
  return useQuery({
    queryKey: streakKey(ownerId, premium),
    queryFn: () => getStreakSummary(db, ownerId, { premium }),
    // Wait for the Premium answer so a freeze is not missed while checking.
    enabled: access.state !== 'checking',
    networkMode: 'always',
    refetchInterval: 60_000,
  });
}
