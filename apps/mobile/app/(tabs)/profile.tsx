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
import { studentLaunchRoute } from '../../src/state/launch-route';
import {
  hydrate,
  useAppDispatch,
  useAppSelector,
  writeSession,
} from '../../src/state/session';
import {
  FeatureCard,
  FeaturePage,
  FeatureRow,
  featureText,
} from '../../src/ui/feature-page';
import { homePalette as color } from '../../src/ui/home-palette';
import { StudyButton } from '../../src/ui/study';

export default function Profile() {
  const router = useRouter();
  const database = useSQLiteContext();
  const dispatch = useAppDispatch();
  const { exam, session } = useAppSelector((state) => state.student);
  const subject = exam ? availableStudySubject[exam] : undefined;
  const ownerId = session?.user.id ?? 'guest';
  const progress = useQuery({
    queryKey: [...practiceProgressKey(ownerId), exam],
    queryFn: () => getPracticeProgress(database, ownerId, exam),
    enabled: exam === 'senior-waec',
    networkMode: 'always',
  });
  const { refetch: refetchProgress } = progress;
  useFocusEffect(
    useCallback(() => {
      if (exam === 'senior-waec') void refetchProgress();
    }, [exam, refetchProgress]),
  );

  const signOut = useMutation({
    networkMode: 'always',
    mutationFn: async () => {
      const guestExam = await getSelectedExam(database, 'guest');
      await writeSession(null);
      dispatch(hydrate({ session: null, exam: guestExam }));
      router.replace(studentLaunchRoute(guestExam, false));
    },
  });
  const activity = exam === 'senior-waec' ? progress.data : undefined;
  const accuracy =
    activity && activity.answered > 0
      ? `${Math.round((activity.correct / activity.answered) * 100)}%`
      : '—';
  const days = activity?.streak;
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

      <Text accessibilityRole="header" style={featureText.heading}>
        Study
      </Text>
      <FeatureRow
        title="Selected exam"
        description={
          exam
            ? `${examNames[exam]}\n${subject ? `${subject} · Practice and mocks` : 'Study materials pending'}`
            : 'Choose your exam'
        }
        icon="school-outline"
        onPress={() => router.push('/exam-selection')}
      />
      {exam === 'senior-waec' && (
        <>
          <FeatureRow
            title="View progress"
            description="Topic accuracy and mistake review"
            icon="stats-chart-outline"
            onPress={() => router.push('/progress')}
          />
          <FeatureRow
            title="Offline practice"
            description="Saved sets and question packs"
            icon="download-outline"
            onPress={() => router.navigate('/practice')}
          />
        </>
      )}
      <Text accessibilityRole="header" style={featureText.heading}>
        Preferences
      </Text>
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
        title="Subscription"
        description="View plans and preview an upgrade"
        icon="ribbon-outline"
        onPress={() => router.push('/subscription')}
      />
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
          <StudyButton
            label={signOut.isPending ? 'Signing out…' : 'Sign out'}
            variant="secondary"
            disabled={signOut.isPending}
            onPress={() => signOut.mutate()}
          />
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
  identity: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  flex: { flex: 1 },
  avatar: { width: 70, height: 70 },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  metric: {
    flexGrow: 1,
    flexBasis: '44%',
    minWidth: 125,
    borderColor: color.line,
    borderWidth: 1,
    borderRadius: 16,
    padding: 13,
    gap: 4,
    backgroundColor: color.paper,
  },
  value: {
    color: color.forest,
    fontSize: 23,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
});
