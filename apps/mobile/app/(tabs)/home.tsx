import { examNames } from '@exam-prep/shared-types';
import { useQuery } from '@tanstack/react-query';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { type ComponentProps, useCallback, useState } from 'react';
import {
  Animated,
  AppState,
  Platform,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import homeAvatar from '../../assets/home-avatar.png';
import {
  availableStudySubject,
  getExamCountdown,
} from '../../src/data/exam-catalog';
import { getMockOverview, mockOverviewKey } from '../../src/data/mock-store';
import {
  getPracticeProgress,
  practiceProgressKey,
} from '../../src/data/practice-store';
import { useAppSelector } from '../../src/state/session';
import { homePalette as color } from '../../src/ui/home-palette';
import {
  getHomeScrollMetrics,
  homeCardOverlap,
} from '../../src/ui/home-scroll';
import { StudyButton } from '../../src/ui/study';
import { useExamCatalog } from '../../src/ui/use-exam-catalog';
import { useHomeScrollMotion } from '../../src/ui/use-home-scroll-motion';
import {
  useDailyPlan,
  useStudentInbox,
  useStudentPreferences,
} from '../../src/ui/use-student-preferences';
import { useStudyDay } from '../../src/ui/use-study-day';
import { DecorativeIcon } from '../../src/ui/decorative-icon';

type IconName = ComponentProps<typeof DecorativeIcon>['name'];

export default function Home() {
  const router = useRouter();
  const exam = useAppSelector((state) => state.student.exam);
  const ownerId = useAppSelector(
    (state) => state.student.session?.user.id ?? 'guest',
  );
  const database = useSQLiteContext();
  const studyDay = useStudyDay();
  const hasPlan = exam === 'senior-waec';
  const studyPlan = useDailyPlan(ownerId, studyDay, hasPlan);
  const plan = hasPlan ? studyPlan.data : null;
  const inbox = useStudentInbox(
    ownerId,
    plan && plan.status !== 'complete' ? studyDay : undefined,
  );
  const unread = inbox.data?.filter(({ isRead }) => !isRead).length ?? 0;
  const preferences = useStudentPreferences(ownerId);
  const catalog = useExamCatalog();
  const selectedExam = catalog?.find(({ slug }) => slug === exam);
  const examName = selectedExam?.name ?? (exam ? examNames[exam] : undefined);
  const subject = exam ? availableStudySubject[exam] : undefined;
  const studyAvailability = subject
    ? `${subject} · Practice and mocks`
    : 'Study materials pending';
  const countdown = getExamCountdown(
    selectedExam?.confirmedStartDate,
    studyDay,
  );
  const countdownLabel = !countdown
    ? 'Exam date to be confirmed'
    : countdown.daysUntil === 0
      ? 'Starts today'
      : countdown.daysUntil > 0
        ? `${countdown.daysUntil} ${countdown.daysUntil === 1 ? 'day' : 'days'} to go`
        : undefined;
  const examDate = countdown
    ? `Confirmed start · ${countdown.dateLabel}`
    : undefined;
  const { refetch: refetchStudyPlan } = studyPlan;
  const progress = useQuery({
    queryKey: [...practiceProgressKey(ownerId), exam],
    queryFn: () => getPracticeProgress(database, ownerId, exam),
    enabled: hasPlan,
    networkMode: 'always',
    refetchInterval: 60_000,
  });
  const { refetch: refetchProgress } = progress;
  const mock = useQuery({
    queryKey: mockOverviewKey(ownerId, exam),
    queryFn: () => getMockOverview(database, ownerId, exam),
    enabled: exam === 'senior-waec',
    networkMode: 'always',
    refetchInterval: (query) =>
      query.state.data?.hasActiveAttempt ? 60_000 : false,
  });
  const { refetch: refetchMock } = mock;
  const { width, fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const availableWidth = width - insets.left - insets.right;
  const wideText = fontScale >= 1.35;
  const showAvatar = availableWidth >= 350 && !wideText;
  const stackActions = availableWidth < 345 || wideText;
  const [viewportHeight, setViewportHeight] = useState(0);
  const [heroHeight, setHeroHeight] = useState(0);
  const { collapseDistance, minContentHeight } = getHomeScrollMetrics(
    viewportHeight,
    heroHeight,
  );
  const { motion: scrollMotion, onScroll } =
    useHomeScrollMotion(collapseDistance);
  const motion = preferences.data?.homeMotion ? scrollMotion : undefined;

  useFocusEffect(
    useCallback(() => {
      const entry = StatusBar.pushStackEntry({ barStyle: 'light-content' });
      return () => StatusBar.popStackEntry(entry);
    }, []),
  );

  useFocusEffect(
    useCallback(() => {
      if (hasPlan) {
        void refetchProgress();
        void refetchStudyPlan();
      }
    }, [hasPlan, refetchProgress, refetchStudyPlan]),
  );

  useFocusEffect(
    useCallback(() => {
      if (exam !== 'senior-waec') return;
      void refetchMock();
      const listener = AppState.addEventListener('change', (state) => {
        if (state === 'active') void refetchMock();
      });
      return () => listener.remove();
    }, [exam, refetchMock]),
  );

  const activity = progress.data;
  const latestMock = mock.data?.latestScore;
  const goalMet = plan?.status === 'complete';
  const inProgress = plan?.status === 'in-progress';
  const sideInsets = { paddingLeft: insets.left, paddingRight: insets.right };

  return (
    <View style={styles.screen}>
      <View
        style={[styles.header, sideInsets, { paddingTop: insets.top + 10 }]}
      >
        {motion && (
          <Animated.View
            pointerEvents="none"
            style={[styles.tint, motion.tint]}
          />
        )}
        <View style={[styles.headerContent, styles.brand]}>
          <View style={styles.brandMark}>
            <DecorativeIcon
              name="school-outline"
              size={22}
              color={color.gold}
            />
          </View>
          <Text style={[styles.brandText, styles.grow]}>Exam Prep</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              unread ? `Notifications, ${unread} unread` : 'Notifications'
            }
            onPress={() => router.push('/notifications')}
            style={({ pressed }) => [
              styles.notificationButton,
              pressed && styles.pressed,
            ]}
          >
            <DecorativeIcon
              name="notifications-outline"
              size={23}
              color={color.paper}
            />
            {unread > 0 && (
              <Text style={styles.unreadBadge}>
                {unread > 9 ? '9+' : unread}
              </Text>
            )}
          </Pressable>
        </View>
      </View>

      <Animated.ScrollView
        style={styles.viewport}
        contentContainerStyle={[styles.scroll, { minHeight: minContentHeight }]}
        contentInsetAdjustmentBehavior="never"
        onLayout={({ nativeEvent }) =>
          setViewportHeight(nativeEvent.layout.height)
        }
        onScroll={onScroll}
        scrollEventThrottle={16}
        bounces={false}
      >
        <View
          style={[styles.hero, sideInsets]}
          onLayout={({ nativeEvent }) =>
            setHeroHeight(nativeEvent.layout.height)
          }
        >
          {motion && (
            <Animated.View
              pointerEvents="none"
              style={[styles.tint, motion.tint]}
            />
          )}
          <View style={styles.headerContent}>
            <Animated.View
              pointerEvents="none"
              style={[styles.heroSweep, motion?.sweep]}
            />
            {showAvatar && (
              <Animated.Image
                source={homeAvatar}
                style={[styles.avatar, motion?.avatar]}
                resizeMode="contain"
                fadeDuration={0}
                accessible={false}
                importantForAccessibility="no"
              />
            )}
            <Animated.Text
              accessibilityRole="header"
              style={[
                styles.heroTitle,
                showAvatar && styles.heroTitleWithAvatar,
                wideText && styles.heroTitleCompact,
                motion?.title,
              ]}
            >
              Ready to{wideText ? ' ' : '\n'}
              <Text style={styles.heroAccent}>study?</Text>
            </Animated.Text>
          </View>
        </View>

        <View
          style={[
            styles.content,
            { paddingLeft: 18 + insets.left, paddingRight: 18 + insets.right },
          ]}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              examName
                ? [
                    `Selected exam, ${examName}`,
                    studyAvailability,
                    countdownLabel,
                    examDate,
                    'Change exam',
                  ]
                    .filter(Boolean)
                    .join('. ')
                : 'Choose an exam'
            }
            onPress={() => router.push('/exam-selection')}
            style={({ pressed }) => [
              styles.card,
              styles.examCard,
              pressed && styles.pressed,
            ]}
          >
            <View style={styles.examIcon}>
              <DecorativeIcon
                name="school-outline"
                size={25}
                color={color.green}
              />
            </View>
            <View style={styles.grow}>
              <Text style={styles.examLabel}>
                {exam ? 'Selected exam' : 'Exam selection'}
              </Text>
              <Text style={styles.examName}>
                {examName ?? 'Choose an exam'}
              </Text>
              {exam && (
                <Text style={styles.examStudy}>{studyAvailability}</Text>
              )}
              {exam && countdownLabel && (
                <Text style={countdown ? styles.countdown : styles.examDate}>
                  {countdownLabel}
                </Text>
              )}
              {examDate && <Text style={styles.examDate}>{examDate}</Text>}
            </View>
            <View style={styles.examAction}>
              {!wideText && exam && (
                <Text style={styles.examActionText}>Change</Text>
              )}
              <DecorativeIcon
                name="chevron-forward"
                size={17}
                color={color.green}
              />
            </View>
          </Pressable>

          {hasPlan ? (
            <>
              <View style={[styles.card, styles.planCard]}>
                <View style={styles.planHeading}>
                  <View style={styles.planIcon}>
                    <DecorativeIcon
                      name="calendar-outline"
                      size={18}
                      color={color.green}
                    />
                  </View>
                  <Text
                    accessibilityRole="header"
                    style={[styles.cardTitle, styles.grow]}
                  >
                    Today’s study plan
                  </Text>
                </View>
                {plan ? (
                  <>
                    <View style={styles.planTopicRow}>
                      <Text style={[styles.planTopic, styles.grow]}>
                        {plan.topic}
                      </Text>
                      {goalMet && (
                        <Text
                          accessibilityLiveRegion="polite"
                          style={styles.planComplete}
                        >
                          Complete
                        </Text>
                      )}
                    </View>
                    <View
                      style={styles.progressTrack}
                      accessibilityRole="progressbar"
                      accessibilityLabel="Today’s study plan"
                      accessibilityValue={{
                        min: 0,
                        max: 1,
                        now: goalMet ? 1 : 0,
                      }}
                    >
                      {goalMet && <View style={styles.progressFill} />}
                    </View>
                    <Text style={styles.detail}>
                      {goalMet
                        ? 'You finished today’s recommended set.'
                        : inProgress
                          ? 'Pick up where you left off.'
                          : `${plan.questionCount} ${plan.questionCount === 1 ? 'question' : 'questions'} · ${plan.reason === 'weak' ? 'Build confidence in a weaker topic' : plan.reason === 'untried' ? 'Try a new topic' : 'Keep this topic fresh'}`}
                    </Text>
                    {!goalMet && (
                      <StudyButton
                        label={inProgress ? 'Resume set' : 'Start set'}
                        accessibilityLabel={`${inProgress ? 'Resume' : 'Start'} ${plan.topic} set`}
                        onPress={() =>
                          router.navigate({
                            pathname: '/study-plan',
                            params: { setId: plan.setId },
                          })
                        }
                      />
                    )}
                  </>
                ) : (
                  <>
                    <Text style={styles.detail}>
                      {studyPlan.isError
                        ? 'Could not load today’s study plan.'
                        : studyPlan.isPending
                          ? 'Finding a saved set…'
                          : 'No practice sets for this exam yet.'}
                    </Text>
                    {studyPlan.isError && (
                      <StudyButton
                        label="Retry"
                        variant="secondary"
                        onPress={() => void refetchStudyPlan()}
                      />
                    )}
                  </>
                )}
                {activity && activity.answered > 0 && (
                  <Text style={styles.progressDetail}>
                    Practice accuracy · {activity.correct}/{activity.answered}{' '}
                    correct (
                    {Math.round((activity.correct / activity.answered) * 100)}%)
                  </Text>
                )}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="View progress"
                  onPress={() => router.push('/progress')}
                  style={({ pressed }) => [
                    styles.progressLink,
                    pressed && styles.pressed,
                  ]}
                >
                  <DecorativeIcon
                    name="stats-chart-outline"
                    color={color.green}
                    size={16}
                  />
                  <Text style={styles.progressDetail}>View progress</Text>
                  <DecorativeIcon
                    name="chevron-forward"
                    color={color.green}
                    size={16}
                  />
                </Pressable>
              </View>

              <View style={styles.streakCard}>
                <View style={styles.streakIcon}>
                  <DecorativeIcon
                    name="flame"
                    size={22}
                    color={color.warmInk}
                  />
                </View>
                <View style={styles.grow}>
                  <Text accessibilityRole="header" style={styles.cardTitle}>
                    Daily streak
                  </Text>
                  <Text style={styles.detail}>
                    {activity
                      ? activity.streak > 0
                        ? 'Consecutive study days'
                        : 'No study activity yet'
                      : progress.isError
                        ? 'Streak unavailable'
                        : 'Loading streak…'}
                  </Text>
                </View>
                {activity && (
                  <Text style={styles.streakCount}>
                    {activity.streak} {activity.streak === 1 ? 'day' : 'days'}
                  </Text>
                )}
              </View>

              <View style={styles.quickSection}>
                <Text accessibilityRole="header" style={styles.sectionTitle}>
                  Quick actions
                </Text>
                <View
                  style={[
                    styles.quickActions,
                    stackActions && styles.quickActionsStacked,
                  ]}
                >
                  <QuickAction
                    label="Practice"
                    icon="flash"
                    variant="green"
                    onPress={() => router.navigate('/practice')}
                  />
                  <QuickAction
                    label="Mock Exams"
                    detail={
                      latestMock
                        ? `Latest score · ${latestMock.correctCount}/${latestMock.questionCount}`
                        : undefined
                    }
                    icon="clipboard-outline"
                    variant="gold"
                    onPress={() => router.navigate('/mock-exams')}
                  />
                </View>
              </View>
            </>
          ) : exam ? (
            <View style={[styles.card, styles.planCard]}>
              <Text accessibilityRole="header" style={styles.cardTitle}>
                What you can study
              </Text>
              <Text style={styles.detail}>
                Practice sets and timed mocks are available for Senior WAEC
                General Mathematics.
              </Text>
            </View>
          ) : null}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Weekly challenge. Try the offline preview."
            onPress={() => router.navigate('/challenges')}
            style={({ pressed }) => [
              styles.challengeCard,
              pressed && styles.pressed,
            ]}
          >
            <View style={styles.challengeIcon}>
              <DecorativeIcon name="trophy" size={28} color={color.gold} />
            </View>
            <View style={styles.grow}>
              <Text style={styles.challengeTitle}>Weekly challenge</Text>
              <Text style={styles.challengeDetail}>
                Try the offline preview
              </Text>
            </View>
            <DecorativeIcon name="arrow-forward" size={20} color={color.gold} />
          </Pressable>
        </View>
      </Animated.ScrollView>
    </View>
  );
}

