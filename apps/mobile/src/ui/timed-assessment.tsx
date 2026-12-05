import { useFocusEffect } from 'expo-router';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type Ref,
} from 'react';
import {
  Animated,
  AppState,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ScrollViewInstance,
  type ViewProps,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { ActiveTimedAttempt, TimedResult } from '../data/timed-assessment';
import { ExplainAnswerButton } from './answer-review';
import { Button } from './button';
import { DecorativeIcon } from './decorative-icon';
import { haptic, useEntrance } from './motion';
import { PressableScale } from './pressable-scale';
import { AnswerOptions } from './study';
import { color, column, elevation, radius, space, type } from './theme';

/** The submit confirmation slides in so the change of state is noticed. */
function ConfirmCard({ style, children, ...props }: ViewProps) {
  const entrance = useEntrance();
  return (
    <Animated.View style={[style, entrance]} {...props}>
      {children}
    </Animated.View>
  );
}

export function TimedAttemptScreen({
  attempt,
  pending,
  failedAction,
  onAnswer,
  onSubmit,
  onExit,
  kind = 'mock',
  previewLabel,
}: {
  attempt: ActiveTimedAttempt;
  pending: boolean;
  failedAction?: 'answer' | 'submit';
  kind?: 'mock' | 'challenge';
  previewLabel?: string;
  onAnswer: (question: number, option: number) => void;
  onSubmit: () => void;
  onExit: () => void;
}) {
  const scroll = useRef<ScrollViewInstance>(null);
  const [confirming, setConfirming] = useState(false);
  const [index, setIndex] = useState(() => {
    const next = attempt.answers.indexOf(null);
    return next < 0 ? attempt.questions.length - 1 : next;
  });
  const [elapsed, setElapsed] = useState(() => Date.now() >= attempt.deadline);
  const finishFailed = failedAction === 'submit';
  const expireTimer = useCallback(() => setElapsed(true), []);
  useEffect(() => {
    if (elapsed && !pending && !finishFailed) onSubmit();
  }, [elapsed, pending, finishFailed, onSubmit]);

  const question = attempt.questions[index]!;
  const answered = attempt.answers.filter((answer) => answer !== null).length;
  const unanswered = attempt.questions.length - answered;
  const locked = pending || elapsed;
  const lastQuestion = index === attempt.questions.length - 1;

  function navigateTo(questionIndex: number) {
    setConfirming(false);
    setIndex(questionIndex);
    scroll.current?.scrollTo({ y: 0, animated: false });
  }

  return (
    <TimedPage scroll={scroll} stickyHeaderIndices={[0]}>
      <View>
        {previewLabel && (
          <Text style={styles.previewLabel}>{previewLabel}</Text>
        )}
        <TimedCountdown
          deadline={attempt.deadline}
          answered={answered}
          total={attempt.questions.length}
          onElapsed={expireTimer}
        />
      </View>
      <View style={styles.questionGrid}>
        {attempt.answers.map((answer, position) => (
          <PressableScale
            key={position}
            accessibilityRole="button"
            accessibilityLabel={`Question ${position + 1}, ${answer === null ? 'unanswered' : 'answered'}`}
            accessibilityState={{
              selected: index === position,
              disabled: locked,
            }}
            disabled={locked}
            feedback="selection"
            pressedScale={0.92}
            onPress={() => navigateTo(position)}
            style={[
              styles.questionNumber,
              answer !== null && styles.answered,
              index === position && styles.current,
            ]}
          >
            <Text
              style={[
                styles.questionNumberText,
                index === position && styles.currentText,
              ]}
            >
              {position + 1}
            </Text>
          </PressableScale>
        ))}
      </View>
      <View style={styles.card}>
        <Text style={styles.meta}>
          Question {index + 1} of {attempt.questions.length}
        </Text>
        <Text accessibilityRole="header" style={styles.heading}>
          {question.prompt}
        </Text>
        <AnswerOptions
          options={question.options}
          selected={attempt.answers[index] ?? null}
          disabled={locked}
          onSelect={(position) => onAnswer(index, position)}
        />
      </View>
      {failedAction && (
        <Text accessibilityRole="alert" style={styles.error}>
          {finishFailed
            ? `Could not finish the ${kind}. Try again.`
            : 'Could not save your change. Try again.'}
        </Text>
      )}
      {elapsed ? (
        pending ? (
          <Text accessibilityLiveRegion="polite" style={styles.body}>
            Time is up. Calculating your score…
          </Text>
        ) : (
          <TimedButton label={`Finish expired ${kind}`} onPress={onSubmit} />
        )
      ) : (
        <>
          <View style={styles.navigation}>
            <View style={styles.navigationItem}>
              <TimedButton
                label="Previous"
                variant="secondary"
                disabled={locked || index === 0}
                onPress={() => navigateTo(index - 1)}
              />
            </View>
            <View style={styles.navigationItem}>
              <TimedButton
                label="Next"
                variant="secondary"
                disabled={locked || lastQuestion}
                onPress={() => navigateTo(index + 1)}
              />
            </View>
          </View>
          {confirming ? (
            <ConfirmCard
              style={styles.card}
              onLayout={() => scroll.current?.scrollToEnd({ animated: true })}
            >
              <Text accessibilityRole="header" style={styles.heading}>
                Submit {kind}?
              </Text>
              <Text style={styles.body}>
                {unanswered === 0
                  ? 'You’ve answered every question. Submit to see your score.'
                  : `${unanswered} ${unanswered === 1 ? 'question is' : 'questions are'} unanswered.`}
              </Text>
              <TimedButton
                label="Submit now"
                disabled={locked}
                onPress={onSubmit}
              />
              <TimedButton
                label="Keep working"
                variant="secondary"
                disabled={locked}
                onPress={() => setConfirming(false)}
              />
            </ConfirmCard>
          ) : (
            <>
              <TimedButton
                label={`Submit ${kind}`}
                disabled={locked}
                onPress={() => setConfirming(true)}
              />
              <TimedButton
                label="Save and exit"
                variant="secondary"
                disabled={locked}
                onPress={onExit}
              />
            </>
          )}
        </>
      )}
    </TimedPage>
  );
}

function TimedCountdown({
  deadline,
  answered,
  total,
  onElapsed,
}: {
  deadline: number;
  answered: number;
  total: number;
  onElapsed: () => void;
}) {
  const [remaining, setRemaining] = useState(() =>
    Math.max(0, Math.ceil((deadline - Date.now()) / 1000)),
  );
  useFocusEffect(
    useCallback(() => {
      let timeout: ReturnType<typeof setTimeout>;
      function tick() {
        clearTimeout(timeout);
        const milliseconds = deadline - Date.now();
        setRemaining(Math.max(0, Math.ceil(milliseconds / 1000)));
        if (milliseconds <= 0) onElapsed();
        else timeout = setTimeout(tick, milliseconds % 1000 || 1000);
      }
      tick();
      const listener = AppState.addEventListener('change', (state) => {
        if (state === 'active') tick();
      });
      return () => {
        clearTimeout(timeout);
        listener.remove();
      };
    }, [deadline, onElapsed]),
  );
  const minutes = Math.floor(remaining / 60);
  const seconds = remaining % 60;
  const finalMinute = remaining > 0 && remaining < 60;
  useEffect(() => {
    if (finalMinute) haptic.warning();
  }, [finalMinute]);
  return (
    <View style={[styles.timerBar, remaining < 60 && styles.timerWarning]}>
      <View style={styles.timer}>
        <DecorativeIcon name="timer-outline" size={22} color={color.forest} />
        <Text
          style={styles.time}
          accessibilityLabel={`${minutes} minutes and ${seconds} seconds remaining`}
        >
          {minutes}:{String(seconds).padStart(2, '0')}
        </Text>
      </View>
      <Text style={styles.meta}>
        {answered}/{total} answered
      </Text>
    </View>
  );
}

export function TimedResultScreen({
  attempt,
  subject,
  finishedTitle,
  resultDetail = 'Saved on this device',
  showAnswerReview = false,
  primaryAction,
  returnLabel,
  onExit,
}: {
  attempt: TimedResult;
  subject: string;
  finishedTitle: string;
  resultDetail?: string;
  showAnswerReview?: boolean;
  primaryAction?: { label: string; onPress: () => void };
  returnLabel: string;
  onExit: () => void;
}) {
  const total = attempt.questions.length;
  const entrance = useEntrance();
  useEffect(() => {
    haptic.success();
  }, []);
  return (
    <TimedPage>
      <Animated.View style={[styles.hero, entrance]}>
        <Text style={styles.heroLabel}>{subject}</Text>
        <Text accessibilityRole="header" style={styles.heroTitle}>
          {attempt.status === 'expired' ? 'Time is up' : finishedTitle}
        </Text>
        <Text style={styles.score}>
          {attempt.correctCount} / {total}
        </Text>
        <Text style={styles.heroDetail}>
          {Math.round((attempt.correctCount / total) * 100)}% correct ·{' '}
          {resultDetail}
        </Text>
      </Animated.View>
      {primaryAction && <TimedButton {...primaryAction} />}
      <TimedButton label={returnLabel} variant="secondary" onPress={onExit} />
      <Text accessibilityRole="header" style={styles.heading}>
        Worked solutions
      </Text>
      {attempt.questions.map((question, index) => {
        const answer = attempt.answers[index];
        const correct = answer === question.answerIndex;
        return (
          <View style={styles.card} key={index}>
            <Text style={[styles.meta, !correct && styles.reviewMiss]}>
              {index + 1}.{' '}
              {answer == null
                ? 'Unanswered'
                : correct
                  ? 'Correct'
                  : 'Incorrect'}
            </Text>
            <Text accessibilityRole="header" style={styles.heading}>
              {question.prompt}
            </Text>
            {answer != null && !correct && (
              <Text style={styles.body}>
                Your answer · {question.options[answer]}
              </Text>
            )}
            <Text style={styles.correct}>
              Correct answer · {question.options[question.answerIndex]}
            </Text>
            {showAnswerReview && (
              <ExplainAnswerButton
                question={question}
                submitted={answer ?? null}
                questionNumber={index + 1}
              />
            )}
            {question.steps.map((step, position) => (
              <Text key={step} style={styles.body}>
                {position + 1}. {step}
              </Text>
            ))}
          </View>
        );
      })}
    </TimedPage>
  );
}

export function TimedPage({
  children,
  scroll,
  stickyHeaderIndices,
}: {
  children: ReactNode;
  scroll?: Ref<ScrollViewInstance>;
  stickyHeaderIndices?: number[];
}) {
  return (
    <SafeAreaView edges={['left', 'right']} style={styles.page}>
      <ScrollView
        ref={scroll}
        stickyHeaderIndices={stickyHeaderIndices}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.content}
      >
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

export function TimedButton({
  label,
  onPress,
  disabled = false,
  variant = 'primary',
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  variant?: 'primary' | 'secondary';
}) {
  return (
    <Button
      label={label}
      onPress={onPress}
      disabled={disabled}
      variant={variant}
    />
  );
}

export const timedStyles = StyleSheet.create({
  previewLabel: {
    ...type.caption,
    alignSelf: 'flex-start',
    color: color.warning,
    backgroundColor: color.warningSurface,
    paddingHorizontal: space.sm,
    paddingVertical: space.xxs + 2,
    borderRadius: radius.pill,
    overflow: 'hidden',
    marginBottom: space.xs,
  },
  page: { flex: 1, backgroundColor: color.background },
  content: {
    ...column,
    paddingHorizontal: space.lg,
    paddingTop: space.md,
    paddingBottom: space.xxl,
    gap: space.sm,
  },
  hero: {
    backgroundColor: color.brand,
    borderRadius: radius.lg,
    padding: space.xl,
    gap: space.xs,
    overflow: 'hidden',
  },
  heroIcon: {
    alignSelf: 'flex-start',
    backgroundColor: color.brandRaised,
    padding: space.xs + 2,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: color.borderOnBrand,
    marginBottom: space.xxs,
  },
  heroLabel: { ...type.overline, color: color.accent },
  heroTitle: { ...type.title, color: color.textOnBrand },
  heroDetail: { ...type.callout, color: color.textOnBrandMuted },
  card: {
    backgroundColor: color.surface,
    borderColor: color.border,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: space.md,
    gap: space.sm,
  },
  heading: { ...type.headline, color: color.text },
  body: { ...type.callout, color: color.textMuted },
  meta: { ...type.caption, color: color.success },
  timerBar: {
    ...elevation,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: space.xs,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.md,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.border,
  },
  timerWarning: {
    backgroundColor: color.warningSurface,
    borderColor: color.warningBorder,
  },
  timer: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  time: {
    ...type.figure,
    fontSize: 26,
    lineHeight: 30,
    color: color.brand,
  },
  questionGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  questionNumber: {
    minWidth: 44,
    minHeight: 44,
    flexBasis: '22%',
    flexGrow: 1,
    paddingHorizontal: space.xs,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm,
    borderWidth: 1.5,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  answered: {
    backgroundColor: color.successSurface,
    borderColor: color.successSurface,
  },
  current: { backgroundColor: color.green, borderColor: color.green },
  questionNumberText: { ...type.label, color: color.success },
  currentText: { color: color.textOnBrand },
  navigation: { flexDirection: 'row', gap: space.xs },
  navigationItem: { flex: 1 },
  pressed: { opacity: 0.7 },
  error: { ...type.callout, color: color.danger, fontWeight: '600' },
  reviewMiss: { color: color.warning },
  score: {
    ...type.figure,
    fontSize: 56,
    lineHeight: 62,
    letterSpacing: -1.5,
    color: color.accent,
    marginTop: space.xs,
  },
  correct: { ...type.callout, color: color.success, fontWeight: '600' },
});

const styles = timedStyles;
