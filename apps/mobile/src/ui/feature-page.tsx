import { useFocusEffect } from 'expo-router';
import {
  useCallback,
  type ComponentProps,
  type ReactNode,
  type Ref,
} from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  StatusBar,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import {
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { homePalette as color } from './home-palette';
import { DecorativeIcon } from './decorative-icon';

export type FeatureIcon = ComponentProps<typeof DecorativeIcon>['name'];

export function FeaturePage({
  title,
  description,
  brand,
  icon,
  onBack,
  scrollRef,
  insetBottom = false,
  children,
}: {
  title: string;
  description?: string;
  brand?: string;
  icon: FeatureIcon;
  onBack?: () => void;
  scrollRef?: Ref<ScrollViewInstance>;
  insetBottom?: boolean;
  children: ReactNode;
}) {
  const { width, fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const roomy = width - insets.left - insets.right >= 355 && fontScale < 1.25;
  useFocusEffect(
    useCallback(() => {
      const entry = StatusBar.pushStackEntry({ barStyle: 'light-content' });
      return () => StatusBar.popStackEntry(entry);
    }, []),
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <ScrollView
        ref={scrollRef}
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
      >
        <View style={styles.hero}>
          <View style={styles.heroInner}>
            <View
              accessible={false}
              pointerEvents="none"
              style={styles.orbit}
            />
            {onBack && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Back"
                onPress={onBack}
                style={({ pressed }) => [
                  styles.back,
                  pressed && styles.pressed,
                ]}
              >
                <DecorativeIcon
                  name="chevron-back"
                  color={color.paper}
                  size={23}
                />
              </Pressable>
            )}
            <View style={[styles.heroContent, !roomy && styles.heroCompact]}>
              <View style={styles.heroCopy}>
                {brand && <Text style={styles.brand}>{brand}</Text>}
                <Text accessibilityRole="header" style={styles.title}>
                  {title}
                </Text>
                {description && (
                  <Text style={styles.subtitle}>{description}</Text>
                )}
              </View>
              {roomy && (
                <View accessible={false} style={styles.heroMark}>
                  <DecorativeIcon name={icon} size={34} color={color.gold} />
                </View>
              )}
            </View>
          </View>
        </View>
        <View
          style={[
            styles.content,
            insetBottom && { paddingBottom: 26 + insets.bottom },
          ]}
        >
          {children}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

export function FeatureCard({
  tone = 'paper',
  children,
}: {
  tone?: 'paper' | 'gold' | 'green';
  children: ReactNode;
}) {
  return (
    <View
      style={[
        styles.card,
        tone === 'gold' && styles.goldCard,
        tone === 'green' && styles.greenCard,
      ]}
    >
      {children}
    </View>
  );
}

export function FeatureIconBadge({
  name,
  tone = 'green',
}: {
  name: FeatureIcon;
  tone?: 'green' | 'gold';
}) {
  return (
    <View
      accessible={false}
      style={[styles.rowIcon, tone === 'gold' && styles.rowIconGold]}
    >
      <DecorativeIcon
        name={name}
        color={tone === 'gold' ? color.warmInk : color.forest}
        size={22}
      />
    </View>
  );
}

export function FeatureRow({
  title,
  description,
  icon,
  selected,
  disabled = false,
  onPress,
}: {
  title: string;
  description?: string;
  icon: FeatureIcon;
  selected?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const spoken = [title, description].filter(Boolean).join(', ');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={spoken}
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        selected && styles.selectedRow,
        (pressed || disabled) && styles.pressed,
      ]}
    >
      <FeatureIconBadge name={icon} tone={selected ? 'gold' : 'green'} />
      <View style={styles.rowCopy}>
        <Text style={styles.rowTitle}>{title}</Text>
        {description && <Text style={featureText.detail}>{description}</Text>}
      </View>
      <DecorativeIcon
        name={selected ? 'checkmark-circle' : 'chevron-forward'}
        size={20}
        color={color.green}
      />
    </Pressable>
  );
}

export const featureText = StyleSheet.create({
  heading: { color: color.ink, fontSize: 19, fontWeight: '800' },
  body: { color: color.muted, fontSize: 15, lineHeight: 22 },
  detail: { color: color.muted, fontSize: 13, lineHeight: 18 },
  error: {
    color: color.warmInk,
    fontSize: 14,
    lineHeight: 21,
    fontWeight: '700',
  },
});

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: color.forest },
  scroll: { flex: 1, backgroundColor: color.canvas },
  scrollContent: { flexGrow: 1 },
  hero: {
    backgroundColor: color.forest,
    overflow: 'hidden',
    borderBottomLeftRadius: 27,
    borderBottomRightRadius: 27,
  },
  heroInner: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    paddingHorizontal: 22,
    paddingTop: 14,
    paddingBottom: 25,
    gap: 13,
  },
  back: {
    width: 44,
    height: 44,
    borderRadius: 13,
    borderColor: '#538169',
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroContent: { flexDirection: 'row', alignItems: 'center', gap: 13 },
  heroCompact: { flexDirection: 'column', alignItems: 'stretch' },
  heroCopy: { flex: 1, gap: 6, minWidth: 0 },
  orbit: {
    position: 'absolute',
    width: 310,
    height: 310,
    right: -105,
    top: -115,
    borderRadius: 155,
    backgroundColor: '#FFFFFF09',
    borderColor: '#F5C65D45',
    borderWidth: 1,
  },
  heroMark: {
    width: 73,
    height: 73,
    borderRadius: 22,
    backgroundColor: color.green,
    borderColor: '#F5C65D50',
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brand: { color: color.gold, fontSize: 14, fontWeight: '800' },
  title: {
    color: color.paper,
    fontFamily: Platform.select({ ios: 'Georgia', android: 'serif' }),
    fontSize: 37,
    letterSpacing: -0.65,
  },
  subtitle: { color: color.paleGreen, fontSize: 15, lineHeight: 22 },
  content: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 27,
    gap: 12,
  },
  card: {
    gap: 10,
    padding: 15,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: color.line,
    backgroundColor: color.paper,
  },
  goldCard: { borderColor: '#EEDB9E', backgroundColor: color.paleGold },
  greenCard: { borderColor: '#C8DECD', backgroundColor: color.paleGreen },
  row: {
    minHeight: 62,
    gap: 11,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: color.line,
    backgroundColor: color.paper,
  },
  selectedRow: { backgroundColor: color.paleGreen, borderColor: '#93B89D' },
  rowIcon: {
    width: 41,
    height: 41,
    borderRadius: 12,
    backgroundColor: color.paleGreen,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowIconGold: { backgroundColor: '#FBE1A8' },
  rowCopy: { flex: 1, minWidth: 0, gap: 3 },
  rowTitle: { color: color.ink, fontWeight: '800', fontSize: 16 },
  pressed: { opacity: 0.65 },
});
