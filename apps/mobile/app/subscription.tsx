import { useCanGoBack, useRouter } from 'expo-router';
import { Share, StyleSheet, Text, View } from 'react-native';
import { freePracticeQuestionsPerDay } from '../src/data/premium';
import { FeatureCard, FeaturePage, featureText } from '../src/ui/feature-page';
import { StudyButton } from '../src/ui/study';
import { color, radius, space, type } from '../src/ui/theme';
import { usePremium } from '../src/ui/use-premium';
import { WebPurchaseLink } from '../src/ui/web-purchase-link';

const dateFormat = new Intl.DateTimeFormat('en-NG', {
  timeZone: 'Africa/Lagos',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

const included = [
  'Unlimited practice in every subject',
  'Full timed mock exams',
  'Starting friend challenges',
  'Progress: scores over time and weak topics',
];

/**
 * Premium status for this account. No prices, purchase buttons or payment
 * links: Premium is managed outside the app and only checked here.
 */
export default function Subscription() {
  const router = useRouter();
  const canGoBack = useCanGoBack();
  const access = usePremium();
  const { status } = access;
  const code = status?.studentCode;
  const active = access.state === 'premium';

  return (
    <FeaturePage
      title="Premium"
      description="Your plan and student code."
      icon="ribbon-outline"
      onBack={() => (canGoBack ? router.back() : router.replace('/profile'))}
    >
      <FeatureCard tone={active ? 'gold' : 'paper'}>
        <Text accessibilityRole="header" style={featureText.heading}>
          {access.state === 'checking'
            ? 'Checking your plan…'
            : active
              ? `${status?.plan ?? 'Premium'} is active`
              : 'Free plan'}
        </Text>
        <Text style={featureText.body}>
          {active && status?.expiresAt
            ? status.source === 'trial'
              ? `Everything in Premium is free until ${dateFormat.format(new Date(status.expiresAt))}.`
              : `Premium runs until ${dateFormat.format(new Date(status.expiresAt))}.`
            : `You can answer ${freePracticeQuestionsPerDay} practice questions per subject each day, keep your streak and join challenges.`}
        </Text>
        {access.offline && access.signedIn && (
          <Text accessibilityRole="alert" style={featureText.detail}>
            Offline: showing the plan saved on this device.
          </Text>
        )}
      </FeatureCard>

      {access.signedIn ? (
        <FeatureCard>
          <Text accessibilityRole="header" style={featureText.heading}>
            Your student code
          </Text>
          {code ? (
            <Text
              selectable
              accessibilityLabel={`Student code ${code.split('').join(' ')}`}
              style={styles.code}
            >
              {code}
            </Text>
          ) : (
            <Text style={featureText.body}>
              {access.state === 'checking'
                ? 'Loading…'
                : 'Connect to the internet to see your code.'}
            </Text>
          )}
          <Text style={featureText.body}>
            A parent or guardian can use this code to manage Premium for your
            account. It identifies you without sharing your email or password.
          </Text>
          {code && (
            <StudyButton
              label="Share code"
              variant="secondary"
              onPress={() =>
                void Share.share({ message: `My student code: ${code}` })
              }
            />
          )}
          <StudyButton
            label={access.refreshing ? 'Checking…' : 'Check my plan again'}
            disabled={access.refreshing}
            onPress={() => void access.refresh()}
          />
          <WebPurchaseLink onReturn={() => void access.refresh()} />
        </FeatureCard>
      ) : (
        <FeatureCard>
          <Text accessibilityRole="header" style={featureText.heading}>
            Sign in for a student code
          </Text>
          <Text style={featureText.body}>
            Premium belongs to a student account, so it follows you to any
            device you sign in on.
          </Text>
          <StudyButton
            label="Sign in or create an account"
            onPress={() => router.push('/auth')}
          />
        </FeatureCard>
      )}

      <FeatureCard>
        <Text accessibilityRole="header" style={featureText.heading}>
          Premium includes
        </Text>
        {included.map((item) => (
          <View key={item} style={styles.item}>
            <View style={styles.dot} accessible={false} />
            <Text style={[featureText.body, styles.flex]}>{item}</Text>
          </View>
        ))}
      </FeatureCard>
    </FeaturePage>
  );
}

const styles = StyleSheet.create({
  code: {
    ...type.figure,
    fontSize: 30,
    letterSpacing: 3,
    color: color.brand,
    paddingVertical: space.xs,
    paddingHorizontal: space.sm,
    borderRadius: radius.md,
    backgroundColor: color.surfaceMuted,
    alignSelf: 'flex-start',
    overflow: 'hidden',
  },
  item: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: color.green },
  flex: { flex: 1 },
});
