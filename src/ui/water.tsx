import { useEffect, type ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useTheme } from '@/theme';

const wave = (len: number, high: number) => {
  let d = `M0 ${high}`;
  for (let i = 0; i < 6; i++) d += ` q${len / 4} ${-high * 0.9} ${len / 2} 0 t${len / 2} 0`;
  return d + ` V60 H0 Z`;
};

/**
 * The one signature in the app: money and work shown as a water level.
 * `level` runs from 0 to 1. When it changes, the water rises to meet it.
 */
export function Water({ level, height, deep, top, crest = 9, length = 640, still }: { level: number; height: number; deep: string; top: string; crest?: number; length?: number; still?: boolean }) {
  const reduced = useReducedMotion() || still;
  const rise = useSharedValue(reduced ? level : 0);
  const drift = useSharedValue(0);
  useEffect(() => { rise.value = reduced ? level : withTiming(level, { duration: 1500, easing: Easing.bezier(0.22, 0.9, 0.3, 1) }); }, [level, reduced, rise]);
  useEffect(() => {
    if (reduced) return;
    drift.value = withRepeat(withTiming(1, { duration: 15000, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(drift);
  }, [reduced, drift]);
  const body = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - Math.min(1, Math.max(0, rise.value))) * height }] }));
  const back = useAnimatedStyle(() => ({ transform: [{ translateX: -length * drift.value }] }));
  const front = useAnimatedStyle(() => ({ transform: [{ translateX: -length + length * drift.value }] }));
  const w = length * 6;
  return (
    <View aria-hidden pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: height + crest * 2, overflow: 'hidden' }}>
      <Animated.View style={[{ position: 'absolute', left: 0, right: 0, top: 0, height: height + crest * 2 }, body]}>
        <Animated.View style={[{ position: 'absolute', top: 0, left: 0 }, back]}><Svg width={w} height={60}><Path d={wave(length, crest)} fill={top} /></Svg></Animated.View>
        <Animated.View style={[{ position: 'absolute', top: crest * 0.8, left: 0 }, front]}><Svg width={w} height={60}><Path d={wave(length, crest)} fill={deep} /></Svg></Animated.View>
        <View style={{ position: 'absolute', left: 0, right: 0, top: 50, bottom: 0, backgroundColor: deep }} />
      </Animated.View>
    </View>
  );
}

/** A small well that fills as a project moves along. */
export function Well({ level, size = 52, style, children }: { level: number; size?: number; style?: StyleProp<ViewStyle>; children?: ReactNode }) {
  const c = useTheme();
  return (
    <View role="img" aria-label={`${Math.round(level * 100)}% done`} style={[{ width: size, height: size, borderRadius: size * 0.31, backgroundColor: c.shallow, overflow: 'hidden' }, style]}>
      {level > 0 && <Water still level={level} height={size} deep={c.water} top={c.foam} crest={Math.max(2.5, size * 0.055)} length={size * 1.15} />}
      {children}
    </View>
  );
}

export function Mark({ size = 30, onDark }: { size?: number; onDark?: boolean }) {
  const c = useTheme();
  const ring = onDark || c.dark ? '#FFFFFF' : c.lake;
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <Path fillRule="evenodd" fill={ring} d="M32 3a29 29 0 1 0 0 58 29 29 0 0 0 0-58Zm0 7.5a21.5 21.5 0 0 1 21.4 19.6c-4.4 2.9-8.7 2.7-13.4-.2-5.3-3.2-10.900-3.200-16.200 0-4.500 2.800-8.800 3-13.200.200A21.500 21.500 0 0 1 32 10.500Z" />
    </Svg>
  );
}
