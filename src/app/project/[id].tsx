import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { story } from '@/lib/ai';
import { connected, signedIn, upload } from '@/lib/cloud';
import { askPraise, checkScope, progressUpdate, soft, withLink, type ScopeResult } from '@/lib/draft';
import { convert, DAY, first, hours, money, near } from '@/lib/format';
import { minutesOn, nextMilestone, progress, projectPrice, realRate } from '@/lib/insight';
import { pickFile } from '@/lib/pick';
import { filesOpen } from '@/lib/share';
import type { Client, Milestone, Project, Work } from '@/lib/types';
import { act, say, useStore } from '@/store';
import { useGutter, useTheme, useWide } from '@/theme';
import { Button, Check, Field, Icon, IconButton, NumField, preview, Section, Sheet, Switcher, Tap, Toggle, Txt } from '@/ui/kit';
import { Back, Page, Split } from '@/ui/shell';
import { ExpenseSheet, LogSheet, NotesSheet, QuestionsSheet, SendSheet, WorkSheet } from '@/ui/sheets';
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
        purpose="Answering a request that may be extra work"
        onSent={(said) => { act.update(p.id, said); if (r!.verdict === 'extra') { act.extra(p.id, r!.name, r!.price); say('Extra saved. Waiting for their yes'); } if (r!.verdict === 'revision') act.revision(p.id); setText(''); setR(null); }} />
      {p.extras.map((x) => (
        <View key={x.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 6 }}>
          <View style={{ flex: 1, minWidth: 0 }}><Txt as="medium" numberOfLines={2}>{x.request}</Txt><Txt as="small" color="soft">{fmt(x.price)}, {x.status === 'accepted' ? 'agreed' : 'waiting for their yes'}</Txt></View>
          {x.status === 'waiting' && <Button small kind="quiet" onPress={() => { act.acceptExtra(p.id, x.id); act.addMilestone(p.id, { title: x.request, amount: 0, due: Date.now() + 7 * DAY }); router.push(`/invoice/${act.invoice({ clientId: p.clientId, projectId: p.id, currency: p.currency, items: [{ title: x.request, amount: x.price }] })}` as never); }}>They said yes</Button>}
        </View>
      ))}
    </Section>
  );
}

