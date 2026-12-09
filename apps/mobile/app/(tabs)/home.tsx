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
import { availableStudySubject } from '../../src/data/exam-catalog';
import { getMockOverview, mockOverviewKey } from '../../src/data/mock-store';
import {
  getSetAnsweredCount,
  practiceProgressKey,
} from '../../src/data/practice-store';
import { windowLabel } from '../../src/data/weekly-quiz';
import { useWeeklyQuiz } from '../../src/ui/use-weekly-quiz';
import { useAppSelector } from '../../src/state/session';
import { PressableScale } from '../../src/ui/pressable-scale';
import { color, radius, space, type } from '../../src/ui/theme';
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
import {
  ChallengeBackdrop,
  ChallengeTrophy,
  Confetti,
} from '../../src/ui/challenge-art';
import { Shimmer } from '../../src/ui/shimmer';
import { StreakFlame } from '../../src/ui/streak-flame';
import { streakQuestionTarget } from '../../src/data/streak';
import { useStreak } from '../../src/ui/use-streak';
import { useStreakReminder } from '../../src/ui/use-streak-reminder';
import { appName } from '../../src/brand';
import { hasStudyContent } from '../../src/data/study-content';

type IconName = ComponentProps<typeof DecorativeIcon>['name'];

export default function Home() {
  const router = useRouter();
  const exam = useAppSelector((state) => state.student.exam);
  const weekly = useWeeklyQuiz(exam).data;
  const challengeSchedule = weekly
    ? windowLabel(weekly)
    : 'Next quiz to be announced';
  const challengeLength = weekly
    ? `${weekly.durationMinutes}-minute timed attempt`
    : 'Try a practice round';
  const ownerId = useAppSelector(
    (state) => state.student.session?.user.id ?? 'guest',
  );
  const signedIn = ownerId !== 'guest';
  const database = useSQLiteContext();
  const studyDay = useStudyDay();
  const hasPlan = hasStudyContent(exam);
  const studyPlan = useDailyPlan(ownerId, studyDay, exam);
  const plan = hasPlan ? studyPlan.data : null;
  const inbox = useStudentInbox(
    ownerId,
    plan && plan.status !== 'complete' ? studyDay : undefined,
  );
  const unread = inbox.data?.filter(({ isRead }) => !isRead).length ?? 0;
  const preferences = useStudentPreferences(ownerId);
  const streak = useStreak(ownerId);
  useStreakReminder(streak.data, preferences.data?.studyReminders);
  const streakDays = streak.data?.streak;
  const streakNote = !streak.data
    ? null
    : streak.data.doneToday
      ? streak.data.frozeYesterday
        ? 'Done today · Freeze saved yesterday'
        : 'Done for today ✓'
      : streak.data.frozeYesterday
        ? 'Streak freeze saved yesterday'
        : `${Math.min(streak.data.answeredToday, streakQuestionTarget)}/${streakQuestionTarget} questions today`;
  const catalog = useExamCatalog();
  const selectedExam = catalog?.find(({ slug }) => slug === exam);
  const examName = selectedExam?.name ?? (exam ? examNames[exam] : undefined);
  const subject = exam ? availableStudySubject[exam] : undefined;
  const examLabel = examName
    ? subject
      ? `${examName} · ${subject}`
      : examName
    : 'Choose an exam';
  const { refetch: refetchStudyPlan } = studyPlan;
  const { refetch: refetchProgress } = streak;
  const mock = useQuery({
    queryKey: mockOverviewKey(ownerId, exam),
    queryFn: () => getMockOverview(database, ownerId, exam),
    enabled: hasStudyContent(exam),
    networkMode: 'always',
    refetchInterval: (query) =>
      query.state.data?.hasActiveAttempt ? 60_000 : false,
  });
  const { refetch: refetchMock } = mock;
  const planSetId = plan?.status === 'in-progress' ? plan.setId : undefined;
  const planAnswered = useQuery({
    queryKey: [...practiceProgressKey(ownerId), 'plan-set', planSetId],
    queryFn: () =>
      planSetId ? getSetAnsweredCount(database, ownerId, planSetId) : 0,
    enabled: Boolean(planSetId),
    networkMode: 'always',
  });
  const { refetch: refetchPlanAnswered } = planAnswered;
  const { width, fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const availableWidth = width - insets.left - insets.right;
  const wideText = fontScale >= 1.35;
  const showAvatar = availableWidth >= 340 && !wideText;
  const greeting = greetingFor(new Date().getHours());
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
      void refetchProgress();
      if (hasPlan) {
        void refetchStudyPlan();
        if (planSetId) void refetchPlanAnswered();
      }
    }, [
      hasPlan,
      planSetId,
      refetchPlanAnswered,
      refetchProgress,
      refetchStudyPlan,
    ]),
  );

  useFocusEffect(
    useCallback(() => {
      if (!hasStudyContent(exam)) return;
      void refetchMock();
      const listener = AppState.addEventListener('change', (state) => {
        if (state === 'active') void refetchMock();
      });
      return () => listener.remove();
    }, [exam, refetchMock]),
  );

  const latestMock = mock.data?.latestScore;
  const goalMet = plan?.status === 'complete';
  const inProgress = plan?.status === 'in-progress';
  const answered = !plan
    ? 0
    : goalMet
      ? plan.questionCount
      : inProgress
        ? Math.min(planAnswered.data ?? 0, plan.questionCount)
        : 0;
  const planShare = plan?.questionCount ? answered / plan.questionCount : 0;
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
          <DecorativeIcon name="school" size={38} color={color.gold} />
          <View style={styles.grow}>
            <Text style={styles.brandText}>{appName.toUpperCase()}</Text>
            <Text style={styles.brandTagline}>Study Smart. Score High.</Text>
          </View>
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel={
              unread ? `Notifications, ${unread} unread` : 'Notifications'
            }
            onPress={() => router.push('/notifications')}
            pressedScale={0.9}
            style={styles.notificationButton}
          >
            <DecorativeIcon
              name="notifications-outline"
              size={27}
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
            <View style={showAvatar && styles.heroCopyWithAvatar}>
              <Text style={styles.greeting}>{greeting},</Text>
              <Animated.Text
                accessibilityRole="header"
                style={[
                  styles.heroTitle,
                  wideText && styles.heroTitleCompact,
                  motion?.title,
                ]}
              >
                Ready to study? <Text style={styles.wave}>👋</Text>
              </Animated.Text>
              {exam && signedIn ? (
                // An account's exam is fixed, so this only shows it. A
                // guest can still change theirs.
                <View
                  accessible
                  accessibilityLabel={`Your exam, ${examLabel}`}
                  style={styles.examChip}
                >
                  <DecorativeIcon
                    name="school-outline"
                    size={15}
                    color={color.gold}
                  />
                  <Text numberOfLines={1} style={styles.examChipText}>
                    {examLabel}
                  </Text>
                </View>
              ) : (
                <PressableScale
                  accessibilityRole="button"
                  accessibilityLabel={
                    exam ? `Change exam, ${examLabel}` : examLabel
                  }
                  onPress={() => router.push('/exam-selection')}
                  pressedScale={0.96}
                  style={styles.examChip}
                >
                  <DecorativeIcon
                    name="school-outline"
                    size={15}
                    color={color.gold}
                  />
                  <Text numberOfLines={1} style={styles.examChipText}>
                    {examLabel}
                  </Text>
                  <DecorativeIcon
                    name="chevron-forward"
                    size={14}
                    color={color.textOnBrandMuted}
                  />
                </PressableScale>
              )}
            </View>
          </View>
        </View>

        <View
          style={[
            styles.content,
            { paddingLeft: 18 + insets.left, paddingRight: 18 + insets.right },
          ]}
        >
          {hasPlan ? (
            <>
              <View style={[styles.card, styles.planCard]}>
                <View style={styles.planHeading}>
                  <Text
                    accessibilityRole="header"
                    style={[styles.planTitle, styles.grow]}
                  >
                    Today’s Study Plan
                  </Text>
                  {plan && (
                    <Text style={styles.planCount}>
                      {answered} / {plan.questionCount}{' '}
                      <Text style={styles.planCountUnit}>
                        {plan.questionCount === 1 ? 'question' : 'questions'}
                      </Text>
                    </Text>
                  )}
                </View>
                {plan ? (
                  <>
                    <Text style={styles.planTopic}>
                      {plan.topic} ·{' '}
                      {inProgress
                        ? 'In progress'
                        : plan.reason === 'weak'
                          ? 'Build confidence'
                          : plan.reason === 'untried'
                            ? 'New topic'
                            : plan.reason === 'resume'
                              ? 'Resume'
                              : 'Keep it fresh'}
                    </Text>
                    <View
                      accessible
                      accessibilityRole="progressbar"
                      accessibilityLabel="Today’s study plan"
                      accessibilityValue={{
                        min: 0,
                        max: plan.questionCount,
                        now: answered,
                      }}
                      style={styles.track}
                    >
                      <View
                        style={[
                          styles.fill,
                          {
                            width: `${Math.round(planShare * 100)}%`,
                          },
                        ]}
                      >
                        {planShare > 0 && (
                          <Shimmer
                            every={2600}
                            duration={900}
                            intensity={0.6}
                          />
                        )}
                      </View>
                    </View>
                    <Text
                      accessibilityLiveRegion={goalMet ? 'polite' : undefined}
                      style={styles.planMessage}
                    >
                      {goalMet
                        ? 'Done for today. Great work! 🎉'
                        : inProgress
                          ? 'Keep going! 🚀'
                          : 'Your set is ready when you are.'}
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
              </View>
            </>
          ) : exam ? (
            <View style={[styles.card, styles.planCard]}>
              <Text accessibilityRole="header" style={styles.planTitle}>
                What you can study
              </Text>
              <Text style={styles.detail}>
                {examNames[exam]} questions are on the way.
              </Text>
            </View>
          ) : null}
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel={
              streakDays !== undefined
                ? `Daily streak, ${streakDays} ${streakDays === 1 ? 'day' : 'days'}. ${streakNote ?? ''}`
                : 'Daily streak'
            }
            onPress={() => router.navigate('/progress')}
            pressedScale={0.98}
            style={styles.streakCard}
          >
            <View pointerEvents="none" style={styles.clip}>
              <Shimmer delay={300} every={4200} intensity={0.75} />
            </View>
            <StreakFlame size={30} />
            <View style={styles.grow}>
              <Text style={styles.streakLabel}>Daily Streak</Text>
              {streakNote && (
                <Text numberOfLines={1} style={styles.streakNote}>
                  {streakNote}
                </Text>
              )}
            </View>
            <Text style={styles.streakCount}>
              {streakDays !== undefined
                ? `${streakDays} ${streakDays === 1 ? 'Day' : 'Days'}`
                : streak.isError
                  ? '—'
                  : '…'}
            </Text>
            <DecorativeIcon
              name="chevron-forward"
              size={20}
              color={color.ink}
            />
          </PressableScale>

          <View
            style={[
              styles.quickActions,
              stackActions && styles.quickActionsStacked,
            ]}
          >
            <QuickAction
              label="Practice"
              shimmerDelay={700}
              icon="flash"
              variant="green"
              onPress={() => router.navigate('/practice')}
            />
            <QuickAction
              label="Mock Exam"
              shimmerDelay={1600}
              detail={
                latestMock
                  ? `Latest · ${latestMock.correctCount}/${latestMock.questionCount}`
                  : undefined
              }
              icon="clipboard-outline"
              variant="gold"
              onPress={() => router.navigate('/mock-exams')}
            />
          </View>

          <PressableScale
            accessibilityRole="button"
            accessibilityLabel={`Weekly nationwide challenge. ${challengeSchedule}. ${challengeLength}.`}
            onPress={() => router.navigate('/weekly-challenge')}
            pressedScale={0.98}
            style={styles.challengeCard}
          >
            <ChallengeBackdrop />
            <Shimmer
              delay={2400}
              every={4600}
              duration={1300}
              intensity={0.2}
            />
            <Confetti />
            <ChallengeTrophy size={96} />
            <View style={[styles.grow, styles.challengeCopy]}>
              <Text style={styles.challengeTitle}>
                Weekly Nationwide Challenge
              </Text>
              <View style={styles.challengeMeta}>
                <DecorativeIcon
                  name="calendar-outline"
                  size={17}
                  color={color.textOnBrand}
                />
                <Text style={styles.challengeDetail}>{challengeSchedule}</Text>
              </View>
              <View style={styles.challengePill}>
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.85}
                  style={styles.challengePillText}
                >
                  {challengeLength}
                </Text>
                <DecorativeIcon
                  name="arrow-forward"
                  size={18}
                  color={color.ink}
                />
              </View>
            </View>
          </PressableScale>
        </View>
      </Animated.ScrollView>
    </View>
  );
}

