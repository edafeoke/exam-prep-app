import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { seniorWaecMathPackPath } from '@exam-prep/validation';
import { useSQLiteContext } from 'expo-sqlite';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { apiRequest } from '../data/api';
import {
  getInstalledQuestionPack,
  installQuestionPack,
  installedPackKey,
} from '../data/question-pack-store';
import { allStudyPlansKey } from '../data/study-plan';
import { homePalette as color } from './home-palette';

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
      <Pressable
        accessibilityRole="button"
        disabled={download.isPending}
        accessibilityState={{ disabled: download.isPending }}
        onPress={() => download.mutate()}
        style={({ pressed }) => [
          styles.button,
          (pressed || download.isPending) && styles.muted,
        ]}
      >
        <Text style={styles.buttonText}>
          {download.isPending
            ? 'Checking for a pack…'
            : current
              ? 'Check for updates'
              : 'Download question pack'}
        </Text>
      </Pressable>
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
    borderRadius: 18,
    borderWidth: 1,
    borderColor: color.line,
    backgroundColor: color.paper,
    padding: 15,
    gap: 8,
  },
  title: { color: color.ink, fontSize: 16, fontWeight: '800' },
  copy: { color: color.muted, fontSize: 14, lineHeight: 20 },
  button: {
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: color.line,
    borderRadius: 10,
    padding: 10,
  },
  buttonText: {
    color: color.green,
    fontSize: 14,
    fontWeight: '800',
    textAlign: 'center',
  },
  muted: { opacity: 0.55 },
});
