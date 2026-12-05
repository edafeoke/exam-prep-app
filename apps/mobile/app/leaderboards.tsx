import { examNames } from '@exam-prep/shared-types';
import { useCanGoBack, useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useAppSelector } from '../src/state/session';
import {
  FeatureCard,
  FeatureIconBadge,
  FeaturePage,
  FeatureRow,
  featureText,
} from '../src/ui/feature-page';
import { homePalette as color } from '../src/ui/home-palette';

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
          <Pressable
            key={item.id}
            accessibilityRole="tab"
            accessibilityState={{ selected: board.id === item.id }}
            style={({ pressed }) => [
              styles.filter,
              board.id === item.id && styles.selected,
              pressed && styles.pressed,
            ]}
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
          </Pressable>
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
    padding: 4,
    gap: 5,
    borderRadius: 15,
    backgroundColor: color.paleGreen,
  },
  filter: {
    flex: 1,
    minHeight: 46,
    padding: 9,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selected: { backgroundColor: color.paper },
  filterText: {
    color: color.muted,
    fontSize: 14,
    fontWeight: '800',
    textAlign: 'center',
  },
  selectedText: { color: color.forest },
  pressed: { opacity: 0.68 },
  ranking: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 10,
    columnGap: 12,
    rowGap: 6,
    borderRadius: 13,
    backgroundColor: color.canvas,
  },
  leadingRank: { backgroundColor: color.paleGold },
  rankIdentity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    maxWidth: '100%',
  },
  rankCopy: { flexShrink: 1, minWidth: 0 },
  rankNumber: {
    minWidth: 40,
    textAlign: 'center',
    color: color.muted,
    fontSize: 16,
    fontWeight: '800',
  },
  leaderLabel: { color: color.warmInk, fontSize: 13, fontWeight: '700' },
  rankName: { color: color.ink, fontSize: 16, fontWeight: '800' },
  points: {
    color: color.forest,
    fontSize: 15,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
});
