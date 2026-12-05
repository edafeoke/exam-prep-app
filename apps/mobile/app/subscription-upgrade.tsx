import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { StyleSheet, Text, View } from 'react-native';
import {
  findPremiumPreviewPlan,
  formatPreviewPrice,
  simulateUpgrade,
  subscriptionPreviewKey,
  type PremiumPreviewPlan,
} from '../src/data/subscription-preview';
import { useAppSelector } from '../src/state/session';
import { FeatureCard, FeaturePage, featureText } from '../src/ui/feature-page';
import { homePalette as color } from '../src/ui/home-palette';
import { StudyButton } from '../src/ui/study';

export default function SubscriptionUpgrade() {
  const { plan: planId } = useLocalSearchParams<{ plan?: string }>();
  const plan = findPremiumPreviewPlan(planId);
  const router = useRouter();
  const ownerId = useAppSelector(
    (state) => state.student.session?.user.id ?? 'guest',
  );

  if (!plan) {
    return (
      <FeaturePage
        title="Preview upgrade"
        icon="ribbon-outline"
        onBack={() => router.dismissTo('/subscription')}
        insetBottom
      >
        <FeatureCard>
          <Text style={featureText.body}>
            Choose a Premium plan to review its sample price and access period.
          </Text>
          <StudyButton
            label="View available plans"
            onPress={() => router.dismissTo('/subscription')}
          />
        </FeatureCard>
      </FeaturePage>
    );
  }

  return (
    <UpgradePreview
      key={`${ownerId}:${plan.id}`}
      ownerId={ownerId}
      plan={plan}
    />
  );
}

function UpgradePreview({
  ownerId,
  plan,
}: {
  ownerId: string;
  plan: PremiumPreviewPlan;
}) {
  const router = useRouter();
  const db = useSQLiteContext();
  const queryClient = useQueryClient();
  const simulation = useMutation({
    scope: { id: `subscription-preview:${ownerId}` },
    mutationFn: () => simulateUpgrade(db, ownerId, plan.id),
    networkMode: 'always',
    onSuccess: (saved) =>
      queryClient.setQueryData(subscriptionPreviewKey(ownerId), saved),
  });

  const returnToPlans = () => router.dismissTo('/subscription');
  if (simulation.isSuccess) {
    const viewStatus = () =>
      router.dismissTo({
        pathname: '/subscription',
        params: { section: 'status' },
      });
    return (
      <FeaturePage
        title="Upgrade preview complete"
        icon="checkmark-circle-outline"
        onBack={viewStatus}
        insetBottom
      >
        <FeatureCard tone="green">
          <Text accessibilityRole="header" style={featureText.heading}>
            {plan.name}
          </Text>
          <Text style={styles.status}>Preview active</Text>
          <Text style={featureText.body}>
            The simulated status is saved on this device.
          </Text>
        </FeatureCard>
        <StudyButton label="View subscription status" onPress={viewStatus} />
      </FeaturePage>
    );
  }

  return (
    <FeaturePage
      title="Preview upgrade"
      icon="receipt-outline"
      onBack={returnToPlans}
      insetBottom
    >
      <FeatureCard tone="gold">
        <Text accessibilityRole="header" style={featureText.heading}>
          {plan.name}
        </Text>
        <Text style={featureText.body}>Access period · {plan.period}</Text>
        <View style={styles.summary}>
          <Text style={featureText.body}>Example total</Text>
          <Text style={styles.total}>
            {formatPreviewPrice(plan.amountMinor)}
          </Text>
        </View>
      </FeatureCard>
      <FeatureCard>
        <Text accessibilityRole="header" style={featureText.heading}>
          Simulated checkout
        </Text>
        <Text style={featureText.body}>
          This preview uses sample pricing and changes only the preview status
          on this device.
        </Text>
      </FeatureCard>
      {simulation.isError && (
        <Text accessibilityRole="alert" style={featureText.error}>
          Could not save the upgrade preview. Try again.
        </Text>
      )}
      <StudyButton
        label={simulation.isPending ? 'Saving preview…' : 'Simulate upgrade'}
        disabled={simulation.isPending}
        onPress={() => simulation.mutate()}
      />
      <StudyButton
        label="Choose another plan"
        variant="secondary"
        disabled={simulation.isPending}
        onPress={returnToPlans}
      />
    </FeaturePage>
  );
}

const styles = StyleSheet.create({
  summary: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    columnGap: 14,
    rowGap: 4,
  },
  total: {
    color: color.forest,
    fontSize: 22,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  status: { color: color.forest, fontSize: 14, fontWeight: '800' },
});
