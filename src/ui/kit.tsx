import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, TextInput, View, type StyleProp, type TextInputProps, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { type, useTheme, useWide, type Theme, type TypeName } from '@/theme';
import { paths, type IconName } from './icon-paths';

export type { IconName };
export const web = Platform.OS === 'web';
/** The shared preview runs in a locked-down frame that can't open email, print or download. */
export const preview = process.env.EXPO_PUBLIC_PREVIEW === '1';
export const tap = (strong = false) => { if (!web) void Haptics.impactAsync(strong ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light).catch(() => {}); };

export function Icon({ name, size = 20, color, fill = false }: { name: IconName; size?: number; color?: string; fill?: boolean }) {
  const c = useTheme();
  return <Svg width={size} height={size} viewBox="0 0 256 256" aria-hidden><Path d={paths[name][fill ? 1 : 0]} fill={color ?? c.ink} /></Svg>;
}

type TxtProps = TextProps & { as?: TypeName; color?: keyof Theme; center?: boolean };
export function Txt({ as = 'body', color = 'ink', center, style, ...rest }: TxtProps) {
  const c = useTheme();
  const heading = as === 'display' || as === 'title' || as === 'head';
  return <Text {...(heading ? { role: 'heading' as const } : null)} {...rest} style={[type[as], { color: c[color] as string }, center && { textAlign: 'center' }, style]} />;
}

/** Show the focus ring for keyboards only, not after a click or tap. */
let byKey = false;
if (web && typeof document !== 'undefined') {
  document.addEventListener('keydown', () => { byKey = true; }, true);
  document.addEventListener('pointerdown', () => { byKey = false; }, true);
}
type PressState = { pressed: boolean; hovered?: boolean; focused?: boolean };
type TapProps = {
  onPress?: () => void; children: ReactNode | ((s: PressState) => ReactNode); style?: StyleProp<ViewStyle> | ((s: PressState) => StyleProp<ViewStyle>);
  label?: string; disabled?: boolean; role?: 'button' | 'link' | 'checkbox' | 'radio' | 'tab' | 'switch'; checked?: boolean; selected?: boolean; hit?: number; focusColor?: string;
};
/** Every tappable thing: same press feel, a visible keyboard focus, and a label for screen readers. */
export function Tap({ onPress, children, style, label, disabled, role = 'button', checked, selected, hit, focusColor }: TapProps) {
  const c = useTheme();
  return (
    <Pressable onPress={onPress} disabled={disabled} role={role} aria-label={label} aria-disabled={disabled} aria-checked={checked} aria-selected={selected} hitSlop={hit}
      style={(s) => {
        const st = s as PressState;
        return [typeof style === 'function' ? style(st) : style, web && ({ outlineStyle: 'solid', outlineWidth: st.focused && byKey ? 2 : 0, outlineColor: focusColor ?? c.foam, outlineOffset: 2, transitionProperty: 'background-color, transform, opacity', transitionDuration: '140ms' } as object)];
      }}>
      {typeof children === 'function' ? (s) => children(s as PressState) : children}
    </Pressable>
  );
}

