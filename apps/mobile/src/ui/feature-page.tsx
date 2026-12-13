import { useFocusEffect } from 'expo-router';
import {
  Children,
  createContext,
  Fragment,
  isValidElement,
  useCallback,
  useContext,
  type ComponentProps,
  type ReactNode,
  type Ref,
} from 'react';
import {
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
import { DecorativeIcon } from './decorative-icon';
import { PressableScale } from './pressable-scale';
import { color, column, radius, space, type } from './theme';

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
        keyboardShouldPersistTaps="handled"
      >
        {/* Fills the iOS overscroll area above the hero with the brand
            colour, so pulling down never reveals the light canvas. */}
        <View pointerEvents="none" style={styles.overscroll} />
        <View style={styles.hero}>
          <View style={[column, styles.heroInner]}>
            <View
              accessible={false}
              pointerEvents="none"
              style={styles.orbit}
            />
            {onBack && (
              <PressableScale
                accessibilityRole="button"
                accessibilityLabel="Back"
                onPress={onBack}
                pressedScale={0.92}
                hitSlop={8}
                style={styles.back}
              >
                <DecorativeIcon
                  name="chevron-back"
                  color={color.textOnBrand}
                  size={22}
                />
              </PressableScale>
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
                  <DecorativeIcon name={icon} size={28} color={color.accent} />
                </View>
              )}
            </View>
          </View>
        </View>
        <View
          style={[
            column,
            styles.content,
            insetBottom && { paddingBottom: space.xxl + insets.bottom },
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
        color={tone === 'gold' ? color.warning : color.brand}
        size={20}
      />
    </View>
  );
}

const GroupContext = createContext(false);

/**
 * Several `FeatureRow`s on one surface with hairline dividers, instead of a
 * stack of separately bordered boxes.
 */
export function FeatureGroup({
  title,
  children,
}: {
  title?: string;
  children: ReactNode;
}) {
  const rows = Children.toArray(children).filter(isValidElement);
  return (
    <View style={styles.group}>
      {title && (
        <Text accessibilityRole="header" style={styles.groupTitle}>
          {title}
        </Text>
      )}
      <View style={styles.groupSurface}>
        <GroupContext.Provider value>
          {rows.map((row, index) => (
            <Fragment key={row.key ?? index}>
              {index > 0 && <View style={styles.groupDivider} />}
              {row}
            </Fragment>
          ))}
        </GroupContext.Provider>
      </View>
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
  /** Leave out for a row that only shows information. */
  onPress?: () => void;
}) {
  const grouped = useContext(GroupContext);
  const spoken = [title, description].filter(Boolean).join(', ');
  if (!onPress) {
    return (
      <View
        accessible
        accessibilityLabel={spoken}
        style={[
          styles.row,
          grouped ? styles.groupedRow : styles.standaloneRow,
          selected && styles.selectedRow,
        ]}
      >
        <FeatureIconBadge name={icon} tone="green" />
        <View style={styles.rowCopy}>
          <Text style={styles.rowTitle}>{title}</Text>
          {description && <Text style={featureText.detail}>{description}</Text>}
        </View>
        <DecorativeIcon
          name={selected ? 'checkmark-circle' : 'lock-closed-outline'}
          size={selected ? 22 : 17}
          color={selected ? color.success : color.textMuted}
        />
      </View>
    );
  }
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={spoken}
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      pressedScale={grouped ? 0.985 : 0.98}
      feedback={selected === undefined ? 'none' : 'selection'}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        grouped ? styles.groupedRow : styles.standaloneRow,
        selected && styles.selectedRow,
        grouped && pressed && styles.groupedPressed,
        disabled && styles.disabled,
      ]}
    >
      <FeatureIconBadge name={icon} tone={selected ? 'gold' : 'green'} />
      <View style={styles.rowCopy}>
        <Text style={styles.rowTitle}>{title}</Text>
        {description && <Text style={featureText.detail}>{description}</Text>}
      </View>
      <DecorativeIcon
        name={selected ? 'checkmark-circle' : 'chevron-forward'}
        size={selected ? 22 : 18}
        color={selected ? color.success : color.textMuted}
      />
    </PressableScale>
  );
}

export const featureText = StyleSheet.create({
  heading: { ...type.subheadline, color: color.text },
  body: { ...type.callout, color: color.textMuted },
  detail: { ...type.footnote, color: color.textMuted },
  error: { ...type.callout, color: color.danger, fontWeight: '600' },
});

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: color.brand },
  scroll: { flex: 1, backgroundColor: color.background },
  scrollContent: { flexGrow: 1 },
  overscroll: {
    position: 'absolute',
    top: -1000,
    left: 0,
    right: 0,
    height: 1000,
    backgroundColor: color.brand,
  },
  hero: {
    backgroundColor: color.brand,
    overflow: 'hidden',
    borderBottomLeftRadius: radius.lg,
    borderBottomRightRadius: radius.lg,
  },
  heroInner: {
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
    paddingBottom: space.xl,
    gap: space.sm,
  },
  back: {
    width: 44,
    height: 44,
    marginLeft: -space.xs,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroContent: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm },
  heroCompact: { flexDirection: 'column', alignItems: 'stretch' },
  heroCopy: { flex: 1, gap: space.xs, minWidth: 0 },
  orbit: {
    position: 'absolute',
    width: 300,
    height: 300,
    right: -150,
    top: -200,
    borderRadius: 150,
    backgroundColor: '#FFFFFF08',
    borderColor: '#F5C65D3D',
    borderWidth: 1,
  },
  heroMark: {
    width: 56,
    height: 56,
    borderRadius: radius.md,
    backgroundColor: color.brandRaised,
    borderColor: color.borderOnBrand,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brand: { ...type.overline, color: color.accent },
  title: { ...type.title, color: color.textOnBrand },
  subtitle: { ...type.callout, color: color.textOnBrandMuted },
  content: {
    paddingHorizontal: space.lg,
    paddingTop: space.lg,
    paddingBottom: space.xxl,
    gap: space.sm,
  },
  card: {
    gap: space.sm,
    padding: space.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  goldCard: {
    borderColor: color.warningBorder,
    backgroundColor: color.warningSurface,
  },
  greenCard: { borderColor: '#C8DECD', backgroundColor: color.successSurface },
  group: { gap: space.xs, marginTop: space.xs },
  groupTitle: {
    ...type.overline,
    color: color.textMuted,
    paddingHorizontal: space.xxs,
  },
  groupSurface: {
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
    overflow: 'hidden',
  },
  groupDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: color.borderStrong,
    marginLeft: space.md + 40 + space.sm,
  },
  row: {
    minHeight: 64,
    gap: space.sm,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: space.sm,
    paddingHorizontal: space.md,
    backgroundColor: color.surface,
  },
  standaloneRow: {
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.border,
  },
  groupedRow: {},
  groupedPressed: { backgroundColor: color.surfaceMuted },
  selectedRow: {
    backgroundColor: color.successSurface,
    borderColor: '#93B89D',
  },
  disabled: { opacity: 0.5 },
  rowIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.sm,
    backgroundColor: color.successSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowIconGold: { backgroundColor: color.accentSurface },
  rowCopy: { flex: 1, minWidth: 0, gap: 2 },
  rowTitle: { ...type.label, fontSize: 16, color: color.text },
});
