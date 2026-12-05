import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { useAppSelector } from '../../src/state/session';
import {
  FeatureCard,
  FeatureIconBadge,
  FeaturePage,
  FeatureRow,
  featureText,
} from '../../src/ui/feature-page';
import { homePalette as color } from '../../src/ui/home-palette';
import { TimedButton } from '../../src/ui/timed-assessment';

export default function Challenges() {
  const router = useRouter();
  const exam = useAppSelector((state) => state.student.exam);
  return (
    <FeaturePage
      title="Challenges"
      description="Take on a weekly challenge or compete with friends."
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
        <Text style={styles.status}>Schedule to be announced</Text>
        <Text style={featureText.body}>
          Try a timed General Mathematics preview offline.
        </Text>
        <TimedButton
          label="Preview weekly challenge"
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
          Try an invite and play a short Maths set against a sample friend.
        </Text>
        <TimedButton
          label="Preview friend challenge"
          onPress={() => router.push('/friend-challenge')}
        />
      </FeatureCard>

      <FeatureRow
        title="View leaderboards"
        description="Nationwide and friends standings"
        icon="podium-outline"
        onPress={() => router.push('/leaderboards')}
      />
      {exam === 'senior-waec' && (
        <FeatureRow
          title="Practise a set"
          description="Warm up offline with General Mathematics"
          icon="flash-outline"
          onPress={() => router.navigate('/practice')}
        />
      )}
    </FeaturePage>
  );
}

const styles = StyleSheet.create({
  cardHeading: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  flex: { flex: 1 },
  status: { color: color.warmInk, fontSize: 14, fontWeight: '800' },
});
