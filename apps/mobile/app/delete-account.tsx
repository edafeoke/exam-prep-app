import { useMutation } from '@tanstack/react-query';
import { useCanGoBack, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Alert, StyleSheet, Text, TextInput } from 'react-native';
import { getSelectedExam } from '../src/data/database';
import { forgetOwner } from '../src/data/forget-owner';
import { needsRefresh } from '../src/data/web-auth';
import { deleteAccount, refreshSession } from '../src/state/auth';
import { studentLaunchRoute } from '../src/state/launch-route';
import {
  hydrate,
  store,
  useAppDispatch,
  useAppSelector,
  writeSession,
} from '../src/state/session';
import { FeatureCard, FeaturePage, featureText } from '../src/ui/feature-page';
import { StudyButton } from '../src/ui/study';
import { color, radius, space } from '../src/ui/theme';

/**
 * Deletes the account from inside the app, as the App Store and Google Play
 * require. The password confirms it's really the student.
 */
export default function DeleteAccount() {
  const router = useRouter();
  const canGoBack = useCanGoBack();
  const database = useSQLiteContext();
  const dispatch = useAppDispatch();
  const signedIn = useAppSelector((state) => Boolean(state.student.session));
  const [password, setPassword] = useState('');

  const remove = useMutation({
    networkMode: 'always',
    mutationFn: async () => {
      let session = store.getState().student.session;
      if (!session) throw new Error('Sign in first.');
      if (needsRefresh(session)) {
        session = await refreshSession(session);
        if (!session) throw new Error('Your session has ended. Sign in again.');
        await writeSession(session);
      }
      await deleteAccount(session, password);
      await forgetOwner(database, session.user.id).catch(() => {});
      await writeSession(null);
      const guestExam = await getSelectedExam(database, 'guest');
      dispatch(hydrate({ session: null, exam: guestExam }));
      router.replace(studentLaunchRoute(guestExam, false));
      Alert.alert(
        'Account deleted',
        'Your account and its data have been removed.',
      );
    },
  });

  function confirm() {
    Alert.alert(
      'Delete your account?',
      'This can’t be undone. Your saved progress will be deleted.',
      [
        { text: 'Keep my account', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => remove.mutate(),
        },
      ],
    );
  }

  return (
    <FeaturePage
      title="Delete account"
      description="Remove your account and its data."
      icon="trash-outline"
      onBack={() => (canGoBack ? router.back() : router.replace('/profile'))}
    >
      <FeatureCard>
        <Text accessibilityRole="header" style={featureText.heading}>
          What gets deleted
        </Text>
        <Text style={featureText.body}>
          Your name, email, password, student code and study history, on our
          servers and on this phone. You’ll be signed out everywhere.
        </Text>
        <Text style={featureText.body}>
          Records we’re legally required to keep are retained without your
          account details.
        </Text>
      </FeatureCard>
      {signedIn ? (
        <FeatureCard>
          <Text style={featureText.heading}>
            Enter your password to confirm
          </Text>
          <TextInput
            accessibilityLabel="Password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoComplete="current-password"
            textContentType="password"
            placeholder="Password"
            placeholderTextColor={color.textMuted}
            style={styles.input}
          />
          {remove.isError && (
            <Text accessibilityRole="alert" style={featureText.error}>
              {remove.error.message}
            </Text>
          )}
          <StudyButton
            label={remove.isPending ? 'Deleting…' : 'Delete my account'}
            variant="danger"
            disabled={remove.isPending || password.length === 0}
            onPress={confirm}
          />
          <StudyButton
            label="Keep my account"
            variant="secondary"
            onPress={() =>
              canGoBack ? router.back() : router.replace('/profile')
            }
          />
        </FeatureCard>
      ) : (
        <FeatureCard>
          <Text style={featureText.body}>Sign in to delete your account.</Text>
        </FeatureCard>
      )}
    </FeaturePage>
  );
}

const styles = StyleSheet.create({
  input: {
    minHeight: 50,
    borderWidth: 1.5,
    borderColor: color.border,
    borderRadius: radius.md,
    paddingHorizontal: space.sm,
    fontSize: 16,
    color: color.text,
    backgroundColor: color.surface,
  },
});
