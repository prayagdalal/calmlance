import { useState, type ReactNode } from 'react';
import { Linking, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { date, first, money, near, plural } from '@/lib/format';
import type { Accepted, EnquiryShare, From, PaperData, ProjectShare, ProposalShare, PublicWork } from '@/lib/share';
import { useGutter, useTheme, useWide } from '@/theme';
import { Button, Field, Icon, preview, Section, Sheet, Status, tap, Tap, Toggle, Txt } from './kit';
import { Paper } from './paper';
import { Split } from './shell';
import { Water } from './water';

/** Everything a client sees. These get only the public data, both in your preview and on the real link. */
export type Act = (kind: string, body?: object) => Promise<boolean>;
const sender = (f: From) => f.business || f.name || 'Your freelancer';
function useInner() { const g = useGutter(); return { width: '100%' as const, maxWidth: 1040 + g * 2, alignSelf: 'center' as const, paddingHorizontal: g }; }

function Page({ strip, hero, children, foot }: { strip?: ReactNode; hero?: ReactNode; children: ReactNode; foot?: ReactNode }) {
  const c = useTheme(), inner = useInner(), wide = useWide(), safe = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      {strip}
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 60 }}>
        {hero}
        <View role="main" style={[inner, { paddingTop: hero ? (wide ? 48 : 32) : (wide ? 56 : 20) + (strip ? 0 : safe.top), gap: wide ? 48 : 36 }]}>{children}<Txt as="small" color="faint">Made with Solobrook</Txt></View>
      </ScrollView>
      {foot}
    </View>
  );
}
function Hero({ from, to, title, text, level, tall, strip }: { from: From; to: string; title: string; text: string; level: number; tall?: boolean; strip: boolean }) {
  const c = useTheme(), wide = useWide(), inner = useInner(), safe = useSafeAreaInsets(), h = tall ? (wide ? 380 : 330) : undefined;
  return (
    <View style={{ height: h, backgroundColor: c.lake, overflow: 'hidden', paddingTop: (wide ? 52 : 30) + (strip ? 0 : safe.top), paddingBottom: tall ? 30 : wide ? 104 : 76 }}>
      <Water level={level} height={h ?? (wide ? 380 : 330)} deep={c.water} top={c.foam} />
      <View style={[inner, { flex: tall ? 1 : undefined, gap: wide ? 16 : 10 }]}>
        <Txt as="medium" style={{ color: '#fff' }}>{sender(from)}{to ? `, for ${to}` : ''}</Txt>{tall && <View style={{ flex: 1 }} />}
        <Txt as="figure" style={{ color: '#fff', maxWidth: 780, fontSize: wide ? 60 : 37, lineHeight: wide ? 63 : 41, letterSpacing: wide ? -2.5 : -1.3 }}>{title}</Txt>
        {!!text && <Txt style={{ color: '#fff', maxWidth: 600, fontSize: wide ? 19 : 17, lineHeight: wide ? 29 : 26 }}>{text}</Txt>}
      </View>
    </View>
  );
}
function PastWork({ items, title }: { items: PublicWork[]; title: string }) {
  const c = useTheme(), wide = useWide();
  if (!items.length) return null;
  return (
    <Section title={title}>
      <View style={{ gap: wide ? 24 : 20 }}>{items.map((w, i) => (
        <View key={i} style={{ flexDirection: wide ? 'row' : 'column', gap: wide ? 40 : 4, borderTopWidth: 1, borderColor: c.line, paddingTop: 18 }}>
          <View style={{ flex: wide ? 1 : undefined }}><Txt as="strong">{w.title}</Txt>{!!w.client && <Txt color="soft">{w.client}</Txt>}</View>
          <View style={{ flex: wide ? 1.8 : undefined, gap: 5 }}>{!!w.result && <Txt as="medium">{w.result}</Txt>}{!!w.story && <Txt color="soft">{w.story}</Txt>}{/^https?:\/\//.test(w.link) && <Tap role="link" label={`See ${w.title}`} onPress={() => Linking.openURL(w.link)} style={{ alignSelf: 'flex-start', minHeight: 36, justifyContent: 'center' }}><Txt as="medium" style={{ textDecorationLine: 'underline' }}>See it</Txt></Tap>}</View>
        </View>
      ))}</View>
    </Section>
  );
}

export function ProposalView({ d, accepted, onAct, strip, after }: { d: ProposalShare; accepted: Accepted | null; onAct: Act; strip?: ReactNode; after?: ReactNode }) {
  const c = useTheme(), wide = useWide(), inner = useInner(), safe = useSafeAreaInsets(), p = d.proposal;
  const [chosen, setPick] = useState(''), [sign, setSign] = useState(false), [by, setBy] = useState(d.client.name), [busy, setBusy] = useState(false);
  const pick = accepted?.optionId ?? (p.options.some((o) => o.id === chosen) ? chosen : p.options[Math.min(1, p.options.length - 1)]?.id);
  const o = p.options.find((x) => x.id === pick), from = sender(d.from);
  return (
    <Page strip={strip} hero={<Hero strip={!!strip} from={d.from} to={d.client.company || d.client.name} title={p.title} text={p.summary} level={accepted ? 0.72 : 0.13} />}
      foot={!accepted && o && (
        <View style={{ borderTopWidth: 1, borderColor: c.line, backgroundColor: c.bg, paddingTop: 12, paddingBottom: 12 + safe.bottom }}>
          <View style={[inner, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 14 }]}><View style={{ flexShrink: 1 }}><Txt as="strong">{money(o.price, p.currency)}</Txt><Txt as="small" color="soft" numberOfLines={1}>{o.name}</Txt></View><Button onPress={() => setSign(true)}>Accept this option</Button></View>
        </View>
      )}>
      {accepted ? (
        <View style={{ gap: 6 }}><Txt as="title">You're booked in, {first(accepted.by)}</Txt><Txt color="soft" style={{ maxWidth: 560 }}>You accepted {o?.name ?? 'this offer'} for {money(accepted.price, p.currency)} on {date(accepted.at)}. {p.depositPercent > 0 ? `${from} will send the deposit invoice next, then start.` : `${from} will be in touch about the start.`}</Txt></View>
      ) : <Txt as="title">{p.options.length > 1 ? 'Choose what suits you' : 'What you get'}</Txt>}
      <View role="radiogroup" aria-label="Options" style={{ flexDirection: wide ? 'row' : 'column', gap: 14, marginTop: wide ? -26 : -20 }}>
        {p.options.filter((x) => !accepted || x.id === accepted.optionId).map((x) => {
          const on = x.id === pick;
          return (
            <Tap key={x.id} role="radio" checked={on} label={`${x.name}, ${money(x.price, p.currency)}`} disabled={!!accepted} onPress={() => { tap(); setPick(x.id); }}
              style={(s) => ({ flex: wide ? 1 : undefined, maxWidth: accepted ? 420 : undefined, borderRadius: 22, padding: 24, gap: 14, backgroundColor: on ? c.shallow : s.hovered ? c.press : c.wash, borderWidth: 2, borderColor: on ? c.foam : 'transparent' })}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}><Txt as="strong">{x.name}</Txt><Icon name={on ? 'check-circle' : 'circle'} fill={on} size={25} color={on ? c.water : c.faint} /></View>
              <View><Txt as="display">{money(accepted ? accepted.price : x.price, p.currency)}</Txt><Txt color="soft">Ready in {plural(x.days, 'day')}</Txt></View>
              <View style={{ gap: 9 }}>{x.includes.map((t) => <View key={t} style={{ flexDirection: 'row', gap: 10 }}><View style={{ paddingTop: 3 }}><Icon name="check" size={17} color={c.foam} /></View><Txt style={{ flex: 1 }}>{t}</Txt></View>)}</View>
            </Tap>
          );
        })}
      </View>
      <View style={{ flexDirection: wide ? 'row' : 'column', gap: wide ? 56 : 32 }}>
        <Section title="How payment works" style={{ flex: wide ? 1 : undefined }}><Txt color="soft">{p.depositPercent > 0 && o ? `${money((o.price * p.depositPercent) / 100, p.currency)} to start, then the rest as each part is finished.` : 'You pay as each part is finished.'}{p.revisions > 0 ? ` ${plural(p.revisions, 'round')} of changes included.` : ''}{p.lateFeePercent > 0 ? ` Invoices paid late have ${p.lateFeePercent}% added.` : ''}</Txt></Section>
        {p.notIncluded.length > 0 && <Section title="Not included" style={{ flex: wide ? 1 : undefined }}>{p.notIncluded.map((t) => <Txt key={t} color="soft">{t}</Txt>)}</Section>}
        {!accepted && p.questions.length > 0 && <Section title="A few questions" style={{ flex: wide ? 1 : undefined }}>{p.questions.map((t) => <Txt key={t} color="soft">{t}</Txt>)}</Section>}
      </View>
      <PastWork title="Similar work" items={p.work} />
      {after}
      <Sheet open={sign} onClose={() => setSign(false)} title={`Accept ${o?.name ?? ''}`} width={460} foot={<Button disabled={busy || !by.trim()} onPress={async () => { tap(true); setBusy(true); const ok = o && (await onAct('accept', { optionId: o.id, by: by.trim(), price: o.price, at: Date.now() })); setBusy(false); if (ok) setSign(false); }}>{busy ? 'Saving…' : `Accept for ${o ? money(o.price, p.currency) : ''}`}</Button>}>
        <Txt color="soft">Your name, the date and this exact version are saved, so you both know what was agreed.</Txt>
        <Field label="Your name" value={by} onChange={setBy} autoCapitalize="words" />
      </Sheet>
    </Page>
  );
}

