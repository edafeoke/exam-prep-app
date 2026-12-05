import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { seniorWaecMathPackPath } from '@exam-prep/validation';
import { useSQLiteContext } from 'expo-sqlite';
import { StyleSheet, Text, View } from 'react-native';
import { apiRequest } from '../data/api';
import {
  getInstalledQuestionPack,
  installQuestionPack,
  installedPackKey,
} from '../data/question-pack-store';
import { allStudyPlansKey } from '../data/study-plan';
import { color, radius, space, type } from './theme';
import { Button } from './button';

export function useInstalledQuestionPack() {
  const database = useSQLiteContext();
  return useQuery({
    queryKey: installedPackKey,
    queryFn: () => getInstalledQuestionPack(database),
    networkMode: 'always',
  });
}

export function QuestionPackDownload() {
  const database = useSQLiteContext();
  const queryClient = useQueryClient();
  const installed = useInstalledQuestionPack();
  const download = useMutation({
    mutationKey: installedPackKey,
    scope: { id: 'maths-pack-download' },
    networkMode: 'always',
    mutationFn: async () => {
      const published = await apiRequest<unknown>(seniorWaecMathPackPath);
      return published === null
        ? null
        : installQuestionPack(database, published);
    },
    onSuccess: async (pack) => {
      if (!pack) return;
      queryClient.setQueryData(installedPackKey, pack);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['practice-topics'] }),
        queryClient.invalidateQueries({ queryKey: allStudyPlansKey }),
      ]);
    },
  });
  const current = installed.data;
  return (
    <View style={styles.card}>
      <Text accessibilityRole="header" style={styles.title}>
        Offline question pack
      </Text>
      <Text style={styles.copy}>
        {current
          ? `Version ${current.version} saved on this device`
          : 'Download reviewed General Mathematics questions when online.'}
      </Text>
      <Button
        variant="secondary"
        icon={current ? 'refresh-outline' : 'cloud-download-outline'}
        disabled={download.isPending}
        onPress={() => download.mutate()}
        label={
          download.isPending
            ? 'Checking for a pack…'
            : current
              ? 'Check for updates'
              : 'Download question pack'
        }
      />
      {download.isError && (
        <Text accessibilityRole="alert" style={styles.copy}>
          Download unavailable. Try again when you’re online.
        </Text>
      )}
      {download.isSuccess && (
        <Text accessibilityLiveRegion="polite" style={styles.copy}>
          {download.data
            ? 'The latest available pack is saved.'
            : 'A reviewed pack hasn’t been published yet.'}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg - 4,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
    padding: space.md,
    gap: space.xs,
  },
  title: { ...type.subheadline, color: color.text },
  copy: {
    ...type.footnote,
    fontSize: 14,
    lineHeight: 20,
    color: color.textMuted,
  },
});
