import { router, usePathname } from 'expo-router';
import { useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Modal, Platform, Pressable, ScrollView, TextInput, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { FadeInDown, FadeOutDown, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';
import { useShallow } from 'zustand/react/shallow';
import { understand, type Command } from '@/lib/command';
import { hours, money } from '@/lib/format';
import { invoiceTotal } from '@/lib/insight';
import { act, undo, useStore } from '@/store';
import { type, useGutter, useTheme, useWide } from '@/theme';
import { Button, Icon, IconButton, Line, tap, Tap, Txt, web, type IconName } from './kit';
import { PaidSheet } from './sheets';
import { Mark } from './water';

export const useBar = create<{ open: boolean }>(() => ({ open: false }));
export const openBar = () => useBar.setState({ open: true });

const NAV = [['/', 'Home', 'house'], ['/clients', 'Clients', 'users'], ['/projects', 'Projects', 'stack'], ['/money', 'Money', 'wallet']] as const;
const section = (p: string) => (p === '/' ? '/' : /^\/(clients?|proposal)/.test(p) ? '/clients' : /^\/project/.test(p) ? '/projects' : /^\/(money|invoice)/.test(p) ? '/money' : p);

function Side() {
  const c = useTheme(), at = section(usePathname());
  const name = useStore((s) => s.profile.business || s.profile.name);
  return (
    <View role="navigation" style={{ width: 252, backgroundColor: c.wash, paddingHorizontal: 14, paddingTop: 22, paddingBottom: 16, gap: 4 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 10, marginBottom: 20 }}><Mark size={27} /><Txt as="strong" style={{ fontSize: 18.5, letterSpacing: -0.5 }}>Calmlance</Txt></View>
      <Tap label="Type what you want to do" onPress={openBar} style={(s) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, height: 46, borderRadius: 13, paddingHorizontal: 13, marginBottom: 14, backgroundColor: c.raised, boxShadow: s.hovered ? '0 2px 10px rgba(6,40,50,0.12)' : '0 1px 2px rgba(6,40,50,0.08)' })}>
        <Icon name="magnifying-glass" size={18} color={c.faint} /><Txt as="medium" color="faint" style={{ flex: 1 }}>Search or do</Txt><Txt as="small" color="faint" style={{ fontSize: 13 }}>{web && Platform.OS === 'web' && /Mac/.test(globalThis.navigator?.platform ?? '') ? '⌘K' : 'Ctrl K'}</Txt>
      </Tap>
      {NAV.map(([to, text, icon]) => <NavItem key={to} to={to} text={text} icon={icon} on={at === to} />)}
      <View style={{ flex: 1 }} />
      <Timer />
      <NavItem to="/settings" text={name || 'Settings'} icon="gear-six" on={at === '/settings'} />
    </View>
  );
}
function NavItem({ to, text, icon, on }: { to: string; text: string; icon: IconName; on: boolean }) {
  const c = useTheme();
  return (
    <Tap role="link" selected={on} label={text} onPress={() => router.navigate(to as never)} style={(s) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, height: 44, borderRadius: 13, paddingHorizontal: 13, backgroundColor: on ? c.shallow : s.hovered ? c.press : 'transparent' })}>
      <Icon name={icon} size={20} fill={on} color={on ? (c.dark ? '#CDEBED' : c.lake) : c.soft} /><Txt as="medium" color={on ? 'ink' : 'soft'} numberOfLines={1} style={{ flex: 1 }}>{text}</Txt>
    </Tap>
  );
}

