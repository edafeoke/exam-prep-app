import { useMutation, useQuery } from '@tanstack/react-query';
import { examNames } from '@exam-prep/shared-types';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import homeAvatar from '../../assets/home-avatar.png';
import { getSelectedExam } from '../../src/data/database';
import { availableStudySubject } from '../../src/data/exam-catalog';
import {
  getPracticeProgress,
  practiceProgressKey,
} from '../../src/data/practice-store';
import { signOutOnServer } from '../../src/state/auth';
import { unregisterPush } from '../../src/ui/use-push';
import { studentLaunchRoute } from '../../src/state/launch-route';
import {
  hydrate,
  useAppDispatch,
  useAppSelector,
  writeSession,
} from '../../src/state/session';
import {
  FeatureCard,
  FeatureGroup,
  FeaturePage,
  FeatureRow,
  featureText,
} from '../../src/ui/feature-page';
import { color, radius, space, type } from '../../src/ui/theme';
import { StudyButton } from '../../src/ui/study';
import { usePremium } from '../../src/ui/use-premium';
import { useStreak } from '../../src/ui/use-streak';
import { streakBadgeDays } from '../../src/data/streak';
import { DecorativeIcon } from '../../src/ui/decorative-icon';
import { hasStudyContent } from '../../src/data/study-content';

