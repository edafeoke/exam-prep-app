import { useCanGoBack, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import {
  useEffect,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { reconcileAccountExam } from '../src/data/account-exam';
import type { SignInMode } from '../src/data/web-auth';
import { signInWithWebsite } from '../src/state/auth';
import {
  hydrate,
  useAppDispatch,
  useAppSelector,
  writeSession,
} from '../src/state/session';
import { DecorativeIcon } from '../src/ui/decorative-icon';
import { PressableScale } from '../src/ui/pressable-scale';
import { color, radius, space, type } from '../src/ui/theme';
import { appName } from '../src/brand';

type Icon = ComponentProps<typeof DecorativeIcon>['name'];

/**
 * Accounts live on the Exam Noble website. Both buttons open it in the
 * phone's secure sign-in browser and come straight back here signed in; the
 * app never handles the password.
 */
export default function Auth() {
  const router = useRouter();
  const hasPreviousScreen = useCanGoBack();
  const database = useSQLiteContext();
  const dispatch = useAppDispatch();
  const existingExam = useAppSelector((state) => state.student.exam);
  const { busy, failure, run } = useAuthAction();

  function start(mode: SignInMode) {
    void run(async (stillHere) => {
      const session = await signInWithWebsite(mode);
      if (!session || !stillHere()) return;
      const exam = await reconcileAccountExam(
        database,
        session.user.id,
        session.accessToken,
        { carryGuestExam: true },
      );
      if (!stillHere()) return;
      await writeSession(session);
      dispatch(hydrate({ session, exam }));
      router.replace(exam ? '/home' : '/exam-selection');
    });
  }

  return (
    <AuthLayout
      title="Get started"
      subtitle="Sign in or create an account to save your progress on this phone."
      onBack={hasPreviousScreen ? () => router.back() : undefined}
    >
      <View style={styles.methodList}>
        <MethodButton
          icon="log-in-outline"
          label={busy ? 'Opening…' : 'Sign in'}
          disabled={busy}
          onPress={() => start('sign-in')}
        />
        <MethodButton
          icon="person-add-outline"
          label="Create an account"
          disabled={busy}
          onPress={() => start('register')}
        />
      </View>
      <FormError failure={failure} />
      <Text style={styles.note}>
        You’ll finish on the {appName} website, then come straight back here.
        Your account can be linked to one phone at a time.
      </Text>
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
        <DecorativeIcon name="chevron-forward" size={18} color={color.green} />
      </PressableScale>
    </AuthLayout>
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
                <Text style={styles.brandText}>{appName}</Text>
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
  disabled = false,
}: {
  label: string;
  icon: Icon;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      pressedScale={0.98}
      style={[styles.method, disabled && styles.disabled]}
    >
      <View style={styles.methodIcon}>
        <DecorativeIcon name={icon} color={color.green} size={21} />
      </View>
      <Text style={[styles.methodLabel, styles.flex]}>{label}</Text>
      <DecorativeIcon name="chevron-forward" color={color.green} size={19} />
    </PressableScale>
  );
}

function FormError({ failure }: { failure: string | null }) {
  return failure ? (
    <Text accessibilityRole="alert" style={styles.error}>
      {failure}
    </Text>
  ) : null;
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
  note: { ...type.footnote, color: color.textMuted, textAlign: 'center' },
  error: { ...type.callout, fontWeight: '600', color: color.danger },
  disabled: { opacity: 0.45 },
});
