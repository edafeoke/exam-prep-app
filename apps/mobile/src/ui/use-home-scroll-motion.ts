import { useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, Animated } from 'react-native';

export function useHomeScrollMotion(collapseDistance: number) {
  const [scrollY] = useState(() => new Animated.Value(0));
  const [reduceMotion, setReduceMotion] = useState(true);

  useEffect(() => {
    let awaitingPreference = true;
    const subscription = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      (enabled) => {
        awaitingPreference = false;
        setReduceMotion(enabled);
      },
    );
    void AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (awaitingPreference) setReduceMotion(enabled);
      })
      .catch(() => {
        // Keep the static treatment if the platform cannot report its preference.
      });

    return () => {
      awaitingPreference = false;
      subscription.remove();
    };
  }, []);

  const onScroll = useMemo(
    () =>
      Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], {
        useNativeDriver: true,
      }),
    [scrollY],
  );

  const motion = useMemo(() => {
    const progress = scrollY.interpolate({
      inputRange: [0, Math.max(collapseDistance, 1)],
      outputRange: [0, 1],
      extrapolate: 'clamp',
    });
    const tween = (start: number, end: number) =>
      progress.interpolate({ inputRange: [0, 1], outputRange: [start, end] });

    return {
      tint: { opacity: progress },
      sweep: {
        transform: [
          { translateX: tween(0, -48) },
          { translateY: tween(0, 48) },
        ],
      },
      title: {
        opacity: tween(1, 0),
        transform: [{ translateY: tween(0, 14) }],
      },
      avatar: {
        opacity: tween(1, 0),
        transform: [{ translateY: tween(0, 27) }, { scale: tween(1, 0.83) }],
      },
    };
  }, [collapseDistance, scrollY]);

  return {
    onScroll,
    motion: reduceMotion || collapseDistance === 0 ? undefined : motion,
  };
}
