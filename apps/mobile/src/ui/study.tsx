import { useEffect, type ReactNode } from 'react';
import { Animated, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { MockSolution } from '../data/senior-waec-mock';
import type { PracticeQuestion } from '../data/senior-waec-math';
import { Button, type ButtonVariant } from './button';
import { DecorativeIcon } from './decorative-icon';
import { haptic, useEntrance } from './motion';
import { PressableScale } from './pressable-scale';
import { color, column, radius, space, type } from './theme';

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
    <View accessibilityRole="radiogroup" style={styles.options}>
      {options.map((option, optionIndex) => {
        const checked = optionIndex === selected;
        return (
          <PressableScale
            accessibilityRole="radio"
            accessibilityLabel={`${letters[optionIndex]}. ${option}`}
            accessibilityState={{ checked, disabled }}
            disabled={disabled}
            key={optionIndex}
            feedback="selection"
            pressedScale={0.985}
            onPress={() => onSelect(optionIndex)}
            style={[styles.option, checked && styles.optionSelected]}
          >
            <View
              style={[styles.optionLetter, checked && styles.optionLetterOn]}
            >
              <Text
                style={[
                  styles.optionLetterText,
                  checked && styles.optionLetterTextOn,
                ]}
              >
                {letters[optionIndex]}
              </Text>
            </View>
            <Text style={[styles.optionText, styles.flex]}>{option}</Text>
          </PressableScale>
        );
      })}
    </View>
  );
}

export function AnswerFeedback({
  question,
  submitted,
  action,
  celebrate = false,
}: {
  question: MockSolution & { feedback?: PracticeQuestion['feedback'] };
  submitted: number | null;
  action?: ReactNode;
  /** Play the result haptic: only where the student has just answered. */
  celebrate?: boolean;
}) {
  const correct = submitted === question.answerIndex;
  const entrance = useEntrance(celebrate);
  useEffect(() => {
    if (!celebrate) return;
    if (correct) haptic.success();
    else haptic.warning();
  }, [celebrate, correct]);
  return (
    <Animated.View
      style={[
        styles.feedback,
        correct ? styles.correct : styles.incorrect,
        celebrate && entrance,
      ]}
    >
      <View style={styles.feedbackTitle}>
        <DecorativeIcon
          name={correct ? 'checkmark-circle' : 'alert-circle'}
          size={24}
          color={correct ? color.success : color.warning}
        />
        <Text
          accessibilityRole="header"
          accessibilityLiveRegion={celebrate ? 'polite' : undefined}
          style={[styles.feedbackHeading, styles.flex]}
        >
          {submitted === null
            ? 'Unanswered'
            : correct
              ? 'Correct'
              : 'Not quite'}
        </Text>
      </View>
      <Text style={styles.answerLine}>
        <Text style={styles.answerKey}>Correct answer </Text>
        {letters[question.answerIndex]}.{' '}
        {question.options[question.answerIndex]}
      </Text>
      {submitted !== null && !correct && (
        <>
          <Text style={styles.answerLine}>
            <Text style={styles.answerKey}>Your answer </Text>
            {letters[submitted]}. {question.options[submitted]}
          </Text>
          {question.feedback?.[submitted] && (
            <Text style={styles.body}>{question.feedback?.[submitted]}</Text>
          )}
        </>
      )}
      {action}
      <View style={styles.divider} />
      <Text accessibilityRole="header" style={styles.why}>
        Why this is correct
      </Text>
      {question.steps.map((step, index) => (
        <View key={index} style={styles.step}>
          <Text style={styles.stepNumber}>{index + 1}</Text>
          <Text style={[styles.body, styles.flex]}>{step}</Text>
        </View>
      ))}
    </Animated.View>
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
        keyboardShouldPersistTaps="handled"
      >
        <View style={[column, styles.column]}>
          <View style={styles.heading}>
            {eyebrow && <Text style={styles.eyebrow}>{eyebrow}</Text>}
            <Text accessibilityRole="header" style={styles.title}>
              {title}
            </Text>
          </View>
          {children}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

export function StudyButton(props: {
  label: string;
  accessibilityLabel?: string;
  onPress: () => void;
  disabled?: boolean;
  variant?: Extract<ButtonVariant, 'primary' | 'secondary' | 'danger'>;
}) {
  return <Button {...props} />;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.background },
  scroll: {
    paddingHorizontal: space.lg,
    paddingTop: space.lg,
    paddingBottom: space.xxl,
  },
  column: { gap: space.sm },
  heading: { gap: space.xxs, marginBottom: space.xxs },
  flex: { flex: 1 },
  eyebrow: { ...type.overline, color: color.success },
  title: { ...type.title, color: color.text },
  options: { gap: space.xs },
  option: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingVertical: space.sm,
    paddingHorizontal: space.sm,
    borderWidth: 1.5,
    borderColor: color.border,
    borderRadius: radius.md,
    backgroundColor: color.surface,
  },
  optionSelected: {
    borderColor: color.green,
    backgroundColor: color.successSurface,
  },
  optionLetter: {
    width: 32,
    height: 32,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: color.surfaceMuted,
  },
  optionLetterOn: { backgroundColor: color.green },
  optionLetterText: { ...type.label, color: color.success },
  optionLetterTextOn: { color: color.textOnBrand },
  optionText: { ...type.body, color: color.text, fontWeight: '500' },
  feedback: {
    borderRadius: radius.md,
    borderWidth: 1,
    padding: space.md,
    gap: space.xs,
  },
  correct: {
    backgroundColor: color.successSurface,
    borderColor: '#C8DECD',
  },
  incorrect: {
    backgroundColor: color.warningSurface,
    borderColor: color.warningBorder,
  },
  feedbackTitle: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  feedbackHeading: { ...type.headline, color: color.text },
  answerLine: { ...type.callout, color: color.text, fontWeight: '600' },
  answerKey: { ...type.callout, color: color.textMuted },
  body: { ...type.callout, color: color.textMuted },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: color.borderStrong,
    marginVertical: space.xxs,
  },
  why: { ...type.subheadline, color: color.text },
  step: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm },
  stepNumber: {
    ...type.caption,
    color: color.success,
    minWidth: 22,
    height: 22,
    lineHeight: 22,
    textAlign: 'center',
    borderRadius: 11,
    overflow: 'hidden',
    backgroundColor: color.surface,
    marginTop: 0,
  },
});
