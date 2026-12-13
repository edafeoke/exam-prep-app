import {
  configureStore,
  createSlice,
  type PayloadAction,
} from '@reduxjs/toolkit';
import type { ExamSlug } from '@exam-prep/shared-types';
import * as SecureStore from 'expo-secure-store';
import { useDispatch, useSelector } from 'react-redux';
import { isStoredSession, type StoredSession } from '../data/web-auth';

interface StudentState {
  session: StoredSession | null;
  exam: ExamSlug | null;
  hydrated: boolean;
}

const initialState: StudentState = {
  session: null,
  exam: null,
  hydrated: false,
};

const studentSlice = createSlice({
  name: 'student',
  initialState,
  reducers: {
    hydrate(state, action: PayloadAction<Omit<StudentState, 'hydrated'>>) {
      return { ...action.payload, hydrated: true };
    },
    /** New tokens after a refresh, or null when the session has ended. */
    setSession(state, action: PayloadAction<StoredSession | null>) {
      state.session = action.payload;
    },
    setExam(state, action: PayloadAction<ExamSlug>) {
      state.exam = action.payload;
    },
  },
});

export const store = configureStore({
  reducer: { student: studentSlice.reducer },
  devTools: false,
});

export const { hydrate, setExam, setSession } = studentSlice.actions;
export const useAppDispatch = useDispatch.withTypes<typeof store.dispatch>();
export const useAppSelector =
  useSelector.withTypes<ReturnType<typeof store.getState>>();

const sessionKey = 'exam-prep.student.session';

/**
 * The saved session, or null. Sessions from before website sign-in have no
 * refresh token; they're removed so the student signs in again.
 */
export async function readSession(): Promise<StoredSession | null> {
  const raw = await SecureStore.getItemAsync(sessionKey);
  if (!raw) return null;
  let saved: unknown = null;
  try {
    saved = JSON.parse(raw);
  } catch {
    // Unreadable; treat as signed out.
  }
  if (isStoredSession(saved) && saved.refreshExpiresAt > Date.now())
    return saved;
  await SecureStore.deleteItemAsync(sessionKey);
  return null;
}

export async function writeSession(session: StoredSession | null) {
  if (session) {
    await SecureStore.setItemAsync(sessionKey, JSON.stringify(session), {
      keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
    });
  } else {
    await SecureStore.deleteItemAsync(sessionKey);
  }
}
