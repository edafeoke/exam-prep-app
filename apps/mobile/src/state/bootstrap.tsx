import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { reconcileAccountExam } from '../data/account-exam';
import { flushOutbox, getSelectedExam } from '../data/database';
import { LaunchSplash } from '../ui/launch-splash';
import { usePushRegistration } from '../ui/use-push';
import { color, type } from '../ui/theme';
import { Action, Page, PageText } from '../ui/page';
import { needsRefresh } from '../data/web-auth';
import { refreshSession } from './auth';
import {
  hydrate,
  readSession,
  setExam,
  setSession,
  store,
  useAppDispatch,
  useAppSelector,
  writeSession,
} from './session';
import { appName } from '../brand';

const darkHeaderScreen = {
  headerShown: false,
  statusBarStyle: 'light',
} as const;

export function Bootstrap() {
  const database = useSQLiteContext();
  const dispatch = useAppDispatch();
  const { session, hydrated } = useAppSelector((state) => state.student);
  const [launchFinished, setLaunchFinished] = useState(false);
  const finishLaunch = useCallback(() => setLaunchFinished(true), []);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const userId = session?.user.id;
  const accessToken = session?.accessToken;
  usePushRegistration();

  useEffect(() => {
    if (error || (hydrated && launchFinished)) {
      void SplashScreen.hideAsync().catch(() => {});
    }
  }, [error, hydrated, launchFinished]);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const session = await readSession();
        const exam = await getSelectedExam(
          database,
          session?.user.id ?? 'guest',
        );
        if (active) dispatch(hydrate({ session, exam }));
      } catch {
        if (active) setError(true);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [attempt, database, dispatch]);

  // Access tokens last 15 minutes. Renew a minute early, on a timer and
  // whenever the app comes back, so screens always hold a working token.
  useEffect(() => {
    if (!userId) return;
    let renewing = false;
    async function renew() {
      const current = store.getState().student.session;
      if (renewing || !current || !needsRefresh(current)) return;
      renewing = true;
      try {
        // A refresh token works once, so always keep what comes back.
        const next = await refreshSession(current);
        const guestExam = next ? null : await getSelectedExam(database, 'guest');
        if (store.getState().student.session?.refreshToken !== current.refreshToken) return;
        await writeSession(next);
        if (next) dispatch(setSession(next));
        else dispatch(hydrate({ session: null, exam: guestExam }));
      } catch {
        // Offline: keep the session and try again shortly.
      } finally {
        renewing = false;
      }
    }
    void renew();
    const interval = setInterval(() => void renew(), 30_000);
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') void renew();
    });
    return () => {
      clearInterval(interval);
      appState.remove();
    };
  }, [database, dispatch, userId]);

  // Once per sign-in, make sure this phone uses the account's fixed exam.
  useEffect(() => {
    // Read the token when it runs; a refresh shouldn't repeat this.
    const token = store.getState().student.session?.accessToken;
    if (!hydrated || !userId || !token) return;
    let active = true;
    void reconcileAccountExam(database, userId, token).then((saved) => {
      if (active && saved) dispatch(setExam(saved));
    });
    return () => {
      active = false;
    };
  }, [database, dispatch, hydrated, userId]);

  useEffect(() => {
    if (!userId || !accessToken) return;
    let loading = false;
    async function sync() {
      if (
        !userId ||
        !accessToken ||
        loading ||
        AppState.currentState === 'background'
      )
        return;
      loading = true;
      try {
        await flushOutbox(database, userId, accessToken);
      } catch {
        // Pending events stay in SQLite until the API acknowledges them.
      } finally {
        loading = false;
      }
    }
    void sync();
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') void sync();
    });
    const interval = setInterval(() => void sync(), 30_000);
    return () => {
      appState.remove();
      clearInterval(interval);
    };
  }, [accessToken, database, userId]);

  if (error) {
    return (
      <Page title={appName}>
        <PageText>Could not load the local workspace.</PageText>
        <Action
          label="Retry"
          onPress={() => {
            setError(false);
            setAttempt(attempt + 1);
          }}
        />
      </Page>
    );
  }

  if (!hydrated || !launchFinished) {
    return <LaunchSplash onFinished={finishLaunch} />;
  }

  return (
    <Stack
      screenOptions={{
        headerTintColor: color.green,
        headerTitleStyle: { ...type.subheadline, color: color.text },
        headerStyle: { backgroundColor: color.background },
        headerShadowVisible: false,
        contentStyle: { backgroundColor: color.background },
      }}
    >
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="onboarding" options={darkHeaderScreen} />
      <Stack.Screen name="auth" options={darkHeaderScreen} />
      <Stack.Screen name="exam-selection" options={darkHeaderScreen} />
      <Stack.Screen name="leaderboards" options={darkHeaderScreen} />
      <Stack.Screen name="notifications" options={darkHeaderScreen} />
      <Stack.Screen name="settings" options={darkHeaderScreen} />
      <Stack.Screen name="share-streak" options={darkHeaderScreen} />
      <Stack.Screen name="delete-account" options={darkHeaderScreen} />
      <Stack.Screen
        name="weekly-challenge"
        options={{ title: 'Weekly Challenge', headerBackTitle: 'Compete' }}
      />
      <Stack.Screen
        name="friend-challenge"
        options={{ title: 'Friend Challenge', headerBackTitle: 'Compete' }}
      />
      <Stack.Screen
        name="study-plan"
        options={{ title: 'Study plan', headerBackTitle: 'Home' }}
      />
      <Stack.Screen
        name="(tabs)"
        options={{
          headerShown: false,
          // Every tab has a green top, so the status bar is always light.
          statusBarStyle: 'light',
        }}
      />
    </Stack>
  );
}
