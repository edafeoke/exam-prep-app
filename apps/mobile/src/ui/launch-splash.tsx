import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Platform,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { color } from './theme';
import { DecorativeIcon } from './decorative-icon';
import { appName } from '../brand';

export function LaunchSplash({ onFinished }: { onFinished: () => void }) {
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    let active = true;
    const enter = Animated.timing(progress, {
      toValue: 1,
      duration: 780,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });

    void AccessibilityInfo.isReduceMotionEnabled()
      .then((reduceMotion) => {
        if (!active) return;
        if (reduceMotion) {
          progress.setValue(1);
          onFinished();
          return;
        }
        enter.start(({ finished }) => {
          if (active && finished) onFinished();
        });
      })
      .catch(() => {
        if (active) onFinished();
      });

    return () => {
      active = false;
      enter.stop();
    };
  }, [onFinished, progress]);

  return (
    <View
      style={styles.screen}
      onLayout={() => void SplashScreen.hideAsync().catch(() => {})}
    >
      <StatusBar barStyle="light-content" />
      <Animated.View
        pointerEvents="none"
        accessible={false}
        style={[
          styles.orbit,
          {
            opacity: progress.interpolate({
              inputRange: [0, 1],
              outputRange: [0.22, 1],
            }),
            transform: [
              {
                scale: progress.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.86, 1],
                }),
              },
            ],
          },
        ]}
      />
      <Animated.View
        style={[
          styles.brand,
          {
            opacity: progress.interpolate({
              inputRange: [0, 0.7, 1],
              outputRange: [0.46, 1, 1],
            }),
            transform: [
              {
                translateY: progress.interpolate({
                  inputRange: [0, 1],
                  outputRange: [18, 0],
                }),
              },
            ],
          },
        ]}
      >
        <View style={styles.mark}>
          <DecorativeIcon name="school-outline" color={color.gold} size={42} />
        </View>
        <Text accessibilityRole="header" style={styles.title}>
          {appName}
        </Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: color.forest,
    padding: 24,
  },
  orbit: {
    width: 390,
    height: 390,
    borderWidth: 1,
    borderColor: '#E5C06542',
    backgroundColor: '#22644733',
    borderRadius: 195,
    position: 'absolute',
  },
  brand: { gap: 18, alignItems: 'center' },
  mark: {
    width: 82,
    height: 82,
    borderRadius: 26,
    borderWidth: 1,
    borderColor: '#E5C06580',
    backgroundColor: color.green,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    color: color.paper,
    textAlign: 'center',
    fontFamily: Platform.select({ ios: 'Georgia', android: 'serif' }),
    fontSize: 47,
    letterSpacing: -1.3,
  },
});