export function ProjectView({ d, onAct, strip }: { d: ProjectShare; onAct: Act; strip?: ReactNode }) {
  const c = useTheme(), wide = useWide(), p = d.project, from = sender(d.from);
  const [text, setText] = useState(''), [answers, setAnswers] = useState<Record<string, string>>({}), [bill, setBill] = useState<PaperData | null>(null), [praise, setPraise] = useState(''), [open, setOpen] = useState(true), [busy, setBusy] = useState('');
  const go = async (k: string, body: object, done?: () => void) => { setBusy(k); if (await onAct(k, body)) done?.(); setBusy(''); };
  const waiting = p.questions.filter((q) => !q.a);
  return (
    <Page strip={strip} hero={<Hero strip={!!strip} tall from={d.from} to={d.client.company || d.client.name} title={p.title} text={p.done ? 'Finished' : `${Math.round(p.progress * 100)}% done${p.next ? `. Next is ${p.next.title.toLowerCase()}, ${near(p.next.due)}` : ''}`} level={Math.max(0.05, p.progress) * 0.95} />}>
      <Split main={<>
        {p.bills.map((i) => <View key={i.number} style={{ backgroundColor: c.sunWash, borderRadius: 20, padding: 20, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 14 }}><View style={{ flex: 1, minWidth: 190 }}><Txt as="strong">{money(i.total, i.currency)} to pay</Txt><Txt as="small" color="sunInk">{i.items[0]?.title}, due {date(i.dueAt)}</Txt></View><Button small onPress={() => setBill(i)}>See invoice</Button></View>)}
        {p.askPraise && !p.praised && <Section title={`How was working with ${first(d.from.name) || from}?`}><Txt color="soft">Two or three sentences are plenty. What was it like before, and what changed?</Txt><Field value={praise} onChange={setPraise} lines={4} aria-label="Your words" placeholder="Your words" /><Toggle label="They can show this to others" on={open} onChange={setOpen} /><Button disabled={!praise.trim() || !!busy} style={{ alignSelf: 'flex-start' }} onPress={() => go('testimonial', { text: praise.trim(), by: [d.client.name, d.client.company].filter(Boolean).join(', '), public: open })}>Send</Button></Section>}
        {waiting.length > 0 && <Section title={`${plural(waiting.length, 'question')} for you`}><View style={{ gap: 16 }}>{waiting.map((q) => <Field key={q.id} label={q.q} value={answers[q.id] ?? ''} onChange={(v) => setAnswers((a) => ({ ...a, [q.id]: v }))} lines={2} />)}<Button disabled={!!busy || !waiting.some((q) => answers[q.id]?.trim())} style={{ alignSelf: 'flex-start' }} onPress={() => go('answers', { answers: waiting.filter((q) => answers[q.id]?.trim()).map((q) => ({ id: q.id, a: answers[q.id].trim() })) })}>Send answers</Button></View></Section>}
        <Section title="Latest news"><View style={{ gap: 20 }}>{[...p.news].reverse().map((u) => <View key={u.id} style={{ gap: 3 }}><Txt as="small" color="faint">{u.from === 'me' ? from : 'You'}, {near(u.at)}</Txt><Txt style={{ maxWidth: 600 }}>{u.text}</Txt></View>)}{!p.news.length && <Txt color="soft">Updates will show up here.</Txt>}</View></Section>
        <Section title={`Ask ${first(d.from.name) || 'a question'}`}><Field value={text} onChange={setText} lines={3} placeholder="Write a message" aria-label="Write a message" /><Button kind="quiet" disabled={!text.trim() || !!busy} style={{ alignSelf: 'flex-start' }} onPress={() => go('message', { text: text.trim() }, () => setText(''))}>Send message</Button></Section>
      </>} side={<>
        {p.files.length > 0 && <Section title="Files"><View style={{ gap: 6 }}>{p.files.map((f) => (
          <View key={f.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52 }}>
            <Icon name={f.locked ? 'lock-simple' : 'file-text'} color={c.soft} />
            <Tap role="link" disabled={!f.url} label={f.url ? `Open ${f.name}` : f.name} onPress={() => Linking.openURL(f.url)} style={{ flex: 1 }}><Txt style={{ textDecorationLine: f.url ? 'underline' : 'none', textDecorationColor: c.line }}>{f.name}</Txt>{f.locked && <Txt as="small" color="faint">Opens when everything is paid</Txt>}</Tap>
            {f.approved ? <Status tone="lake">Approved</Status> : !f.locked && <Button small disabled={!!busy} onPress={() => go('approve', { fileId: f.id })}>Approve</Button>}
          </View>
        ))}</View></Section>}
        <Section title="The plan">{p.plan.map((m, i) => <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 }}><Icon name={m.done ? 'check-circle' : 'circle'} fill={m.done} size={23} color={m.done ? c.water : c.faint} /><Txt style={{ flex: 1 }} color={m.done ? 'soft' : 'ink'}>{m.title}</Txt><Txt as="small" color="faint">{m.done ? 'Done' : date(m.due)}</Txt></View>)}</Section>
      </>} />
      <Sheet open={!!bill} onClose={() => setBill(null)} title={bill?.number} width={760}>{bill && <><Paper d={bill} />{!wide && <View />}<PayRow d={bill} /></>}</Sheet>
    </Page>
  );
}
function PayRow({ d }: { d: PaperData }) {
  const link = /^https:\/\//.test(d.from.payLink) ? d.from.payLink : '';
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{!!link && !d.paid && <Button onPress={() => Linking.openURL(link)}>{`Pay ${money(d.total, d.currency)}`}</Button>}{!preview && <Button kind="quiet" icon="export" onPress={async () => { const { savePdf } = await import('@/lib/pdf'); await savePdf(d).catch(() => {}); }}>Save as PDF</Button>}</View>;
}
export function InvoiceView({ d, strip }: { d: PaperData; strip?: ReactNode }) {
  return <Page strip={strip}><View style={{ width: '100%', maxWidth: 700, alignSelf: 'center', gap: 22 }}><Paper d={d} /><PayRow d={d} /></View></Page>;
}
export function EnquiryView({ d, onAct, strip }: { d: EnquiryShare; onAct: Act; strip?: ReactNode }) {
  const c = useTheme(), [f, setF] = useState({ name: '', company: '', email: '', text: '' }), [sent, setSent] = useState(false), [busy, setBusy] = useState(false);
  const put = (p: Partial<typeof f>) => setF((x) => ({ ...x, ...p })), ok = f.name.trim() && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email.trim()) && f.text.trim().length > 5;
  return (
    <Page strip={strip} hero={<Hero strip={!!strip} from={d.from} to="" title={d.title || 'Tell me about your project'} text="Write a few lines and you'll get a reply with ideas and a price." level={sent ? 0.7 : 0.14} />}>
      <Split ratio={1.4} main={sent ? <View style={{ gap: 6 }}><Txt as="title">Got it, {first(f.name)}</Txt><Txt color="soft">{sender(d.from)} will write back to {f.email.trim()}.</Txt></View> : (
        <View style={{ gap: 18 }}>
          <Field label="What do you need?" value={f.text} onChange={(text) => put({ text })} lines={6} hint="A budget and a date help, if you have them." />
          <Field label="Your name" value={f.name} onChange={(name) => put({ name })} autoComplete="name" /><Field label="Company" value={f.company} onChange={(company) => put({ company })} /><Field label="Email" value={f.email} onChange={(email) => put({ email })} inputMode="email" autoCapitalize="none" autoComplete="email" />
          <Button disabled={!ok || busy} style={{ alignSelf: 'flex-start' }} onPress={async () => { setBusy(true); if (await onAct('enquiry', { ...f })) setSent(true); setBusy(false); }}>{busy ? 'Sending…' : 'Send'}</Button>
        </View>)}
        side={d.praise.length ? <View style={{ gap: 26 }}>{d.praise.slice(0, 4).map((x, i) => <View key={i} style={{ gap: 6 }}><Txt style={{ fontSize: 17, lineHeight: 26 }}>“{x.text}”</Txt><Txt as="small" color="soft">{x.by}</Txt></View>)}</View> : <View style={{ height: 1, backgroundColor: c.bg }} />} />
      <PastWork title="Past work" items={d.work} />
    </Page>
  );
}
