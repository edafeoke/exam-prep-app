import { examNames } from '@exam-prep/shared-types';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useCanGoBack, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Linking, StyleSheet, Text, View } from 'react-native';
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
import { useTeamMessages } from '../src/ui/use-team-messages';
import { usePushPermission } from '../src/ui/use-push';

const sentFormat = new Intl.DateTimeFormat('en-NG', {
  day: 'numeric',
  month: 'short',
});

/** Offers phone notifications for team messages until they're on. */
function PhoneAlerts() {
  const signedIn = useAppSelector((state) => Boolean(state.student.session));
  const { state, turnOn } = usePushPermission();
  if (!signedIn || (state !== 'ask' && state !== 'settings')) return null;
  return (
    <FeatureCard tone="paper">
      <View style={styles.heading}>
        <FeatureIconBadge name="notifications-outline" tone="green" />
        <View style={styles.copy}>
          <Text accessibilityRole="header" style={featureText.heading}>
            Get messages on your phone
          </Text>
          <Text style={featureText.detail}>
            {state === 'ask'
              ? 'We’ll let you know when the Exam Noble team sends you a message.'
              : 'Notifications are off for Exam Noble. Turn them on in Settings to hear about new messages.'}
          </Text>
        </View>
      </View>
      <StudyButton
        label={state === 'ask' ? 'Turn on notifications' : 'Open Settings'}
        onPress={() => {
          if (state === 'ask') void turnOn();
          else void Linking.openSettings();
        }}
      />
    </FeatureCard>
  );
}

/** Messages from the Exam Noble team, for signed-in students. */
function TeamMessages() {
  const { signedIn, messages, markRead } = useTeamMessages();
  if (!signedIn || !messages.data?.length) return null;
  return (
    <>
      {messages.data.map((message) => (
        <FeatureCard key={message.id} tone={message.read ? 'paper' : 'gold'}>
          <View style={styles.heading}>
            <FeatureIconBadge
              name="megaphone-outline"
              tone={message.read ? 'green' : 'gold'}
            />
            <View style={styles.copy}>
              <Text accessibilityRole="header" style={featureText.heading}>
                {message.title}
              </Text>
              <Text style={featureText.detail}>
                From the Exam Noble team ·{' '}
                {sentFormat.format(new Date(message.sentAt))}
                {message.read ? ' · Read' : ''}
              </Text>
            </View>
          </View>
          <Text style={featureText.body}>{message.body}</Text>
          {!message.read && (
            <StudyButton
              label="Mark as read"
              accessibilityLabel={`Mark as read, ${message.title}`}
              onPress={() => markRead.mutate(message.id)}
              disabled={markRead.isPending}
              variant="secondary"
            />
          )}
        </FeatureCard>
      ))}
    </>
  );
}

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
      description={
        session
          ? 'Messages from Exam Noble and your study reminders.'
          : 'Study reminders saved on this device.'
      }
      icon="notifications-outline"
      onBack={() => (canGoBack ? router.back() : router.replace('/home'))}
      insetBottom
    >
      <PhoneAlerts />
      <TeamMessages />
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
