import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { windowLabel } from '../../src/data/weekly-quiz';
import { useWeeklyQuiz } from '../../src/ui/use-weekly-quiz';
import { useAppSelector } from '../../src/state/session';
import {
  FeatureCard,
  FeatureIconBadge,
  FeaturePage,
  FeatureRow,
  featureText,
} from '../../src/ui/feature-page';
import { color, space, type } from '../../src/ui/theme';
import { TimedButton } from '../../src/ui/timed-assessment';
import { hasStudyContent, studyContentFor } from '../../src/data/study-content';

export default function Compete() {
  const router = useRouter();
  const exam = useAppSelector((state) => state.student.exam);
  const weekly = useWeeklyQuiz(exam).data;
  return (
    <FeaturePage
      title="Compete"
      description="Weekly challenges, friend challenges and leaderboards."
      icon="trophy-outline"
    >
      <FeatureCard tone="gold">
        <View style={styles.cardHeading}>
          <FeatureIconBadge name="trophy-outline" tone="gold" />
          <Text
            accessibilityRole="header"
            style={[featureText.heading, styles.flex]}
          >
            Weekly challenge
          </Text>
        </View>
        <Text style={styles.status}>
          {weekly
            ? weekly.live
              ? `Open now · ${windowLabel(weekly)}`
              : windowLabel(weekly)
            : 'Next quiz to be announced'}
        </Text>
        <Text style={featureText.body}>
          {weekly
            ? `${weekly.questionCount} questions, ${weekly.durationMinutes} minutes, the same for every student.`
            : 'Every student answers the same timed questions. Try a practice round while you wait.'}
        </Text>
        <TimedButton
          label={
            weekly?.live ? 'Take the weekly quiz' : 'Open weekly challenge'
          }
          onPress={() => router.push('/weekly-challenge')}
        />
      </FeatureCard>

      <FeatureCard>
        <View style={styles.cardHeading}>
          <FeatureIconBadge name="people-outline" />
          <Text
            accessibilityRole="header"
            style={[featureText.heading, styles.flex]}
          >
            Friend challenges
          </Text>
        </View>
        <Text style={featureText.body}>
          Send a code, answer the same 5 Maths questions and see who scores
          higher.
        </Text>
        <TimedButton
          label="Play a friend"
          onPress={() => router.push('/friend-challenge')}
        />
      </FeatureCard>

      <FeatureRow
        title="Invite friends"
        description="Share your streak and study together"
        icon="share-social-outline"
        onPress={() => router.push('/share-streak')}
      />
      <FeatureRow
        title="View leaderboards"
        description="This week and all time, for your exam"
        icon="podium-outline"
        onPress={() => router.push('/leaderboards')}
      />
      {hasStudyContent(exam) && (
        <FeatureRow
          title="Practise a set"
          description={`Warm up offline with ${studyContentFor(exam)?.subject}`}
          icon="flash-outline"
          onPress={() => router.navigate('/practice')}
        />
      )}
    </FeaturePage>
  );
}

const styles = StyleSheet.create({
  cardHeading: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  flex: { flex: 1 },
  status: { ...type.label, fontSize: 14, color: color.warmInk },
});
