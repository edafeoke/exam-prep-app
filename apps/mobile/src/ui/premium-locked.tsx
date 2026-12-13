import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { DecorativeIcon } from './decorative-icon';
import { StudyButton } from './study';
import { color, radius, space, type } from './theme';
import type { PremiumAccess } from './use-premium';

export function PremiumLocked({
  title,
  detail,
  access,
}: {
  title: string;
  detail: string;
  access: PremiumAccess;
}) {
  const router = useRouter();
  if (access.state === 'checking') {
    return (
      <View style={styles.card}>
        <Text accessibilityLiveRegion="polite" style={styles.body}>
          Checking your account…
        </Text>
      </View>
    );
  }
  return (
    <View style={styles.card}>
      <View style={styles.badge} accessible={false}>
        <DecorativeIcon name="lock-closed" size={22} color={color.warning} />
      </View>
      <Text accessibilityRole="header" style={styles.title}>
        {title}
      </Text>
      <Text style={styles.body}>{detail}</Text>
      {access.signedIn ? (
        <>
          {access.offline && (
            <Text accessibilityRole="alert" style={styles.small}>
              Could not reach the server. Connect to the internet and try again.
            </Text>
          )}
          <StudyButton
            label={access.refreshing ? 'Checking…' : 'Check again'}
            disabled={access.refreshing}
            onPress={() => void access.refresh()}
          />
        </>
      ) : (
        <StudyButton
          label="Sign in to your account"
          onPress={() => router.push('/auth')}
        />
      )}
      <StudyButton
        label="Back to Home"
        variant="secondary"
        onPress={() => router.navigate('/home')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: color.surface,
    borderRadius: radius.lg - 4,
    borderWidth: 1,
    borderColor: color.border,
    padding: space.md,
    gap: space.sm,
  },
  badge: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: color.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { ...type.headline, color: color.text },
  body: { ...type.callout, color: color.textMuted },
  small: { ...type.footnote, color: color.textMuted },
});
