import type { ComponentProps } from 'react';
import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, type ColorValue } from 'react-native';
import { DecorativeIcon } from './decorative-icon';
import { duration, useReducedMotion } from './motion';
import { color } from './theme';

type IconName = ComponentProps<typeof DecorativeIcon>['name'];

/**
 * Tab bar icon whose indicator grows in and whose glyph lifts with a soft
 * spring when its tab becomes active. Static when motion is reduced.
 */
export function TabIcon({
  focused,
  icon,
  activeIcon,
  size,
  tint,
}: {
  focused: boolean;
  icon: IconName;
  activeIcon: IconName;
  size: number;
  tint: ColorValue;
}) {
  const reduced = useReducedMotion();
  const [progress] = useState(() => new Animated.Value(focused ? 1 : 0));

  useEffect(() => {
    const target = focused ? 1 : 0;
    if (reduced) {
      progress.setValue(target);
      return;
    }
    const animation = focused
      ? Animated.spring(progress, {
          toValue: 1,
          speed: 16,
          bounciness: 9,
          useNativeDriver: true,
        })
      : Animated.timing(progress, {
          toValue: 0,
          duration: duration.quick,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        });
    animation.start();
    return () => animation.stop();
  }, [focused, progress, reduced]);

  return (
    <Animated.View style={styles.icon}>
      <Animated.View
        style={[
          styles.indicator,
          {
            opacity: progress.interpolate({
              inputRange: [0, 0.4, 1],
              outputRange: [0, 1, 1],
              extrapolate: 'clamp',
            }),
            transform: [
              {
                scaleX: progress.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.2, 1],
                }),
              },
            ],
          },
        ]}
      />
      <Animated.View
        style={{
          transform: [
            {
              translateY: progress.interpolate({
                inputRange: [0, 1],
                outputRange: [0, -1.5],
              }),
            },
            {
              scale: progress.interpolate({
                inputRange: [0, 1],
                outputRange: [1, 1.1],
              }),
            },
          ],
        }}
      >
        <DecorativeIcon
          name={focused ? activeIcon : icon}
          size={size}
          color={tint}
        />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  icon: { alignItems: 'center' },
  indicator: {
    position: 'absolute',
    top: -6,
    width: 20,
    height: 3,
    borderRadius: 2,
    backgroundColor: color.green,
  },
});
