import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { date, money, plural } from '@/lib/format';
import { act, useStore } from '@/store';
import { useGutter, useTheme, useWide } from '@/theme';
import { Button, Field, Icon, Section, Sheet, tap, Tap, Txt } from '@/ui/kit';
import { ClientStrip } from '@/ui/paper';
import { Water } from '@/ui/water';

/** Exactly what a client sees. In your own app it carries a bar to go back. */
export default function ClientProposal() {
  const { id } = useLocalSearchParams<{ id: string }>(), c = useTheme(), wide = useWide(), g = useGutter(), safe = useSafeAreaInsets();
  const p = useStore((s) => s.proposals.find((x) => x.id === id)), client = useStore((s) => s.clients.find((x) => x.id === p?.clientId)), me = useStore((s) => s.profile);
  const project = useStore((s) => s.projects.find((x) => x.proposalId === id));
  const [pick, setPick] = useState(p?.accepted?.optionId ?? p?.options[Math.min(1, (p?.options.length ?? 1) - 1)]?.id ?? ''), [sign, setSign] = useState(false), [by, setBy] = useState(client?.name ?? '');
  useEffect(() => { if (p) setPick((x) => (p.options.some((o) => o.id === x) ? x : p.options[0]?.id ?? '')); }, [p]);
  if (!p || !client) return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 }}><Txt as="head">This proposal isn't here any more</Txt><Button kind="quiet" onPress={() => router.replace('/')}>Go home</Button></View>;
  const o = p.options.find((x) => x.id === pick), from = me.business || me.name || 'Your freelancer', done = p.accepted;
  const inner = { width: '100%' as const, maxWidth: 1040 + g * 2, alignSelf: 'center' as const, paddingHorizontal: g };
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ClientStrip who={client.company || client.name} back={`/proposal/${p.id}`} />
      <ScrollView contentContainerStyle={{ paddingBottom: 60 }}>
        <View style={{ backgroundColor: c.lake, overflow: 'hidden', paddingTop: wide ? 56 : 32, paddingBottom: wide ? 104 : 76 }}>
          <Water level={done ? 0.72 : 0.13} height={wide ? 380 : 330} deep={c.water} top={c.foam} />
          <View style={[inner, { gap: wide ? 18 : 12 }]}><Txt as="medium" style={{ color: '#fff' }}>{from}, for {client.company || client.name}</Txt><Txt as="figure" style={{ color: '#fff', maxWidth: 780, fontSize: wide ? 62 : 38, lineHeight: wide ? 65 : 42, letterSpacing: wide ? -2.6 : -1.3 }}>{p.title}</Txt><Txt style={{ color: '#fff', maxWidth: 600, fontSize: wide ? 19 : 17, lineHeight: wide ? 29 : 26 }}>{p.summary}</Txt></View>
        </View>
        <View style={[inner, { paddingTop: wide ? 48 : 32, gap: wide ? 48 : 36 }]}>
          {done ? (
            <View style={{ gap: 6 }}><Txt as="title">You're booked in, {done.by.split(' ')[0]}</Txt><Txt color="soft" style={{ maxWidth: 560 }}>You accepted {o?.name} for {money(done.price, p.currency)} on {date(done.at)}. {p.depositPercent > 0 ? `${from} will send the deposit invoice next, then start.` : `${from} will be in touch about the start.`}</Txt></View>
          ) : <Txt as="title">{p.options.length > 1 ? 'Choose what suits you' : 'What you get'}</Txt>}
          <View role="radiogroup" aria-label="Options" style={{ flexDirection: wide ? 'row' : 'column', gap: 14, marginTop: wide ? -26 : -20 }}>
            {p.options.filter((x) => !done || x.id === done.optionId).map((x) => {
              const on = x.id === pick;
              return (
                <Tap key={x.id} role="radio" checked={on} label={`${x.name}, ${money(x.price, p.currency)}`} disabled={!!done} onPress={() => { tap(); setPick(x.id); }}
                  style={(s) => ({ flex: wide ? 1 : undefined, maxWidth: done ? 420 : undefined, borderRadius: 22, padding: 24, gap: 14, backgroundColor: on ? c.shallow : s.hovered ? c.press : c.wash, borderWidth: 2, borderColor: on ? c.foam : 'transparent' })}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}><Txt as="strong">{x.name}</Txt><Icon name={on ? 'check-circle' : 'circle'} fill={on} size={25} color={on ? c.water : c.faint} /></View>
                  <View><Txt as="display">{money(x.price, p.currency)}</Txt><Txt color="soft">Ready in {plural(x.days, 'day')}</Txt></View>
                  <View style={{ gap: 9 }}>{x.includes.filter(Boolean).map((t) => <View key={t} style={{ flexDirection: 'row', gap: 10 }}><View style={{ paddingTop: 3 }}><Icon name="check" size={17} color={c.foam} /></View><Txt style={{ flex: 1 }}>{t}</Txt></View>)}</View>
                </Tap>
              );
            })}
          </View>
          <View style={{ flexDirection: wide ? 'row' : 'column', gap: wide ? 56 : 32 }}>
            <Section title="How payment works" style={{ flex: wide ? 1 : undefined }}><Txt color="soft">{p.depositPercent > 0 && o ? `${money((o.price * p.depositPercent) / 100, p.currency)} to start, then the rest as each part is finished.` : 'You pay as each part is finished.'} {p.revisions > 0 ? `${plural(p.revisions, 'round')} of changes included.` : ''}</Txt></Section>
            {p.notIncluded.some(Boolean) && <Section title="Not included" style={{ flex: wide ? 1 : undefined }}>{p.notIncluded.filter(Boolean).map((t) => <Txt key={t} color="soft">{t}</Txt>)}</Section>}
            {!done && p.questions.some(Boolean) && <Section title="A few questions" style={{ flex: wide ? 1 : undefined }}>{p.questions.filter(Boolean).map((t) => <Txt key={t} color="soft">{t}</Txt>)}</Section>}
          </View>
          {done && project && <Button kind="quiet" onPress={() => router.replace(`/project/${project.id}` as never)} style={{ alignSelf: 'flex-start' }}>Back to your project</Button>}
        </View>
      </ScrollView>
      {!done && o && (
        <View style={{ borderTopWidth: 1, borderColor: c.line, backgroundColor: c.bg, paddingTop: 12, paddingBottom: 12 + safe.bottom }}>
          <View style={[inner, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 14 }]}><View style={{ flexShrink: 1 }}><Txt as="strong">{money(o.price, p.currency)}</Txt><Txt as="small" color="soft" numberOfLines={1}>{o.name}</Txt></View><Button onPress={() => setSign(true)}>Accept this option</Button></View>
        </View>
      )}
      <Sheet open={sign} onClose={() => setSign(false)} title={`Accept ${o?.name ?? ''}`} width={460} foot={<Button disabled={!by.trim()} onPress={() => { tap(true); setSign(false); if (o) act.accept(p.id, o.id, by.trim()); }}>{`Accept for ${o ? money(o.price, p.currency) : ''}`}</Button>}>
        <Txt color="soft">Your name, the date and this exact version are saved, so you both know what was agreed.</Txt>
        <Field label="Your name" value={by} onChange={setBy} autoCapitalize="words" />
      </Sheet>
    </View>
  );
}
