import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, {
  Circle,
  ClipPath,
  Defs,
  Ellipse,
  G,
  LinearGradient,
  Path,
  Polygon,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import { useReducedMotion } from './motion';
import { usePulse } from './shimmer';

const AnimatedRect = Animated.createAnimatedComponent(Rect);
const cupPath = 'M37 28 H83 V46 C83 66 72 77 60 79 C48 77 37 66 37 46 Z';

/** Green radial wash behind the weekly challenge card. */
export function ChallengeBackdrop() {
  return (
    <Svg
      style={StyleSheet.absoluteFill}
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
    >
      <Defs>
        <RadialGradient id="wash" cx="30%" cy="45%" rx="80%" ry="95%">
          <Stop offset="0" stopColor="#2E8A5E" />
          <Stop offset="0.55" stopColor="#22794F" />
          <Stop offset="1" stopColor="#22794F" />
        </RadialGradient>
      </Defs>
      <Rect x="0" y="0" width="100" height="100" fill="url(#wash)" />
    </Svg>
  );
}

const confettiPieces = [
  { left: '4%', top: '12%', color: '#F5C65D', rotate: '-35deg' },
  { left: '14%', top: '72%', color: '#9FE3A4', rotate: '25deg' },
  { left: '33%', top: '8%', color: '#FFFFFF', rotate: '50deg' },
  { left: '92%', top: '14%', color: '#F5C65D', rotate: '30deg' },
  { left: '95%', top: '42%', color: '#FFFFFF', rotate: '-40deg' },
  { left: '88%', top: '66%', color: '#9FE3A4', rotate: '15deg' },
  { left: '30%', top: '90%', color: '#F5C65D', rotate: '-20deg' },
] as const;

/** Scattered confetti that twinkles at its own pace. Purely decorative. */
export function Confetti() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {confettiPieces.map((piece, index) => (
        <ConfettiPiece
          key={`${piece.left}-${piece.top}`}
          {...piece}
          offset={index * 370}
        />
      ))}
    </View>
  );
}

function ConfettiPiece({
  left,
  top,
  color,
  rotate,
  offset,
}: (typeof confettiPieces)[number] & { offset: number }) {
  const { pulse } = usePulse(1800 + (offset % 700), offset);
  return (
    <Animated.View
      style={[
        styles.confetti,
        {
          left,
          top,
          backgroundColor: color,
          opacity: pulse.interpolate({
            inputRange: [0, 1],
            outputRange: [0.95, 0.35],
          }),
          transform: [
            { rotate },
            {
              translateY: pulse.interpolate({
                inputRange: [0, 1],
                outputRange: [0, 3],
              }),
            },
            {
              scale: pulse.interpolate({
                inputRange: [0, 1],
                outputRange: [1, 0.8],
              }),
            },
          ],
        },
      ]}
    />
  );
}

const laurelLeaves = [100, 123, 146, 169, 192, 215];

function Laurel({ mirror }: { mirror?: boolean }) {
  const cx = 60;
  const cy = 64;
  const r = 44;
  return (
    <G>
      {laurelLeaves.map((degrees) => {
        const angle = ((mirror ? 180 - degrees : degrees) * Math.PI) / 180;
        const x = cx + r * Math.cos(angle);
        const y = cy + r * Math.sin(angle);
        const tilt = (mirror ? 180 - degrees : degrees) + (mirror ? -60 : 60);
        return (
          <Ellipse
            key={degrees}
            cx={x}
            cy={y}
            rx="8"
            ry="3.4"
            fill="url(#leaf)"
            transform={`rotate(${tilt} ${x} ${y})`}
          />
        );
      })}
    </G>
  );
}

/** Light streak that crosses the cup every few seconds. */
function useCupGlint() {
  const reduced = useReducedMotion();
  const [sweep] = useState(() => new Animated.Value(-40));
  useEffect(() => {
    if (reduced) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(1400),
        Animated.timing(sweep, {
          toValue: 100,
          duration: 900,
          easing: Easing.inOut(Easing.quad),
          // SVG props can't use the native driver; the cup is small.
          useNativeDriver: false,
        }),
        Animated.timing(sweep, {
          toValue: -40,
          duration: 0,
          useNativeDriver: false,
        }),
        Animated.delay(1600),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [reduced, sweep]);
  return { sweep, reduced };
}

/** Four-point star flare that flashes on a polished edge. */
function Flare({
  size,
  left,
  top,
  offset,
}: {
  size: number;
  left: number;
  top: number;
  offset: number;
}) {
  const { pulse, reduced } = usePulse(2600, offset);
  if (reduced) return null;
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.flare,
        {
          width: size,
          height: size,
          left: left - size / 2,
          top: top - size / 2,
          opacity: pulse.interpolate({
            inputRange: [0, 0.6, 1],
            outputRange: [0, 0.85, 1],
          }),
          transform: [
            {
              scale: pulse.interpolate({
                inputRange: [0, 1],
                outputRange: [0.2, 1],
              }),
            },
            {
              rotate: pulse.interpolate({
                inputRange: [0, 1],
                outputRange: ['0deg', '45deg'],
              }),
            },
          ],
        },
      ]}
    >
      <Svg width={size} height={size} viewBox="0 0 40 40">
        <Defs>
          <RadialGradient id="flareCore" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity="1" />
            <Stop offset="0.4" stopColor="#FFF6C8" stopOpacity="0.7" />
            <Stop offset="1" stopColor="#FFF6C8" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Circle cx="20" cy="20" r="11" fill="url(#flareCore)" />
        <Path
          d="M20 0 C21.2 14 26 18.8 40 20 C26 21.2 21.2 26 20 40 C18.8 26 14 21.2 0 20 C14 18.8 18.8 14 20 0 Z"
          fill="#FFFFFF"
        />
      </Svg>
    </Animated.View>
  );
}

