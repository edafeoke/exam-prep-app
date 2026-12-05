import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { DecorativeIcon } from './decorative-icon';
import { useReducedMotion } from './motion';

/**
 * Streak flame that flickers: the outer flame sways and stretches while a
 * warmer core breathes inside it. Still when motion is reduced.
 */
export function StreakFlame({ size = 30 }: { size?: number }) {
  const reduced = useReducedMotion();
  const [flicker] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (reduced) {
      flicker.setValue(0);
      return;
    }
    const step = (toValue: number, duration: number) =>
      Animated.timing(flicker, {
        toValue,
        duration,
        easing: Easing.inOut(Easing.sin),
        useNativeDriver: true,
      });
    // Uneven steps so the flicker never looks like a metronome.
    const loop = Animated.loop(
      Animated.sequence([
        step(1, 420),
        step(-0.6, 360),
        step(0.7, 300),
        step(-1, 440),
        step(0, 380),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [flicker, reduced]);

  const outer = {
    transform: [
      {
        rotate: flicker.interpolate({
          inputRange: [-1, 1],
          outputRange: ['-5deg', '5deg'],
        }),
      },
      {
        scaleY: flicker.interpolate({
          inputRange: [-1, 0, 1],
          outputRange: [0.94, 1, 1.08],
        }),
      },
      {
        scaleX: flicker.interpolate({
          inputRange: [-1, 0, 1],
          outputRange: [1.04, 1, 0.95],
        }),
      },
    ],
  };
  const core = {
    opacity: flicker.interpolate({
      inputRange: [-1, 1],
      outputRange: [0.75, 1],
    }),
    transform: [
      {
        scale: flicker.interpolate({
          inputRange: [-1, 1],
          outputRange: [0.86, 1.08],
        }),
      },
    ],
  };

  return (
    <View style={{ width: size, height: size }}>
      <Animated.View style={[styles.layer, styles.base, outer]}>
        <DecorativeIcon name="flame" size={size} color="#F0662A" />
      </Animated.View>
      <Animated.View style={[styles.layer, styles.base, core]}>
        <DecorativeIcon name="flame" size={size * 0.5} color="#FFC233" />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  layer: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  // Sway from the bottom of the flame, like a real flame on its wick.
  base: { transformOrigin: 'bottom' },
});
