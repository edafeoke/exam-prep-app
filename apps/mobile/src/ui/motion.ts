import * as Haptics from 'expo-haptics';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform } from 'react-native';

/** Motion durations in milliseconds. */
export const duration = { quick: 140, base: 220, slow: 320 } as const;

/** Spring used for touch feedback: fast, slightly damped, no overshoot drama. */
export const pressSpring = {
  speed: 40,
  bounciness: 0,
  useNativeDriver: true,
} as const;

/**
 * Whether the device asks for reduced motion. Starts as `true` so nothing
 * animates before the platform answers.
 */
export function useReducedMotion() {
  const [reduced, setReduced] = useState(true);
  useEffect(() => {
    let waiting = true;
    const subscription = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      (enabled) => {
        waiting = false;
        setReduced(enabled);
      },
    );
    void AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (waiting) setReduced(enabled);
      })
      .catch(() => {});
    return () => {
      waiting = false;
      subscription.remove();
    };
  }, []);
  return reduced;
}

/**
 * Haptic cues. Every call is fire-and-forget; devices without a haptic engine
 * (and Android devices with touch feedback off) simply do nothing.
 */
export const haptic = {
  /** Choosing an option, switching a tab. */
  selection() {
    void Haptics.selectionAsync().catch(() => {});
  },
  /** Pressing a primary action. */
  tap() {
    if (Platform.OS === 'ios')
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
        () => {},
      );
  },
  success() {
    void Haptics.notificationAsync(
      Haptics.NotificationFeedbackType.Success,
    ).catch(() => {});
  },
  warning() {
    void Haptics.notificationAsync(
      Haptics.NotificationFeedbackType.Warning,
    ).catch(() => {});
  },
  error() {
    void Haptics.notificationAsync(
      Haptics.NotificationFeedbackType.Error,
    ).catch(() => {});
  },
};

/**
 * Fade-and-rise entrance for content that appears because of something the
 * student did (feedback, results, errors). Static when motion is reduced.
 */
export function useEntrance(active = true, distance = 10) {
  const reduced = useReducedMotion();
  const [progress] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!active) {
      progress.setValue(0);
      return;
    }
    if (reduced) {
      progress.setValue(1);
      return;
    }
    progress.setValue(0);
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: duration.base,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [active, progress, reduced]);
  return {
    opacity: progress,
    transform: [
      {
        translateY: progress.interpolate({
          inputRange: [0, 1],
          outputRange: [distance, 0],
        }),
      },
    ],
  };
}
