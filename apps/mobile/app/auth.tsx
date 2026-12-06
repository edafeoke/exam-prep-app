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
import { reconcileAccountExam } from '../src/data/account-exam';
import {
  hydrate,
  useAppDispatch,
  useAppSelector,
  writeSession,
} from '../src/state/session';
import { Button } from '../src/ui/button';
import { DecorativeIcon } from '../src/ui/decorative-icon';
import { PressableScale } from '../src/ui/pressable-scale';
import { color, radius, space, type } from '../src/ui/theme';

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
    const exam = await reconcileAccountExam(
      database,
      session.user.id,
      session.accessToken,
    );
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
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel="Continue as guest"
            pressedScale={0.98}
            style={styles.guest}
            onPress={() =>
              router.replace(existingExam ? '/home' : '/exam-selection')
            }
          >
            <Text style={styles.guestLabel}>Continue as guest</Text>
            <DecorativeIcon
              name="chevron-forward"
              size={18}
              color={color.green}
            />
          </PressableScale>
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
          <PressableScale
            key={option}
            feedback="selection"
            pressedScale={0.98}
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
          </PressableScale>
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
                <PressableScale
                  accessibilityRole="button"
                  accessibilityLabel="Back"
                  pressedScale={0.92}
                  style={styles.back}
                  onPress={onBack}
                >
                  <DecorativeIcon
                    name="chevron-back"
                    color={color.paper}
                    size={23}
                  />
                </PressableScale>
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
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      pressedScale={0.98}
      style={styles.method}
    >
      <View style={styles.methodIcon}>
        <DecorativeIcon name={icon} color={color.green} size={21} />
      </View>
      <Text style={[styles.methodLabel, styles.flex]}>{label}</Text>
      <DecorativeIcon name="chevron-forward" color={color.green} size={19} />
    </PressableScale>
  );
}

function InputField({
  label,
  trailing,
  onFocus,
  onBlur,
  ...props
}: TextInputProps & { label: string; trailing?: ReactNode }) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.fieldGroup}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={[styles.field, focused && styles.fieldFocused]}>
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor={color.muted}
          selectionColor={color.green}
          style={styles.input}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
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
    <PressableScale
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      pressedScale={0.96}
      style={[styles.textAction, disabled && styles.disabled]}
    >
      <Text style={styles.textActionLabel}>{label}</Text>
    </PressableScale>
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
  return (
    <Button label={label} busy={busy} disabled={disabled} onPress={onPress} />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.brand },
  flex: { flex: 1 },
  scroll: { flexGrow: 1 },
  hero: {
    overflow: 'hidden',
    backgroundColor: color.brand,
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
    paddingBottom: space.xl,
  },
  heroInner: {
    width: '100%',
    maxWidth: 430,
    alignSelf: 'center',
    gap: space.sm,
  },
  orbit: {
    position: 'absolute',
    width: 355,
    height: 355,
    borderRadius: 178,
    right: -190,
    top: -215,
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
    borderColor: color.borderOnBrand,
    borderRadius: radius.sm + 2,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  mark: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm + 4,
    borderWidth: 1,
    borderColor: color.borderOnBrand,
    backgroundColor: color.brandRaised,
  },
  brandText: { ...type.overline, color: color.accent },
  title: {
    ...type.title,
    fontSize: 36,
    lineHeight: 41,
    color: color.textOnBrand,
  },
  subtitle: { ...type.body, color: color.textOnBrandMuted, maxWidth: 370 },
  panel: {
    flexGrow: 1,
    backgroundColor: color.background,
    borderTopLeftRadius: radius.lg + 4,
    borderTopRightRadius: radius.lg + 4,
    paddingHorizontal: space.lg - 4,
    paddingVertical: space.lg,
  },
  panelInner: {
    width: '100%',
    maxWidth: 430,
    alignSelf: 'center',
    gap: space.md,
  },
  form: { gap: space.md },
  methodList: { gap: space.xs },
  method: {
    minHeight: 60,
    backgroundColor: color.surface,
    borderColor: color.border,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingVertical: space.xs,
    paddingLeft: space.xs,
    paddingRight: space.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  methodIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.sm + 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: color.surfaceMuted,
  },
  methodLabel: { ...type.label, fontSize: 16, color: color.text },
  guest: {
    minHeight: 52,
    backgroundColor: color.accentSurface,
    paddingHorizontal: space.md,
    paddingVertical: space.xs,
    borderRadius: radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.xs,
  },
  guestLabel: { ...type.label, flex: 1, color: color.brand },
  switcher: {
    flexDirection: 'row',
    gap: space.xxs,
    padding: 3,
    borderRadius: radius.sm + 3,
    backgroundColor: color.surfaceMuted,
  },
  switchOption: {
    flex: 1,
    minHeight: 44,
    padding: space.xs,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm,
  },
  switchSelected: {
    backgroundColor: color.surface,
    shadowColor: '#0C2A1C',
    shadowOpacity: 0.06,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  switchLabel: {
    ...type.label,
    fontSize: 14,
    color: color.textMuted,
    textAlign: 'center',
  },
  switchActive: { color: color.success },
  fieldGroup: { gap: space.xs - 2 },
  fieldLabel: { ...type.footnote, fontWeight: '700', color: color.text },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.sm + 2,
    minHeight: 52,
    backgroundColor: color.surface,
    borderWidth: 1.5,
    borderColor: color.border,
  },
  fieldFocused: { borderColor: color.green },
  input: {
    flex: 1,
    minHeight: 49,
    paddingHorizontal: space.sm,
    paddingVertical: space.xs,
    color: color.text,
    fontSize: 16,
  },
  fieldAction: {
    width: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hint: { ...type.footnote, color: color.textMuted },
  codeBox: {
    padding: space.md,
    gap: space.xxs,
    backgroundColor: color.accentSurface,
    borderRadius: radius.md,
  },
  testCode: {
    ...type.figure,
    color: color.text,
    letterSpacing: 4,
  },
  error: { ...type.callout, fontWeight: '600', color: color.danger },
  inlineActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: space.xs,
  },
  textAction: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: space.xxs,
  },
  textActionLabel: {
    ...type.label,
    fontSize: 14,
    color: color.success,
    textAlign: 'center',
  },
  disabled: { opacity: 0.45 },
});