type BtnKind = 'main' | 'quiet' | 'plain' | 'sun' | 'onLake' | 'danger';
export function Button({ children, onPress, kind = 'main', icon, small, disabled, wide, style }: { children: string; onPress?: () => void; kind?: BtnKind; icon?: IconName; small?: boolean; disabled?: boolean; wide?: boolean; style?: StyleProp<ViewStyle> }) {
  const c = useTheme();
  const look: Record<BtnKind, [string, string, string]> = {
    main: c.dark ? ['#BFE6E9', '#06252E', '#D5F1F3'] : [c.lake, '#FFFFFF', c.water],
    quiet: [c.wash, c.ink, c.press], plain: ['transparent', c.ink, c.wash], sun: [c.sun, '#2E1503', '#F7A65E'],
    onLake: ['#FFFFFF', '#0A3C4B', '#E4F3F3'], danger: ['transparent', c.red, c.wash],
  };
  const [bg, fg, hover] = look[kind];
  return (
    <Tap label={children} disabled={disabled} onPress={() => { tap(kind === 'main' || kind === 'sun'); onPress?.(); }}
      style={(s) => [{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: small ? 40 : 50, paddingHorizontal: small ? 16 : 22, borderRadius: small ? 12 : 15, backgroundColor: s.hovered || s.pressed ? hover : bg, opacity: disabled ? 0.4 : 1, transform: [{ scale: s.pressed ? 0.975 : 1 }] }, wide && { alignSelf: 'stretch' }, style]}>
      {icon && <Icon name={icon} size={small ? 17 : 19} color={fg} />}
      <Text numberOfLines={1} style={[type.medium, { fontFamily: type.strong.fontFamily, fontSize: small ? 14.5 : 16, color: fg }]}>{children}</Text>
    </Tap>
  );
}
export function IconButton({ icon, label, onPress, color, bg, size = 44, fill }: { icon: IconName; label: string; onPress?: () => void; color?: string; bg?: string; size?: number; fill?: boolean }) {
  const c = useTheme();
  return (
    <Tap label={label} onPress={() => { tap(); onPress?.(); }} hit={size < 44 ? (44 - size) / 2 : 0}
      style={(s) => ({ width: size, height: size, borderRadius: size * 0.32, alignItems: 'center', justifyContent: 'center', backgroundColor: s.hovered || s.pressed ? (bg ? bg : c.wash) : bg ?? 'transparent', opacity: bg && (s.hovered || s.pressed) ? 0.85 : 1, transform: [{ scale: s.pressed ? 0.94 : 1 }] })}>
      <Icon name={icon} size={size >= 44 ? 21 : 18} color={color} fill={fill} />
    </Tap>
  );
}

/** A line of a list. The whole line is the target. */
export function Line({ onPress, children, first, label, pad = 16 }: { onPress?: () => void; children: ReactNode; first?: boolean; label?: string; pad?: number }) {
  const c = useTheme();
  const base: ViewStyle = { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: pad, minHeight: 60 };
  return (
    <View style={{ borderTopWidth: first ? 0 : 1, borderColor: c.line }}>
      {onPress ? <Tap label={label} onPress={onPress} style={(s) => [base, { marginHorizontal: -12, paddingHorizontal: 12, borderRadius: 14, backgroundColor: s.pressed ? c.press : s.hovered ? c.wash : 'transparent' }]}>{children}</Tap> : <View style={base}>{children}</View>}
    </View>
  );
}

export function Status({ children, tone = 'calm' }: { children: string; tone?: 'calm' | 'sun' | 'lake' | 'plain' }) {
  const c = useTheme();
  const [bg, fg] = { calm: [c.wash, c.soft], sun: [c.sunWash, c.sunInk], lake: [c.shallow, c.dark ? '#D6F0F1' : c.lake], plain: ['transparent', c.faint] }[tone];
  return <View style={{ flexDirection: 'row' }}><View style={{ backgroundColor: bg, borderRadius: 8, paddingHorizontal: tone === 'plain' ? 0 : 9, paddingVertical: 3 }}><Text style={[type.small, { fontFamily: type.medium.fontFamily, fontSize: 13.5, color: fg }]}>{children}</Text></View></View>;
}

export function Section({ title, side, children, style }: { title?: string; side?: ReactNode; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ gap: 10 }, style]}>
      {(title || side) && <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 40, gap: 12 }}>{title ? <Txt as="head" style={{ flexShrink: 1 }}>{title}</Txt> : <View />}{side}</View>}
      {children}
    </View>
  );
}

