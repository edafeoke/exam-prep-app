import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { randomUUID } from 'expo-crypto';
import { useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { seniorWaecMock } from '../src/data/senior-waec-mock';
import {
  changeWeeklyPreview,
  getWeeklyPreview,
  sampleWeeklyResult,
  weeklyPreviewDurationMinutes,
  weeklyPreviewKey,
  weeklyPreviewQuestionCount,
  type WeeklyPreviewAction,
} from '../src/data/weekly-challenge-preview';
import { useAppSelector } from '../src/state/session';
import { color, radius, space, type } from '../src/ui/theme';
import {
  TimedAttemptScreen,
  TimedButton,
  TimedPage,
  TimedResultScreen,
  timedStyles as styles,
} from '../src/ui/timed-assessment';
import { DecorativeIcon } from '../src/ui/decorative-icon';
import { PressableScale } from '../src/ui/pressable-scale';

const previewStates = ['Scheduled', 'Open', 'Completed'] as const;
type PreviewState = (typeof previewStates)[number];

export default function WeeklyChallenge() {
  const ownerId = useAppSelector(
    (state) => state.student.session?.user.id ?? 'guest',
  );
  return <WeeklyPreview key={ownerId} ownerId={ownerId} />;
}

function WeeklyPreview({ ownerId }: { ownerId: string }) {
  const db = useSQLiteContext();
  const router = useRouter();
  const queryClient = useQueryClient();
  const key = weeklyPreviewKey(ownerId);
  const [selected, setSelected] = useState<PreviewState>();
  const [view, setView] = useState<'entry' | 'attempt' | 'result' | 'sample'>(
    'entry',
  );
  const preview = useQuery({
    queryKey: key,
    queryFn: () => getWeeklyPreview(db, ownerId),
    enabled: view === 'entry',
    refetchOnMount: 'always',
    networkMode: 'always',
  });
  const action = useMutation({
    networkMode: 'always',
    scope: { id: `weekly-preview:${ownerId}` },
    mutationFn: (request: WeeklyPreviewAction) =>
      changeWeeklyPreview(db, ownerId, request),
    onMutate: () => queryClient.cancelQueries({ queryKey: key }),
    onSuccess: (saved) => {
      queryClient.setQueryData(key, saved);
      if (saved.status === 'in-progress') {
        setSelected('Open');
        setView('attempt');
      } else {
        setSelected('Completed');
        setView('result');
      }
    },
  });
  const { mutate, reset } = action;
  const active = preview.data?.status === 'in-progress' ? preview.data : null;
  const result =
    preview.data && preview.data.status !== 'in-progress' ? preview.data : null;
  const activeId = active?.id;
  const submit = useCallback(() => {
    if (activeId) mutate({ kind: 'submit', id: activeId });
  }, [activeId, mutate]);
  const mode = selected ?? (result ? 'Completed' : 'Open');

  function showEntry() {
    reset();
    setSelected(undefined);
    setView('entry');
  }

  if (view === 'attempt' && active) {
    return (
      <TimedAttemptScreen
        key={active.id}
        attempt={active}
        kind="challenge"
        previewLabel="Weekly Challenge preview"
        pending={action.isPending}
        failedAction={
          action.isError
            ? action.variables?.kind === 'submit'
              ? 'submit'
              : 'answer'
            : undefined
        }
        onAnswer={(question, option) =>
          mutate({ kind: 'answer', id: active.id, question, option })
        }
        onSubmit={submit}
        onExit={showEntry}
      />
    );
  }

  const shownResult =
    view === 'sample' ? sampleWeeklyResult : view === 'result' ? result : null;
  if (shownResult) {
    return (
      <TimedResultScreen
        key={shownResult.id}
        attempt={shownResult}
        subject={`Senior WAEC · ${seniorWaecMock.subject}`}
        finishedTitle={
          view === 'sample' ? 'Sample result' : 'Challenge complete'
        }
        resultDetail={
          view === 'sample' ? 'Example score' : 'Local preview score'
        }
        primaryAction={{
          label: 'View rankings',
          onPress: () =>
            router.push({
              pathname: '/leaderboards',
              params: { board: 'nationwide', exam: seniorWaecMock.exam },
            }),
        }}
        returnLabel="Back to Weekly Challenge"
        onExit={showEntry}
      />
    );
  }

  return (
    <TimedPage>
      <View style={styles.hero}>
        <View style={styles.heroIcon}>
          <DecorativeIcon name="trophy-outline" size={25} color={color.gold} />
        </View>
        <Text style={styles.heroLabel}>Senior WAEC</Text>
        <Text accessibilityRole="header" style={styles.heroTitle}>
          {seniorWaecMock.subject}
        </Text>
        <Text style={styles.heroDetail}>
          {weeklyPreviewQuestionCount} questions ·{' '}
          {weeklyPreviewDurationMinutes} minutes · Offline
        </Text>
      </View>

      <View style={styles.card}>
        <Text accessibilityRole="header" style={styles.heading}>
          Local preview
        </Text>
        <Text style={styles.body}>
          Try each stage of the Weekly Challenge. Preview scores stay on this
          device.
        </Text>
        <View accessibilityRole="tablist" style={entryStyles.tabs}>
          {previewStates.map((state) => (
            <PressableScale
              feedback="selection"
              pressedScale={0.97}
              key={state}
              accessibilityRole="tab"
              accessibilityState={{
                selected: mode === state,
                disabled: action.isPending,
              }}
              disabled={action.isPending}
              onPress={() => {
                reset();
                setSelected(state);
              }}
              style={[
                entryStyles.tab,
                mode === state && entryStyles.selectedTab,
              ]}
            >
              <Text
                style={[
                  entryStyles.tabLabel,
                  mode === state && entryStyles.selectedLabel,
                ]}
              >
                {state}
              </Text>
            </PressableScale>
          ))}
        </View>
      </View>

      <View style={styles.card}>
        <Text accessibilityRole="header" style={styles.heading}>
          {mode === 'Scheduled'
            ? 'Before the challenge opens'
            : mode === 'Open'
              ? 'Challenge rules'
              : 'Challenge results'}
        </Text>
        {mode === 'Scheduled' && (
          <>
            <Text style={entryStyles.schedule}>
              Sample schedule · Sunday, 6 AM–10 PM WAT
            </Text>
            <Text style={styles.body}>
              When a live challenge opens, students can start during its
              scheduled window.
            </Text>
          </>
        )}
        {mode === 'Open' && (
          <>
            <Text style={styles.body}>
              You can skip questions and change answers before submitting. The
              timer keeps running when you leave.
            </Text>
            <Text style={styles.body}>
              Your score and worked solutions appear after you submit or the
              timer runs out.
            </Text>
          </>
        )}
        {mode !== 'Scheduled' &&
          (preview.isPending ? (
            <Text accessibilityLiveRegion="polite" style={styles.body}>
              Checking for a saved preview…
            </Text>
          ) : preview.isError ? (
            <>
              <Text accessibilityRole="alert" style={styles.error}>
                Could not load the saved preview.
              </Text>
              <TimedButton
                label="Retry"
                onPress={() => void preview.refetch()}
              />
            </>
          ) : mode === 'Completed' ? (
            <>
              <Text style={styles.body}>
                {result
                  ? `Your preview score · ${result.correctCount}/${result.questions.length}`
                  : 'See an example score and worked solutions.'}
              </Text>
              <TimedButton
                label={result ? 'View preview result' : 'View sample result'}
                onPress={() => setView(result ? 'result' : 'sample')}
              />
            </>
          ) : (
            <TimedButton
              label={
                active
                  ? 'Resume preview'
                  : result
                    ? 'Start a new preview'
                    : 'Start timed preview'
              }
              disabled={action.isPending}
              onPress={() =>
                mutate({ kind: result ? 'restart' : 'open', id: randomUUID() })
              }
            />
          ))}
        {action.isError && (
          <Text accessibilityRole="alert" style={styles.error}>
            Could not open the preview. Try again.
          </Text>
        )}
      </View>
    </TimedPage>
  );
}

const entryStyles = StyleSheet.create({
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs - 2 },
  tab: {
    flexGrow: 1,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: space.sm,
    paddingVertical: space.xxs,
    borderRadius: radius.sm,
    backgroundColor: color.surface,
    borderColor: color.border,
    borderWidth: 1,
  },
  selectedTab: { backgroundColor: color.brand, borderColor: color.brand },
  tabLabel: { ...type.label, fontSize: 13, color: color.text },
  selectedLabel: { color: color.textOnBrand },
  schedule: {
    ...type.label,
    fontSize: 14,
    lineHeight: 20,
    color: color.warmInk,
  },
});