function Files({ p }: { p: Project }) {
  const c = useTheme(), [name, setName] = useState(''), [busy, setBusy] = useState(false), open = useStore((s) => filesOpen(s, p));
  const online = connected && signedIn();
  const add = () => { if (name.trim()) { const t = name.trim(); act.file(p.id, { name: t.replace(/^https?:\/\/(www\.)?/, '').slice(0, 80), url: /^https?:\/\//.test(t) ? t : undefined }); setName(''); } };
  const choose = async () => {
    try {
      const f = await pickFile();
      if (!f) return;
      if (f.size > 25 * 1024 * 1024) { say('Files can be up to 25 MB. Add a link for bigger ones'); return; }
      if (!online) { act.file(p.id, { name: f.name, size: f.size }); return; }
      setBusy(true);
      const up = await upload(f.name, await f.read(), f.type);
      act.file(p.id, { name: f.name, size: f.size, ...up });
    } catch { say("That file didn't upload. Try again"); } finally { setBusy(false); }
  };
  return (
    <Section title="Files to approve" side={!preview ? <Button kind="plain" small icon="paperclip" disabled={busy} onPress={choose}>{busy ? 'Uploading…' : 'Add file'}</Button> : undefined}>
      {p.files.map((f) => (
        <View key={f.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 50 }}>
          <Icon name="file-text" color={c.soft} />
          <View style={{ flex: 1, minWidth: 0, marginLeft: 6 }}><Txt numberOfLines={2}>{f.name}</Txt><Txt as="small" color="faint">{f.approved ? 'Approved' : f.locked && !open ? 'Opens for them once everything is paid' : 'Waiting for approval'}</Txt></View>
          <IconButton size={38} icon={f.locked ? 'lock-simple' : 'lock-simple-open'} color={f.locked ? c.ink : c.faint} label={f.locked ? `Let them open ${f.name} now` : `Keep ${f.name} locked until everything is paid`} onPress={() => { act.editFile(p.id, f.id, { locked: !f.locked }); say(f.locked ? 'They can open it now' : 'Locked until everything is paid'); }} />
          <IconButton size={38} icon="x" color={c.faint} label={`Remove ${f.name}`} onPress={() => { act.removeFile(p.id, f.id); }} />
        </View>
      ))}
      <Field value={name} onChange={setName} placeholder="Paste a link or type a file name" aria-label="Link or name of the file" onSubmitEditing={add} onBlur={add} returnKeyType="done" autoCapitalize="none" />
    </Section>
  );
}

function WrapUp({ p, client }: { p: Project; client: Client }) {
  const me = useStore((s) => s.profile), saved = useStore((s) => s.portfolio.find((w) => w.projectId === p.id));
  const [ask, setAsk] = useState(false), [own, setOwn] = useState(false), [text, setText] = useState(''), [draft, setDraft] = useState<Partial<Work> | null>(null), [busy, setBusy] = useState(false);
  const market = client.source === 'upwork', left = p.milestones.filter((m) => !m.done).length, unpaid = !useStore((s) => filesOpen(s, p));
  const write = async () => { setBusy(true); const r = await story(p, client); setDraft({ title: r.title, client: client.company || client.name, result: r.result, story: r.text, projectId: p.id }); setBusy(false); };
  return (<>
    <Split main={<>
      <Section title={p.done ? 'This project is finished' : 'Ready to finish?'}>
        <Txt color="soft">{p.done ? 'It moved to Finished. You can reopen it any time.' : [left ? `${left} ${left === 1 ? 'part is' : 'parts are'} still open.` : 'Every part is done.', unpaid ? 'Some of it is not billed or paid yet.' : 'Everything is paid.'].join(' ')}</Txt>
        <Button kind={p.done || left ? 'quiet' : 'main'} icon={p.done ? 'arrow-counter-clockwise' : 'check-circle'} onPress={() => act.finishProject(p.id, !p.done)} style={{ alignSelf: 'flex-start' }}>{p.done ? 'Reopen project' : 'Finish project'}</Button>
      </Section>
      <Section title="Testimonial">
        {p.praise ? <View style={{ gap: 8 }}><Txt style={{ fontSize: 18, lineHeight: 28, maxWidth: 600 }}>“{p.praise.text}”</Txt><Txt as="small" color="soft">{p.praise.by}</Txt><Toggle label="Show it on your enquiry page" on={p.praise.public} onChange={(on) => act.praise(p.id, { ...p.praise!, public: on })} /></View>
          : <><Txt color="soft">Ask while the good result is fresh.{p.askedPraise ? ` You asked ${near(p.askedPraise)}.` : ''}</Txt><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}><Button kind="quiet" icon="star" onPress={() => { act.editProject(p.id, { askedPraise: p.askedPraise ?? Date.now() }); setAsk(true); }}>{`Ask ${first(client.name)}`}</Button><Button kind="plain" onPress={() => { setText(''); setOwn(true); }}>Type one in</Button></View></>}
      </Section>
    </>} side={
      <Section title="Show it to the next client">
        <Txt color="soft">{saved ? 'This project is in your showcase.' : 'Turn it into a short case study you can attach to proposals.'}</Txt>
        {saved ? <Button kind="quiet" onPress={() => router.push('/showcase' as never)} style={{ alignSelf: 'flex-start' }}>Open showcase</Button> : <Button kind="quiet" icon="briefcase" disabled={busy} onPress={write} style={{ alignSelf: 'flex-start' }}>{busy ? 'Writing…' : 'Write a case study'}</Button>}
      </Section>
    } />
    <SendSheet open={ask} onClose={() => setAsk(false)} client={client} title={`Ask ${first(client.name)}`} subject={`A few words about ${p.title}`} share={market ? undefined : { kind: 'project', id: p.id }} purpose="Asking a happy client for a testimonial" start={(link) => askPraise(first(client.name), p.title, me.name, link)} onSent={() => say('Saved. Their words will show up here')} />
    <Sheet open={own} onClose={() => setOwn(false)} title="Add their words" foot={<Button disabled={!text.trim()} onPress={() => { act.praise(p.id, { text: text.trim(), by: [client.name, client.company].filter(Boolean).join(', '), public: false }); setOwn(false); }}>Save testimonial</Button>}><Txt color="soft">Copy it exactly as they wrote it, and ask before you show it to others.</Txt><Field label="What they said" value={text} onChange={setText} lines={4} /></Sheet>
    <WorkSheet open={!!draft} onClose={() => setDraft(null)} start={draft ?? undefined} />
  </>);
}

export default function ProjectPage() {
  const { id } = useLocalSearchParams<{ id: string }>(), c = useTheme(), wide = useWide(), d = useStore();
  const [tab, setTab] = useState<'plan' | 'client' | 'wrap'>('plan');
  const [log, setLog] = useState(false), [spend, setSpend] = useState(false), [part, setPart] = useState(false), [tell, setTell] = useState(''), [notes, setNotes] = useState(false), [ask, setAsk] = useState(false), [title, setTitle] = useState(''), [amount, setAmount] = useState(0), [days, setDays] = useState(14);
  const p = d.projects.find((x) => x.id === id), client = d.clients.find((x) => x.id === p?.clientId);
  if (!p || !client) return <Page title="Project not found" back="/projects"><Txt color="soft">It may have been deleted.</Txt></Page>;
  const on = d.timer?.projectId === p.id, rate = realRate(d, p), mins = minutesOn(p), market = client.source === 'upwork', waiting = p.updates.at(-1)?.from === 'client', answered = p.questions.filter((q) => q.a).length;
  const update = () => setTell(progressUpdate(p, first(client.name), d.profile.name));
  const facts = [['Time spent', on ? `${hours(mins)} + running` : hours(mins)], ['Agreed price', projectPrice(p) ? money(projectPrice(p), p.currency) : 'By the hour'], ['You really earn', rate ? `${money(rate, d.profile.currency)} an hour` : 'Shows after a payment'], ['Rounds of changes', p.revisions.limit ? `${p.revisions.used} of ${p.revisions.limit} used` : 'Not limited']];
  return (
    <Page top={<Head p={p} client={client} />}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'space-between', alignItems: 'center' }}>
        <Switcher label="Project" value={tab} options={[['plan', 'Plan'], ['client', waiting ? 'Client, 1 new' : 'Client'], ['wrap', 'Wrap up']]} onChange={setTab} />
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button small icon={on ? 'stop' : 'play'} onPress={() => (on ? act.stopTimer() : act.startTimer(p.id))}>{on ? 'Stop timer' : 'Start timer'}</Button>
          {!market && <Button small kind="quiet" icon="eye" onPress={() => router.push(`/view/project/${p.id}` as never)}>Client view</Button>}
        </View>
      </View>
      {tab === 'plan' && <Split main={
        <Section title="Plan" side={<View style={{ flexDirection: 'row' }}><Button kind="plain" small icon="list-checks" onPress={() => setNotes(true)}>{wide ? 'From notes' : 'Notes'}</Button><Button kind="plain" small icon="plus" onPress={() => { setTitle(''); setAmount(0); setPart(true); }}>{wide ? 'Add a part' : 'Part'}</Button></View>}>
          <View>{p.milestones.map((m, i) => <MilestoneBlock key={m.id} p={p} m={m} client={client} first={!i} />)}</View>
        </Section>
      } side={<>
        <Section title="Time and money" side={<Button kind="plain" small icon="plus" onPress={() => setLog(true)}>Log time</Button>}>
          <View style={{ gap: 12 }}>{facts.map(([k, v]) => <View key={k} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}><Txt color="soft">{k}</Txt><Txt as="medium" style={{ textAlign: 'right', flexShrink: 1 }}>{v}</Txt></View>)}<Button kind="plain" small icon="coins" onPress={() => setSpend(true)} style={{ alignSelf: 'flex-start', marginLeft: -14 }}>Add a cost</Button></View>
        </Section>
        <Section title="Agreed work">{p.scope.map((s) => <Txt key={s} color="soft">{s}</Txt>)}{!p.scope.length && <Txt color="soft">Nothing listed.</Txt>}</Section>
        <View style={{ alignItems: 'flex-start', marginLeft: -14 }}><Button small kind="danger" icon="trash" onPress={() => { router.replace('/projects' as never); act.removeProject(p.id); }}>Delete project</Button></View>
      </>} />}
      {tab === 'client' && <Split main={<>
        <Section title="Conversation" side={<Button kind="quiet" small icon="chat-text" onPress={update}>Send an update</Button>}>
          {!p.updates.length && <Txt color="soft">Updates you send are kept here, so you can always look back at what was said.</Txt>}
          <View style={{ gap: 16 }}>{[...p.updates].reverse().map((u) => (
            <View key={u.id} style={{ gap: 5 }}>
              <Txt as="small" color="faint">{u.from === 'me' ? 'You' : first(client.name)}, {near(u.at)}</Txt>
              <View style={{ backgroundColor: u.from === 'me' ? c.wash : c.shallow, borderRadius: 18, borderTopLeftRadius: 5, paddingHorizontal: 17, paddingVertical: 13, maxWidth: 620, alignSelf: 'flex-start' }}><Txt selectable>{u.text}</Txt></View>
            </View>
          ))}</View>
        </Section>
        {!market && <Section title="Questions" side={<Button kind="plain" small icon={p.questions.length ? 'pencil-simple' : 'plus'} onPress={() => setAsk(true)}>{p.questions.length ? 'Edit' : 'Ask questions'}</Button>}>
          {p.questions.length ? <View style={{ gap: 14 }}>{p.questions.map((q) => <View key={q.id} style={{ gap: 2 }}><Txt as="medium">{q.q}</Txt><Txt color={q.a ? 'soft' : 'faint'} selectable>{q.a || 'No answer yet'}</Txt></View>)}{answered < p.questions.length && <Button small kind="quiet" onPress={() => setTell('questions')} style={{ alignSelf: 'flex-start' }}>{`Send them to ${first(client.name)}`}</Button>}</View> : <Txt color="soft">Ask for logins, files and preferences once, in one place.</Txt>}
        </Section>}
      </>} side={<><ScopeGuard key={p.updates.length} p={p} client={client} />{!market && <Files p={p} />}</>} />}
      {tab === 'wrap' && <WrapUp p={p} client={client} />}
      <LogSheet open={log} onClose={() => setLog(false)} projectId={p.id} /><ExpenseSheet open={spend} onClose={() => setSpend(false)} projectId={p.id} />
      <NotesSheet open={notes} onClose={() => setNotes(false)} project={p} onMessage={(t) => setTimeout(() => setTell(t), 320)} /><QuestionsSheet open={ask} onClose={() => setAsk(false)} project={p} />
      <SendSheet open={!!tell} onClose={() => setTell('')} client={client} title={`Message ${first(client.name)}`} subject={p.title} share={market ? undefined : { kind: 'project', id: p.id }} purpose="A progress update to a client"
        start={(link) => (tell === 'questions' ? `Hi ${first(client.name)}, I have a few questions so I can keep ${soft(p.title)} moving${link ? `. You can answer them here: ${link}` : `:\n\n${p.questions.filter((q) => !q.a).map((q) => `- ${q.q}`).join('\n')}`}\n\n${d.profile.name}` : withLink(tell, 'Everything is here:', link))}
        onSent={(text) => { act.update(p.id, text); say('Saved to the conversation'); }} />
      <Sheet open={part} onClose={() => setPart(false)} title="Add a part" foot={<Button disabled={!title.trim()} onPress={() => { act.addMilestone(p.id, { title: title.trim(), amount, due: Date.now() + Math.max(1, days) * DAY }); setPart(false); }}>Add part</Button>}>
        <Field label="Name" value={title} onChange={setTitle} /><View style={{ flexDirection: 'row', gap: 12 }}><NumField style={{ flex: 1 }} label="Amount" prefix={p.currency} value={amount} onChange={setAmount} /><NumField style={{ flex: 1 }} label="Days from now" value={days} onChange={setDays} /></View>
      </Sheet>
    </Page>
  );
}
