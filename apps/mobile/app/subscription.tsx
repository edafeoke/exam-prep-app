import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  useCanGoBack,
  useFocusEffect,
  useLocalSearchParams,
  useRouter,
} from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useRef } from 'react';
import { StyleSheet, Text, View, type ScrollViewInstance } from 'react-native';
import {
  findPremiumPreviewPlan,
  formatPreviewPrice,
  loadSubscriptionPreview,
  premiumPreviewPlans,
  resetSubscriptionPreview,
  subscriptionPreviewKey,
} from '../src/data/subscription-preview';
import { useAppSelector } from '../src/state/session';
import { FeatureCard, FeaturePage, featureText } from '../src/ui/feature-page';
import { color, space, type } from '../src/ui/theme';
import { StudyButton } from '../src/ui/study';

export default function Subscription() {
  const router = useRouter();
  const { section } = useLocalSearchParams<{ section?: string }>();
  const canGoBack = useCanGoBack();
  const scroll = useRef<ScrollViewInstance>(null);
  const db = useSQLiteContext();
  const queryClient = useQueryClient();
  const ownerId = useAppSelector(
    (state) => state.student.session?.user.id ?? 'guest',
  );
  const key = subscriptionPreviewKey(ownerId);
  const preview = useQuery({
    queryKey: key,
    queryFn: () => loadSubscriptionPreview(db, ownerId),
    networkMode: 'always',
  });
  const reset = useMutation({
    scope: { id: `subscription-preview:${ownerId}` },
    mutationFn: () => resetSubscriptionPreview(db, ownerId),
    networkMode: 'always',
    onSuccess: (saved) => queryClient.setQueryData(key, saved),
  });
  const activePreview = findPremiumPreviewPlan(preview.data);

  useFocusEffect(
    useCallback(() => {
      if (section !== 'status') return;
      scroll.current?.scrollTo({ y: 0, animated: false });
      router.setParams({ section: undefined });
    }, [router, section]),
  );

  return (
    <FeaturePage
      title="Subscription"
      icon="ribbon-outline"
      onBack={() => (canGoBack ? router.back() : router.replace('/profile'))}
      scrollRef={scroll}
      insetBottom
    >
      <FeatureCard tone="green">
        <Text accessibilityRole="header" style={featureText.heading}>
          Subscription status
        </Text>
        <View style={styles.line}>
          <Text style={styles.name}>Free plan</Text>
          <Text style={styles.status}>Active</Text>
        </View>
        {preview.isPending && (
          <Text accessibilityLiveRegion="polite" style={featureText.body}>
            Checking for a saved upgrade preview…
          </Text>
        )}
        {preview.isError && (
          <>
            <Text accessibilityRole="alert" style={featureText.error}>
              Could not load the saved preview.
            </Text>
            <StudyButton
              label="Retry"
              variant="secondary"
              onPress={() => void preview.refetch()}
            />
          </>
        )}
        {activePreview && (
          <View style={styles.previewStatus}>
            <View style={styles.line}>
              <Text style={styles.name}>{activePreview.name}</Text>
              <Text style={styles.status}>Preview active</Text>
            </View>
            <Text style={featureText.body}>
              Simulated status saved on this device.
            </Text>
            <StudyButton
              label="Reset upgrade preview"
              variant="secondary"
              disabled={reset.isPending}
              onPress={() => reset.mutate()}
            />
          </View>
        )}
        {reset.isError && (
          <Text accessibilityRole="alert" style={featureText.error}>
            Could not reset the preview. Try again.
          </Text>
        )}
      </FeatureCard>

      <Text accessibilityRole="header" style={featureText.heading}>
        Available plans
      </Text>
      <FeatureCard>
        <View style={styles.line}>
          <Text accessibilityRole="header" style={featureText.heading}>
            Free
          </Text>
          <Text style={styles.price}>{formatPreviewPrice(0)}</Text>
        </View>
        <Text style={featureText.body}>
          Offline Maths practice, timed mocks and worked solutions already
          available on this device.
        </Text>
      </FeatureCard>
      <FeatureCard tone="gold">
        <Text accessibilityRole="header" style={featureText.heading}>
          Premium preview
        </Text>
        <Text style={featureText.body}>
          Planned benefits include the full question bank, offline packs,
          unlimited mocks, full explanations and personalised plans.
        </Text>
        <Text style={styles.note}>Sample pricing in naira</Text>
      </FeatureCard>
      {premiumPreviewPlans.map((plan) => (
        <FeatureCard key={plan.id}>
          <View style={styles.line}>
            <Text accessibilityRole="header" style={featureText.heading}>
              {plan.name}
            </Text>
            <Text style={styles.price}>
              {formatPreviewPrice(plan.amountMinor)}
            </Text>
          </View>
          <Text style={featureText.body}>{plan.period} · Sample price</Text>
          <StudyButton
            label="Preview upgrade"
            accessibilityLabel={`Preview upgrade for ${plan.name}`}
            variant="secondary"
            onPress={() =>
              router.push({
                pathname: '/subscription-upgrade',
                params: { plan: plan.id },
              })
            }
          />
        </FeatureCard>
      ))}
    </FeaturePage>
  );
}

const styles = StyleSheet.create({
  line: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    columnGap: space.sm,
    rowGap: space.xxs,
  },
  name: { ...type.subheadline, fontSize: 16, color: color.text, flexShrink: 1 },
  status: { ...type.label, fontSize: 14, color: color.success },
  price: { ...type.figure, fontSize: 24, lineHeight: 28, color: color.brand },
  previewStatus: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: color.borderStrong,
    paddingTop: space.sm,
    gap: space.xs,
  },
  note: { ...type.label, fontSize: 14, color: color.warmInk },
});
