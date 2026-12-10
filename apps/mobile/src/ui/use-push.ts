import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { useRootNavigationState, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { apiRequest } from '../data/api';
import type { StoredSession } from '../data/web-auth';
import { store, useAppSelector } from '../state/session';

/** Expo's project id, set by `eas init`. Without it there are no tokens. */
const projectId: string | undefined =
  Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;

/** The token this phone last registered, so sign-out can remove it. */
let registered: string | null = null;

async function register(accessToken: string) {
  if (!projectId) return;
  const { data: token } = await Notifications.getExpoPushTokenAsync({
    projectId,
  });
  await apiRequest('notifications/devices', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ token, platform: Platform.OS }),
  });
  registered = token;
}

/** Called on sign-out: this phone stops getting the account's messages. */
export async function unregisterPush(session: StoredSession) {
  const token = registered;
  registered = null;
  if (!token) return;
  await apiRequest('notifications/devices', {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${session.accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ token }),
  }).catch(() => {});
}

/**
 * Registers this phone for message pushes whenever a student is signed in
 * and notifications are allowed (it never asks by itself), and opens
 * Notifications when a push is tapped.
 */
export function usePushRegistration() {
  const router = useRouter();
  const userId = useAppSelector((state) => state.student.session?.user.id);

  useEffect(() => {
    if (!userId) return;
    const attempt = async () => {
      const token = store.getState().student.session?.accessToken;
      const { granted } = await Notifications.getPermissionsAsync();
      if (granted && token) await register(token);
    };
    void attempt().catch(() => {
      // Push is a nicety; messages still arrive in Notifications.
    });
    // Notifications may have been turned on in Settings meanwhile.
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'active' && !registered) void attempt().catch(() => {});
    });
    return () => listener.remove();
  }, [userId]);

  // Open Notifications for a tapped push, once navigation is ready (a tap
  // can start the app) and once per push.
  const last = Notifications.useLastNotificationResponse();
  const ready = Boolean(useRootNavigationState()?.key);
  const handled = useRef<string | null>(null);
  useEffect(() => {
    if (!ready || !last || !userId) return;
    const id = last.notification.request.identifier;
    if (handled.current === id) return;
    handled.current = id;
    if (last.notification.request.content.data?.url === '/notifications')
      router.push('/notifications');
  }, [last, ready, router, userId]);
}

export type PushState = 'on' | 'ask' | 'settings' | 'unavailable';

/**
 * For the Notifications screen: whether pushes are on, and a way to turn
 * them on (asking the first time, or pointing to Settings after a no).
 */
export function usePushPermission() {
  const session = useAppSelector((state) => state.student.session);
  const [state, setState] = useState<PushState>();
  const check = useCallback(async () => {
    if (!projectId) return setState('unavailable');
    const current = await Notifications.getPermissionsAsync();
    setState(
      current.granted ? 'on' : current.canAskAgain ? 'ask' : 'settings',
    );
  }, []);
  useEffect(() => {
    void check().catch(() => setState('unavailable'));
    const listener = AppState.addEventListener('change', (next) => {
      if (next === 'active') void check().catch(() => {});
    });
    return () => listener.remove();
  }, [check]);
  const turnOn = useCallback(async () => {
    const { granted } = await Notifications.requestPermissionsAsync();
    if (granted && session) await register(session.accessToken).catch(() => {});
    await check();
  }, [check, session]);
  return { state, turnOn };
}
