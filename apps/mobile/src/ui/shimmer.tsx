import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useReducedMotion } from './motion';

/**
 * A soft band of light that sweeps across its parent now and then, like a
 * glint on a polished card. Put it inside a view with `overflow: 'hidden'`.
 * Hidden when motion is reduced.
 */
export function Shimmer({
  delay = 0,
  every = 3800,
  duration = 1100,
  intensity = 0.32,
}: {
  /** Wait before the first sweep, so cards don't glint in step. */
  delay?: number;
  /** Time between the start of one sweep and the next. */
  every?: number;
  duration?: number;
  /** Peak opacity of the band, 0–1. */
  intensity?: number;
}) {
  const reduced = useReducedMotion();
  const [width, setWidth] = useState(0);
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (reduced || !width) return;
    progress.setValue(0);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(progress, {
          toValue: 1,
          duration,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.delay(Math.max(0, every - duration)),
        Animated.timing(progress, {
          toValue: 0,
          duration: 0,
          useNativeDriver: true,
        }),
      ]),
    );
    const start = setTimeout(() => loop.start(), delay);
    return () => {
      clearTimeout(start);
      loop.stop();
    };
  }, [delay, duration, every, progress, reduced, width]);

  const band = Math.max(80, width * 0.45);

  return (
    <View
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
      onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
    >
      {!reduced && width > 0 && (
        <Animated.View
          style={[
            styles.band,
            {
              width: band,
              transform: [
                {
                  translateX: progress.interpolate({
                    inputRange: [0, 1],
                    outputRange: [-band * 1.5, width + band * 0.5],
                  }),
                },
                { skewX: '-20deg' },
              ],
            },
          ]}
        >
          <Svg width="100%" height="100%">
            <Defs>
              <LinearGradient id="band" x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0" />
                <Stop
                  offset="0.5"
                  stopColor="#FFFFFF"
                  stopOpacity={intensity}
                />
                <Stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height="100%" fill="url(#band)" />
          </Svg>
        </Animated.View>
      )}
    </View>
  );
}

/**
 * Loops a 0→1→0 pulse after an offset. Shared by twinkles and flares.
 */
export function usePulse(period: number, offset = 0, enabled = true) {
  const reduced = useReducedMotion();
  const [pulse] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduced || !enabled) {
      pulse.setValue(0);
      return;
    }
    const half = period / 2;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: half,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0,
          duration: half,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );
    const start = setTimeout(() => loop.start(), offset);
    return () => {
      clearTimeout(start);
      loop.stop();
    };
  }, [enabled, offset, period, pulse, reduced]);
  return { pulse, reduced };
}

const styles = StyleSheet.create({
  band: { position: 'absolute', top: -20, bottom: -20 },
});
