import type {
  DevelopmentPhoneChallenge,
  DevSession,
} from '@exam-prep/shared-types';
import {
  devSignInSchema,
  emailRegistrationSchema,
  emailSignInSchema,
  phoneRequestSchema,
  phoneVerificationSchema,
} from '@exam-prep/validation';
import { useCanGoBack, useFocusEffect, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from 'react';
import {
  ActivityIndicator,
  BackHandler,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { apiRequest } from '../src/data/api';
import { getSelectedExam } from '../src/data/database';
import {
  hydrate,
  useAppDispatch,
  useAppSelector,
  writeSession,
} from '../src/state/session';
import { homePalette as color } from '../src/ui/home-palette';
import { DecorativeIcon } from '../src/ui/decorative-icon';

type Method = 'choices' | 'email' | 'phone' | 'google' | 'development';
type Icon = ComponentProps<typeof DecorativeIcon>['name'];
type AcceptSession = (
  session: DevSession,
  stillHere: () => boolean,
) => Promise<void>;

const methods = [
  { id: 'google', icon: 'logo-google', label: 'Continue with Google' },
  { id: 'phone', icon: 'call-outline', label: 'Continue with phone' },
  { id: 'email', icon: 'mail-outline', label: 'Continue with email' },
] as const;

const headings: Record<Method, [string, string]> = {
  choices: [
    'Get started',
    'Sign in or create an account to keep your progress with your student profile.',
  ],
  email: [
    'Continue with email',
    'Enter your email and password to access your student account.',
  ],
  phone: ['Continue with phone', 'Enter your number to get a local test code.'],
  google: [
    'Continue with Google',
    'Google sign-in is unavailable until a provider is connected.',
  ],
  development: [
    'Development sign-in',
    'Use the development token from the local project environment.',
  ],
};

export default function Auth() {
  const [method, select] = useState<Method>('choices');
  const router = useRouter();
  const hasPreviousScreen = useCanGoBack();
  const database = useSQLiteContext();
  const dispatch = useAppDispatch();
  const existingExam = useAppSelector((state) => state.student.exam);
  const [title, subtitle] = headings[method];

  useFocusEffect(
    useCallback(() => {
      if (method === 'choices') return;
      const back = BackHandler.addEventListener('hardwareBackPress', () => {
        select('choices');
        return true;
      });
      return () => back.remove();
    }, [method]),
  );

  async function acceptSession(session: DevSession, stillHere: () => boolean) {
    if (session.user.role !== 'STUDENT')
      throw new Error('A student account is required.');
    const exam = await getSelectedExam(database, session.user.id);
    if (!stillHere()) return;
    await writeSession(session);
    dispatch(hydrate({ session, exam }));
    router.replace(exam ? '/home' : '/exam-selection');
  }

  const canGoBack = method !== 'choices' || hasPreviousScreen;

  return (
    <AuthLayout
      title={title}
      subtitle={subtitle}
      onBack={
        canGoBack
          ? () => {
              if (method !== 'choices') select('choices');
              else router.back();
            }
          : undefined
      }
    >
      {method === 'choices' && (
        <>
          <View style={styles.methodList}>
            {methods.map(({ id, icon, label }) => (
              <MethodButton
                key={id}
                icon={icon}
                label={label}
                onPress={() => select(id)}
              />
            ))}
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Continue as guest"
            style={({ pressed }) => [styles.guest, pressed && styles.pressed]}
            onPress={() =>
              router.replace(existingExam ? '/home' : '/exam-selection')
            }
          >
            <Text style={styles.guestLabel}>Continue as guest</Text>
            <DecorativeIcon
              name="arrow-forward"
              size={18}
              color={color.green}
            />
          </Pressable>
          {__DEV__ && (
            <TextAction
              label="Development sign-in"
              onPress={() => select('development')}
            />
          )}
        </>
      )}
      {method === 'email' && <EmailForm accept={acceptSession} />}
      {method === 'phone' && <PhoneForm accept={acceptSession} />}
      {method === 'google' && (
        <View style={styles.form}>
          <MethodButton
            icon="mail-outline"
            label="Continue with email"
            onPress={() => select('email')}
          />
          <MethodButton
            icon="call-outline"
            label="Continue with phone"
            onPress={() => select('phone')}
          />
          <TextAction
            label="All sign-in options"
            onPress={() => select('choices')}
          />
        </View>
      )}
      {method === 'development' && <DevelopmentForm accept={acceptSession} />}
    </AuthLayout>
  );
}

function EmailForm({ accept }: { accept: AcceptSession }) {
  const [mode, setMode] = useState<'sign-in' | 'register'>('sign-in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const { busy, failure, clearError, run } = useAuthAction();
  const creating = mode === 'register';

  function submit() {
    void run(async (stillHere) => {
      const credential = (
        creating ? emailRegistrationSchema : emailSignInSchema
      ).safeParse({ email, password });
      if (!credential.success)
        throw new Error(
          credential.error.issues[0]?.path[0] === 'email'
            ? 'Enter a valid email address.'
            : creating
              ? 'Use a password with at least 12 characters.'
              : 'Enter your password.',
        );
      await accept(
        await authPost<DevSession>(`student/email/${mode}`, credential.data),
        stillHere,
      );
    });
  }

  return (
    <View style={styles.form}>
      <View style={styles.switcher}>
        {(['sign-in', 'register'] as const).map((option) => (
          <Pressable
            key={option}
            accessibilityRole="tab"
            accessibilityState={{ selected: mode === option, disabled: busy }}
            disabled={busy}
            style={[
              styles.switchOption,
              mode === option && styles.switchSelected,
            ]}
            onPress={() => {
              setMode(option);
              setPassword('');
              setVisible(false);
              clearError();
            }}
          >
            <Text
              style={[
                styles.switchLabel,
                mode === option && styles.switchActive,
              ]}
            >
              {option === 'sign-in' ? 'Sign in' : 'Create account'}
            </Text>
          </Pressable>
        ))}
      </View>
      <InputField
        label="Email address"
        placeholder="you@example.com"
        keyboardType="email-address"
        autoComplete="email"
        autoCapitalize="none"
        autoCorrect={false}
        maxLength={254}
        editable={!busy}
        value={email}
        onChangeText={setEmail}
      />
      <InputField
        label="Password"
        placeholder={
          creating ? 'At least 12 characters' : 'Enter your password'
        }
        editable={!busy}
        value={password}
        onChangeText={setPassword}
        autoCapitalize="none"
        autoCorrect={false}
        maxLength={128}
        secureTextEntry={!visible}
        autoComplete={creating ? 'new-password' : 'current-password'}
        onSubmitEditing={submit}
        trailing={
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={visible ? 'Hide password' : 'Show password'}
            style={styles.fieldAction}
            onPress={() => setVisible(!visible)}
          >
            <DecorativeIcon
              name={visible ? 'eye-off-outline' : 'eye-outline'}
              size={21}
              color={color.green}
            />
          </Pressable>
        }
      />
      <Text style={styles.hint}>
        For local testing, use an email and password created for this app.
      </Text>
      <FormError failure={failure} />
      <Submit
        label={creating ? 'Create account' : 'Sign in'}
        busy={busy}
        disabled={!email.trim() || !password}
        onPress={submit}
      />
    </View>
  );
}

function PhoneForm({ accept }: { accept: AcceptSession }) {
  const [phone, setPhone] = useState('');
  const [challenge, setChallenge] = useState<DevelopmentPhoneChallenge | null>(
    null,
  );
  const [code, setCode] = useState('');
  const { busy, failure, clearError, run } = useAuthAction();

  function requestCode() {
    void run(async (stillHere) => {
      const parsed = phoneRequestSchema.safeParse({ phone });
      if (!parsed.success)
        throw new Error(
          'Enter a Nigerian mobile number or include the international dialling code.',
        );
      const newChallenge = await authPost<DevelopmentPhoneChallenge>(
        'student/phone/request',
        parsed.data,
      );
      if (!stillHere()) return;
      setCode('');
      setChallenge(newChallenge);
    });
  }

  function verifyCode() {
    if (!challenge) return;
    void run(async (stillHere) => {
      const parsed = phoneVerificationSchema.safeParse({
        challengeId: challenge.challengeId,
        code,
      });
      if (!parsed.success) throw new Error('Enter the six-digit code.');
      await accept(
        await authPost<DevSession>('student/phone/verify', parsed.data),
        stillHere,
      );
    });
  }

  return (
    <View style={styles.form}>
      {challenge ? (
        <>
          <View style={styles.codeBox}>
            <Text style={styles.hint}>
              Local test code for {challenge.phone}
            </Text>
            <Text selectable style={styles.testCode}>
              {challenge.testCode}
            </Text>
            <Text style={styles.hint}>Enter the code within 5 minutes.</Text>
          </View>
          <InputField
            label="Verification code"
            placeholder="Six digits"
            keyboardType="number-pad"
            autoComplete="one-time-code"
            maxLength={6}
            editable={!busy}
            value={code}
            onChangeText={(value) => setCode(value.replace(/\D/g, ''))}
          />
          <FormError failure={failure} />
          <Submit
            label="Verify and sign in"
            busy={busy}
            disabled={code.length !== 6}
            onPress={verifyCode}
          />
          <View style={styles.inlineActions}>
            <TextAction
              label="Change number"
              disabled={busy}
              onPress={() => {
                setChallenge(null);
                setCode('');
                clearError();
              }}
            />
            <TextAction
              label="Request new code"
              disabled={busy}
              onPress={requestCode}
            />
          </View>
        </>
      ) : (
        <>
          <InputField
            label="Phone number"
            placeholder="0803 123 4567"
            keyboardType="phone-pad"
            autoComplete="tel"
            maxLength={32}
            editable={!busy}
            value={phone}
            onChangeText={setPhone}
          />
          <Text style={styles.hint}>
            The test code appears here in the app.
          </Text>
          <FormError failure={failure} />
          <Submit
            label="Get test code"
            busy={busy}
            disabled={!phone.trim()}
            onPress={requestCode}
          />
        </>
      )}
    </View>
  );
}

function DevelopmentForm({ accept }: { accept: AcceptSession }) {
  const [token, setToken] = useState('');
  const { busy, failure, run } = useAuthAction();
  return (
    <View style={styles.form}>
      <InputField
        label="Development token"
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        maxLength={256}
        editable={!busy}
        value={token}
        onChangeText={setToken}
      />
      <FormError failure={failure} />
      <Submit
        label="Sign in"
        busy={busy}
        disabled={token.trim().length < 32}
        onPress={() =>
          void run(async (stillHere) => {
            const input = devSignInSchema.parse({
              token: token.trim(),
              role: 'STUDENT',
            });
            await accept(
              await authPost<DevSession>('dev-session', input),
              stillHere,
            );
          })
        }
      />
    </View>
  );
}

function useAuthAction() {
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const running = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  async function run(operation: (stillHere: () => boolean) => Promise<void>) {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setFailure(null);
    try {
      await operation(() => mounted.current);
    } catch (error) {
      if (!mounted.current) return;
      setFailure(
        error instanceof Error
          ? error.message
          : 'Could not complete sign-in. Try again.',
      );
    } finally {
      if (mounted.current) setBusy(false);
      running.current = false;
    }
  }
  return { busy, failure, run, clearError: () => setFailure(null) };
}

async function authPost<T>(path: string, payload: object) {
  try {
    return await apiRequest<T>(`auth/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  } catch (error) {
    if (
      error instanceof TypeError ||
      (error instanceof Error &&
        (error.name === 'AbortError' ||
          /^(fetch failed|network request failed)/i.test(error.message) ||
          error.message.startsWith('EXPO_PUBLIC_API_URL')))
    ) {
      throw new Error(
        'Could not reach the sign-in server. Check your connection and try again.',
      );
    }
    throw error;
  }
}

function AuthLayout({
  title,
  subtitle,
  onBack,
  children,
}: {
  title: string;
  subtitle: string;
  onBack?: () => void;
  children: ReactNode;
}) {
  return (
    <SafeAreaView style={styles.screen} edges={['top', 'right', 'left']}>
      <StatusBar barStyle="light-content" />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.hero}>
            <View
              pointerEvents="none"
              accessible={false}
              style={styles.orbit}
            />
            <View style={styles.heroInner}>
              {onBack && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Back"
                  style={styles.back}
                  onPress={onBack}
                >
                  <DecorativeIcon
                    name="chevron-back"
                    color={color.paper}
                    size={23}
                  />
                </Pressable>
              )}
              <View accessibilityElementsHidden style={styles.brand}>
                <View style={styles.mark}>
                  <DecorativeIcon
                    name="school-outline"
                    color={color.gold}
                    size={25}
                  />
                </View>
                <Text style={styles.brandText}>Exam Prep</Text>
              </View>
              <Text accessibilityRole="header" style={styles.title}>
                {title}
              </Text>
              <Text style={styles.subtitle}>{subtitle}</Text>
            </View>
          </View>
          <SafeAreaView style={styles.panel} edges={['bottom']}>
            <View style={styles.panelInner}>{children}</View>
          </SafeAreaView>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function MethodButton({
  label,
  icon,
  onPress,
}: {
  label: string;
  icon: Icon;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.method, pressed && styles.pressed]}
    >
      <View style={styles.methodIcon}>
        <DecorativeIcon name={icon} color={color.green} size={21} />
      </View>
      <Text style={[styles.methodLabel, styles.flex]}>{label}</Text>
      <DecorativeIcon name="chevron-forward" color={color.green} size={19} />
    </Pressable>
  );
}

function InputField({
  label,
  trailing,
  ...props
}: TextInputProps & { label: string; trailing?: ReactNode }) {
  return (
    <View style={styles.fieldGroup}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={styles.field}>
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor={color.muted}
          style={styles.input}
          {...props}
        />
        {trailing}
      </View>
    </View>
  );
}

function FormError({ failure }: { failure: string | null }) {
  return failure ? (
    <Text accessibilityRole="alert" style={styles.error}>
      {failure}
    </Text>
  ) : null;
}

function TextAction({
  label,
  onPress,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.textAction,
        (pressed || disabled) && styles.pressed,
      ]}
    >
      <Text style={styles.textActionLabel}>{label}</Text>
    </Pressable>
  );
}

function Submit({
  label,
  busy,
  disabled,
  onPress,
}: {
  label: string;
  busy: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const locked = busy || Boolean(disabled);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: locked, busy }}
      disabled={locked}
      onPress={onPress}
      style={({ pressed }) => [
        styles.submit,
        (locked || pressed) && styles.pressed,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={color.paper} />
      ) : (
        <Text style={styles.submitLabel}>{label}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.forest },
  flex: { flex: 1 },
  scroll: { flexGrow: 1 },
  hero: {
    overflow: 'hidden',
    backgroundColor: color.forest,
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 30,
  },
  heroInner: { width: '100%', maxWidth: 430, alignSelf: 'center', gap: 13 },
  orbit: {
    position: 'absolute',
    width: 355,
    height: 355,
    borderRadius: 178,
    right: -170,
    top: -133,
    borderWidth: 1,
    borderColor: '#F5C65D57',
    backgroundColor: '#276B4938',
  },
  back: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: '#538169',
    borderRadius: 13,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  mark: {
    width: 45,
    height: 45,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#538169',
    backgroundColor: color.green,
  },
  brandText: { color: color.gold, fontSize: 15, fontWeight: '800' },
  title: {
    color: color.paper,
    fontFamily: Platform.select({ ios: 'Georgia', android: 'serif' }),
    fontSize: 37,
    letterSpacing: -0.7,
  },
  subtitle: {
    color: color.paleGreen,
    fontSize: 15,
    lineHeight: 23,
    maxWidth: 370,
  },
  panel: {
    flexGrow: 1,
    backgroundColor: color.canvas,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingVertical: 22,
  },
  panelInner: { width: '100%', maxWidth: 430, alignSelf: 'center', gap: 14 },
  form: { gap: 13 },
  methodList: { gap: 10 },
  method: {
    minHeight: 58,
    backgroundColor: color.paper,
    borderColor: color.line,
    borderWidth: 1,
    borderRadius: 15,
    padding: 9,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  methodIcon: {
    width: 39,
    height: 39,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: color.paleGreen,
  },
  methodLabel: { color: color.ink, fontSize: 16, fontWeight: '800' },
  guest: {
    minHeight: 49,
    backgroundColor: color.paleGold,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 9,
  },
  guestLabel: { flex: 1, fontSize: 15, fontWeight: '800', color: color.forest },
  switcher: {
    flexDirection: 'row',
    gap: 4,
    padding: 3,
    borderRadius: 13,
    backgroundColor: color.paleGreen,
  },
  switchOption: {
    flex: 1,
    minHeight: 44,
    padding: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
  },
  switchSelected: { backgroundColor: color.paper },
  switchLabel: {
    color: color.muted,
    fontSize: 14,
    fontWeight: '800',
    textAlign: 'center',
  },
  switchActive: { color: color.green },
  fieldGroup: { gap: 6 },
  fieldLabel: { fontSize: 14, fontWeight: '800', color: color.ink },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    minHeight: 52,
    backgroundColor: color.paper,
    borderWidth: 1,
    borderColor: color.line,
  },
  input: {
    flex: 1,
    minHeight: 49,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: color.ink,
    fontSize: 16,
  },
  fieldAction: {
    width: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hint: { color: color.muted, fontSize: 14, lineHeight: 20 },
  codeBox: {
    padding: 13,
    gap: 4,
    backgroundColor: color.paleGold,
    borderRadius: 14,
  },
  testCode: {
    color: color.ink,
    fontWeight: '800',
    fontSize: 22,
    letterSpacing: 3,
    fontVariant: ['tabular-nums'],
  },
  error: {
    color: color.warmInk,
    fontWeight: '700',
    fontSize: 14,
    lineHeight: 21,
  },
  inlineActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 7,
  },
  textAction: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: 5,
  },
  textActionLabel: {
    color: color.green,
    fontWeight: '700',
    fontSize: 14,
    textAlign: 'center',
  },
  submit: {
    minHeight: 50,
    padding: 11,
    backgroundColor: color.green,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 13,
  },
  submitLabel: {
    color: color.paper,
    fontWeight: '800',
    fontSize: 16,
    textAlign: 'center',
  },
  pressed: { opacity: 0.6 },
});