export function Field({ label, value, onChange, hint, lines, prefix, suffix, style, inputStyle, bare, onCard, ...rest }: { onCard?: boolean; label?: string; value: string; onChange: (v: string) => void; hint?: string; lines?: number; prefix?: string; suffix?: string; style?: StyleProp<ViewStyle>; inputStyle?: StyleProp<TextStyle>; bare?: boolean } & Omit<TextInputProps, 'value' | 'onChange' | 'style'>) {
  const c = useTheme();
  const [on, setOn] = useState(false);
  const [tall, setTall] = useState(0);
  const min = lines ? lines * 24 + 26 : 50;
  return (
    <View style={[{ gap: 7 }, style]}>
      {label && <Txt as="medium" color="soft">{label}</Txt>}
      <View style={[{ flexDirection: 'row', alignItems: lines ? 'flex-start' : 'center', borderRadius: 14, minHeight: bare ? 0 : min, backgroundColor: bare ? (on ? c.wash : 'transparent') : onCard ? c.raised : c.wash, borderWidth: 1.5, borderColor: on ? c.foam : 'transparent' }, bare && { marginHorizontal: -10 }]}>
        {prefix && <Txt color="faint" style={{ paddingLeft: 14 }}>{prefix}</Txt>}
        <TextInput {...rest} value={value} onChangeText={onChange} multiline={!!lines} aria-label={label ?? rest.placeholder} placeholderTextColor={c.faint} selectionColor={c.foam}
          onFocus={(e) => { setOn(true); rest.onFocus?.(e); }} onBlur={(e) => { setOn(false); rest.onBlur?.(e); }}
          onContentSizeChange={(e) => { if (lines) setTall(e.nativeEvent.contentSize.height); }}
          style={[type.body, { flex: 1, minWidth: 0, color: c.ink, paddingHorizontal: bare ? 10 : 14, paddingVertical: bare ? 6 : 12, textAlignVertical: lines ? 'top' : 'center' }, lines ? { height: Math.max(bare ? lines * 24 + 12 : min - 3, tall) } : null, web && ({ outlineStyle: 'none', resize: 'none', overflow: 'hidden' } as object), inputStyle]} />
        {suffix && <Txt color="faint" style={{ paddingRight: 14 }}>{suffix}</Txt>}
      </View>
      {hint && <Txt as="small" color="faint">{hint}</Txt>}
    </View>
  );
}
/** A number box that keeps what you type, so "12." doesn't jump while you're typing. */
export function NumField({ value, onChange, ...rest }: { value: number; onChange: (n: number) => void } & Omit<Parameters<typeof Field>[0], 'value' | 'onChange'>) {
  const [text, setText] = useState(value ? String(value) : '');
  const last = useRef(value);
  useEffect(() => { if (value !== last.current) { last.current = value; setText(value ? String(value) : ''); } }, [value]);
  return <Field {...rest} value={text} inputMode="decimal" onChange={(v) => { const t = v.replace(/[^\d.]/g, ''); setText(t); const n = parseFloat(t) || 0; last.current = n; onChange(n); }} />;
}

