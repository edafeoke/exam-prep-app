import type { ComponentProps } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { DecorativeIcon } from './decorative-icon';
import { PressableScale } from './pressable-scale';
import { color, radius, space, touchTarget, type } from './theme';

export type ButtonVariant = 'primary' | 'secondary' | 'quiet' | 'danger';
type IconName = ComponentProps<typeof DecorativeIcon>['name'];

/**
 * The one button. `primary` is the screen's main action, `secondary` a
 * supporting action, `quiet` an inline text action, and `danger` a destructive action.
 */
export function Button({
  label,
  accessibilityLabel = label,
  onPress,
  disabled = false,
  busy = false,
  variant = 'primary',
  icon,
}: {
  label: string;
  accessibilityLabel?: string;
  onPress: () => void;
  disabled?: boolean;
  busy?: boolean;
  variant?: ButtonVariant;
  icon?: IconName;
}) {
  const locked = disabled || busy;
  const foreground =
    variant === 'danger'
      ? color.textOnDanger
      : variant === 'primary'
        ? color.textOnBrand
        : color.brand;
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: locked, busy }}
      disabled={locked}
      feedback={variant === 'primary' ? 'tap' : 'none'}
      onPress={onPress}
      style={[
        styles.base,
        styles[variant],
        disabled && !busy && styles.disabled,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={foreground} />
      ) : (
        <View style={styles.content}>
          {icon && <DecorativeIcon name={icon} size={18} color={foreground} />}
          <Text
            style={[
              styles.label,
              { color: foreground },
              variant === 'quiet' && styles.quietLabel,
            ]}
          >
            {label}
          </Text>
        </View>
      )}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: touchTarget + 4,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primary: { backgroundColor: color.brand },
  danger: { backgroundColor: color.danger },
  secondary: {
    backgroundColor: color.surface,
    borderWidth: StyleSheet.hairlineWidth * 2,
    borderColor: color.borderStrong,
  },
  quiet: {
    minHeight: touchTarget,
    paddingHorizontal: space.xs,
    alignSelf: 'center',
  },
  disabled: { opacity: 0.45 },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xs,
  },
  label: { ...type.label, fontSize: 16, textAlign: 'center' },
  quietLabel: { fontSize: 15 },
});
