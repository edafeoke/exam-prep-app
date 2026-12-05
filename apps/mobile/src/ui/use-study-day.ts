import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { AppState } from 'react-native';
import { getNextStudyDayStart, getStudyDay } from '../data/study-calendar';

export function useStudyDay() {
  const [day, setDay] = useState(() => getStudyDay(new Date()));

  useFocusEffect(
    useCallback(() => {
      let timer: ReturnType<typeof setTimeout>;
      function refresh() {
        clearTimeout(timer);
        const now = new Date();
        setDay(getStudyDay(now));
        timer = setTimeout(refresh, getNextStudyDayStart(now) - now.getTime());
      }
      refresh();
      const subscription = AppState.addEventListener('change', (state) => {
        if (state === 'active') refresh();
      });
      return () => {
        clearTimeout(timer);
        subscription.remove();
      };
    }, []),
  );

  return day;
}
