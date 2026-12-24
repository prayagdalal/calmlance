import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { nudge, soft, withLink } from '@/lib/draft';
import { convert, first, money, near, plural, uid } from '@/lib/format';
import type { Option, Proposal } from '@/lib/types';
import { act, useStore } from '@/store';
import { useTheme, useWide } from '@/theme';
import { Button, Field, Icon, IconButton, NumField, Section, Status, Tap, Txt } from '@/ui/kit';
import { Page, Split } from '@/ui/shell';
import { CalcSheet, SendSheet, WorkSheet } from '@/ui/sheets';

/** A list you can type straight into. */
function Lines({ items, onChange, add, label, locked }: { items: string[]; onChange: (x: string[]) => void; add: string; label: string; locked?: boolean }) {
  const c = useTheme();
  if (locked) return <View style={{ gap: 6 }}>{items.map((t) => <Txt key={t}>{t}</Txt>)}</View>;
  return (
    <View style={{ gap: 2 }}>
      {items.map((t, i) => (
        <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <Field bare lines={1} style={{ flex: 1 }} value={t} submitBehavior="blurAndSubmit" aria-label={`${label} ${i + 1}`} onChange={(v) => onChange(items.map((x, n) => (n === i ? v : x)))} />
          <IconButton icon="x" size={34} color={c.faint} label={`Remove ${t || 'line'}`} onPress={() => onChange(items.filter((_, n) => n !== i))} />
        </View>
      ))}
      <Button kind="plain" small icon="plus" onPress={() => onChange([...items, ''])} style={{ alignSelf: 'flex-start', marginLeft: -14 }}>{add}</Button>
    </View>
  );
}

