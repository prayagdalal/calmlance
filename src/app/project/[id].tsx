import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { checkScope, progressUpdate, type ScopeResult } from '@/lib/draft';
import { convert, DAY, first, hours, money, near } from '@/lib/format';
import { minutesOn, nextMilestone, progress, projectPrice, realRate } from '@/lib/insight';
import type { Client, Milestone, Project } from '@/lib/types';
import { act, say, useStore } from '@/store';
import { useGutter, useTheme, useWide } from '@/theme';
import { Button, Check, Field, Icon, IconButton, NumField, Section, Sheet, Status, Tap, Txt } from '@/ui/kit';
import { Back, Page, Split } from '@/ui/shell';
import { ExpenseSheet, LogSheet, SendSheet } from '@/ui/sheets';
import { Water } from '@/ui/water';

function Head({ p, client }: { p: Project; client: Client }) {
  const c = useTheme(), wide = useWide(), g = useGutter(), safe = useSafeAreaInsets(), next = nextMilestone(p), done = progress(p);
  const h = (wide ? 268 : 262) + safe.top;
  return (
    <View style={{ height: h, backgroundColor: c.lake, overflow: 'hidden' }}>
      <Water level={Math.max(0.05, done) * 0.94} height={h} deep={c.water} top={c.foam} />
      <View style={{ flex: 1, paddingHorizontal: g, paddingTop: (wide ? 26 : 8) + safe.top, paddingBottom: 24, maxWidth: 1120 + g * 2 }}>
        <Back to="/projects" light />
        <View style={{ flex: 1 }} />
        <Tap role="link" focusColor="#fff" label={`Open ${client.company || client.name}`} onPress={() => router.push(`/client/${client.id}` as never)} style={{ alignSelf: 'flex-start' }}><Txt as="medium" style={{ color: '#fff' }}>{client.company || client.name}</Txt></Tap>
        <Txt as="display" numberOfLines={2} style={{ color: '#fff', marginTop: 4, maxWidth: 760, fontSize: wide ? 46 : 32, lineHeight: wide ? 50 : 36, letterSpacing: wide ? -1.8 : -1.1 }}>{p.title}</Txt>
        <Txt style={{ color: '#fff', marginTop: 10 }}>{p.done ? 'Finished' : `${Math.round(done * 100)}% done${next ? `, ${next.title.toLowerCase()} due ${near(next.due)}` : ''}`}</Txt>
      </View>
    </View>
  );
}

function MilestoneBlock({ p, m, client, first: top }: { p: Project; m: Milestone; client: Client; first: boolean }) {
  const c = useTheme();
  const [task, setTask] = useState('');
  const inv = useStore((s) => s.invoices.find((i) => i.id === m.invoiceId));
  const market = client.source === 'upwork' || client.source === 'fiverr';
  const add = () => { if (task.trim()) { act.addTask(p.id, m.id, task.trim()); setTask(''); } };
  const live = !m.done && nextMilestone(p)?.id === m.id;
  const [open, setOpen] = useState(live);
  const late = !m.done && m.due < Date.now() - DAY;
  return (
    <View style={{ borderTopWidth: top ? 0 : 1, borderColor: c.line, paddingVertical: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 44 }}>
        <Check on={m.done} label={`${m.title} finished`} onPress={() => act.milestone(p.id, m.id)} />
        <Tap label={`${open ? 'Hide' : 'Show'} ${m.title}`} onPress={() => setOpen(!open)} style={{ flex: 1, minWidth: 0 }}>
          <Txt as="strong" color={m.done ? 'soft' : 'ink'}>{m.title}</Txt>
          <Txt as="small" color={late ? 'sunInk' : 'faint'}>{m.done ? (inv ? (inv.status === 'paid' ? 'Paid' : inv.status === 'draft' ? 'Invoice ready to send' : 'Billed') : 'Finished') : `Due ${near(m.due)}`}{m.tasks.length ? `, ${m.tasks.filter((t) => t.done).length} of ${m.tasks.length} tasks` : ''}</Txt>
        </Tap>
        {m.amount > 0 && <Txt as="medium">{money(m.amount, p.currency)}</Txt>}
        {m.done && !m.invoiceId && m.amount > 0 && !market ? <Button small kind="sun" onPress={() => router.push(`/invoice/${act.invoice({ clientId: p.clientId, projectId: p.id, milestoneId: m.id, currency: p.currency, items: [{ title: `${p.title}, ${m.title.toLowerCase()}`, amount: m.amount }] })}` as never)}>Bill it</Button>
          : inv ? <IconButton icon="receipt" label={`Open invoice ${inv.number}`} color={c.soft} onPress={() => router.push(`/invoice/${inv.id}` as never)} />
          : <IconButton icon={open ? 'caret-down' : 'caret-right'} color={c.faint} label={open ? 'Hide tasks' : 'Show tasks'} onPress={() => setOpen(!open)} />}
      </View>
      {open && (
        <View style={{ paddingLeft: 38, paddingTop: 4 }}>
          {m.tasks.map((t) => (
            <View key={t.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 13, minHeight: 46 }}>
              <Check on={t.done} label={t.title} onPress={() => act.task(p.id, m.id, t.id)} />
              <Txt style={{ flex: 1, textDecorationLine: t.done ? 'line-through' : 'none', textDecorationColor: c.faint }} color={t.done ? 'faint' : 'ink'}>{t.title}</Txt>
              <IconButton size={34} icon="x" color={c.faint} label={`Delete ${t.title}`} onPress={() => act.removeTask(p.id, m.id, t.id)} />
            </View>
          ))}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 13 }}><View style={{ width: 24, alignItems: 'center' }}><Icon name="plus" size={18} color={c.faint} /></View><Field bare style={{ flex: 1 }} value={task} onChange={setTask} placeholder="Add a task" onSubmitEditing={add} onBlur={add} submitBehavior="submit" returnKeyType="done" /></View>
        </View>
      )}
    </View>
  );
}

