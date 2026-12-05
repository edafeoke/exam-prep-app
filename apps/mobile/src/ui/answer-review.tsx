import { useRef, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ScrollViewInstance,
} from 'react-native';
import {
  SafeAreaProvider,
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import {
  createTutorPreview,
  tutorFollowUps,
  type TutorPreview,
} from '../data/answer-review';
import type { MockSolution } from '../data/senior-waec-mock';
import type { PracticeQuestion } from '../data/senior-waec-math';
import { FeatureCard, featureText } from './feature-page';
import { homePalette as color } from './home-palette';
import { AnswerFeedback, StudyButton } from './study';
import { DecorativeIcon } from './decorative-icon';

interface ReviewAnswer {
  question: MockSolution & { feedback?: PracticeQuestion['feedback'] };
  submitted: number | null;
}

export function ExplainAnswerButton({
  question,
  submitted,
  questionNumber,
}: ReviewAnswer & { questionNumber?: number }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <StudyButton
        label="Explain this answer"
        accessibilityLabel={
          questionNumber === undefined
            ? 'Explain this answer'
            : `Explain this answer, question ${questionNumber}`
        }
        variant="secondary"
        onPress={() => setOpen(true)}
      />
      {open && (
        <Modal
          animationType="slide"
          onRequestClose={() => setOpen(false)}
          presentationStyle="fullScreen"
          statusBarTranslucent
          navigationBarTranslucent
        >
          <SafeAreaProvider>
            <AnswerReview
              question={question}
              submitted={submitted}
              onClose={() => setOpen(false)}
            />
          </SafeAreaProvider>
        </Modal>
      )}
    </>
  );
}

function AnswerReview({
  question,
  submitted,
  onClose,
}: ReviewAnswer & { onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const scroll = useRef<ScrollViewInstance>(null);
  const revealDraft = useRef(false);
  const [draft, setDraft] = useState('');
  const [preview, setPreview] = useState<TutorPreview | null>(null);

  function previewDraft() {
    const next = createTutorPreview(question, { kind: 'custom', text: draft });
    if (!next) return;
    Keyboard.dismiss();
    revealDraft.current = true;
    scroll.current?.scrollToEnd({ animated: false });
    setPreview(next);
  }

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={styles.safe}
      accessibilityViewIsModal
      onAccessibilityEscape={onClose}
    >
      <StatusBar barStyle="light-content" />
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close answer review"
          onPress={onClose}
          style={({ pressed }) => [styles.close, pressed && styles.pressed]}
        >
          <DecorativeIcon name="close-outline" size={25} color={color.paper} />
        </Pressable>
        <View style={styles.headerCopy}>
          <Text accessibilityRole="header" style={styles.title}>
            Answer review
          </Text>
          <Text style={styles.subtitle}>
            Worked solution · Available offline
          </Text>
        </View>
      </View>
      <KeyboardAvoidingView
        style={styles.body}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          ref={scroll}
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={() => {
            if (!revealDraft.current) return;
            revealDraft.current = false;
            scroll.current?.scrollToEnd({ animated: false });
          }}
          contentContainerStyle={[
            styles.content,
            { paddingBottom: insets.bottom + 24 },
          ]}
        >
          <Text accessibilityRole="header" style={featureText.heading}>
            {question.prompt}
          </Text>
          <AnswerFeedback question={question} submitted={submitted} />

          <FeatureCard>
            <Text accessibilityRole="header" style={featureText.heading}>
              AI tutor preview
            </Text>
            <Text style={featureText.body}>
              Try a suggested question to see a step from the saved solution.
            </Text>
            <StudyButton
              label={tutorFollowUps.start}
              variant="secondary"
              onPress={() =>
                setPreview(createTutorPreview(question, { kind: 'start' }))
              }
            />
            <StudyButton
              label={tutorFollowUps.reason}
              variant="secondary"
              onPress={() =>
                setPreview(createTutorPreview(question, { kind: 'reason' }))
              }
            />
            {preview && preview.kind !== 'draft' && (
              <TutorReply preview={preview} />
            )}

            <Text style={styles.inputLabel}>Your follow-up question</Text>
            <TextInput
              accessibilityLabel="Your follow-up question"
              value={draft}
              onChangeText={setDraft}
              placeholder="Is there another way to solve it?"
              placeholderTextColor={color.muted}
              style={styles.input}
              maxLength={280}
              multiline
            />
            <StudyButton
              label="Preview question"
              disabled={!draft.trim()}
              onPress={previewDraft}
            />
          </FeatureCard>

          {preview?.kind === 'draft' && <TutorReply preview={preview} />}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function TutorReply({ preview }: { preview: TutorPreview }) {
  return (
    <View accessibilityLiveRegion="polite">
      <FeatureCard tone="green">
        <Text accessibilityRole="header" style={featureText.heading}>
          {preview.kind === 'draft'
            ? 'Your draft question'
            : 'Saved solution excerpt'}
        </Text>
        <Text style={styles.inputLabel}>{preview.question}</Text>
        {preview.kind === 'draft' ? (
          <Text style={featureText.body}>
            AI replies will be available when the tutor is connected. This draft
            stays in this preview.
          </Text>
        ) : (
          <>
            {preview.kind === 'saved-reason' && preview.answer && (
              <Text style={featureText.body}>
                Correct answer · {preview.answer}
              </Text>
            )}
            <Text style={featureText.body}>
              {preview.step
                ? `Step ${preview.stepNumber}. ${preview.step}`
                : 'The answer is available in the worked solution above.'}
            </Text>
          </>
        )}
      </FeatureCard>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: color.forest },
  header: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  headerCopy: { flex: 1, minWidth: 0, gap: 4 },
  close: {
    width: 44,
    height: 44,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: '#538169',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.7 },
  title: { color: color.paper, fontSize: 23, fontWeight: '800' },
  subtitle: { color: color.paleGreen, fontSize: 13, lineHeight: 18 },
  body: { flex: 1, backgroundColor: color.canvas },
  content: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    padding: 18,
    gap: 14,
  },
  inputLabel: {
    color: color.ink,
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '700',
  },
  input: {
    borderWidth: 1,
    borderColor: color.line,
    borderRadius: 12,
    backgroundColor: color.canvas,
    color: color.ink,
    fontSize: 16,
    lineHeight: 22,
    minHeight: 72,
    padding: 12,
    textAlignVertical: 'top',
  },
});
