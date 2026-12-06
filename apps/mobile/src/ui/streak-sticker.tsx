import type { Ref } from 'react';
import { StyleSheet, Text, View, type ViewInstance } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { appName, appTagline } from '../brand';
import { streakBadgeDays } from '../data/streak';
import { DecorativeIcon } from './decorative-icon';
import { homePalette } from './home-palette';
import { StreakFlame } from './streak-flame';

export const stickerSize = 320;

/**
 * Square streak card made to be captured as an image and shared to chats
 * and stories. Fixed size, so it looks the same on every phone.
 */
export function StreakSticker({
  ref,
  streak,
  badges,
  examName,
}: {
  ref?: Ref<ViewInstance>;
  streak: number;
  badges: readonly number[];
  examName?: string;
}) {
  const earned = new Set(badges);
  return (
    // The rounded frame is for the on-screen preview; the captured view
    // inside is square so the shared JPEG has no corners to fill.
    <View style={styles.frame}>
      <View ref={ref} collapsable={false} style={styles.sticker}>
        <Svg style={StyleSheet.absoluteFill} viewBox="0 0 100 100">
          <Defs>
            <RadialGradient id="glow" cx="50%" cy="38%" r="75%">
              <Stop offset="0" stopColor="#2FA04A" />
              <Stop offset="1" stopColor="#0C5122" />
            </RadialGradient>
          </Defs>
          <Rect width="100" height="100" fill="url(#glow)" />
        </Svg>

        <View style={styles.brand}>
          <DecorativeIcon name="school" size={22} color={homePalette.gold} />
          <View>
            <Text style={styles.appName}>{appName.toUpperCase()}</Text>
            <Text style={styles.tagline}>{appTagline}</Text>
          </View>
        </View>

        <View style={styles.centre}>
          <View style={styles.flameRing}>
            <StreakFlame size={64} />
          </View>
          <Text style={styles.count}>{streak}</Text>
          <Text style={styles.label}>day study streak</Text>
          {examName && (
            <Text style={styles.exam}>Preparing for {examName}</Text>
          )}
        </View>

        <View style={styles.badges}>
          {streakBadgeDays.map((days) => (
            <View
              key={days}
              style={[styles.badge, earned.has(days) && styles.badgeEarned]}
            >
              <Text
                style={[
                  styles.badgeText,
                  earned.has(days) && styles.badgeTextOn,
                ]}
              >
                {days}
              </Text>
            </View>
          ))}
        </View>
        <Text style={styles.footer}>Join me on {appName}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { borderRadius: 28, overflow: 'hidden' },
  sticker: {
    width: stickerSize,
    height: stickerSize,
    padding: 20,
    justifyContent: 'space-between',
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  appName: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  tagline: { color: '#DCEDE1', fontSize: 10.5, fontWeight: '500' },
  centre: { alignItems: 'center' },
  flameRing: {
    width: 84,
    height: 84,
    borderRadius: 42,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 241, 209, 0.16)',
    borderWidth: 2,
    borderColor: 'rgba(245, 198, 93, 0.7)',
  },
  count: {
    color: '#FFFFFF',
    fontSize: 54,
    lineHeight: 60,
    fontWeight: '800',
    letterSpacing: -1.5,
    marginTop: 4,
  },
  label: { color: homePalette.gold, fontSize: 16, fontWeight: '700' },
  exam: { color: '#DCEDE1', fontSize: 12, fontWeight: '500', marginTop: 4 },
  badges: { flexDirection: 'row', justifyContent: 'center', gap: 8 },
  badge: {
    minWidth: 44,
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.35)',
    alignItems: 'center',
  },
  badgeEarned: {
    backgroundColor: homePalette.gold,
    borderColor: homePalette.gold,
  },
  badgeText: {
    color: 'rgba(255, 255, 255, 0.7)',
    fontSize: 11,
    fontWeight: '700',
  },
  badgeTextOn: { color: '#3B2A05' },
  footer: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
});
