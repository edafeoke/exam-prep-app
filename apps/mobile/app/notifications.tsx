import { examNames } from '@exam-prep/shared-types';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useCanGoBack, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { StyleSheet, Text, View } from 'react-native';
import { formatCalendarDate } from '../src/data/exam-catalog';
import {
  markNotificationRead,
  studentInboxKey,
} from '../src/data/student-preferences';
import { useAppSelector } from '../src/state/session';
import {
  FeatureCard,
  FeatureIconBadge,
  FeaturePage,
  featureText,
} from '../src/ui/feature-page';
import { StudyButton } from '../src/ui/study';
import {
  useDailyPlan,
  useStudentInbox,
} from '../src/ui/use-student-preferences';
import { useStudyDay } from '../src/ui/use-study-day';
import { hasStudyContent, studyContentFor } from '../src/data/study-content';

export default function Notifications() {
  const router = useRouter();
  const canGoBack = useCanGoBack();
  const db = useSQLiteContext();
  const queryClient = useQueryClient();
  const { exam, session } = useAppSelector((state) => state.student);
  const ownerId = session?.user.id ?? 'guest';
  const studyDay = useStudyDay();
  const hasPlan = hasStudyContent(exam);
  const planQuery = useDailyPlan(ownerId, studyDay, exam);
  const plan = hasPlan ? planQuery.data : null;
  const canOpenPlan = Boolean(plan && plan.status !== 'complete');
  const inbox = useStudentInbox(ownerId, canOpenPlan ? studyDay : undefined);
  const mark = useMutation({
    scope: { id: `student-inbox:${ownerId}` },
    networkMode: 'always',
    mutationFn: ({ day }: { day: string; setId?: string }) =>
      markNotificationRead(db, ownerId, day),
    onSuccess: (_, { setId }) => {
      void queryClient.invalidateQueries({
        queryKey: studentInboxKey(ownerId),
      });
      if (setId)
        router.push({
          pathname: '/study-plan',
          params: { setId, from: 'notifications' },
        });
    },
  });

  return (
    <FeaturePage
      title="Notifications"
      description="Study reminders saved on this device."
      icon="notifications-outline"
      onBack={() => (canGoBack ? router.back() : router.replace('/home'))}
      insetBottom
    >
      {mark.isError && (
        <Text accessibilityRole="alert" style={featureText.error}>
          Could not update the reminder. Try again.
        </Text>
      )}
      {inbox.isPending ||
      (hasPlan && planQuery.isPending && !inbox.data?.length) ? (
        <Text accessibilityLiveRegion="polite" style={featureText.body}>
          Checking your inbox…
        </Text>
      ) : inbox.isError ? (
        <FeatureCard>
          <Text accessibilityRole="alert" style={featureText.error}>
            Could not load your inbox.
          </Text>
          <StudyButton label="Retry" onPress={() => void inbox.refetch()} />
        </FeatureCard>
      ) : inbox.data.length === 0 ? (
        <FeatureCard tone="green">
          <View style={styles.heading}>
            <FeatureIconBadge name="mail-open-outline" />
            <Text
              accessibilityRole="header"
              style={[featureText.heading, styles.copy]}
            >
              You’re all caught up
            </Text>
          </View>
          <Text style={featureText.body}>
            Reminders for your study plan will appear here when they’re turned
            on.
          </Text>
        </FeatureCard>
      ) : (
        inbox.data.map(({ studyDay: day, isRead }) => (
          <FeatureCard key={day} tone={isRead ? 'paper' : 'gold'}>
            <View style={styles.heading}>
              <FeatureIconBadge
                name="calendar-outline"
                tone={isRead ? 'green' : 'gold'}
              />
              <View style={styles.copy}>
                <Text accessibilityRole="header" style={featureText.heading}>
                  Study plan reminder
                </Text>
                <Text style={featureText.detail}>
                  {formatCalendarDate(day)} · {isRead ? 'Read' : 'Unread'}
                </Text>
              </View>
            </View>
            {exam && hasStudyContent(exam) && (
              <Text style={featureText.body}>
                {examNames[exam]} · {studyContentFor(exam)?.subject}
              </Text>
            )}
            {day === studyDay && plan && canOpenPlan && (
              <StudyButton
                label="Open today’s study plan"
                disabled={mark.isPending}
                onPress={() => mark.mutate({ day, setId: plan.setId })}
              />
            )}
            {!isRead && (
              <StudyButton
                label="Mark as read"
                accessibilityLabel={`Mark as read, ${formatCalendarDate(day)}`}
                onPress={() => mark.mutate({ day })}
                disabled={mark.isPending}
                variant="secondary"
              />
            )}
          </FeatureCard>
        ))
      )}
    </FeaturePage>
  );
}

const styles = StyleSheet.create({
  heading: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  copy: { flex: 1, minWidth: 0 },
});
