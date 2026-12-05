import type { ReactNode } from 'react';
import { ScrollView, StatusBar, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from './button';
import { DecorativeIcon } from './decorative-icon';
import { color, column, radius, space, type } from './theme';

/**
 * Minimal page used before the router is ready (database or workspace
 * failures). It renders outside navigation, so it cannot use `FeaturePage`,
 * but it shares its look so a failure still feels like the same app.
 */
export function Page({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" />
      <ScrollView
        contentContainerStyle={styles.page}
        keyboardShouldPersistTaps="handled"
      >
        <View style={[column, styles.inner]}>
          <View style={styles.mark}>
            <DecorativeIcon
              name="school-outline"
              size={30}
              color={color.accent}
            />
          </View>
          <Text accessibilityRole="header" style={styles.title}>
            {title}
          </Text>
          <View style={styles.content}>{children}</View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

export function PageText({ children }: { children: ReactNode }) {
  return (
    <Text accessibilityRole="alert" style={styles.copy}>
      {children}
    </Text>
  );
}

export function Action({
  label,
  onPress,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return <Button label={label} onPress={onPress} disabled={disabled} />;
}

export const inputStyle = {
  borderWidth: 1,
  borderColor: color.borderStrong,
  backgroundColor: color.surface,
  color: color.text,
  borderRadius: radius.sm,
  padding: 14,
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: color.brand },
  page: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: space.xl,
  },
  inner: { gap: space.md },
  mark: {
    width: 64,
    height: 64,
    borderRadius: radius.md + 4,
    borderWidth: 1,
    borderColor: color.borderOnBrand,
    backgroundColor: color.brandRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { ...type.title, color: color.textOnBrand },
  content: { gap: space.md },
  copy: { ...type.body, color: color.textOnBrandMuted },
});
