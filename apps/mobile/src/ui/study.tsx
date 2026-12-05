import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { MockSolution } from '../data/senior-waec-mock';
import type { PracticeQuestion } from '../data/senior-waec-math';
import { homePalette as color } from './home-palette';
import { DecorativeIcon } from './decorative-icon';

const letters = ['A', 'B', 'C', 'D'];

export function AnswerOptions({
  options,
  selected,
  disabled,
  onSelect,
}: {
  options: readonly string[];
  selected: number | null;
  disabled: boolean;
  onSelect: (index: number) => void;
}) {
  return (
    <>
      {options.map((option, optionIndex) => (
        <Pressable
          accessibilityRole="radio"
          accessibilityLabel={`${letters[optionIndex]}. ${option}`}
          accessibilityState={{
            checked: optionIndex === selected,
            disabled,
          }}
          disabled={disabled}
          key={optionIndex}
          onPress={() => onSelect(optionIndex)}
          style={({ pressed }) => [
            styles.option,
            optionIndex === selected && styles.optionSelected,
            pressed && styles.pressed,
          ]}
        >
          <Text style={styles.optionLetter}>{letters[optionIndex]}</Text>
          <Text style={[styles.optionText, styles.flex]}>{option}</Text>
          {optionIndex === selected && (
            <DecorativeIcon
              name="checkmark-circle"
              size={20}
              color={color.green}
            />
          )}
        </Pressable>
      ))}
    </>
  );
}

export function AnswerFeedback({
  question,
  submitted,
  action,
}: {
  question: MockSolution & { feedback?: PracticeQuestion['feedback'] };
  submitted: number | null;
  action?: ReactNode;
}) {
  const correct = submitted === question.answerIndex;
  return (
    <View
      style={[
        styles.card,
        styles.feedbackCard,
        correct ? styles.correct : styles.incorrect,
      ]}
    >
      <View style={styles.feedbackTitle}>
        <DecorativeIcon
          name={correct ? 'checkmark-circle' : 'information-circle'}
          size={23}
          color={correct ? color.green : color.warmInk}
        />
        <Text
          accessibilityRole="header"
          style={[styles.cardTitle, styles.flex]}
        >
          {submitted === null
            ? 'Unanswered'
            : correct
              ? 'Correct'
              : 'Not quite'}
        </Text>
      </View>
      <Text style={styles.optionText}>
        Correct answer · {letters[question.answerIndex]}.{' '}
        {question.options[question.answerIndex]}
      </Text>
      {submitted !== null && !correct && (
        <>
          <Text style={styles.body}>
            Your answer · {letters[submitted]}. {question.options[submitted]}
          </Text>
          {question.feedback?.[submitted] && (
            <Text style={styles.body}>{question.feedback?.[submitted]}</Text>
          )}
        </>
      )}
      {action}
      <Text accessibilityRole="header" style={styles.why}>
        Why this is correct
      </Text>
      {question.steps.map((step, index) => (
        <View key={index} style={styles.step}>
          <Text style={styles.stepNumber}>{index + 1}.</Text>
          <Text style={[styles.body, styles.flex]}>{step}</Text>
        </View>
      ))}
    </View>
  );
}

export function StudyPage({
  eyebrow,
  title,
  children,
}: {
  eyebrow?: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <SafeAreaView style={styles.screen} edges={['left', 'right']}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        contentInsetAdjustmentBehavior="automatic"
      >
        <View style={styles.column}>
          {eyebrow && <Text style={styles.eyebrow}>{eyebrow}</Text>}
          <Text accessibilityRole="header" style={styles.title}>
            {title}
          </Text>
          {children}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

export function StudyButton({
  label,
  accessibilityLabel = label,
  onPress,
  disabled = false,
  variant = 'primary',
}: {
  label: string;
  accessibilityLabel?: string;
  onPress: () => void;
  disabled?: boolean;
  variant?: 'primary' | 'secondary';
}) {
  const secondary = variant === 'secondary';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        secondary && styles.secondaryButton,
        (pressed || disabled) && styles.pressed,
      ]}
    >
      <Text style={[styles.buttonLabel, secondary && styles.secondaryLabel]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.canvas },
  scroll: { paddingHorizontal: 18, paddingTop: 22, paddingBottom: 28 },
  column: { width: '100%', maxWidth: 560, alignSelf: 'center', gap: 13 },
  flex: { flex: 1 },
  eyebrow: { color: color.green, fontSize: 14, fontWeight: '800' },
  title: {
    color: color.ink,
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: -0.8,
  },
  card: {
    backgroundColor: color.paper,
    borderRadius: 21,
    borderWidth: 1,
    borderColor: color.line,
    padding: 15,
    gap: 11,
  },
  cardTitle: { color: color.ink, fontWeight: '800', fontSize: 18 },
  body: { color: color.muted, fontSize: 15, lineHeight: 22 },
  button: {
    minHeight: 48,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 13,
    backgroundColor: color.green,
    justifyContent: 'center',
    alignItems: 'center',
  },
  buttonLabel: {
    color: color.paper,
    fontWeight: '800',
    fontSize: 15,
    textAlign: 'center',
  },
  secondaryButton: { backgroundColor: color.paleGreen },
  secondaryLabel: { color: color.green },
  pressed: { opacity: 0.62 },
  option: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    padding: 10,
    borderWidth: 1,
    borderColor: color.line,
    borderRadius: 14,
    backgroundColor: color.paper,
  },
  optionSelected: {
    borderColor: color.green,
    backgroundColor: color.paleGreen,
  },
  optionLetter: {
    color: color.green,
    fontWeight: '800',
    textAlign: 'center',
    minWidth: 30,
    padding: 5,
    backgroundColor: color.paleGreen,
    borderRadius: 8,
  },
  optionText: { color: color.ink, fontSize: 16, fontWeight: '700' },
  feedbackCard: { gap: 10 },
  correct: { backgroundColor: color.paleGreen },
  incorrect: { backgroundColor: color.paleGold, borderColor: '#F0DEAF' },
  feedbackTitle: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  why: { color: color.ink, fontWeight: '800', fontSize: 16, marginTop: 3 },
  step: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  stepNumber: { color: color.green, fontWeight: '800' },
});