export function Choice<T extends string>({ value, options, onChange, label }: { value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void; label: string }) {
  const c = useTheme();
  return (
    <View role="radiogroup" aria-label={label} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {options.map(([v, text]) => {
        const on = v === value;
        return (
          <Tap key={v} role="radio" checked={on} label={text} onPress={() => { tap(); onChange(v); }}
            style={(s) => ({ minHeight: 42, justifyContent: 'center', paddingHorizontal: 15, borderRadius: 13, borderWidth: 1.5, borderColor: on ? c.foam : 'transparent', backgroundColor: on ? c.shallow : s.hovered ? c.press : c.wash })}>
            <Txt as="medium" color={on ? 'ink' : 'soft'}>{text}</Txt>
          </Tap>
        );
      })}
    </View>
  );
}
/** Two or three views of the same page. */
export function Switcher<T extends string>({ value, options, onChange, label }: { value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void; label: string }) {
  const c = useTheme();
  return (
    <View role="tablist" aria-label={label} style={{ flexDirection: 'row', backgroundColor: c.wash, borderRadius: 13, padding: 3, alignSelf: 'flex-start' }}>
      {options.map(([v, text]) => (
        <Tap key={v} role="tab" selected={v === value} label={text} onPress={() => { tap(); onChange(v); }}
          style={{ minHeight: 38, paddingHorizontal: 15, justifyContent: 'center', borderRadius: 10.5, backgroundColor: v === value ? c.thumb : 'transparent', boxShadow: v === value ? '0 1px 3px rgba(6,32,40,0.14)' : undefined }}>
          <Txt as="medium" color={v === value ? 'ink' : 'soft'}>{text}</Txt>
        </Tap>
      ))}
    </View>
  );
}
export function Check({ on, onPress, label }: { on: boolean; onPress: () => void; label: string }) {
  const c = useTheme();
  return (
    <Tap role="checkbox" checked={on} label={label} hit={10} onPress={() => { tap(!on); onPress(); }}
      style={(s) => ({ width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: on ? 0 : 1.75, borderColor: s.hovered ? c.foam : c.faint, backgroundColor: on ? c.water : 'transparent', transform: [{ scale: s.pressed ? 0.85 : 1 }] })}>
      {on ? <Svg width={14} height={14} viewBox="0 0 14 14"><Path d="M2.8 7.4 5.8 10.3 11.2 4" stroke="#fff" strokeWidth={2} fill="none" strokeLinecap="round" strokeLinejoin="round" /></Svg> : null}
    </Tap>
  );
}
export function Toggle({ on, onChange, label, hint }: { on: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  const c = useTheme();
  return (
    <Tap role="switch" checked={on} label={label} onPress={() => { tap(); onChange(!on); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 48 }}>
      <View style={{ flex: 1 }}><Txt as="medium">{label}</Txt>{hint && <Txt as="small" color="faint">{hint}</Txt>}</View>
      <View style={{ width: 48, height: 29, borderRadius: 15, padding: 3, backgroundColor: on ? c.water : c.line }}><View style={{ width: 23, height: 23, borderRadius: 12, backgroundColor: '#fff', transform: [{ translateX: on ? 19 : 0 }], ...(web ? ({ transitionProperty: 'transform', transitionDuration: '160ms' } as object) : null) }} /></View>
    </Tap>
  );
}

/** Rises from the bottom on a phone, sits in the middle on a laptop. */
export function Sheet({ open, onClose, title, children, foot, width = 520 }: { open: boolean; onClose: () => void; title?: string; children: ReactNode; foot?: ReactNode; width?: number }) {
  const c = useTheme(), wide = useWide(), safe = useSafeAreaInsets(), still = useReducedMotion();
  const [shown, setShown] = useState(open);
  const y = useSharedValue(open ? 1 : 0);
  useEffect(() => {
    if (open) setShown(true);
    y.value = withTiming(open ? 1 : 0, { duration: still ? 0 : open ? 300 : 190, easing: open ? Easing.bezier(0.2, 0.9, 0.25, 1) : Easing.in(Easing.quad) });
    if (!open) { const t = setTimeout(() => setShown(false), still ? 0 : 200); return () => clearTimeout(t); }
  }, [open, still, y]);
  const back = useAnimatedStyle(() => ({ opacity: y.value }));
  const card = useAnimatedStyle(() => ({ opacity: wide ? y.value : 1, transform: wide ? [{ scale: 0.97 + y.value * 0.03 }] : [{ translateY: (1 - y.value) * 640 }] }));
  if (!shown) return null;
  return (
    <Modal transparent visible animationType="none" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <Animated.View style={[{ position: 'absolute', inset: 0, backgroundColor: c.shade }, back]}><Pressable aria-label="Close" onPress={onClose} style={{ flex: 1 }} /></Animated.View>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} pointerEvents="box-none" style={{ flex: 1, justifyContent: wide ? 'center' : 'flex-end', alignItems: 'center', padding: wide ? 32 : 0 }}>
        <Animated.View role="dialog" aria-label={title} style={[{ width: '100%', maxWidth: wide ? width : undefined, maxHeight: wide ? '88%' : '91%', backgroundColor: c.raised, borderRadius: wide ? 24 : 0, borderTopLeftRadius: 26, borderTopRightRadius: 26, overflow: 'hidden', boxShadow: '0 24px 70px rgba(4,28,36,0.28)' }, card]}>
          {!wide && <View style={{ width: 38, height: 5, borderRadius: 3, backgroundColor: c.line, alignSelf: 'center', marginTop: 9 }} />}
          {title && <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 24, paddingRight: 14, paddingTop: wide ? 18 : 10, paddingBottom: 8, gap: 12 }}><Txt as="title" style={{ fontSize: 22, lineHeight: 28, flex: 1 }}>{title}</Txt><IconButton icon="x" label="Close" onPress={onClose} /></View>}
          <ScrollView keyboardShouldPersistTaps="handled" style={{ flexShrink: 1 }} contentContainerStyle={{ paddingHorizontal: 24, paddingTop: title ? 8 : 20, paddingBottom: foot ? 12 : 24 + (wide ? 0 : safe.bottom), gap: 20 }}>{children}</ScrollView>
          {foot && <View style={{ paddingHorizontal: 24, paddingTop: 12, paddingBottom: 20 + (wide ? 0 : safe.bottom), gap: 10 }}>{foot}</View>}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function Empty({ title, text, action, onPress }: { title: string; text: string; action?: string; onPress?: () => void }) {
  return <View style={{ paddingVertical: 28, gap: 6, alignItems: 'flex-start', maxWidth: 440 }}><Txt as="strong">{title}</Txt><Txt color="soft">{text}</Txt>{action && <Button kind="quiet" small icon="plus" onPress={onPress} style={{ marginTop: 10 }}>{action}</Button>}</View>;
}