function useClock(on: boolean) {
  const [, tick] = useState(0);
  useEffect(() => { if (!on) return; const t = setInterval(() => tick((n) => n + 1), 1000); return () => clearInterval(t); }, [on]);
}
export const clock = (from: number) => { const s = Math.max(0, Math.floor((Date.now() - from) / 1000)); return `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
function Timer({ bar }: { bar?: boolean }) {
  const c = useTheme();
  const timer = useStore((s) => s.timer);
  const title = useStore((s) => s.projects.find((p) => p.id === s.timer?.projectId)?.title);
  useClock(!!timer);
  if (!timer) return null;
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: c.lake, borderRadius: 16, paddingLeft: 15, paddingRight: 7, paddingVertical: 7, marginBottom: 8 }, bar && { marginHorizontal: 14 }]}>
      <Tap style={{ flex: 1 }} label={`Timer running on ${title}`} onPress={() => router.navigate(`/project/${timer.projectId}` as never)}><Txt as="strong" style={{ color: '#fff', fontSize: 17 }}>{clock(timer.startedAt)}</Txt><Txt as="small" numberOfLines={1} style={{ color: c.onLakeSoft, fontSize: 13 }}>{title}</Txt></Tap>
      <IconButton icon="stop" fill label="Stop the timer" color="#0A3C4B" bg="#FFFFFF" size={40} onPress={act.stopTimer} />
    </View>
  );
}

function Tabs() {
  const c = useTheme(), at = usePathname(), safe = useSafeAreaInsets();
  const item = ([to, text, icon]: (typeof NAV)[number]) => {
    const on = at === to;
    return <Tap key={to} role="tab" selected={on} label={text} onPress={() => { tap(); router.navigate(to as never); }} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3, height: 56 }}><Icon name={icon} size={23} fill={on} color={on ? (c.dark ? '#BFE6E9' : c.lake) : c.faint} /><Txt as="small" style={{ fontSize: 13, lineHeight: 16, fontFamily: type.medium.fontFamily, color: on ? c.ink : c.faint }}>{text}</Txt></Tap>;
  };
  return (
    <View style={{ backgroundColor: c.bg }}>
      <Timer bar />
      <View role="tablist" style={{ flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, borderColor: c.line, paddingHorizontal: 6, paddingTop: 5, paddingBottom: Math.max(5, safe.bottom) }}>
        {NAV.slice(0, 2).map(item)}
        <Tap label="Search or do something" onPress={() => { tap(true); openBar(); }} style={(s) => ({ width: 58, height: 50, marginHorizontal: 5, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: c.dark ? '#BFE6E9' : c.lake, transform: [{ scale: s.pressed ? 0.93 : 1 }] })}><Icon name="plus" size={24} color={c.dark ? '#06252E' : '#fff'} /></Tap>
        {NAV.slice(2).map(item)}
      </View>
    </View>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const c = useTheme(), wide = useWide(), path = usePathname();
  const started = useStore((s) => s.started);
  const alone = !started || path.startsWith('/view') || path.startsWith('/welcome');
  const root = NAV.some(([to]) => to === path);
  useEffect(() => {
    if (!web || alone) return;
    const key = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); useBar.setState((s) => ({ open: !s.open })); } };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [alone]);
  return (
    <View style={{ flex: 1, flexDirection: 'row', backgroundColor: c.bg }}>
      {wide && !alone && <Side />}
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={{ flex: 1 }}>{children}</View>
        {!wide && !alone && root && <Tabs />}
      </View>
      {!alone && <CommandBar />}
      <ToastHost lift={!wide && root && !alone} />
    </View>
  );
}

function ToastHost({ lift }: { lift: boolean }) {
  const toast = useStore((s) => s.toast), safe = useSafeAreaInsets(), still = useReducedMotion();
  useEffect(() => { if (!toast) return; const t = setTimeout(() => useStore.setState((s) => (s.toast?.id === toast.id ? { toast: null } : s)), toast.undo ? 6000 : 2800); return () => clearTimeout(t); }, [toast]);
  if (!toast) return null;
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: (lift ? 82 : 22) + safe.bottom, alignItems: 'center' }}>
      <Animated.View key={toast.id} entering={still ? undefined : FadeInDown.duration(200)} exiting={still ? undefined : FadeOutDown.duration(140)} role="status" aria-live="polite" style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#0A2F3A', borderRadius: 15, paddingLeft: 18, paddingRight: toast.undo ? 6 : 18, minHeight: 48, boxShadow: '0 10px 30px rgba(3,24,31,0.3)' }}>
        <Txt as="medium" style={{ color: '#fff' }}>{toast.text}</Txt>
        {toast.undo && <Tap label="Undo" onPress={undo} focusColor="#fff" style={(s) => ({ minHeight: 38, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 11, backgroundColor: s.hovered || s.pressed ? '#174A58' : 'transparent' })}><Txt as="strong" style={{ color: '#FFC58D', fontSize: 15 }}>Undo</Txt></Tap>}
      </Animated.View>
    </View>
  );
}

const START: { icon: IconName; title: string; detail: string; run: (o: { say: (s: string) => void }) => void }[] = [
  { icon: 'note-pencil', title: 'Write a proposal', detail: "Paste the client's message", run: () => router.navigate('/proposal/new' as never) },
  { icon: 'receipt', title: 'Create an invoice', detail: 'Or type “invoice Harbour 500”', run: ({ say }) => say('invoice ') },
  { icon: 'timer', title: 'Log time', detail: 'Or type “2h on dashboard”', run: ({ say }) => say('1h on ') },
  { icon: 'coins', title: 'Add an expense', detail: 'Or type “spent 15 on Figma”', run: ({ say }) => say('spent ') },
  { icon: 'user-plus', title: 'Add a client', detail: 'Or type “add client Maya”', run: ({ say }) => say('add client ') },
];

function CommandBar() {
  const open = useBar((s) => s.open);
  const [paying, setPaying] = useState<string | null>(null);
  return <>{open && <Bar onPay={setPaying} />}<PaidSheet invoiceId={paying} onClose={() => setPaying(null)} /></>;
}
function Bar({ onPay }: { onPay: (id: string) => void }) {
  const c = useTheme(), wide = useWide(), safe = useSafeAreaInsets();
  const [text, setText] = useState(''), [at, setAt] = useState(0);
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const d = useStore(useShallow((s) => ({ clients: s.clients, proposals: s.proposals, projects: s.projects, invoices: s.invoices, expenses: s.expenses, profile: s.profile, timer: s.timer })));
  const close = () => useBar.setState({ open: false });
  const found = useMemo(() => understand(text, d), [text, d]);
  useEffect(() => setAt(0), [text]);
  useEffect(() => { const t = setTimeout(() => input.current?.focus(), 60); return () => clearTimeout(t); }, []);

  const go = (to: string) => { close(); router.navigate(to as never); };
  const show = (x: Command): { icon: IconName; title: string; detail: string; run: () => void } => {
    const client = (id: string) => { const k = d.clients.find((y) => y.id === id); return k?.company || k?.name || ''; };
    const project = (id?: string) => d.projects.find((y) => y.id === id);
    switch (x.do) {
      case 'invoice': {
        const p = project(x.projectId), m = p?.milestones.find((y) => y.id === x.milestoneId), k = d.clients.find((y) => y.id === x.clientId)!;
        const amount = m?.amount ?? x.amount ?? 0, cur = p?.currency ?? k.currency;
        if (k.source === 'upwork') return { icon: 'coins', title: `Add an Upwork payment for ${client(x.clientId)}`, detail: 'Upwork bills this client, so you only record it', run: () => go(`/client/${k.id}`) };
        return { icon: 'receipt', title: `Invoice ${client(x.clientId)}${amount ? ` for ${money(amount, cur)}` : ''}`, detail: m ? `${m.title}. You check it before it goes out` : 'You check it before it goes out', run: () => go(`/invoice/${act.invoice({ clientId: x.clientId, projectId: x.projectId, milestoneId: x.milestoneId, currency: cur, items: [{ title: m ? `${p!.title}, ${m.title.toLowerCase()}` : p?.title ?? 'Work', amount }] })}`) };
      }
      case 'log': return { icon: 'clock', title: `Log ${hours(x.minutes)} on ${project(x.projectId)?.title}`, detail: client(project(x.projectId)?.clientId ?? ''), run: () => { close(); act.log(x.projectId, x.minutes); } };
      case 'timer': return { icon: 'play', title: `Start the timer on ${project(x.projectId)?.title}`, detail: client(project(x.projectId)?.clientId ?? ''), run: () => { close(); act.startTimer(x.projectId); } };
      case 'stop': return { icon: 'stop', title: 'Stop the timer', detail: project(d.timer?.projectId)?.title ?? '', run: () => { close(); act.stopTimer(); } };
      case 'expense': return { icon: 'coins', title: `Add ${money(x.amount, d.profile.currency)} for ${x.title}`, detail: 'Expense, today', run: () => { close(); act.expense({ title: x.title[0].toUpperCase() + x.title.slice(1), amount: x.amount, currency: d.profile.currency, category: 'Other' }); } };
      case 'paid': { const i = d.invoices.find((y) => y.id === x.invoiceId)!; return { icon: 'hand-coins', title: `${client(i.clientId)} paid ${money(invoiceTotal(i), i.currency)}`, detail: `Mark ${i.number} as paid`, run: () => { close(); onPay(i.id); } }; }
      case 'client': return { icon: 'user-plus', title: `Add ${x.name} as a client`, detail: 'You can fill in the rest later', run: () => go(`/client/${act.client({ name: x.name })}`) };
      case 'proposal': return { icon: 'note-pencil', title: x.clientId ? `Write a proposal for ${client(x.clientId)}` : 'Write a proposal', detail: "Paste the client's message", run: () => go(`/proposal/new${x.clientId ? `?client=${x.clientId}` : ''}`) };
      case 'open': return { icon: ({ Lead: 'users', Client: 'users', Project: 'stack', Proposal: 'file-text', 'Go to': 'caret-right' } as Record<string, IconName>)[x.detail] ?? 'receipt', title: x.title, detail: x.detail, run: () => go(x.to) };
    }
  };
  const rows = text.trim() ? found.map(show) : START.map((s) => ({ ...s, run: () => s.run({ say: (v) => { setText(v); input.current?.focus(); } }) }));
  for (const r of rows) if (!text.trim() && r.title === 'Write a proposal') r.run = () => go('/proposal/new');
  const key = (k: string) => { if (k === 'ArrowDown') setAt((n) => Math.min(rows.length - 1, n + 1)); else if (k === 'ArrowUp') setAt((n) => Math.max(0, n - 1)); else if (k === 'Escape') close(); };

  return (
    <Modal transparent visible animationType="fade" onRequestClose={close} statusBarTranslucent>
      <Pressable aria-label="Close" onPress={close} style={{ position: 'absolute', inset: 0, backgroundColor: c.shade }} />
      <View pointerEvents="box-none" style={{ flex: 1, alignItems: 'center', paddingTop: wide ? 110 : safe.top + 10, paddingHorizontal: wide ? 24 : 10 }}>
        <View role="dialog" aria-label="Search or do something" style={{ width: '100%', maxWidth: 620, maxHeight: wide ? 560 : '78%', backgroundColor: c.raised, borderRadius: 24, overflow: 'hidden', boxShadow: '0 26px 80px rgba(4,28,36,0.35)' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 20, paddingRight: 10, height: 66, borderBottomWidth: 1, borderColor: c.line }}>
            <Icon name="magnifying-glass" size={21} color={c.faint} />
            <TextInput ref={input} value={text} onChangeText={setText} placeholder="What do you want to do?" placeholderTextColor={c.faint} selectionColor={c.foam} aria-label="What do you want to do?" autoCorrect={false} returnKeyType="go" submitBehavior="submit"
              onSubmitEditing={() => rows[at]?.run()} onKeyPress={(e) => key(e.nativeEvent.key)} style={[type.body, { flex: 1, minWidth: 0, fontSize: 18, color: c.ink, height: 60 }, web && ({ outlineStyle: 'none' } as object)]} />
            <IconButton icon="x" label="Close" onPress={close} />
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" style={{ flexShrink: 1 }} contentContainerStyle={{ padding: 8 }}>
            {rows.map((r, i) => (
              <Tap key={r.title + i} label={r.title} onPress={() => { tap(); r.run(); }} style={(s) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 14, paddingVertical: 11, borderRadius: 15, backgroundColor: (web && wide && i === at) || s.hovered || s.pressed ? c.wash : 'transparent' })}>
                <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: c.shallow, alignItems: 'center', justifyContent: 'center' }}><Icon name={r.icon} size={19} color={c.dark ? '#CDEBED' : c.lake} /></View>
                <View style={{ flex: 1, minWidth: 0 }}><Txt as="strong" numberOfLines={2}>{r.title}</Txt><Txt as="small" color="faint" numberOfLines={1}>{r.detail}</Txt></View>
              </Tap>
            ))}
            {!rows.length && <View style={{ padding: 18, gap: 4 }}><Txt as="strong">Nothing matches that yet</Txt><Txt color="soft">Try a client's name, “2h on” a project, or “invoice” and a name.</Txt></View>}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

/** Frame for every page: gutters, a back button on inner pages, room for actions. */
export function Page({ title, lead, back, actions, children, top, max = 1120, foot }: { title?: string; lead?: ReactNode; back?: string; actions?: ReactNode; children: ReactNode; top?: ReactNode; max?: number; foot?: ReactNode }) {
  const c = useTheme(), wide = useWide(), g = useGutter(), safe = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 56, flexGrow: 1 }}>
        {top}
        <View role="main" style={{ width: '100%', maxWidth: max + g * 2, paddingHorizontal: g, paddingTop: top ? (wide ? 40 : 28) : (wide ? 40 : 14) + (wide ? 0 : safe.top), gap: wide ? 34 : 26 }}>
          {(title || back) && (
            <View style={{ gap: 6 }}>
              {back && <Back to={back} />}
              <View style={{ flexDirection: 'row', alignItems: wide ? 'center' : 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: 14 }}>
                <View style={{ flexShrink: 1, gap: 6, minWidth: wide ? 260 : 200 }}>{title && <Txt as="display" style={wide ? null : { fontSize: 31, lineHeight: 36, letterSpacing: -1 }}>{title}</Txt>}{lead}</View>
                {actions && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, maxWidth: '100%' }}>{actions}</View>}
              </View>
            </View>
          )}
          {children}
        </View>
      </ScrollView>
      {foot}
    </View>
  );
}
export function Back({ to, light }: { to: string; light?: boolean }) {
  const c = useTheme();
  const text = ({ '/': 'Home', '/clients': 'Clients', '/projects': 'Projects', '/money': 'Money' } as Record<string, string>)[to] ?? 'Back';
  return (
    <Tap role="link" label={`Back to ${text}`} focusColor={light ? '#fff' : undefined} onPress={() => (router.canGoBack() ? router.back() : router.replace(to as never))} style={(s) => ({ flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 44, alignSelf: 'flex-start', marginLeft: -6, paddingRight: 12, paddingLeft: 4, borderRadius: 12, backgroundColor: s.hovered ? (light ? 'rgba(255,255,255,0.12)' : c.wash) : 'transparent' })}>
      <Icon name="caret-left" size={18} color={light ? '#fff' : c.soft} /><Txt as="medium" style={{ color: light ? '#fff' : c.soft }}>{router.canGoBack() ? 'Back' : text}</Txt>
    </Tap>
  );
}
/** Two columns on a laptop, one on a phone. */
export function Split({ main, side, ratio = 1.7, gap = 56, style }: { main: ReactNode; side: ReactNode; ratio?: number; gap?: number; style?: StyleProp<ViewStyle> }) {
  const wide = useWide();
  return <View style={[{ flexDirection: wide ? 'row' : 'column', gap: wide ? gap : 34 }, style]}><View style={wide ? { flex: ratio, minWidth: 0, gap: 36 } : { gap: 32 }}>{main}</View><View style={wide ? { flex: 1, minWidth: 0, gap: 36 } : { gap: 32 }}>{side}</View></View>;
}
export { Line, Button };
