import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { date, first, money, near } from '@/lib/format';
import { invoiceTotal, nextMilestone, progress } from '@/lib/insight';
import { act, say, useStore } from '@/store';
import { useGutter, useTheme, useWide } from '@/theme';
import { Button, Field, Icon, Section, Status, Txt } from '@/ui/kit';
import { Split } from '@/ui/shell';
import { ClientStrip } from '@/ui/paper';
import { Water } from '@/ui/water';

/** The client's own page: where things stand, what to approve, what to pay. */
export default function ClientProject() {
  const { id } = useLocalSearchParams<{ id: string }>(), c = useTheme(), wide = useWide(), g = useGutter(), d = useStore();
  const [text, setText] = useState('');
  const p = d.projects.find((x) => x.id === id), client = d.clients.find((x) => x.id === p?.clientId);
  if (!p || !client) return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><Txt as="head">This page isn't here any more</Txt></View>;
  const done = progress(p), next = nextMilestone(p), from = d.profile.business || d.profile.name || 'Your freelancer', due = d.invoices.filter((i) => i.projectId === p.id && i.status === 'sent');
  const inner = { width: '100%' as const, maxWidth: 1040 + g * 2, alignSelf: 'center' as const, paddingHorizontal: g }, h = wide ? 380 : 330;
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ClientStrip who={client.company || client.name} back={`/project/${p.id}`} />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 70 }}>
        <View style={{ height: h, backgroundColor: c.lake, overflow: 'hidden' }}>
          <Water level={Math.max(0.05, done) * 0.95} height={h} deep={c.water} top={c.foam} />
          <View style={[inner, { flex: 1, paddingTop: wide ? 48 : 28, paddingBottom: 30 }]}><Txt as="medium" style={{ color: '#fff' }}>{from}, for {client.company || client.name}</Txt><View style={{ flex: 1 }} /><Txt as="figure" style={{ color: '#fff', fontSize: wide ? 58 : 36, lineHeight: wide ? 61 : 40, letterSpacing: wide ? -2.4 : -1.3, maxWidth: 760 }}>{p.title}</Txt><Txt style={{ color: '#fff', fontSize: 18, lineHeight: 26, marginTop: 10 }}>{p.done ? 'Finished' : `${Math.round(done * 100)}% done${next ? `. Next is ${next.title.toLowerCase()}, ${near(next.due)}` : ''}`}</Txt></View>
        </View>
        <View style={[inner, { paddingTop: wide ? 48 : 32 }]}>
          <Split main={<>
            {due.map((i) => <View key={i.id} style={{ backgroundColor: c.sunWash, borderRadius: 20, padding: 20, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 14 }}><View style={{ flex: 1, minWidth: 190 }}><Txt as="strong">{money(invoiceTotal(i), i.currency)} to pay</Txt><Txt as="small" color="sunInk">{i.items[0]?.title}, due {date(i.dueAt)}</Txt></View><Button small onPress={() => router.push(`/view/invoice/${i.id}` as never)}>See invoice</Button></View>)}
            <Section title="Latest news"><View style={{ gap: 20 }}>{[...p.updates].reverse().map((u) => <View key={u.id} style={{ gap: 3 }}><Txt as="small" color="faint">{u.from === 'me' ? from : 'You'}, {near(u.at)}</Txt><Txt style={{ maxWidth: 600 }}>{u.text}</Txt></View>)}{!p.updates.length && <Txt color="soft">Updates will show up here.</Txt>}</View></Section>
            <Section title={`Ask ${d.profile.name ? first(d.profile.name) : 'a question'}`}><Field value={text} onChange={setText} lines={3} placeholder="Write a message" aria-label="Write a message" /><Button kind="quiet" disabled={!text.trim()} style={{ alignSelf: 'flex-start' }} onPress={() => { act.update(p.id, text.trim(), 'client'); setText(''); say('Message sent'); }}>Send message</Button></Section>
          </>} side={<>
            {p.files.length > 0 && <Section title="Ready for you to check">{p.files.map((f) => <View key={f.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 50 }}><Icon name="file-text" color={c.soft} /><Txt style={{ flex: 1 }}>{f.name}</Txt>{f.approved ? <Status tone="lake">Approved</Status> : <Button small onPress={() => { act.approve(p.id, f.id); say('Approved'); }}>Approve</Button>}</View>)}</Section>}
            <Section title="The plan">{p.milestones.map((m) => <View key={m.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 }}><Icon name={m.done ? 'check-circle' : 'circle'} fill={m.done} size={23} color={m.done ? c.water : c.faint} /><Txt style={{ flex: 1 }} color={m.done ? 'soft' : 'ink'}>{m.title}</Txt><Txt as="small" color="faint">{m.done ? 'Done' : date(m.due)}</Txt></View>)}</Section>
          </>} />
        </View>
      </ScrollView>
    </View>
  );
}