function ScopeGuard({ p, client }: { p: Project; client: Client }) {
  const c = useTheme(), me = useStore((s) => s.profile);
  const last = p.updates.at(-1);
  const [text, setText] = useState(last?.from === 'client' ? last.text : ''), [r, setR] = useState<ScopeResult | null>(null), [send, setSend] = useState(false);
  const fmt = (n: number) => money(n, p.currency);
  const [head, tone] = r ? ({ extra: ['This is extra work', 'sun'], included: ["It's already included", 'lake'], revision: ['A round of changes', 'lake'], unclear: ['Not clear yet', 'calm'] } as const)[r.verdict] : ['', 'calm' as const];
  return (
    <Section title="Is this extra work?">
      <Txt color="soft">Paste what they asked for. Scope guard checks it against what you agreed.</Txt>
      <Field value={text} onChange={(t) => { setText(t); setR(null); }} lines={3} placeholder="Their message" aria-label="Their message" />
      {!r ? <Button kind="quiet" icon="shield-check" disabled={text.trim().length < 6} onPress={() => setR(checkScope(text, p, convert(me.rate, me.currency, p.currency), me.craft, first(client.name), fmt))} style={{ alignSelf: 'flex-start' }}>Check it</Button> : (
        <View style={{ backgroundColor: tone === 'sun' ? c.sunWash : c.shallow, borderRadius: 18, padding: 18, gap: 8 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}><Txt as="strong">{head}</Txt>{r.price > 0 && r.verdict === 'extra' && <Txt as="strong">{fmt(r.price)}</Txt>}</View>
          <Txt color="soft" style={tone === 'sun' ? { color: c.sunInk } : null}>{r.why}</Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 6 }}><Button small onPress={() => setSend(true)}>See the reply</Button></View>
        </View>
      )}
      <SendSheet open={send} onClose={() => setSend(false)} client={client} title={`Reply to ${first(client.name)}`} start={r?.reply ?? ''} subject={p.title}
        ask={client.source === 'upwork' ? 'Copy this into your Upwork chat.' : undefined}
        onSent={() => { act.update(p.id, r!.reply); if (r!.verdict === 'extra') { act.extra(p.id, r!.name, r!.price); say('Extra saved. Waiting for their yes'); } if (r!.verdict === 'revision') act.revision(p.id); setText(''); setR(null); }} />
      {p.extras.map((x) => (
        <View key={x.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 6 }}>
          <View style={{ flex: 1, minWidth: 0 }}><Txt as="medium" numberOfLines={2}>{x.request}</Txt><Txt as="small" color="soft">{fmt(x.price)}, {x.status === 'accepted' ? 'agreed' : 'waiting for their yes'}</Txt></View>
          {x.status === 'waiting' && <Button small kind="quiet" onPress={() => { act.acceptExtra(p.id, x.id); act.addMilestone(p.id, { title: x.request, amount: 0, due: Date.now() + 7 * DAY }); router.push(`/invoice/${act.invoice({ clientId: p.clientId, projectId: p.id, currency: p.currency, items: [{ title: x.request, amount: x.price }] })}` as never); }}>They said yes</Button>}
        </View>
      ))}
    </Section>
  );
}

