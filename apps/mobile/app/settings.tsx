import { examNames } from '@exam-prep/shared-types';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useCanGoBack, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { StyleSheet, Switch, Text, View } from 'react-native';
import {
  setStudentPreference,
  studentInboxKey,
  studentPreferencesKey,
  type StudentPreference,
} from '../src/data/student-preferences';
import { useAppSelector } from '../src/state/session';
import {
  FeatureCard,
  FeatureGroup,
  FeaturePage,
  FeatureRow,
  featureText,
} from '../src/ui/feature-page';
import { color, space } from '../src/ui/theme';
import { StudyButton } from '../src/ui/study';
import { useStudentPreferences } from '../src/ui/use-student-preferences';

const settings = [
  {
    key: 'studyReminders',
    title: 'Study reminders',
    description:
      'An evening reminder at 7 pm if today’s 5 streak questions aren’t done, and an inbox note when your daily plan is ready.',
  },
  {
    key: 'homeMotion',
    title: 'Home animations',
    description:
      'Animate the header as you scroll. Your device’s Reduce Motion setting takes priority.',
  },
] as const;

export default function Settings() {
  const router = useRouter();
  const canGoBack = useCanGoBack();
  const db = useSQLiteContext();
  const queryClient = useQueryClient();
  const { exam, session } = useAppSelector((state) => state.student);
  const ownerId = session?.user.id ?? 'guest';
  const preferences = useStudentPreferences(ownerId);
  const save = useMutation({
    scope: { id: `student-preferences:${ownerId}` },
    networkMode: 'always',
    mutationFn: ({
      key,
      enabled,
    }: {
      key: StudentPreference;
      enabled: boolean;
    }) => setStudentPreference(db, ownerId, key, enabled),
    onSuccess: (updated, { key }) => {
      queryClient.setQueryData(studentPreferencesKey(ownerId), updated);
      if (key === 'studyReminders')
        void queryClient.invalidateQueries({
          queryKey: studentInboxKey(ownerId),
        });
    },
  });

  return (
    <FeaturePage
      title="Settings"
      description="Preferences for this profile on this device."
      icon="settings-outline"
      onBack={() => (canGoBack ? router.back() : router.replace('/profile'))}
      insetBottom
    >
      {preferences.data ? (
        settings.map(({ key, title, description }) => (
          <FeatureCard key={key}>
            <View style={styles.control}>
              <View style={styles.copy}>
                <Text accessibilityRole="header" style={featureText.heading}>
                  {title}
                </Text>
                <Text style={featureText.body}>{description}</Text>
              </View>
              <Switch
                accessibilityLabel={title}
                value={preferences.data[key]}
                disabled={save.isPending}
                onValueChange={(enabled) => save.mutate({ key, enabled })}
                trackColor={{ true: color.green }}
              />
            </View>
          </FeatureCard>
        ))
      ) : preferences.isError ? (
        <FeatureCard>
          <Text accessibilityRole="alert" style={featureText.error}>
            Could not load your settings.
          </Text>
          <StudyButton
            label="Retry"
            onPress={() => void preferences.refetch()}
          />
        </FeatureCard>
      ) : (
        <Text accessibilityLiveRegion="polite" style={featureText.body}>
          Loading preferences…
        </Text>
      )}
      {save.isError && (
        <Text accessibilityRole="alert" style={featureText.error}>
          Could not save the change. Try again.
        </Text>
      )}
      <FeatureGroup title="Related">
        <FeatureRow
          title="Selected exam"
          description={
            exam
              ? `${examNames[exam]} · ${session ? 'Set on your account' : 'Saved on this phone'}`
              : 'Choose your exam'
          }
          icon="school-outline"
          onPress={
            exam && session ? undefined : () => router.push('/exam-selection')
          }
        />
        <FeatureRow
          title="Notification inbox"
          icon="notifications-outline"
          onPress={() => router.push('/notifications')}
        />
      </FeatureGroup>
    </FeaturePage>
  );
}

const styles = StyleSheet.create({
  control: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: space.sm,
  },
  copy: { flex: 1, flexBasis: 170, gap: space.xxs },
});
