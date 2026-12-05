import { examNames } from '@exam-prep/shared-types';
import { useCanGoBack, useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { useAppSelector } from '../src/state/session';
import {
  FeatureCard,
  FeatureIconBadge,
  FeaturePage,
  FeatureRow,
  featureText,
} from '../src/ui/feature-page';
import { color, radius, space, type } from '../src/ui/theme';
import { PressableScale } from '../src/ui/pressable-scale';

const boards = [
  {
    id: 'nationwide',
    label: 'Nationwide',
    heading: 'Sample nationwide standings',
    entries: [
      { name: 'Amaka N.', points: 280 },
      { name: 'Daniel K.', points: 265 },
      { name: 'Zainab B.', points: 250 },
      { name: 'Ada O.', points: 230 },
    ],
  },
  {
    id: 'friends',
    label: 'Friends',
    heading: 'Sample friends standings',
    entries: [
      { name: 'Ada O.', points: 230 },
      { name: 'Tunde A.', points: 190 },
      { name: 'Ife B.', points: 165 },
    ],
  },
] as const;

export default function Leaderboards() {
  const router = useRouter();
  const canGoBack = useCanGoBack();
  const selectedExam = useAppSelector((state) => state.student.exam);
  const params = useLocalSearchParams<{ board?: string; exam?: string }>();
  const exam = params.exam === 'senior-waec' ? 'senior-waec' : selectedExam;
  const board = params.board === 'friends' ? boards[1] : boards[0];

  return (
    <FeaturePage
      title="Leaderboards"
      description={
        exam ? `${examNames[exam]} · Weekly standings` : 'Weekly standings'
      }
      icon="podium-outline"
      onBack={() => (canGoBack ? router.back() : router.replace('/challenges'))}
      insetBottom
    >
      <View style={styles.filters} accessibilityRole="tablist">
        {boards.map((item) => (
          <PressableScale
            feedback="selection"
            pressedScale={0.96}
            key={item.id}
            accessibilityRole="tab"
            accessibilityState={{ selected: board.id === item.id }}
            style={[styles.filter, board.id === item.id && styles.selected]}
            onPress={() => router.setParams({ board: item.id })}
          >
            <Text
              style={[
                styles.filterText,
                board.id === item.id && styles.selectedText,
              ]}
            >
              {item.label}
            </Text>
          </PressableScale>
        ))}
      </View>

      <FeatureCard tone="gold">
        <Text accessibilityRole="header" style={featureText.heading}>
          {board.heading}
        </Text>
        <Text style={featureText.body}>
          Example names and points. Preview scores stay on your device.
        </Text>
      </FeatureCard>

      <FeatureCard>
        {board.entries.map(({ name, points }, index) => (
          <View
            key={name}
            accessible
            accessibilityLabel={`Rank ${index + 1}, ${name}, ${points} points`}
            style={[styles.ranking, index === 0 && styles.leadingRank]}
          >
            <View style={styles.rankIdentity}>
              {index === 0 ? (
                <FeatureIconBadge name="trophy-outline" tone="gold" />
              ) : (
                <Text style={styles.rankNumber}>{index + 1}</Text>
              )}
              <View style={styles.rankCopy}>
                {index === 0 && (
                  <Text style={styles.leaderLabel}>Sample leader</Text>
                )}
                <Text style={styles.rankName}>{name}</Text>
              </View>
            </View>
            <Text style={styles.points}>{points} pts</Text>
          </View>
        ))}
      </FeatureCard>

      {!exam && (
        <FeatureRow
          title="Choose an exam"
          icon="school-outline"
          onPress={() => router.push('/exam-selection')}
        />
      )}
      <FeatureRow
        title="View challenges"
        icon="flag-outline"
        onPress={() => router.navigate('/challenges')}
      />
    </FeaturePage>
  );
}

const styles = StyleSheet.create({
  filters: {
    flexDirection: 'row',
    padding: 3,
    gap: space.xxs,
    borderRadius: radius.sm + 3,
    backgroundColor: color.surfaceMuted,
  },
  filter: {
    flex: 1,
    minHeight: 44,
    padding: space.xs,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selected: {
    backgroundColor: color.surface,
    shadowColor: '#0C2A1C',
    shadowOpacity: 0.06,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  filterText: {
    ...type.label,
    fontSize: 14,
    color: color.textMuted,
    textAlign: 'center',
  },
  selectedText: { color: color.success },
  ranking: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: space.sm,
    paddingHorizontal: space.sm,
    columnGap: space.sm,
    rowGap: space.xxs,
    borderRadius: radius.md,
    backgroundColor: color.background,
  },
  leadingRank: { backgroundColor: color.accentSurface },
  rankIdentity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    maxWidth: '100%',
  },
  rankCopy: { flexShrink: 1, minWidth: 0 },
  rankNumber: {
    ...type.figure,
    fontSize: 20,
    lineHeight: 24,
    minWidth: 40,
    textAlign: 'center',
    color: color.textMuted,
  },
  leaderLabel: { ...type.overline, color: color.warmInk },
  rankName: { ...type.subheadline, fontSize: 16, color: color.text },
  points: {
    ...type.label,
    color: color.success,
    fontVariant: ['tabular-nums'],
  },
});
