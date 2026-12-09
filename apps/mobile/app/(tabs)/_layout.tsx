import { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import {
  Platform,
  StyleSheet,
  useWindowDimensions,
  type ColorValue,
} from 'react-native';
import type { DecorativeIcon } from '../../src/ui/decorative-icon';
import { haptic, useReducedMotion } from '../../src/ui/motion';
import { TabIcon } from '../../src/ui/tab-icon';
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
      <TabIcon
        focused={focused}
        icon={icon}
        activeIcon={activeIcon}
        size={size - 1}
        tint={tint}
      />
    ),
  };
}

/**
 * Tabs that keep the native header (their title changes while studying) get
 * the same brand-green top as Home, Compete and Profile.
 */
const greenHeader = {
  headerStyle: { backgroundColor: color.brand },
  headerTitleStyle: { ...type.subheadline, color: color.textOnBrand },
  headerTintColor: color.textOnBrand,
} as const;

export default function LearningTabs() {
  const { width, fontScale } = useWindowDimensions();
  const reduced = useReducedMotion();
  // Six tabs share the bar, so narrow screens and large text get short labels.
  const compactLabels = width < 390 || fontScale >= 1.25;
  return (
    <Tabs
      screenListeners={{ tabPress: () => haptic.selection() }}
      screenOptions={{
        animation: reduced ? 'none' : 'fade',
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
          fontSize: compactLabels && Platform.OS === 'android' ? 12 : 10.5,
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
        options={{
          ...tabOptions('Practice', 'book-outline', 'book'),
          ...greenHeader,
        }}
      />
      <Tabs.Screen
        name="mock-exams"
        options={{
          ...tabOptions('Mock Exams', 'clipboard-outline', 'clipboard'),
          ...greenHeader,
          // Six tabs: the full name truncates even on wide phones.
          tabBarLabel: 'Mocks',
        }}
      />
      <Tabs.Screen
        name="compete"
        options={{
          ...tabOptions('Compete', 'trophy-outline', 'trophy'),
          headerShown: false,
        }}
      />
      <Tabs.Screen
        name="progress"
        options={{
          ...tabOptions('Progress', 'stats-chart-outline', 'stats-chart'),
          ...greenHeader,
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
