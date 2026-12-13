import { Platform, type TextStyle, type ViewStyle } from 'react-native';
import { homePalette } from './home-palette';

/** Brand palette plus semantic roles. Use roles in new code. */
export const color = {
  ...homePalette,
  // Surfaces
  background: homePalette.canvas,
  surface: homePalette.paper,
  surfaceMuted: '#EEF2E8',
  brand: homePalette.forest,
  brandRaised: '#2E8A5E',
  // Text
  text: homePalette.ink,
  textMuted: homePalette.muted,
  textOnBrand: '#F9FAED',
  textOnBrandMuted: '#DCEDE1',
  // Lines
  border: homePalette.line,
  borderStrong: '#C4D3C6',
  borderOnBrand: '#56A07C',
  // Semantic
  success: homePalette.green,
  successSurface: homePalette.paleGreen,
  warning: homePalette.warmInk,
  warningSurface: homePalette.paleGold,
  warningBorder: '#EEDB9E',
  danger: '#A3361F',
  textOnDanger: '#FFFFFF',
  dangerSurface: '#FBE9E4',
  accent: homePalette.gold,
  accentSurface: '#FBE1A8',
  track: '#E3EBDF',
} as const;

const serif = Platform.select({ ios: 'Georgia', android: 'serif' });

/** Type scale. Serif is reserved for titles; numbers use `figure`. */
export const type = {
  display: {
    fontFamily: serif,
    fontSize: 40,
    lineHeight: 44,
    letterSpacing: -1,
  },
  title: {
    fontFamily: serif,
    fontSize: 32,
    lineHeight: 37,
    letterSpacing: -0.6,
  },
  // Numbers use the system font: iOS Georgia only has old-style figures,
  // which make a zero read as the letter o and ranks sit at uneven heights.
  figure: {
    fontSize: 30,
    lineHeight: 34,
    fontWeight: '700',
    letterSpacing: -0.6,
    fontVariant: ['tabular-nums'],
  },
  headline: {
    fontSize: 20,
    lineHeight: 25,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  subheadline: {
    fontSize: 17,
    lineHeight: 22,
    fontWeight: '700',
    letterSpacing: -0.15,
  },
  body: { fontSize: 16, lineHeight: 23, fontWeight: '400' },
  callout: { fontSize: 15, lineHeight: 21, fontWeight: '400' },
  label: { fontSize: 15, lineHeight: 20, fontWeight: '600' },
  footnote: { fontSize: 13, lineHeight: 18, fontWeight: '400' },
  caption: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  overline: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
} satisfies Record<string, TextStyle>;

/** 4-point spacing scale. */
export const space = {
  xxs: 4,
  xs: 8,
  sm: 12,
  md: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
} as const;

export const radius = {
  sm: 10,
  md: 16,
  lg: 24,
  pill: 999,
} as const;

/** Content column used by every screen so tablets and phones line up. */
export const column: ViewStyle = {
  width: '100%',
  maxWidth: 560,
  alignSelf: 'center',
};

/** The one raised surface per screen. */
export const elevation: ViewStyle = {
  shadowColor: '#0C2A1C',
  shadowOpacity: 0.08,
  shadowRadius: 16,
  shadowOffset: { width: 0, height: 6 },
  elevation: 3,
};

export const touchTarget = 48;
