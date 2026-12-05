import { useQuery } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback } from 'react';
import { loadExamCatalog } from '../data/database';
import { readCachedExamCatalog } from '../data/exam-catalog';

export function useExamCatalog() {
  const db = useSQLiteContext();
  const cached = useQuery({
    queryKey: ['exam-catalog', 'cached'],
    queryFn: () => readCachedExamCatalog(db),
    networkMode: 'always',
  });
  const { data, refetch } = useQuery({
    queryKey: ['exam-catalog'],
    queryFn: () => loadExamCatalog(db),
  });
  useFocusEffect(
    useCallback(() => {
      void refetch({ cancelRefetch: false });
    }, [refetch]),
  );
  return data ?? cached.data;
}
