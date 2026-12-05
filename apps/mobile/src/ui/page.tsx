import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export function Page({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.page}
        keyboardShouldPersistTaps="handled"
      >
        <Text accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
        <View style={styles.content}>{children}</View>
      </ScrollView>
    </SafeAreaView>
  );
}

export function PageText({ children }: { children: ReactNode }) {
  return <Text style={styles.copy}>{children}</Text>;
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
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.action,
        (pressed || disabled) && styles.actionMuted,
      ]}
    >
      <Text style={styles.actionText}>{label}</Text>
    </Pressable>
  );
}

export const inputStyle = {
  borderWidth: 1,
  borderColor: '#aebeb2',
  backgroundColor: '#ffffff',
  color: '#142922',
  borderRadius: 8,
  padding: 14,
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#f6f7f3' },
  page: { padding: 24, paddingTop: 32, gap: 18 },
  title: { color: '#142922', fontSize: 37, fontWeight: '700' },
  content: { gap: 14 },
  copy: { color: '#4c6056', fontSize: 16, lineHeight: 24 },
  action: {
    backgroundColor: '#245b47',
    borderRadius: 8,
    padding: 14,
    minHeight: 48,
  },
  actionMuted: { opacity: 0.65 },
  actionText: { color: '#ffffff', fontSize: 16, fontWeight: '600' },
});
