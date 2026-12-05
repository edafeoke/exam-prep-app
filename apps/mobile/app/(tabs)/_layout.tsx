import { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import { Platform, useWindowDimensions, type ColorValue } from 'react-native';
import { homePalette as color } from '../../src/ui/home-palette';
import { DecorativeIcon } from '../../src/ui/decorative-icon';

function tabOptions(
  title: string,
  icon: ComponentProps<typeof DecorativeIcon>['name'],
) {
  return {
    title,
    tabBarAccessibilityLabel: Platform.OS === 'android' ? title : undefined,
    tabBarIcon: ({ color, size }: { color: ColorValue; size: number }) => (
      <DecorativeIcon name={icon} size={size} color={color} />
    ),
  };
}

export default function LearningTabs() {
  const { width, fontScale } = useWindowDimensions();
  const compactLabels =
    Platform.OS === 'android' && (width < 360 || fontScale >= 1.25);
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: color.green,
        tabBarInactiveTintColor: color.muted,
        tabBarStyle: {
          backgroundColor: color.paper,
          borderTopColor: color.line,
        },
        tabBarAllowFontScaling: compactLabels ? false : undefined,
        tabBarLabelStyle: {
          fontSize: compactLabels ? 13 : 11,
          fontWeight: '600',
        },
        headerTintColor: color.green,
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          ...tabOptions('Home', 'home-outline'),
          headerShown: false,
        }}
      />
      <Tabs.Screen
        name="practice"
        options={tabOptions('Practice', 'book-outline')}
      />
      <Tabs.Screen
        name="mock-exams"
        options={{
          ...tabOptions('Mock Exams', 'clipboard-outline'),
          tabBarLabel: compactLabels ? 'Mocks' : undefined,
        }}
      />
      <Tabs.Screen
        name="challenges"
        options={{
          ...tabOptions('Challenges', 'trophy-outline'),
          tabBarLabel: compactLabels ? 'Compete' : undefined,
          headerShown: false,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          ...tabOptions('Profile', 'person-circle-outline'),
          headerShown: false,
        }}
      />
    </Tabs>
  );
}