export default function ProjectPage() {
  const { id } = useLocalSearchParams<{ id: string }>(), c = useTheme(), wide = useWide(), d = useStore();
  const [log, setLog] = useState(false), [spend, setSpend] = useState(false), [part, setPart] = useState(false), [tell, setTell] = useState(false), [title, setTitle] = useState(''), [amount, setAmount] = useState(0), [days, setDays] = useState(14), [fileName, setFileName] = useState('');
  const p = d.projects.find((x) => x.id === id), client = d.clients.find((x) => x.id === p?.clientId);
  if (!p || !client) return <Page title="Project not found" back="/projects"><Txt color="soft">It may have been deleted.</Txt></Page>;
  const on = d.timer?.projectId === p.id, rate = realRate(d, p), mins = minutesOn(p), market = client.source === 'upwork';
  const addFile = () => { if (fileName.trim()) { act.file(p.id, fileName.trim()); setFileName(''); } };
  return (
    <Page top={<Head p={p} client={client} />}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        <Button small icon={on ? 'stop' : 'play'} onPress={() => (on ? act.stopTimer() : act.startTimer(p.id))}>{on ? 'Stop timer' : 'Start timer'}</Button>
        <Button small kind="quiet" icon={wide ? 'chat-text' : undefined} onPress={() => setTell(true)}>{wide ? 'Send an update' : 'Update'}</Button>
        {!market && <Button small kind="quiet" icon={wide ? 'eye' : undefined} onPress={() => router.push(`/view/project/${p.id}` as never)}>Client page</Button>}
      </View>
      <Split main={<>
        <Section title="Plan" side={<Button kind="plain" small icon="plus" onPress={() => { setTitle(''); setAmount(0); setPart(true); }}>Add a part</Button>}>
          <View>{p.milestones.map((m, i) => <MilestoneBlock key={m.id} p={p} m={m} client={client} first={!i} />)}</View>
        </Section>
        <Section title="Conversation">
          {!p.updates.length && <Txt color="soft">Updates you send are kept here, so you can always look back at what was said.</Txt>}
          <View style={{ gap: 16 }}>{[...p.updates].reverse().map((u) => (
            <View key={u.id} style={{ gap: 5 }}>
              <Txt as="small" color="faint">{u.from === 'me' ? 'You' : first(client.name)}, {near(u.at)}</Txt>
              <View style={{ backgroundColor: u.from === 'me' ? c.wash : c.shallow, borderRadius: 18, borderTopLeftRadius: 5, paddingHorizontal: 17, paddingVertical: 13, maxWidth: 620, alignSelf: 'flex-start' }}><Txt selectable>{u.text}</Txt></View>
            </View>
          ))}</View>
        </Section>
      </>} side={<>
        <ScopeGuard key={p.updates.length} p={p} client={client} />
        <Section title="Time and money" side={<Button kind="plain" small icon="plus" onPress={() => setLog(true)}>Log time</Button>}>
          <View style={{ gap: 12 }}>
            {[['Time spent', on ? `${hours(mins)} + running` : hours(mins)], ['Agreed price', projectPrice(p) ? money(projectPrice(p), p.currency) : 'By the hour'], ['You really earn', rate ? `${money(rate, d.profile.currency)} an hour` : 'Shows after a payment'], ['Rounds of changes', p.revisions.limit ? `${p.revisions.used} of ${p.revisions.limit} used` : 'Not limited']].map(([k, v]) => <View key={k} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}><Txt color="soft">{k}</Txt><Txt as="medium" style={{ textAlign: 'right', flexShrink: 1 }}>{v}</Txt></View>)}
            <Button kind="plain" small icon="coins" onPress={() => setSpend(true)} style={{ alignSelf: 'flex-start', marginLeft: -14 }}>Add a cost</Button>
          </View>
        </Section>
        <Section title="For approval">
          {p.files.map((f) => <View key={f.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 46 }}><Icon name="file-text" color={c.soft} /><Txt style={{ flex: 1 }} numberOfLines={2}>{f.name}</Txt><Status tone={f.approved ? 'lake' : 'calm'}>{f.approved ? 'Approved' : 'Waiting'}</Status></View>)}
          <Field value={fileName} onChange={setFileName} placeholder="Name or link of the file" aria-label="Name or link of the file" onSubmitEditing={addFile} onBlur={addFile} returnKeyType="done" hint="Your client can approve it from their page." />
        </Section>
        <Section title="Agreed work">{p.scope.map((s) => <Txt key={s} color="soft">{s}</Txt>)}{!p.scope.length && <Txt color="soft">Nothing listed.</Txt>}</Section>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginLeft: -14 }}><Button small kind="plain" icon={p.done ? 'arrow-counter-clockwise' : 'check-circle'} onPress={() => act.finishProject(p.id, !p.done)}>{p.done ? 'Reopen project' : 'Finish project'}</Button><Button small kind="danger" icon="trash" onPress={() => { router.replace('/projects' as never); act.removeProject(p.id); }}>Delete</Button></View>
      </>} />
      <LogSheet open={log} onClose={() => setLog(false)} projectId={p.id} /><ExpenseSheet open={spend} onClose={() => setSpend(false)} projectId={p.id} />
      <SendSheet open={tell} onClose={() => setTell(false)} client={client} title={`Update ${first(client.name)}`} start={progressUpdate(p, first(client.name), d.profile.name)} subject={`${p.title}: update`} onSent={() => { act.update(p.id, progressUpdate(p, first(client.name), d.profile.name)); say('Update saved'); }} ask="Written from your finished tasks. Change anything you like." />
      <Sheet open={part} onClose={() => setPart(false)} title="Add a part" foot={<Button disabled={!title.trim()} onPress={() => { act.addMilestone(p.id, { title: title.trim(), amount, due: Date.now() + Math.max(1, days) * DAY }); setPart(false); }}>Add part</Button>}>
        <Field label="Name" value={title} onChange={setTitle} /><View style={{ flexDirection: 'row', gap: 12 }}><NumField style={{ flex: 1 }} label="Amount" prefix={p.currency} value={amount} onChange={setAmount} /><NumField style={{ flex: 1 }} label="Days from now" value={days} onChange={setDays} /></View>
      </Sheet>
    </Page>
  );
}
