import {
  configureStore,
  createSlice,
  type PayloadAction,
} from '@reduxjs/toolkit';
import type { DevSession, ExamSlug } from '@exam-prep/shared-types';
import * as SecureStore from 'expo-secure-store';
import { useDispatch, useSelector } from 'react-redux';

interface StudentState {
  session: DevSession | null;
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
    setExam(state, action: PayloadAction<ExamSlug>) {
      state.exam = action.payload;
    },
  },
});

export const store = configureStore({
  reducer: { student: studentSlice.reducer },
  devTools: false,
});

export const { hydrate, setExam } = studentSlice.actions;
export const useAppDispatch = useDispatch.withTypes<typeof store.dispatch>();
export const useAppSelector =
  useSelector.withTypes<ReturnType<typeof store.getState>>();

const sessionKey = 'exam-prep.student.session';

export async function readSession(): Promise<DevSession | null> {
  const raw = await SecureStore.getItemAsync(sessionKey);
  return raw ? (JSON.parse(raw) as DevSession) : null;
}

export async function writeSession(session: DevSession | null) {
  if (session) {
    await SecureStore.setItemAsync(sessionKey, JSON.stringify(session));
  } else {
    await SecureStore.deleteItemAsync(sessionKey);
  }
}
