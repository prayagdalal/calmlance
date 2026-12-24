import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { first, money, monthName, near, startOfMonth } from '@/lib/format';
import { earnings, needs, nextMilestone, owed, progress, type Need } from '@/lib/insight';
import { act, useStore } from '@/store';
import { useGutter, useTheme, useWide } from '@/theme';
import { Button, Empty, IconButton, Line, Section, Tap, Txt } from '@/ui/kit';
import { FollowUp } from '@/ui/followup';
import { Page, Split } from '@/ui/shell';
import { Water, Well } from '@/ui/water';

function Tide() {
  const c = useTheme(), wide = useWide(), g = useGutter(), safe = useSafeAreaInsets();
  const d = useStore();
  const { gross } = earnings(d, startOfMonth(Date.now()));
  const cur = d.profile.currency, goal = d.profile.goal || 1, share = gross / goal, waiting = owed(d);
  const h = wide ? 328 : 300 + safe.top;
  const full = h * (wide ? 0.8 : 0.72); // where the goal mark sits
  const hour = new Date().getHours();
  const hello = `Good ${hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening'}${d.profile.name ? `, ${first(d.profile.name)}` : ''}`;
  const short = (n: number) => (n >= 1000 ? `${money(0, cur).replace('0', String(Math.round(n / 100) / 10))}k` : money(n, cur));
  return (
    <View style={{ height: h, backgroundColor: c.lake, overflow: 'hidden' }}>
      <Water level={Math.min(1.12, Math.max(0.045, share)) * (full / h)} height={h} deep={c.water} top={c.foam} />
      <View style={{ flex: 1, paddingHorizontal: g, paddingTop: (wide ? 38 : 20) + safe.top, maxWidth: 1120 + g * 2 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: wide ? 24 : 40, marginTop: wide ? 0 : -8, marginRight: -10 }}><Txt as="medium" style={{ color: c.onLakeSoft, fontSize: 16 }}>{hello}</Txt>{!wide && <IconButton icon="gear-six" label="Settings" color="#fff" bg="transparent" onPress={() => router.push('/settings' as never)} />}</View>
        <Txt as="figure" accessibilityLabel={`${money(gross, cur)} earned in ${monthName(Date.now())}`} style={{ color: '#fff', marginTop: wide ? 26 : 10, fontSize: wide ? 76 : 54, lineHeight: wide ? 80 : 58, letterSpacing: wide ? -3.4 : -2.2 }}>{money(gross, cur)}</Txt>
        <Txt style={{ color: '#fff', fontSize: 18, lineHeight: 26, marginTop: 4 }}>came in this {monthName(Date.now())}</Txt>
        {waiting > 0 && <Txt as="medium" style={{ color: '#fff', marginTop: wide ? 18 : 12 }}>{money(waiting, cur)} more is on its way</Txt>}
      </View>
      {[1, 0.5].map((at) => (
        <View key={at} aria-hidden style={{ position: 'absolute', right: 0, bottom: full * at - 10, flexDirection: 'row', alignItems: 'center', gap: 9 }}>
          <Txt as="small" style={{ color: '#fff', fontSize: 13.5 }}>{at === 1 ? `Goal ${short(goal)}` : short(goal * at)}</Txt><View style={{ width: wide ? 34 : 18, height: 2, borderRadius: 1, backgroundColor: '#fff' }} />
        </View>
      ))}
      {[0.875, 0.75, 0.625, 0.375, 0.25, 0.125].map((at) => <View key={at} aria-hidden style={{ position: 'absolute', right: 0, bottom: full * at - 1, width: wide ? 16 : 9, height: 1.5, backgroundColor: '#fff', opacity: 0.5 }} />)}
    </View>
  );
}

export default function Home() {
  const d = useStore();
  const [follow, setFollow] = useState<Need | null>(null);
  const list = useMemo(() => needs(d, (n, cur) => money(n, cur)), [d]);
  const active = d.projects.filter((p) => !p.done).sort((a, b) => (nextMilestone(a)?.due ?? a.dueAt) - (nextMilestone(b)?.due ?? b.dueAt));
  const who = (id: string) => { const k = d.clients.find((x) => x.id === id); return k?.company || k?.name || ''; };
  const nothing = !d.clients.length && !d.projects.length && !d.proposals.length;
  const press = (n: Need) => (n.kind === 'late' || n.kind === 'opened' || n.kind === 'quiet' || n.kind === 'hello' ? setFollow(n) : router.push(n.to as never));
  return (
    <Page top={<Tide />}>
      <Split
        main={
          nothing ? (
            <Section title="Start with one client">
              <Empty title="Paste a message from someone who wants to hire you" text="You'll get a proposal with three prices, ready to check and send." />
              <Button icon="note-pencil" onPress={() => router.push('/proposal/new' as never)} style={{ alignSelf: 'flex-start' }}>Write a proposal</Button>
            </Section>
          ) : (
            <Section title={list.length ? 'Needs you' : 'Nothing needs you right now'}>
              {!list.length && <Txt color="soft">Every bill is paid or on time, and no one is waiting for a reply.</Txt>}
              <View>
                {list.map((n, i) => (
                  <Line key={n.id} first={!i} label={`${n.title}. ${n.detail}`} onPress={() => router.push(n.to as never)} pad={15}>
                    <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                      <Txt as="strong">{n.title}</Txt>
                      <Txt as="small" color={n.urgent ? 'sunInk' : 'soft'} numberOfLines={2}>{n.detail}</Txt>
                    </View>
                    <Button small kind={n.urgent && !i ? 'sun' : 'quiet'} onPress={() => press(n)}>{n.action}</Button>
                  </Line>
                ))}
              </View>
            </Section>
          )
        }
        side={
          active.length > 0 && (
            <Section title="On the go">
              <View>
                {active.map((p, i) => {
                  const next = nextMilestone(p), done = progress(p);
                  return (
                    <Line key={p.id} first={!i} label={p.title} onPress={() => router.push(`/project/${p.id}` as never)} pad={13}>
                      <Well level={done} />
                      <View style={{ flex: 1, minWidth: 0, gap: 1 }}><Txt as="strong" numberOfLines={1}>{p.title}</Txt><Txt as="small" color="soft" numberOfLines={1}>{next ? `${next.title} ${near(next.due)}` : who(p.clientId)}</Txt></View>
                      <Txt as="medium" color="soft">{Math.round(done * 100)}%</Txt>
                    </Line>
                  );
                })}
              </View>
            </Section>
          )
        }
      />
      {d.sample && (
        <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <Txt as="small" color="faint" style={{ flexShrink: 1 }}>These clients and amounts are made up, so you can look around.</Txt>
          <Tap label="Clear sample work" onPress={act.clearSample} style={{ minHeight: 40, justifyContent: 'center' }}><Txt as="medium" style={{ fontSize: 14, textDecorationLine: 'underline' }}>Clear sample work</Txt></Tap>
        </View>
      )}
      <FollowUp need={follow} onClose={() => setFollow(null)} />
    </Page>
  );
}
