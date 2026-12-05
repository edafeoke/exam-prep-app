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
  AppState,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ScrollViewInstance,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { ActiveTimedAttempt, TimedResult } from '../data/timed-assessment';
import { ExplainAnswerButton } from './answer-review';
import { homePalette as color } from './home-palette';
import { DecorativeIcon } from './decorative-icon';

const letters = ['A', 'B', 'C', 'D'];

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
          <Pressable
            key={position}
            accessibilityRole="button"
            accessibilityLabel={`Question ${position + 1}, ${answer === null ? 'unanswered' : 'answered'}`}
            accessibilityState={{
              selected: index === position,
              disabled: locked,
            }}
            disabled={locked}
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
          </Pressable>
        ))}
      </View>
      <View style={styles.card}>
        <Text style={styles.meta}>
          Question {index + 1} of {attempt.questions.length}
        </Text>
        <Text accessibilityRole="header" style={styles.heading}>
          {question.prompt}
        </Text>
        {question.options.map((option, position) => {
          const selected = attempt.answers[index] === position;
          return (
            <Pressable
              key={option}
              accessibilityRole="radio"
              accessibilityLabel={`${letters[position]}. ${option}`}
              accessibilityState={{ checked: selected, disabled: locked }}
              disabled={locked}
              onPress={() => onAnswer(index, position)}
              style={({ pressed }) => [
                styles.option,
                selected && styles.selected,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.optionLetter}>{letters[position]}</Text>
              <Text style={styles.optionText}>{option}</Text>
              {selected && (
                <DecorativeIcon
                  name="checkmark-circle"
                  size={21}
                  color={color.green}
                />
              )}
            </Pressable>
          );
        })}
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
            <TimedButton
              label="Previous"
              variant="secondary"
              disabled={locked || index === 0}
              onPress={() => navigateTo(index - 1)}
            />
            <TimedButton
              label="Next"
              variant="secondary"
              disabled={locked || lastQuestion}
              onPress={() => navigateTo(index + 1)}
            />
          </View>
          {confirming ? (
            <View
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
            </View>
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
  return (
    <TimedPage>
      <View style={styles.hero}>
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
      </View>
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
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        variant === 'secondary' && styles.secondary,
        (pressed || disabled) && styles.pressed,
      ]}
    >
      <Text
        style={[
          styles.buttonText,
          variant === 'secondary' && styles.secondaryText,
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export const timedStyles = StyleSheet.create({
  previewLabel: {
    color: color.warmInk,
    backgroundColor: color.paleGold,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    fontSize: 13,
    fontWeight: '800',
    marginBottom: 6,
  },
  page: { flex: 1, backgroundColor: color.canvas },
  content: {
    padding: 20,
    paddingBottom: 26,
    gap: 14,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
  },
  hero: {
    backgroundColor: color.forest,
    borderRadius: 24,
    padding: 22,
    gap: 7,
  },
  heroIcon: {
    alignSelf: 'flex-start',
    backgroundColor: color.green,
    padding: 9,
    borderRadius: 12,
    marginBottom: 4,
  },
  heroLabel: { color: color.gold, fontSize: 14, fontWeight: '700' },
  heroTitle: { color: color.paper, fontSize: 28, fontWeight: '800' },
  heroDetail: { color: '#E5F1E6', fontSize: 14, lineHeight: 21 },
  card: {
    backgroundColor: color.paper,
    borderColor: color.line,
    borderWidth: 1,
    borderRadius: 20,
    padding: 16,
    gap: 10,
  },
  heading: { color: color.ink, fontSize: 19, fontWeight: '800' },
  body: { color: color.muted, fontSize: 15, lineHeight: 22 },
  meta: { color: color.green, fontSize: 13, fontWeight: '700' },
  timerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 9,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 14,
    backgroundColor: color.paleGreen,
  },
  timerWarning: { backgroundColor: color.paleGold },
  timer: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  time: {
    color: color.forest,
    fontSize: 21,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  questionGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  questionNumber: {
    minWidth: 44,
    minHeight: 44,
    flexBasis: '22%',
    flexGrow: 1,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: color.line,
    backgroundColor: color.paper,
  },
  answered: { backgroundColor: color.paleGreen, borderColor: '#9BBCA5' },
  current: { backgroundColor: color.green, borderColor: color.green },
  questionNumberText: { color: color.green, fontWeight: '800' },
  currentText: { color: color.paper },
  option: {
    minHeight: 48,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: color.line,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  selected: { backgroundColor: color.paleGreen, borderColor: color.green },
  optionLetter: { color: color.green, fontWeight: '800', fontSize: 15 },
  optionText: { color: color.ink, fontSize: 16, flex: 1 },
  button: {
    minHeight: 48,
    paddingHorizontal: 14,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    backgroundColor: color.green,
    borderWidth: 1,
    borderColor: color.green,
  },
  secondary: { backgroundColor: color.paper, borderColor: color.line },
  buttonText: {
    color: color.paper,
    fontSize: 15,
    fontWeight: '800',
    textAlign: 'center',
  },
  secondaryText: { color: color.green },
  navigation: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 8,
  },
  pressed: { opacity: 0.6 },
  error: { color: '#9b341d', fontSize: 15, lineHeight: 22 },
  reviewMiss: { color: color.warmInk },
  score: {
    color: color.paper,
    fontSize: 45,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  correct: { color: color.green, fontSize: 15, fontWeight: '800' },
});

const styles = timedStyles;
