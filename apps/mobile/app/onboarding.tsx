import { examNames, examSlugs } from '@exam-prep/shared-types';
import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { FeatureCard, FeaturePage, featureText } from '../src/ui/feature-page';
import { color, radius, space, type } from '../src/ui/theme';
import { StudyButton } from '../src/ui/study';
import { appName } from '../src/brand';

export default function Onboarding() {
  const router = useRouter();

  return (
    <FeaturePage
      brand={appName}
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
          Everything is free for your first 14 days, no account needed. You can
          study saved material offline.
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
  exams: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs - 2 },
  exam: {
    ...type.caption,
    paddingHorizontal: space.xs,
    paddingVertical: space.xxs,
    backgroundColor: color.surface,
    borderRadius: radius.sm - 2,
    overflow: 'hidden',
    color: color.brand,
  },
});