function QuickAction({
  label,
  detail,
  icon,
  variant,
  onPress,
}: {
  label: string;
  detail?: string;
  icon: IconName;
  variant: 'green' | 'gold';
  onPress: () => void;
}) {
  const isGold = variant === 'gold';
  const foreground = isGold ? color.ink : color.paper;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={detail ? `${label}, ${detail}` : label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.quickCard,
        isGold ? styles.quickGold : styles.quickGreen,
        pressed && styles.pressed,
      ]}
    >
      <View style={styles.quickTop}>
        <View style={[styles.quickIcon, isGold && styles.quickIconGold]}>
          <DecorativeIcon name={icon} color={foreground} size={20} />
        </View>
        <DecorativeIcon name="arrow-forward" color={foreground} size={19} />
      </View>
      <View style={styles.quickCopy}>
        <Text style={[styles.quickLabel, { color: foreground }]}>{label}</Text>
        {detail && (
          <Text style={[styles.quickDetail, { color: foreground }]}>
            {detail}
          </Text>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.canvas },
  viewport: { flex: 1 },
  header: { backgroundColor: color.forest },
  tint: { ...StyleSheet.absoluteFill, backgroundColor: color.green },
  scroll: { paddingBottom: 22 },
  grow: { flex: 1 },
  hero: {
    backgroundColor: color.forest,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    overflow: 'hidden',
  },
  headerContent: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    paddingHorizontal: 22,
  },
  heroSweep: {
    position: 'absolute',
    right: -74,
    bottom: -142,
    width: 340,
    height: 262,
    borderRadius: 170,
    backgroundColor: '#FFFFFF0D',
    borderWidth: 1,
    borderColor: '#F5C65D38',
  },
  avatar: {
    position: 'absolute',
    right: 23,
    top: 7,
    width: 139,
    height: 139,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingBottom: 4,
  },
  brandMark: {
    width: 41,
    height: 41,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#538169',
    backgroundColor: '#1B563D',
  },
  brandText: {
    color: '#F7F8EF',
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: 0.15,
  },
  notificationButton: {
    width: 44,
    height: 44,
    borderRadius: 13,
    borderColor: '#538169',
    borderWidth: 1,
    backgroundColor: '#1B563D',
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadBadge: {
    position: 'absolute',
    top: -5,
    right: -5,
    minWidth: 19,
    borderRadius: 15,
    paddingHorizontal: 4,
    paddingVertical: 2,
    overflow: 'hidden',
    textAlign: 'center',
    backgroundColor: color.gold,
    color: color.forest,
    fontSize: 10,
    fontWeight: '800',
  },
  heroTitle: {
    color: '#F9FAED',
    fontFamily: Platform.select({ ios: 'Georgia', android: 'serif' }),
    fontSize: 46,
    letterSpacing: -1.4,
    paddingTop: 15,
    paddingBottom: 37,
  },
  heroTitleWithAvatar: { maxWidth: '58%' },
  heroTitleCompact: {
    fontSize: 30,
    letterSpacing: -0.5,
    paddingTop: 12,
    paddingBottom: 32,
  },
  heroAccent: { color: color.gold },
  content: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    marginTop: -homeCardOverlap,
    gap: 12,
  },
  card: {
    backgroundColor: color.paper,
    borderWidth: 1,
    borderColor: color.line,
    borderRadius: 22,
  },
  examCard: {
    minHeight: 88,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    shadowColor: '#183025',
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  pressed: { opacity: 0.76 },
  examIcon: {
    width: 53,
    height: 53,
    borderRadius: 17,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: color.paleGreen,
  },
  examLabel: {
    color: color.muted,
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 3,
  },
  examName: {
    color: color.ink,
    fontWeight: '800',
    fontSize: 22,
    letterSpacing: -0.45,
  },
  examStudy: { color: color.muted, fontSize: 13, lineHeight: 18, marginTop: 3 },
  examDate: { color: color.muted, fontSize: 13, lineHeight: 18, marginTop: 4 },
  countdown: {
    color: color.green,
    fontSize: 20,
    fontWeight: '800',
    marginTop: 7,
  },
  examAction: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  examActionText: { color: color.green, fontSize: 13, fontWeight: '700' },
  planCard: { padding: 15, gap: 9 },
  planTopicRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  planTopic: { color: color.ink, fontSize: 19, fontWeight: '800' },
  planComplete: {
    color: color.green,
    backgroundColor: color.paleGreen,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    fontSize: 12,
    fontWeight: '800',
  },
  planHeading: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  planIcon: {
    width: 33,
    height: 33,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: color.paleGreen,
  },
  cardTitle: {
    color: color.ink,
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.15,
  },
  progressTrack: {
    height: 7,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#E8EFE5',
  },
  progressFill: { flex: 1, backgroundColor: color.green },
  progressLink: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 7,
    minHeight: 44,
    paddingHorizontal: 10,
    borderRadius: 10,
    backgroundColor: color.paleGreen,
  },
  progressDetail: {
    color: color.green,
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 18,
  },
  detail: { color: color.muted, fontSize: 13, lineHeight: 18 },
  streakCard: {
    backgroundColor: color.paleGold,
    borderWidth: 1,
    borderColor: '#F0DEAF',
    borderRadius: 20,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    gap: 10,
  },
  streakIcon: {
    width: 39,
    height: 39,
    borderRadius: 13,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FBE1A8',
  },
  streakCount: { color: color.warmInk, fontSize: 17, fontWeight: '800' },
  quickSection: { marginTop: 5, gap: 9 },
  sectionTitle: { color: color.ink, fontSize: 17, fontWeight: '800' },
  quickActions: { flexDirection: 'row', gap: 12 },
  quickActionsStacked: { flexDirection: 'column' },
  quickCard: { flex: 1, minHeight: 94, borderRadius: 20, padding: 13, gap: 9 },
  quickGreen: { backgroundColor: color.green },
  quickGold: { backgroundColor: color.gold },
  quickTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  quickIcon: {
    width: 35,
    height: 35,
    borderRadius: 11,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#377255',
  },
  quickIconGold: { backgroundColor: '#FAD986' },
  quickCopy: { gap: 2 },
  quickLabel: { fontSize: 17, fontWeight: '800' },
  quickDetail: { fontSize: 13, fontWeight: '600' },
  challengeCard: {
    minHeight: 84,
    borderRadius: 20,
    backgroundColor: color.forest,
    borderWidth: 1,
    borderColor: '#27664A',
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    gap: 10,
  },
  challengeIcon: {
    width: 48,
    height: 48,
    borderRadius: 15,
    backgroundColor: color.green,
    alignItems: 'center',
    justifyContent: 'center',
  },
  challengeTitle: { color: color.paper, fontSize: 17, fontWeight: '800' },
  challengeDetail: {
    color: color.paleGreen,
    fontSize: 13,
    marginTop: 3,
    lineHeight: 18,
  },
});