/** Gold trophy with a star and laurels, a sweeping glint and flares. */
export function ChallengeTrophy({ size = 104 }: { size?: number }) {
  const { sweep, reduced } = useCupGlint();
  const unit = size / 120;
  return (
    <View style={{ width: size, height: size }}>
      <TrophyArt size={size} sweep={reduced ? undefined : sweep} />
      <Flare size={30 * unit} left={44 * unit} top={30 * unit} offset={0} />
      <Flare size={20 * unit} left={75 * unit} top={93 * unit} offset={1300} />
    </View>
  );
}

function TrophyArt({ size, sweep }: { size: number; sweep?: Animated.Value }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120">
      <Defs>
        <RadialGradient id="glow" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor="#FFE38A" stopOpacity="0.55" />
          <Stop offset="1" stopColor="#FFE38A" stopOpacity="0" />
        </RadialGradient>
        <LinearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#FFF1A8" />
          <Stop offset="0.35" stopColor="#FFD23F" />
          <Stop offset="0.75" stopColor="#E9A514" />
          <Stop offset="1" stopColor="#B9780A" />
        </LinearGradient>
        <LinearGradient id="leaf" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#FFE07A" />
          <Stop offset="1" stopColor="#D79A12" />
        </LinearGradient>
        <LinearGradient id="glint" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0" />
          <Stop offset="0.5" stopColor="#FFFFFF" stopOpacity="0.85" />
          <Stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
        </LinearGradient>
        <ClipPath id="cup">
          <Path d={cupPath} />
        </ClipPath>
        <LinearGradient id="plinth" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#A86E0C" />
          <Stop offset="1" stopColor="#6E4507" />
        </LinearGradient>
      </Defs>
      <Circle cx="60" cy="60" r="58" fill="url(#glow)" />
      <Laurel />
      <Laurel mirror />
      {/* Handles */}
      <Path
        d="M40 36 C24 36 22 58 45 63"
        stroke="url(#gold)"
        strokeWidth="5"
        fill="none"
        strokeLinecap="round"
      />
      <Path
        d="M80 36 C96 36 98 58 75 63"
        stroke="url(#gold)"
        strokeWidth="5"
        fill="none"
        strokeLinecap="round"
      />
      {/* Cup */}
      <Path d={cupPath} fill="url(#gold)" />
      <Ellipse cx="60" cy="28" rx="23" ry="3.5" fill="#FFF4C2" />
      <Path
        d="M43 34 C43 52 47 64 54 71"
        stroke="#FFFFFF"
        strokeOpacity="0.45"
        strokeWidth="3"
        fill="none"
        strokeLinecap="round"
      />
      <Polygon
        points="60,38 63.2,45.4 71.4,46.1 65.2,51.4 67.1,59.4 60,55.2 52.9,59.4 54.8,51.4 48.6,46.1 56.8,45.4"
        fill="#FFFFFF"
      />
      {sweep && (
        <G clipPath="url(#cup)">
          <AnimatedRect
            x={sweep}
            y="20"
            width="16"
            height="66"
            fill="url(#glint)"
            transform="skewX(-18)"
          />
        </G>
      )}
      {/* Stem and base */}
      <Rect x="56" y="78" width="8" height="10" fill="url(#gold)" />
      <Ellipse cx="60" cy="88" rx="10" ry="3" fill="#E9A514" />
      <Path d="M46 90 H74 L78 100 H42 Z" fill="url(#gold)" />
      <Rect x="36" y="100" width="48" height="10" rx="2" fill="url(#plinth)" />
      <Rect x="47" y="103" width="26" height="4" rx="1" fill="#F5C65D" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  flare: { position: 'absolute' },
  confetti: {
    position: 'absolute',
    width: 9,
    height: 4,
    borderRadius: 1,
    opacity: 0.9,
  },
});
