import { Ionicons } from '@react-native-vector-icons/ionicons';
import type { ComponentProps } from 'react';

type IconProps = Omit<
  ComponentProps<typeof Ionicons>,
  'accessible' | 'importantForAccessibility'
>;

export function DecorativeIcon(props: IconProps) {
  return (
    <Ionicons {...props} accessible={false} importantForAccessibility="no" />
  );
}
