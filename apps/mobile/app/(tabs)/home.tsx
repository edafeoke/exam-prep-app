import { examNames } from '@exam-prep/shared-types';
import { useQuery } from '@tanstack/react-query';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { type ComponentProps, useCallback, useState } from 'react';
import {
  Animated,
  AppState,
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
import { PressableScale } from '../../src/ui/pressable-scale';
import { color, elevation, radius, space, type } from '../../src/ui/theme';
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
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel={
              unread ? `Notifications, ${unread} unread` : 'Notifications'
            }
            onPress={() => router.push('/notifications')}
            pressedScale={0.92}
            style={styles.notificationButton}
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
          </PressableScale>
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
          <PressableScale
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
            pressedScale={0.985}
            style={[styles.card, styles.examCard]}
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
          </PressableScale>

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
                    <PlanSteps status={plan.status} />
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
                <PressableScale
                  accessibilityRole="button"
                  accessibilityLabel="View progress"
                  onPress={() => router.push('/progress')}
                  style={styles.progressLink}
                >
                  <DecorativeIcon
                    name="stats-chart-outline"
                    color={color.green}
                    size={16}
                  />
                  <Text style={[styles.progressDetail, styles.grow]}>
                    View progress
                  </Text>
                  <DecorativeIcon
                    name="chevron-forward"
                    color={color.green}
                    size={16}
                  />
                </PressableScale>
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

          <PressableScale
            accessibilityRole="button"
            accessibilityLabel="Weekly challenge. Try the offline preview."
            onPress={() => router.navigate('/challenges')}
            pressedScale={0.98}
            style={styles.challengeCard}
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
            <DecorativeIcon
              name="chevron-forward"
              size={20}
              color={color.gold}
            />
          </PressableScale>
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
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={detail ? `${label}, ${detail}` : label}
      onPress={onPress}
      feedback="tap"
      pressedScale={0.96}
      style={[styles.quickCard, isGold ? styles.quickGold : styles.quickGreen]}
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
    </PressableScale>
  );
}

const planSteps = [
  { status: 'ready', label: 'Ready' },
  { status: 'in-progress', label: 'In progress' },
  { status: 'complete', label: 'Done' },
] as const;

/**
 * The plan only knows ready, in progress or complete, so show those three
 * states rather than a percentage bar that sits empty mid-set.
 */