export default function Profile() {
  const router = useRouter();
  const database = useSQLiteContext();
  const dispatch = useAppDispatch();
  const { exam, session } = useAppSelector((state) => state.student);
  const subject = exam ? availableStudySubject[exam] : undefined;
  const ownerId = session?.user.id ?? 'guest';
  const premium = usePremium();
  const streak = useStreak(ownerId);
  const progress = useQuery({
    queryKey: [...practiceProgressKey(ownerId), exam],
    queryFn: () => getPracticeProgress(database, ownerId, exam),
    enabled: hasStudyContent(exam),
    networkMode: 'always',
  });
  const { refetch: refetchProgress } = progress;
  useFocusEffect(
    useCallback(() => {
      if (hasStudyContent(exam)) void refetchProgress();
    }, [exam, refetchProgress]),
  );

  const signOut = useMutation({
    networkMode: 'always',
    mutationFn: async () => {
      const guestExam = await getSelectedExam(database, 'guest');
      // End the session on the server too; signing out here never waits on it.
      if (session) {
        // Remove this phone first, while the session still works.
        void unregisterPush(session).finally(() => signOutOnServer(session));
      }
      await writeSession(null);
      dispatch(hydrate({ session: null, exam: guestExam }));
      router.replace(studentLaunchRoute(guestExam, false));
    },
  });
  const activity = hasStudyContent(exam) ? progress.data : undefined;
  const accuracy =
    activity && activity.answered > 0
      ? `${Math.round((activity.correct / activity.answered) * 100)}%`
      : '—';
  const days = streak.data?.streak ?? activity?.streak;
  const earned = new Set(streak.data?.badges ?? []);
  return (
    <FeaturePage
      title="Profile"
      description="Manage your exam, study activity and account."
      icon="person-circle-outline"
    >
      <FeatureCard tone="green">
        <View style={styles.identity}>
          <Image
            source={homeAvatar}
            accessibilityIgnoresInvertColors
            accessible={false}
            style={styles.avatar}
            resizeMode="contain"
          />
          <View style={styles.flex}>
            <Text accessibilityRole="header" style={featureText.heading}>
              {session ? 'Student account' : 'Guest profile'}
            </Text>
            <Text style={featureText.body}>
              Study activity is saved on this device.
            </Text>
          </View>
        </View>
      </FeatureCard>

      {activity && (
        <View style={styles.metrics}>
          <View style={styles.metric}>
            <Text style={featureText.detail}>Daily streak</Text>
            <Text style={styles.value}>
              {days} {days === 1 ? 'day' : 'days'}
            </Text>
          </View>
          <View style={styles.metric}>
            <Text style={featureText.detail}>Practice accuracy</Text>
            <Text
              accessibilityLabel={
                accuracy === '—' ? 'No completed sets' : accuracy
              }
              style={styles.value}
            >
              {accuracy}
            </Text>
          </View>
        </View>
      )}

      {streak.data && (
        <FeatureCard>
          <Text accessibilityRole="header" style={featureText.heading}>
            Streak badges
          </Text>
          <View style={styles.badges}>
            {streakBadgeDays.map((badge) => {
              const has = earned.has(badge);
              return (
                <View
                  key={badge}
                  accessible
                  accessibilityLabel={`${badge}-day badge, ${has ? 'earned' : 'not earned yet'}`}
                  style={[styles.badge, has && styles.badgeEarned]}
                >
                  <DecorativeIcon
                    name={has ? 'flame' : 'lock-closed-outline'}
                    size={24}
                    color={has ? '#F0662A' : color.textMuted}
                  />
                  <Text
                    style={[styles.badgeDays, has && styles.badgeDaysEarned]}
                  >
                    {badge}
                  </Text>
                  <Text style={featureText.detail}>days</Text>
                </View>
              );
            })}
          </View>
          <Text style={featureText.body}>
            {streak.data.nextBadge
              ? `${streak.data.nextBadge - streak.data.streak} more ${streak.data.nextBadge - streak.data.streak === 1 ? 'day' : 'days'} to your ${streak.data.nextBadge}-day badge. Answer 5 practice questions a day to keep your streak.`
              : 'You have every streak badge. Incredible consistency!'}
          </Text>
          <StudyButton
            label="Share my streak"
            variant="secondary"
            onPress={() => router.push('/share-streak')}
          />
          {premium.state === 'premium' && (
            <Text style={featureText.detail}>
              {streak.data.freezeReady
                ? 'Streak freeze ready: one missed day this week won’t break your streak.'
                : 'Streak freeze used. Another is ready within 7 days.'}
            </Text>
          )}
        </FeatureCard>
      )}

      <FeatureGroup title="Study">
        <FeatureRow
          title="Selected exam"
          description={
            exam
              ? `${examNames[exam]}\n${subject ? `${subject} · Practice and mocks` : 'Study materials pending'}`
              : 'Choose your exam'
          }
          icon="school-outline"
          onPress={
            exam && session ? undefined : () => router.push('/exam-selection')
          }
        />
        {hasStudyContent(exam) && (
          <FeatureRow
            title="View progress"
            description="Topic accuracy and mistake review"
            icon="stats-chart-outline"
            onPress={() => router.navigate('/progress')}
          />
        )}
        {hasStudyContent(exam) && (
          <FeatureRow
            title="Offline practice"
            description="Saved sets and question packs"
            icon="download-outline"
            onPress={() => router.navigate('/practice')}
          />
        )}
      </FeatureGroup>
      <FeatureGroup title="Preferences">
        <FeatureRow
          title="Notifications"
          description="Study reminders on this device"
          icon="notifications-outline"
          onPress={() => router.push('/notifications')}
        />
        <FeatureRow
          title="Settings"
          description="Study reminders and Home animations"
          icon="settings-outline"
          onPress={() => router.push('/settings')}
        />
        <FeatureRow
          title="Premium"
          description={
            premium.state === 'premium'
              ? 'Active · View your plan and student code'
              : premium.signedIn
                ? 'Free plan · View your student code'
                : 'Free plan · Sign in for a student code'
          }
          icon="ribbon-outline"
          onPress={() => router.push('/subscription')}
        />
      </FeatureGroup>
      <FeatureCard>
        <Text accessibilityRole="header" style={featureText.heading}>
          Account
        </Text>
        {signOut.isError && (
          <Text accessibilityRole="alert" style={featureText.error}>
            Could not sign out. Try again.
          </Text>
        )}
        {session ? (
          <>
            <StudyButton
              label={signOut.isPending ? 'Signing out…' : 'Sign out'}
              variant="secondary"
              disabled={signOut.isPending}
              onPress={() => signOut.mutate()}
            />
            <StudyButton
              label="Delete account"
              variant="secondary"
              onPress={() => router.push('/delete-account')}
            />
          </>
        ) : (
          <StudyButton
            label="Sign in or create an account"
            onPress={() => router.push('/auth')}
          />
        )}
      </FeatureCard>
    </FeaturePage>
  );
}

const styles = StyleSheet.create({
  identity: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  flex: { flex: 1 },
  avatar: { width: 64, height: 64 },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  metric: {
    flexGrow: 1,
    flexBasis: '44%',
    minWidth: 125,
    borderColor: color.border,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: space.md,
    gap: space.xxs,
    backgroundColor: color.surface,
  },
  value: { ...type.figure, color: color.brand },
  badges: { flexDirection: 'row', gap: space.xs },
  badge: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
    paddingVertical: space.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surfaceMuted,
  },
  badgeEarned: { backgroundColor: '#FDF4E1', borderColor: '#F2C46B' },
  badgeDays: { ...type.headline, color: color.textMuted },
  badgeDaysEarned: { color: color.text },
});
