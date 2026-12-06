import { examNames } from '@exam-prep/shared-types';
import * as Sharing from 'expo-sharing';
import { useCanGoBack, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Share, StyleSheet, Text, View, type ViewInstance } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import { appName } from '../src/brand';
import { inviteMessage, inviteUrl } from '../src/data/invite';
import { useAppSelector } from '../src/state/session';
import { FeatureCard, FeaturePage, featureText } from '../src/ui/feature-page';
import { haptic } from '../src/ui/motion';
import { StreakSticker } from '../src/ui/streak-sticker';
import { StudyButton } from '../src/ui/study';
import { space } from '../src/ui/theme';
import { useStreak } from '../src/ui/use-streak';

const websiteUrl = process.env.EXPO_PUBLIC_WEBSITE_URL;

export default function ShareStreak() {
  const router = useRouter();
  const canGoBack = useCanGoBack();
  const { exam, session } = useAppSelector((state) => state.student);
  const ownerId = session?.user.id ?? 'guest';
  const streak = useStreak(ownerId);
  const sticker = useRef<ViewInstance>(null);
  const [state, setState] = useState<'idle' | 'busy' | 'failed'>('idle');
  const examName = exam ? examNames[exam] : undefined;
  const days = streak.data?.streak ?? 0;
  const message = inviteMessage({
    appName,
    examName,
    streak: days,
    link: inviteUrl(websiteUrl, days),
  });

  async function shareSticker() {
    setState('busy');
    try {
      const uri = await captureRef(sticker, {
        // A JPEG keeps the 1080px sticker small enough for chat apps.
        format: 'jpg',
        quality: 0.9,
        result: 'tmpfile',
        width: 1080,
        height: 1080,
      });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, {
          mimeType: 'image/jpeg',
          UTI: 'public.jpeg',
          dialogTitle: 'Share your streak',
        });
      } else {
        await Share.share({ url: uri, message });
      }
      haptic.success();
      setState('idle');
    } catch {
      setState('failed');
    }
  }

  return (
    <FeaturePage
      title="Share your streak"
      description="Show your friends how consistent you’ve been."
      icon="share-social-outline"
      onBack={() => (canGoBack ? router.back() : router.replace('/profile'))}
      insetBottom
    >
      <View style={styles.preview}>
        {streak.data ? (
          <StreakSticker
            ref={sticker}
            streak={days}
            badges={streak.data.badges}
            examName={examName}
          />
        ) : (
          <Text accessibilityLiveRegion="polite" style={featureText.body}>
            Getting your streak…
          </Text>
        )}
      </View>
      <FeatureCard>
        {state === 'failed' && (
          <Text accessibilityRole="alert" style={featureText.error}>
            Could not create the image. Try again.
          </Text>
        )}
        <StudyButton
          label={state === 'busy' ? 'Preparing image…' : 'Share sticker'}
          disabled={!streak.data || state === 'busy'}
          onPress={() => void shareSticker()}
        />
        <StudyButton
          label="Invite a friend"
          variant="secondary"
          onPress={() => void Share.share({ message })}
        />
        <Text style={featureText.detail}>
          The sticker shows your streak and badges only. Invite links don’t
          include your name or account.
        </Text>
      </FeatureCard>
    </FeaturePage>
  );
}

const styles = StyleSheet.create({
  preview: { alignItems: 'center', paddingVertical: space.xs },
});