function OptionCard({ o, p, locked, chosen }: { o: Option; p: Proposal; locked: boolean; chosen: boolean }) {
  const c = useTheme(), wide = useWide(), profile = useStore((s) => s.profile);
  const put = (v: Partial<Option>) => act.editProposal(p.id, { options: p.options.map((x) => (x.id === o.id ? { ...x, ...v } : x)) });
  const rate = convert(profile.rate, profile.currency, p.currency), [calc, setCalc] = useState(false);
  return (
    <View style={{ flex: wide ? 1 : undefined, minWidth: wide ? 196 : undefined, backgroundColor: chosen ? c.shallow : c.wash, borderRadius: 20, padding: 18, gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        {locked ? <Txt as="strong" style={{ flex: 1 }}>{o.name}</Txt> : <Field bare style={{ flex: 1 }} inputStyle={{ fontFamily: 'MonaSans_600SemiBold' }} value={o.name} aria-label="Option name" onChange={(name) => put({ name })} />}
        {!locked && p.options.length > 1 && <IconButton icon="trash" size={34} color={c.faint} label={`Remove ${o.name}`} onPress={() => act.editProposal(p.id, { options: p.options.filter((x) => x.id !== o.id) })} />}
      </View>
      {locked ? <Txt as="title">{money(o.price, p.currency)}</Txt> : <NumField bare aria-label={`${o.name} price`} value={o.price} onChange={(price) => put({ price })} prefix={p.currency} inputStyle={{ fontSize: 26, lineHeight: 32, height: 44, fontFamily: 'MonaSans_600SemiBold', letterSpacing: -0.7 }} />}
      {locked ? <Txt as="small" color="faint">{rate > 0 ? `About ${Math.round(o.price / rate)} hours at your rate` : ''}</Txt> : <Tap label={`Work out a price for ${o.name}`} hit={8} onPress={() => setCalc(true)} style={{ alignSelf: 'flex-start' }}><Txt as="small" color="soft" style={{ textDecorationLine: 'underline', textDecorationColor: c.faint }}>{rate > 0 && o.price ? `About ${Math.round(o.price / rate)} hours at your rate` : 'Work out a price'}</Txt></Tap>}
      <CalcSheet open={calc} onClose={() => setCalc(false)} currency={p.currency} rate={rate} onUse={(price) => put({ price })} />
      {locked ? <Txt as="small" color="soft">{plural(o.days, 'day')}</Txt> : <NumField onCard label="Days to deliver" value={o.days} onChange={(days) => put({ days: Math.round(days) })} />}
      <View style={{ marginTop: 4 }}><Lines locked={locked} label="Included" add="Add a line" items={o.includes} onChange={(includes) => put({ includes })} /></View>
    </View>
  );
}

export default function ProposalPage() {
  const { id } = useLocalSearchParams<{ id: string }>(), wide = useWide(), c = useTheme();
  const p = useStore((s) => s.proposals.find((x) => x.id === id)), client = useStore((s) => s.clients.find((x) => x.id === p?.clientId)), me = useStore((s) => s.profile);
  const project = useStore((s) => s.projects.find((x) => x.proposalId === id));
  const [send, setSend] = useState(false), [brief, setBrief] = useState(false), [adding, setAdding] = useState(false);
  const portfolio = useStore((s) => s.portfolio);
  if (!p || !client) return <Page title="Proposal not found" back="/clients"><Txt color="soft">It may have been deleted.</Txt></Page>;
  const locked = !!p.accepted, put = (v: Partial<Proposal>) => act.editProposal(p.id, v);
  const market = client.source === 'upwork';
  const name = me.name || me.business, chosen = p.options.find((o) => o.id === p.accepted?.optionId);
  const start = (link: string) => p.sentAt ? withLink(nudge(first(client.name), p.title, name), 'Here it is again:', link)
    : market ? `${p.summary}\n\n${p.options.map((o) => `${o.name}: ${money(o.price, p.currency)}, ${plural(o.days, 'day')}\n${o.includes.map((x) => `- ${x}`).join('\n')}`).join('\n\n')}\n\n${p.questions.length ? `Questions for you:\n${p.questions.map((q) => `- ${q}`).join('\n')}\n\n` : ''}${name}`
    : `Hi ${first(client.name)}, here's my proposal for ${soft(p.title)}. There ${p.options.length === 1 ? 'is one option' : `are ${p.options.length} options`} from ${money(Math.min(...p.options.map((o) => o.price)), p.currency)}. ${link ? `You can read it and say yes here:\n${link}` : `If one of them suits you, reply with its name and I'll reserve the time.\n\n${p.options.map((o) => `${o.name}: ${money(o.price, p.currency)}, ${plural(o.days, 'day')}`).join('\n')}`}\n\n${name}`;
  return (
    <Page back="/clients" title={p.title} max={1180}
      lead={<View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}><Tap role="link" label={`Open ${client.company || client.name}`} onPress={() => router.push(`/client/${client.id}` as never)}><Txt color="soft" style={{ textDecorationLine: 'underline', textDecorationColor: c.line }}>{client.company || client.name}</Txt></Tap><Status tone={p.accepted ? 'lake' : 'calm'}>{p.accepted ? 'Accepted' : p.status === 'draft' ? 'Draft' : p.status === 'declined' ? 'Said no' : p.openedAt ? `Opened ${plural(p.opens, 'time')}` : `Sent ${near(p.sentAt!)}`}</Status></View>}
      actions={locked ? (project && <Button onPress={() => router.push(`/project/${project.id}` as never)}>Open project</Button>) : <><Button kind="quiet" icon="eye" onPress={() => router.push(`/view/proposal/${p.id}` as never)}>{wide ? 'See it as your client' : 'Preview'}</Button><Button icon="paper-plane-tilt" disabled={!p.options.length || !p.title.trim()} onPress={() => setSend(true)}>{p.sentAt ? 'Follow up' : 'Send'}</Button></>}>
      {p.accepted && chosen && <View style={{ backgroundColor: c.shallow, borderRadius: 20, padding: 22, gap: 4 }}><Txt as="head">{p.accepted.by} accepted {chosen.name} for {money(p.accepted.price, p.currency)}</Txt><Txt color="soft">{new Date(p.accepted.at).toLocaleString('en-GB', { dateStyle: 'long', timeStyle: 'short' })}. This record can't be changed.</Txt></View>}
      <Split ratio={3.1} gap={44} main={<>
        {!locked && <Field label="Title" value={p.title} onChange={(title) => put({ title })} />}
        {locked ? <Txt style={{ maxWidth: 640 }}>{p.summary}</Txt> : <Field label="What you'll do for them" value={p.summary} onChange={(summary) => put({ summary })} lines={3} />}
        <Section title="Options" side={!locked && p.options.length < 3 ? <Button kind="plain" small icon="plus" onPress={() => put({ options: [...p.options, { id: uid(), name: 'New option', price: p.options.at(-1)?.price ?? 1000, days: p.options.at(-1)?.days ?? 14, includes: [] }] })}>Add option</Button> : undefined}>
          <View style={{ flexDirection: wide ? 'row' : 'column', gap: 14 }}>{p.options.map((o) => <OptionCard key={o.id} o={o} p={p} locked={locked} chosen={o.id === p.accepted?.optionId} />)}</View>
        </Section>
        {(!locked || p.workIds.length > 0) && <Section title="Show similar work" side={!locked ? <Button kind="plain" small icon="plus" onPress={() => setAdding(true)}>Add past work</Button> : undefined}>
          {!portfolio.length && <Txt color="soft">Add a project you're proud of and show it under your offer.</Txt>}
          {portfolio.filter((w) => !locked || p.workIds.includes(w.id)).map((w) => { const on = p.workIds.includes(w.id); return <Tap key={w.id} role="checkbox" checked={on} disabled={locked} label={`Show ${w.title}`} onPress={() => put({ workIds: on ? p.workIds.filter((x) => x !== w.id) : [...p.workIds, w.id] })} style={{ flexDirection: 'row', alignItems: 'center', gap: 13, minHeight: 50 }}><Icon name={on ? 'check-circle' : 'circle'} fill={on} size={24} color={on ? c.water : c.faint} /><View style={{ flex: 1 }}><Txt as="medium">{w.title}{w.client ? `, ${w.client}` : ''}</Txt>{!!w.result && <Txt as="small" color="soft" numberOfLines={1}>{w.result}</Txt>}</View></Tap>; })}
        </Section>}
      </>} side={<>
        {!locked && <Section title="Terms"><View style={{ gap: 14 }}><NumField label="Deposit before you start" value={p.depositPercent} suffix="%" onChange={(n) => put({ depositPercent: Math.min(100, n) })} hint={p.options[0] ? `${money((p.options[Math.min(1, p.options.length - 1)].price * p.depositPercent) / 100, p.currency)} on ${p.options[Math.min(1, p.options.length - 1)].name}` : undefined} /><NumField label="Rounds of changes included" value={p.revisions} onChange={(n) => put({ revisions: Math.round(n) })} /><NumField label="Late fee" value={p.lateFeePercent} suffix="%" onChange={(n) => put({ lateFeePercent: Math.min(20, n) })} hint={p.lateFeePercent ? 'Your client sees this before they say yes. Check what is allowed where they live.' : 'Leave empty for none.'} /></View></Section>}
        <Section title="Not included"><Lines locked={locked} label="Not included" add="Add a line" items={p.notIncluded} onChange={(notIncluded) => put({ notIncluded })} /></Section>
        {(!locked || p.questions.length > 0) && <Section title="Questions for them"><Lines locked={locked} label="Question" add="Add a question" items={p.questions} onChange={(questions) => put({ questions })} /></Section>}
        {!!p.brief && <Section title="Their message" side={<Button kind="plain" small onPress={() => setBrief(!brief)}>{brief ? 'Hide' : 'Show'}</Button>}>{brief && <Txt color="soft" selectable>{p.brief}</Txt>}</Section>}
        {!locked && <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginLeft: -14 }}>{p.status === 'sent' && <Button kind="plain" small onPress={() => { act.editProposal(p.id, { status: 'declined' }); act.editClient(client.id, {}); }}>They said no</Button>}<Button kind="danger" small icon="trash" onPress={() => { router.replace('/clients' as never); act.removeProposal(p.id); }}>Delete</Button></View>}
      </>} />
      <WorkSheet open={adding} onClose={() => setAdding(false)} />
      <SendSheet open={send} onClose={() => setSend(false)} title={p.sentAt ? `Message ${first(client.name)}` : `Send to ${first(client.name)}`} client={client} share={market ? undefined : { kind: 'proposal', id: p.id }} purpose="Sending or following up on a proposal" start={start} subject={p.title} onSent={p.sentAt ? undefined : () => act.sent(p.id)}
        ask={market ? 'This client came from Upwork, so copy this into your Upwork proposal or chat. Keeping it there protects your account.' : undefined} />
    </Page>
  );
}
