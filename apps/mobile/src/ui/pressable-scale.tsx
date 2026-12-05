import { forwardRef, useState, type ElementRef } from 'react';
import {
  Animated,
  Pressable,
  type PressableProps,
  type PressableStateCallbackType,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { haptic, pressSpring, useReducedMotion } from './motion';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type Feedback = 'selection' | 'tap' | 'none';

export type PressableScaleProps = Omit<PressableProps, 'style'> & {
  style?:
    | StyleProp<ViewStyle>
    | ((state: PressableStateCallbackType) => StyleProp<ViewStyle>);
  /** How far the control shrinks while pressed. */
  pressedScale?: number;
  /** Haptic cue on press. Defaults to none. */
  feedback?: Feedback;
};

/**
 * Pressable with a spring press-scale and optional haptics. With Reduce
 * Motion on it dims instead of scaling. Accepts the same style callback as
 * `Pressable`, so existing `({ pressed }) => [...]` styles keep working.
 */
export const PressableScale = forwardRef<
  ElementRef<typeof Pressable>,
  PressableScaleProps
>(function PressableScale(
  {
    style,
    pressedScale = 0.97,
    feedback = 'none',
    onPressIn,
    onPressOut,
    onPress,
    disabled,
    ...props
  },
  ref,
) {
  const reduced = useReducedMotion();
  const [scale] = useState(() => new Animated.Value(1));
  const [pressed, setPressed] = useState(false);

  const resolved = typeof style === 'function' ? style({ pressed }) : style;

  return (
    <AnimatedPressable
      ref={ref}
      disabled={disabled}
      onPressIn={(event) => {
        setPressed(true);
        if (!reduced)
          Animated.spring(scale, {
            ...pressSpring,
            toValue: pressedScale,
          }).start();
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        setPressed(false);
        if (!reduced)
          Animated.spring(scale, { ...pressSpring, toValue: 1 }).start();
        onPressOut?.(event);
      }}
      onPress={(event) => {
        if (feedback === 'selection') haptic.selection();
        else if (feedback === 'tap') haptic.tap();
        onPress?.(event);
      }}
      style={[
        resolved,
        reduced ? pressed && { opacity: 0.7 } : { transform: [{ scale }] },
      ]}
      {...props}
    />
  );
});