function greetingFor(hour: number) {
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function QuickAction({
  label,
  detail,
  icon,
  variant,
  shimmerDelay,
  onPress,
}: {
  label: string;
  shimmerDelay: number;
  detail?: string;
  icon: IconName;
  variant: 'green' | 'gold';
  onPress: () => void;
}) {
  const isGold = variant === 'gold';
  const foreground = color.paper;

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={detail ? `${label}, ${detail}` : label}
      onPress={onPress}
      feedback="tap"
      pressedScale={0.96}
      style={[styles.quickCard, isGold ? styles.quickGold : styles.quickGreen]}
    >
      {/* Soft highlight in place of a gradient: lighter at the top. */}
      <View
        pointerEvents="none"
        style={[styles.quickShine, isGold && styles.quickShineGold]}
      />
      <Shimmer delay={shimmerDelay} every={4200} intensity={0.3} />
      <DecorativeIcon name={icon} color={foreground} size={34} />
      <Text style={[styles.quickLabel, { color: foreground }]}>{label}</Text>
      {detail && (
        <Text style={[styles.quickDetail, { color: foreground }]}>
          {detail}
        </Text>
      )}
    </PressableScale>
  );
}

const softShadow = {
  shadowColor: '#0C2A1C',
  shadowOpacity: 0.08,
  shadowRadius: 14,
  shadowOffset: { width: 0, height: 4 },
  elevation: 3,
} as const;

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
    top: space.xs,
    width: 122,
    height: 122,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingBottom: space.xxs,
  },
  brandText: {
    fontSize: 22,
    lineHeight: 26,
    fontWeight: '800',
    letterSpacing: 0.6,
    color: color.textOnBrand,
  },
  brandTagline: {
    ...type.footnote,
    fontWeight: '500',
    color: color.textOnBrandMuted,
  },
  notificationButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadBadge: {
    ...type.caption,
    position: 'absolute',
    top: 1,
    right: 1,
    minWidth: 20,
    borderRadius: radius.pill,
    paddingHorizontal: 5,
    paddingVertical: 1,
    overflow: 'hidden',
    textAlign: 'center',
    backgroundColor: '#E5383B',
    color: color.paper,
    fontWeight: '800',
    borderWidth: 1.5,
    borderColor: color.brand,
  },
  heroCopyWithAvatar: { maxWidth: '62%' },
  greeting: {
    ...type.body,
    fontSize: 19,
    color: color.textOnBrandMuted,
    paddingTop: space.md,
  },
  heroTitle: {
    fontSize: 32,
    lineHeight: 38,
    fontWeight: '800',
    letterSpacing: -0.6,
    color: color.textOnBrand,
    marginTop: 2,
  },
  heroTitleCompact: { fontSize: 26, lineHeight: 32 },
  wave: { fontSize: 28 },
  examChip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    maxWidth: '100%',
    gap: 6,
    minHeight: 34,
    marginTop: space.sm,
    marginBottom: space.xxl + space.xs,
    paddingHorizontal: space.sm,
    borderRadius: radius.pill,
    backgroundColor: '#00000026',
    borderWidth: 1,
    borderColor: '#FFFFFF26',
  },
  examChipText: {
    ...type.footnote,
    flexShrink: 1,
    fontWeight: '600',
    color: color.textOnBrand,
  },
  content: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    marginTop: -homeCardOverlap,
    gap: space.sm + 2,
  },
  card: {
    ...softShadow,
    backgroundColor: color.surface,
    borderRadius: radius.lg,
  },
  planCard: { padding: space.md + 2, gap: space.sm },
  planHeading: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: space.xs,
  },
  planTitle: { ...type.headline, color: color.text },
  planCount: {
    ...type.label,
    color: color.text,
    fontVariant: ['tabular-nums'],
  },
  planCountUnit: { fontWeight: '500', color: color.textMuted },
  planTopic: { ...type.footnote, color: color.textMuted, marginTop: -6 },
  track: {
    height: 12,
    borderRadius: 6,
    backgroundColor: color.track,
    overflow: 'hidden',
  },
  clip: {
    ...StyleSheet.absoluteFill,
    borderRadius: radius.lg,
    overflow: 'hidden',
  },
  fill: {
    overflow: 'hidden',
    height: '100%',
    minWidth: 12,
    borderRadius: 6,
    backgroundColor: '#2BB24C',
  },
  planMessage: { ...type.body, color: color.text },
  detail: { ...type.footnote, color: color.textMuted },
  streakCard: {
    ...softShadow,
    shadowOpacity: 0.05,
    backgroundColor: '#FDF4E1',
    borderRadius: radius.lg,
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 68,
    paddingHorizontal: space.md + 2,
    gap: space.sm,
  },
  streakLabel: { ...type.subheadline, color: color.text },
  streakNote: { ...type.footnote, color: color.warmInk },
  streakCount: {
    ...type.figure,
    fontSize: 24,
    lineHeight: 28,
    color: color.text,
  },
  quickActions: { flexDirection: 'row', gap: space.sm },
  quickActionsStacked: { flexDirection: 'column' },
  quickCard: {
    ...softShadow,
    flex: 1,
    minHeight: 116,
    borderRadius: radius.lg,
    padding: space.md,
    gap: space.xs,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  quickGreen: { backgroundColor: color.brand },
  quickGold: { backgroundColor: '#E7A812' },
  quickShine: {
    position: 'absolute',
    top: -56,
    right: -56,
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: '#FFFFFF14',
  },
  quickShineGold: { backgroundColor: '#FFFFFF26' },
  quickLabel: { ...type.subheadline, fontSize: 20, fontWeight: '800' },
  quickDetail: { ...type.footnote, fontWeight: '600', opacity: 0.9 },
  challengeCard: {
    ...softShadow,
    shadowOpacity: 0.16,
    minHeight: 132,
    borderRadius: radius.lg,
    backgroundColor: color.brand,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: space.md,
    paddingLeft: space.xs,
    paddingRight: space.md,
    gap: space.xs,
    overflow: 'hidden',
  },
  challengeCopy: { gap: space.xs },
  challengeTitle: {
    fontSize: 22,
    lineHeight: 26,
    fontWeight: '800',
    letterSpacing: -0.3,
    color: '#FFFFFF',
  },
  challengeMeta: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  challengeDetail: {
    ...type.footnote,
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  challengePill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    maxWidth: '100%',
    gap: 6,
    minHeight: 38,
    marginTop: 2,
    paddingHorizontal: space.sm + 2,
    borderRadius: radius.pill,
    backgroundColor: '#F8C933',
    shadowColor: '#000000',
    shadowOpacity: 0.18,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  challengePillText: {
    ...type.footnote,
    fontSize: 13.5,
    fontWeight: '800',
    color: color.ink,
    flexShrink: 1,
  },
});