function PlanSteps({
  status,
}: {
  status: (typeof planSteps)[number]['status'];
}) {
  const reached = planSteps.findIndex((step) => step.status === status);
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Today’s study plan"
      accessibilityValue={{ text: planSteps[reached]?.label }}
      style={styles.steps}
    >
      {planSteps.map((step, index) => {
        const on = index <= reached;
        return (
          <View key={step.status} style={styles.step}>
            <View style={[styles.stepBar, on && styles.stepBarOn]} />
            <Text
              style={[
                styles.stepLabel,
                index === reached && styles.stepLabelOn,
              ]}
            >
              {step.label}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.background },
  viewport: { flex: 1 },
  header: { backgroundColor: color.brand },
  tint: { ...StyleSheet.absoluteFill, backgroundColor: color.green },
  scroll: { paddingBottom: space.xl },
  grow: { flex: 1 },
  hero: {
    backgroundColor: color.brand,
    borderBottomLeftRadius: radius.lg + 4,
    borderBottomRightRadius: radius.lg + 4,
    overflow: 'hidden',
  },
  headerContent: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    paddingHorizontal: space.lg,
  },
  heroSweep: {
    position: 'absolute',
    right: -74,
    bottom: -142,
    width: 340,
    height: 262,
    borderRadius: 170,
    backgroundColor: '#FFFFFF0B',
    borderWidth: 1,
    borderColor: '#F5C65D33',
  },
  avatar: {
    position: 'absolute',
    right: space.lg,
    top: 2,
    width: 118,
    height: 118,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingBottom: space.xxs,
  },
  brandMark: {
    width: 40,
    height: 40,
    borderRadius: radius.sm + 2,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: color.borderOnBrand,
    backgroundColor: color.brandRaised,
  },
  brandText: {
    ...type.subheadline,
    color: color.textOnBrand,
    letterSpacing: 0.1,
  },
  notificationButton: {
    width: 44,
    height: 44,
    borderRadius: radius.sm + 2,
    borderColor: color.borderOnBrand,
    borderWidth: 1,
    backgroundColor: color.brandRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadBadge: {
    ...type.caption,
    position: 'absolute',
    top: -6,
    right: -6,
    minWidth: 20,
    borderRadius: radius.pill,
    paddingHorizontal: 5,
    paddingVertical: 1,
    overflow: 'hidden',
    textAlign: 'center',
    backgroundColor: color.accent,
    color: color.brand,
    fontWeight: '800',
  },
  heroTitle: {
    ...type.display,
    color: color.textOnBrand,
    paddingTop: space.sm,
    paddingBottom: space.xxl + space.xxs,
  },
  heroTitleWithAvatar: { maxWidth: '60%' },
  heroTitleCompact: {
    ...type.title,
    paddingTop: space.sm,
    paddingBottom: space.xxl,
  },
  heroAccent: { color: color.accent },
  content: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    marginTop: -homeCardOverlap,
    gap: space.sm,
  },
  card: {
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.border,
    borderRadius: radius.lg,
  },
  examCard: {
    ...elevation,
    minHeight: 88,
    padding: space.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  pressed: { opacity: 0.76 },
  examIcon: {
    width: 52,
    height: 52,
    borderRadius: radius.md,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: color.successSurface,
  },
  examLabel: { ...type.overline, color: color.textMuted, marginBottom: 2 },
  examName: {
    ...type.headline,
    fontSize: 22,
    lineHeight: 27,
    color: color.text,
  },
  examStudy: { ...type.footnote, color: color.textMuted, marginTop: 2 },
  examDate: { ...type.footnote, color: color.textMuted, marginTop: space.xxs },
  countdown: {
    ...type.figure,
    fontSize: 24,
    lineHeight: 28,
    color: color.success,
    marginTop: space.xs,
  },
  examAction: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  examActionText: { ...type.label, fontSize: 14, color: color.success },
  planCard: { padding: space.md, gap: space.sm },
  planTopicRow: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  planTopic: { ...type.headline, color: color.text },
  planComplete: {
    ...type.caption,
    color: color.success,
    backgroundColor: color.successSurface,
    borderRadius: radius.pill,
    overflow: 'hidden',
    paddingHorizontal: space.xs + 2,
    paddingVertical: 3,
  },
  planHeading: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  planIcon: {
    width: 28,
    height: 28,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: color.successSurface,
  },
  cardTitle: { ...type.overline, color: color.textMuted },
  steps: { flexDirection: 'row', gap: space.xs },
  step: { flex: 1, gap: space.xxs + 2 },
  stepBar: { height: 6, borderRadius: 3, backgroundColor: color.track },
  stepBarOn: { backgroundColor: color.green },
  stepLabel: { ...type.caption, color: color.textMuted, fontWeight: '500' },
  stepLabelOn: { color: color.success, fontWeight: '700' },
  progressLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    minHeight: 44,
    marginTop: space.xxs,
    marginHorizontal: -space.md,
    marginBottom: -space.md,
    paddingHorizontal: space.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: color.borderStrong,
  },
  progressDetail: { ...type.label, fontSize: 14, color: color.success },
  detail: { ...type.footnote, color: color.textMuted },
  streakCard: {
    backgroundColor: color.warningSurface,
    borderWidth: 1,
    borderColor: color.warningBorder,
    borderRadius: radius.lg,
    flexDirection: 'row',
    alignItems: 'center',
    padding: space.md,
    gap: space.sm,
  },
  streakIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.sm + 2,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: color.accentSurface,
  },
  streakCount: {
    ...type.figure,
    fontSize: 24,
    lineHeight: 28,
    color: color.warning,
  },
  quickSection: { marginTop: space.xs, gap: space.xs },
  sectionTitle: { ...type.overline, color: color.textMuted },
  quickActions: { flexDirection: 'row', gap: space.sm },
  quickActionsStacked: { flexDirection: 'column' },
  quickCard: {
    flex: 1,
    minHeight: 104,
    borderRadius: radius.lg,
    padding: space.md,
    gap: space.sm,
    justifyContent: 'space-between',
  },
  quickGreen: { backgroundColor: color.green },
  quickGold: { backgroundColor: color.gold },
  quickTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  quickIcon: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FFFFFF24',
  },
  quickIconGold: { backgroundColor: '#FFFFFF66' },
  quickCopy: { gap: 2 },
  quickLabel: { ...type.subheadline, fontSize: 18 },
  quickDetail: { ...type.footnote, fontWeight: '600', opacity: 0.85 },
  challengeCard: {
    minHeight: 84,
    borderRadius: radius.lg,
    backgroundColor: color.brand,
    flexDirection: 'row',
    alignItems: 'center',
    padding: space.md,
    gap: space.sm,
    overflow: 'hidden',
  },
  challengeIcon: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    backgroundColor: color.brandRaised,
    borderWidth: 1,
    borderColor: '#F5C65D40',
    alignItems: 'center',
    justifyContent: 'center',
  },
  challengeTitle: { ...type.subheadline, color: color.textOnBrand },
  challengeDetail: {
    ...type.footnote,
    color: color.textOnBrandMuted,
    marginTop: 2,
  },
});
