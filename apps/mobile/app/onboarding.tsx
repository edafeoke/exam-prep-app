import { examNames, examSlugs } from '@exam-prep/shared-types';
import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { FeatureCard, FeaturePage, featureText } from '../src/ui/feature-page';
import { homePalette as color } from '../src/ui/home-palette';
import { StudyButton } from '../src/ui/study';

export default function Onboarding() {
  const router = useRouter();

  return (
    <FeaturePage
      brand="Exam Prep"
      title="Get ready to study"
      description="Choose your exam and build confidence with practice sets, timed mocks, and worked answers."
      icon="school-outline"
      insetBottom
    >
      <FeatureCard tone="green">
        <Text accessibilityRole="header" style={featureText.heading}>
          Choose your exam
        </Text>
        <View style={styles.exams}>
          {examSlugs.map((slug) => (
            <Text key={slug} style={styles.exam}>
              {examNames[slug]}
            </Text>
          ))}
        </View>
        <Text style={featureText.body}>
          You can study saved material offline.
        </Text>
      </FeatureCard>
      <StudyButton
        label="Continue as guest"
        onPress={() => router.push('/exam-selection')}
      />
      <StudyButton
        label="Sign in or create an account"
        variant="secondary"
        onPress={() => router.push('/auth')}
      />
    </FeaturePage>
  );
}

const styles = StyleSheet.create({
  exams: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  exam: {
    paddingHorizontal: 8,
    paddingVertical: 5,
    backgroundColor: color.paper,
    borderRadius: 7,
    color: color.forest,
    fontSize: 13,
    fontWeight: '700',
  },
});
