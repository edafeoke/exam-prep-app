import {
  examNames,
  leaderboardPeriods,
  type LeaderboardPeriod,
} from '@exam-prep/shared-types';
import { publicNameSchema } from '@exam-prep/validation';
import { useCanGoBack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import {
  isMine,
  periodLabels,
  placeText,
  pointsLabel,
} from '../src/data/leaderboard';
import { useAppSelector } from '../src/state/session';
import { Button } from '../src/ui/button';
import {
  FeatureCard,
  FeatureIconBadge,
  FeaturePage,
  FeatureRow,
  featureText,
} from '../src/ui/feature-page';
import { inputStyle } from '../src/ui/page';
import { color, radius, space, type } from '../src/ui/theme';
import { PressableScale } from '../src/ui/pressable-scale';
import { useLeaderboard, useMyLeaderboard } from '../src/ui/use-leaderboard';

export default function Leaderboards() {
  const router = useRouter();
  const canGoBack = useCanGoBack();
  const exam = useAppSelector((state) => state.student.exam);
  const params = useLocalSearchParams<{ period?: string }>();
  const period: LeaderboardPeriod = params.period === 'all' ? 'all' : 'week';
  const board = useLeaderboard(exam, period);
  const { signedIn, me, update } = useMyLeaderboard(exam, period);
  const mine = me.data ?? null;

  return (
    <FeaturePage
      title="Leaderboards"
      description={
        exam
          ? `${examNames[exam]} · ${periodLabels[period]}`
          : 'Points from friend challenges and weekly quizzes'
      }
      icon="podium-outline"
      onBack={() => (canGoBack ? router.back() : router.replace('/compete'))}
      insetBottom
    >
      {!exam ? (
        <FeatureRow
          title="Choose an exam"
          icon="school-outline"
          onPress={() => router.push('/exam-selection')}
        />
      ) : (
        <>
          <View style={styles.filters} accessibilityRole="tablist">
            {leaderboardPeriods.map((item) => (
              <PressableScale
                feedback="selection"
                pressedScale={0.96}
                key={item}
                accessibilityRole="tab"
                accessibilityState={{ selected: period === item }}
                style={[styles.filter, period === item && styles.selected]}
                onPress={() => router.setParams({ period: item })}
              >
                <Text
                  style={[
                    styles.filterText,
                    period === item && styles.selectedText,
                  ]}
                >
                  {periodLabels[item]}
                </Text>
              </PressableScale>
            ))}
          </View>

          <FeatureCard tone="gold">
            <Text accessibilityRole="header" style={featureText.heading}>
              Your place
            </Text>
            {!signedIn ? (
              <>
                <Text style={featureText.body}>
                  Sign in to see your place. Points come from friend challenges
                  and weekly quizzes.
                </Text>
                <Button
                  label="Sign in to your account"
                  onPress={() => router.push('/auth')}
                />
              </>
            ) : me.isError ? (
              <>
                <Text accessibilityRole="alert" style={featureText.error}>
                  Couldn’t load your place. Check your connection.
                </Text>
                <Button
                  label="Retry"
                  variant="secondary"
                  onPress={() => void me.refetch()}
                />
              </>
            ) : !mine ? (
              <Text accessibilityLiveRegion="polite" style={featureText.body}>
                Loading your place…
              </Text>
            ) : (
              <>
                <Text style={styles.place}>{placeText(mine, period)}</Text>
                <PublicSettings
                  key={mine.shownName}
                  optedIn={mine.optedIn}
                  publicName={mine.publicName}
                  shownName={mine.shownName}
                  saving={update.isPending}
                  error={update.isError ? update.error.message : null}
                  onSave={(change, done) =>
                    update.mutate(change, { onSuccess: done })
                  }
                />
              </>
            )}
          </FeatureCard>

          <FeatureCard>
            <Text accessibilityRole="header" style={featureText.heading}>
              Top students
            </Text>
            {board.isError ? (
              <>
                <Text accessibilityRole="alert" style={featureText.error}>
                  Couldn’t load the leaderboard. Check your connection.
                </Text>
                <Button
                  label="Retry"
                  variant="secondary"
                  onPress={() => void board.refetch()}
                />
              </>
            ) : !board.data ? (
              <Text accessibilityLiveRegion="polite" style={featureText.body}>
                Loading the leaderboard…
              </Text>
            ) : board.data.entries.length === 0 ? (
              <Text style={featureText.body}>
                {period === 'week'
                  ? 'No points yet this week. Play a friend or take the weekly quiz to get on the board.'
                  : 'No points yet. Play a friend or take the weekly quiz to get on the board.'}
              </Text>
            ) : (
              board.data.entries.map((entry, index) => {
                const you = isMine(entry, mine);
                const leader = entry.rank === 1;
                return (
                  <View
                    key={`${entry.rank}-${entry.name}-${index}`}
                    accessible
                    accessibilityLabel={`Rank ${entry.rank}, ${entry.name}${you ? ', you' : ''}, ${pointsLabel(entry.points)}`}
                    style={[
                      styles.ranking,
                      leader && styles.leadingRank,
                      you && styles.yourRank,
                    ]}
                  >
                    <View style={styles.rankIdentity}>
                      {leader ? (
                        <FeatureIconBadge name="trophy-outline" tone="gold" />
                      ) : (
                        <Text style={styles.rankNumber}>{entry.rank}</Text>
                      )}
                      <View style={styles.rankCopy}>
                        {(leader || you) && (
                          <Text style={styles.leaderLabel}>
                            {you ? 'You' : 'Leader'}
                          </Text>
                        )}
                        <Text style={styles.rankName}>{entry.name}</Text>
                      </View>
                    </View>
                    <Text style={styles.points}>
                      {pointsLabel(entry.points)}
                    </Text>
                  </View>
                );
              })
            )}
          </FeatureCard>
        </>
      )}
      <FeatureRow
        title="More challenges"
        icon="flag-outline"
        onPress={() => router.navigate('/compete')}
      />
    </FeaturePage>
  );
}

function PublicSettings({
  optedIn,
  publicName,
  shownName,
  saving,
  error,
  onSave,
}: {
  optedIn: boolean;
  publicName: string | null;
  shownName: string;
  saving: boolean;
  error: string | null;
  onSave: (
    change: { optIn?: boolean; publicName?: string | null },
    done: () => void,
  ) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(publicName ?? '');
  const checked = publicNameSchema.safeParse(draft);
  const problem =
    draft.trim() && !checked.success ? checked.error.issues[0]?.message : null;
  return (
    <>
      <View style={styles.control}>
        <View style={styles.copy}>
          <Text style={styles.settingTitle}>Show me on the leaderboard</Text>
          <Text style={featureText.detail}>
            {optedIn
              ? `Others see you as ${shownName}.`
              : 'You’re hidden. Your place still counts, only you can see it.'}
          </Text>
        </View>
        <Switch
          accessibilityLabel="Show me on the leaderboard"
          value={optedIn}
          disabled={saving}
          onValueChange={(optIn) => onSave({ optIn }, () => undefined)}
          trackColor={{ true: color.green }}
        />
      </View>
      {editing ? (
        <View style={styles.editor}>
          <Text style={styles.settingTitle}>Your public name</Text>
          <TextInput
            accessibilityLabel="Your public name"
            value={draft}
            onChangeText={setDraft}
            placeholder={shownName}
            placeholderTextColor={color.textMuted}
            autoCapitalize="words"
            autoCorrect={false}
            maxLength={20}
            style={inputStyle}
          />
          <Text style={featureText.detail}>
            3–20 letters or numbers. Friends in your challenges see it too.
            Don’t use your full name or anything that says who you are.
          </Text>
          {(problem || error) && (
            <Text accessibilityRole="alert" style={featureText.error}>
              {problem ?? error}
            </Text>
          )}
          <Button
            label="Save name"
            busy={saving}
            disabled={!draft.trim() || !checked.success}
            onPress={() =>
              onSave({ publicName: checked.data ?? null }, () =>
                setEditing(false),
              )
            }
          />
          <View style={styles.editorActions}>
            {publicName && (
              <Button
                label="Use the automatic name"
                variant="quiet"
                disabled={saving}
                onPress={() =>
                  onSave({ publicName: null }, () => setEditing(false))
                }
              />
            )}
            <Button
              label="Cancel"
              variant="quiet"
              disabled={saving}
              onPress={() => {
                setDraft(publicName ?? '');
                setEditing(false);
              }}
            />
          </View>
        </View>
      ) : (
        <>
          {error && (
            <Text accessibilityRole="alert" style={featureText.error}>
              {error}
            </Text>
          )}
          <Button
            label={publicName ? 'Change your name' : 'Choose a name'}
            variant="secondary"
            onPress={() => setEditing(true)}
          />
        </>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  place: {
    ...type.subheadline,
    color: color.warmInk,
    fontVariant: ['tabular-nums'],
  },
  control: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  copy: { flex: 1, gap: space.xxs },
  settingTitle: { ...type.label, color: color.text },
  editor: { gap: space.xs },
  editorActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    gap: space.xs,
  },
  yourRank: {
    borderWidth: 2,
    borderColor: color.green,
  },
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
