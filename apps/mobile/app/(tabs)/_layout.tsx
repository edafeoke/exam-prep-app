import { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import {
  Platform,
  StyleSheet,
  useWindowDimensions,
  View,
  type ColorValue,
} from 'react-native';
import { DecorativeIcon } from '../../src/ui/decorative-icon';
import { haptic } from '../../src/ui/motion';
import { color, type } from '../../src/ui/theme';

type IconName = ComponentProps<typeof DecorativeIcon>['name'];

function tabOptions(title: string, icon: IconName, activeIcon: IconName) {
  return {
    title,
    tabBarAccessibilityLabel: Platform.OS === 'android' ? title : undefined,
    tabBarIcon: ({
      color: tint,
      size,
      focused,
    }: {
      color: ColorValue;
      size: number;
      focused: boolean;
    }) => (
      <View style={styles.icon}>
        <View style={[styles.indicator, focused && styles.indicatorOn]} />
        <DecorativeIcon
          name={focused ? activeIcon : icon}
          size={size - 1}
          color={tint}
        />
      </View>
    ),
  };
}

export default function LearningTabs() {
  const { width, fontScale } = useWindowDimensions();
  const compactLabels =
    Platform.OS === 'android' && (width < 360 || fontScale >= 1.25);
  return (
    <Tabs
      screenListeners={{ tabPress: () => haptic.selection() }}
      screenOptions={{
        tabBarActiveTintColor: color.green,
        tabBarInactiveTintColor: color.textMuted,
        tabBarStyle: {
          backgroundColor: color.surface,
          borderTopColor: color.borderStrong,
          borderTopWidth: StyleSheet.hairlineWidth,
        },
        tabBarAllowFontScaling: compactLabels ? false : undefined,
        tabBarLabelStyle: {
          ...type.caption,
          fontSize: compactLabels ? 13 : 11,
        },
        headerTintColor: color.green,
        headerTitleStyle: { ...type.subheadline, color: color.text },
        headerStyle: { backgroundColor: color.background },
        headerShadowVisible: false,
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          ...tabOptions('Home', 'home-outline', 'home'),
          headerShown: false,
        }}
      />
      <Tabs.Screen
        name="practice"
        options={tabOptions('Practice', 'book-outline', 'book')}
      />
      <Tabs.Screen
        name="mock-exams"
        options={{
          ...tabOptions('Mock Exams', 'clipboard-outline', 'clipboard'),
          tabBarLabel: compactLabels ? 'Mocks' : undefined,
        }}
      />
      <Tabs.Screen
        name="challenges"
        options={{
          ...tabOptions('Challenges', 'trophy-outline', 'trophy'),
          tabBarLabel: compactLabels ? 'Compete' : undefined,
          headerShown: false,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          ...tabOptions('Profile', 'person-circle-outline', 'person-circle'),
          headerShown: false,
        }}
      />
    </Tabs>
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
    backgroundColor: 'transparent',
  },
  indicatorOn: { backgroundColor: color.green },
});
