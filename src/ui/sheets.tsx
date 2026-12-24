import * as Clipboard from 'expo-clipboard';
import { useEffect, useState } from 'react';
import { Image, Linking, View } from 'react-native';
import { aiReady, polish, readReceipt, tasksFrom } from '@/lib/ai';
import { checkCode, connected, linkFor, sendCode, signedIn } from '@/lib/cloud';
import { START_QUESTIONS } from '@/lib/draft';
import { DAY, money } from '@/lib/format';
import { pickReceipt } from '@/lib/pick';
import { jobPrice, neededRate } from '@/lib/price';
import type { ShareKind } from '@/lib/share';
import { canSpeak, useVoice } from '@/lib/voice';
import { invoiceTotal } from '@/lib/insight';
import type { Client, Craft, Currency, PayVia, Project, Source, Work } from '@/lib/types';
import { act, say, useStore } from '@/store';
import { useTheme } from '@/theme';
import { Button, Check, Choice, Field, IconButton, NumField, preview, Sheet, Switcher, tap, Toggle, Txt } from './kit';

export const VIAS = ['Mulya', 'PayPal', 'Stripe', 'Wise', 'Upwork', 'Fiverr', 'Bank'] as const;
export const CURRENCIES = ['USD', 'EUR', 'GBP', 'INR', 'AUD', 'CAD', 'AED'] as const;
export const SOURCES: readonly (readonly [Source, string])[] = [['direct', 'Direct'], ['referral', 'Referral'], ['linkedin', 'LinkedIn'], ['upwork', 'Upwork'], ['fiverr', 'Fiverr']];
export const CRAFTS: readonly (readonly [Craft, string])[] = [['software', 'Software'], ['design', 'Design'], ['video', 'Video'], ['cad', 'CAD'], ['writing', 'Writing']];

export async function copy(text: string, done = 'Copied') {
  try { await Clipboard.setStringAsync(text); say(done); return true; } catch { say("Couldn't copy. Select the text and copy it yourself."); return false; }
}

/** A text box you can also talk into, where the device allows it. */
export function VoiceField(p: Parameters<typeof Field>[0]) {
  const c = useTheme(), v = useVoice(p.value, p.onChange, say);
  if (!canSpeak()) return <Field {...p} />;
  return (
    <View style={{ gap: 8 }}>
      <Field {...p} />
      <Button small kind={v.on ? 'sun' : 'plain'} icon={v.on ? 'stop' : 'microphone'} onPress={() => (v.on ? v.stop() : void v.start())} style={{ alignSelf: 'flex-start', marginLeft: v.on ? 0 : -14, borderColor: c.line }}>{v.on ? 'Stop' : 'Speak instead'}</Button>
    </View>
  );
}

/** Shows the words first. They only leave through the person's own email or WhatsApp. */
export function SendSheet({ open, onClose, title, start, client, subject, onSent, ask, share, purpose }: {
  open: boolean; onClose: () => void; title: string; start: string | ((link: string) => string); client?: Client; subject: string; onSent?: (text: string) => void; ask?: string;
  /** What to make a private link for, so the client can open it. */
  share?: { kind: ShareKind; id: string }; purpose?: string;
}) {
  const make = (link: string) => (typeof start === 'string' ? start : start(link));
  const [text, setText] = useState(make('')), [went, setWent] = useState(false), [wait, setWait] = useState(false), profile = useStore((s) => s.profile);
  useEffect(() => {
    if (!open) return;
    setText(make('')); setWent(false);
    if (!share) return;
    let live = true;
    setWait(true);
    void linkFor(share.kind, share.id).then((url) => { if (live && url) setText((t) => (t === make('') ? make(url) : t)); }).finally(() => live && setWait(false));
    return () => { live = false; };
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const out = async (url: string) => { tap(true); setWent(true); try { await Linking.openURL(url); } catch { await copy(text, "Couldn't open that app, so the message is copied"); } };
  const phone = (client?.phone ?? '').replace(/\D/g, '');
  const better = async () => { setWait(true); try { setText(await polish(text, profile, purpose ?? title)); } catch (e) { say((e as Error).message); } setWait(false); };
  return (
    <Sheet open={open} onClose={onClose} title={title} foot={
      went && onSent
        ? <><Txt as="medium">Did you send it?</Txt><View style={{ flexDirection: 'row', gap: 10 }}><Button onPress={() => { onSent(text); onClose(); }} style={{ flex: 1 }}>Yes, sent</Button><Button kind="quiet" onPress={() => setWent(false)} style={{ flex: 1 }}>Not yet</Button></View></>
        : preview ? <><Button icon="copy" onPress={async () => { await copy(text); setWent(true); }}>Copy message</Button><Txt as="small" color="faint" center>Email and WhatsApp buttons work in the real app, not in this preview.</Txt></>
        : <><View style={{ flexDirection: 'row', gap: 10 }}><Button disabled={wait} icon="envelope-simple" style={{ flex: 1 }} onPress={() => out(`mailto:${client?.email ?? ''}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`)}>Email</Button><Button disabled={wait} icon="whatsapp-logo" kind="quiet" style={{ flex: 1 }} onPress={() => out(`https://wa.me/${phone}?text=${encodeURIComponent(text)}`)}>WhatsApp</Button></View><Button kind="plain" icon="copy" disabled={wait} onPress={async () => { if (await copy(text)) setWent(true); }}>Copy message</Button></>}>
      {ask && <Txt color="soft">{ask}</Txt>}
      <Field label="Message" value={text} onChange={setText} lines={7} />
      {aiReady() && <Button small kind="plain" icon="note-pencil" disabled={wait} onPress={better} style={{ alignSelf: 'flex-start', marginLeft: -14, marginTop: -10 }}>{wait ? 'One moment…' : 'Improve the wording'}</Button>}
      {share && connected && !signedIn() && <Txt as="small" color="faint">Sign in from Settings to include a private link your client can open.</Txt>}
    </Sheet>
  );
}

const FEES: Partial<Record<PayVia, number>> = { Upwork: 0.1, Fiverr: 0.2, PayPal: 0.045, Stripe: 0.04, Mulya: 0.02, Wise: 0.01 };
export function PaidSheet({ invoiceId, onClose }: { invoiceId: string | null; onClose: () => void }) {
  const inv = useStore((s) => s.invoices.find((i) => i.id === invoiceId));
  const [keep, setKeep] = useState(inv);
  const [via, setVia] = useState<PayVia>('Mulya'), [fee, setFee] = useState(0);
  useEffect(() => { if (inv) { setKeep(inv); setFee(Math.round(invoiceTotal(inv) * (FEES[via] ?? 0) * 100) / 100); } }, [inv?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!keep) return null;
  const total = invoiceTotal(keep);
  return (
    <Sheet open={!!inv} onClose={onClose} title={`${money(total, keep.currency)} arrived`} foot={<Button onPress={() => { act.paid(keep.id, via, Math.min(fee, total)); onClose(); }}>Add payment</Button>}>
      <View style={{ gap: 10 }}><Txt as="medium" color="soft">How was it paid?</Txt><Choice label="How was it paid?" value={via} options={VIAS.map((v) => [v, v] as const)} onChange={(v) => { setVia(v); setFee(Math.round(total * (FEES[v] ?? 0) * 100) / 100); }} /></View>
      <NumField label="Fee they kept" value={fee} onChange={setFee} prefix={keep.currency} hint="This is a rough guess. Change it to match your statement." />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Txt color="soft">You keep</Txt><Txt as="strong">{money(Math.max(0, total - fee), keep.currency, true)}</Txt></View>
    </Sheet>
  );
}

export function PlatformSheet({ open, onClose, client }: { open: boolean; onClose: () => void; client: Client }) {
  const projects = useStore((s) => s.projects).filter((p) => p.clientId === client.id && !p.done);
  const via: PayVia = client.source === 'fiverr' ? 'Fiverr' : 'Upwork';
  const [amount, setAmount] = useState(0), [fee, setFee] = useState(0), [title, setTitle] = useState('Weekly hours');
  useEffect(() => { if (open) { setAmount(0); setFee(0); } }, [open]);
  return (
    <Sheet open={open} onClose={onClose} title={`${via} payment`} foot={<Button disabled={amount <= 0} onPress={() => { act.platformPay({ clientId: client.id, projectId: projects[0]?.id, title: title.trim() || 'Work', amount, fee: Math.min(fee, amount), via, currency: client.currency }); onClose(); }}>Add payment</Button>}>
      <Field label="What was it for?" value={title} onChange={setTitle} />
      <View style={{ flexDirection: 'row', gap: 12 }}><NumField style={{ flex: 1 }} label="Amount" prefix={client.currency} value={amount} onChange={(n) => { setAmount(n); setFee(Math.round(n * (FEES[via] ?? 0) * 100) / 100); }} /><NumField style={{ flex: 1 }} label={`${via} fee`} prefix={client.currency} value={fee} onChange={setFee} /></View>
      <Txt as="small" color="faint">The fee is a guess. Change it to match your {via} statement.</Txt>
    </Sheet>
  );
}

export function ClientSheet({ open, onClose, onDone, client }: { open: boolean; onClose: () => void; onDone?: (id: string) => void; client?: Client }) {
  const home = useStore((s) => s.profile.currency), others = useStore((s) => s.clients).filter((c) => c.id !== client?.id && !c.lead);
  const blank = { name: '', company: '', email: '', phone: '', source: 'direct' as Source, currency: home as Currency, note: '', leadValue: 0, referredBy: '' };
  const [f, setF] = useState(blank);
  useEffect(() => { if (open) setF(client ? { ...blank, ...client, leadValue: client.leadValue ?? 0, referredBy: client.referredBy ?? '' } : blank); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const put = (p: Partial<typeof f>) => setF((x) => ({ ...x, ...p }));
  return (
    <Sheet open={open} onClose={onClose} title={client ? 'Client details' : 'New client'} foot={<Button disabled={!f.name.trim() && !f.company.trim()} onPress={() => {
      const v = { ...f, name: f.name.trim() || f.company.trim(), company: f.company.trim(), leadValue: f.leadValue || undefined, referredBy: (f.source === 'referral' && f.referredBy) || undefined };
      if (client) { act.editClient(client.id, v); onClose(); } else { const id = act.client(v); onClose(); onDone?.(id); }
    }}>{client ? 'Save' : 'Add client'}</Button>}>
      <View style={{ flexDirection: 'row', gap: 12 }}><Field style={{ flex: 1 }} label="Name" value={f.name} onChange={(name) => put({ name })} autoComplete="off" /><Field style={{ flex: 1 }} label="Company" value={f.company} onChange={(company) => put({ company })} /></View>
      <Field label="Email" value={f.email} onChange={(email) => put({ email })} inputMode="email" autoCapitalize="none" />
      <Field label="WhatsApp number" value={f.phone} onChange={(phone) => put({ phone })} inputMode="tel" placeholder="With country code" />
      <View style={{ gap: 10 }}><Txt as="medium" color="soft">Where did they come from?</Txt><Choice label="Where did they come from?" value={f.source} options={SOURCES} onChange={(source) => put({ source })} />{f.source === 'upwork' && <Txt as="small" color="faint">Work from Upwork stays on Upwork. You can track time and payments here, but not send links or invoices.</Txt>}{f.source === 'referral' && others.length > 0 && <><Txt as="medium" color="soft" style={{ marginTop: 6 }}>Who sent them?</Txt><Choice label="Who sent them?" value={f.referredBy} options={others.map((x) => [x.id, x.company || x.name] as const)} onChange={(referredBy) => put({ referredBy })} /></>}</View>
      <View style={{ gap: 10 }}><Txt as="medium" color="soft">They pay in</Txt><Choice label="They pay in" value={f.currency} options={CURRENCIES.map((x) => [x, x] as const)} onChange={(currency) => put({ currency })} /></View>
      <Field label="Notes" value={f.note} onChange={(note) => put({ note })} lines={2} />
    </Sheet>
  );
}

const KINDS = ['Software', 'Assets', 'Equipment', 'Workspace', 'Travel', 'Other'] as const;
export function ExpenseSheet({ open, onClose, projectId }: { open: boolean; onClose: () => void; projectId?: string }) {
  const home = useStore((s) => s.profile.currency);
  const blank = { title: '', amount: 0, category: 'Software', currency: home, at: 0, receipt: '' };
  const [f, setF] = useState(blank), [busy, setBusy] = useState(false);
  useEffect(() => { if (open) setF(blank); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const put = (p: Partial<typeof f>) => setF((x) => ({ ...x, ...p }));
  const scan = async (from: 'camera' | 'library') => {
    try {
      const photo = await pickReceipt(from);
      if (!photo) return;
      put({ receipt: photo.uri });
      if (!aiReady()) return;
      setBusy(true);
      const r = await readReceipt(photo.base64);
      if (!r.amount) { say("Couldn't read that receipt. Fill it in yourself"); return; }
      const day = Date.parse(`${r.date}T12:00:00`);
      put({ title: r.title, amount: r.amount, category: r.category, currency: (CURRENCIES as readonly string[]).includes(r.currency) ? (r.currency as Currency) : home, at: day > 0 && day <= Date.now() ? day : 0 });
    } catch (e) { say((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <Sheet open={open} onClose={onClose} title="New expense" foot={<Button disabled={busy || f.amount <= 0 || !f.title.trim()} onPress={() => { act.expense({ title: f.title.trim(), amount: f.amount, currency: f.currency, category: f.category, projectId, receipt: f.receipt || undefined, ...(f.at ? { at: f.at } : null) }); onClose(); }}>Add expense</Button>}>
      {!preview && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        {!!f.receipt && <Image source={{ uri: f.receipt }} alt="Receipt" style={{ width: 52, height: 52, borderRadius: 12 }} />}
        <Button small kind="quiet" icon="camera" disabled={busy} onPress={() => scan('camera')}>{busy ? 'Reading it…' : 'Photograph receipt'}</Button><Button small kind="plain" icon="image" disabled={busy} onPress={() => scan('library')}>Choose photo</Button>
      </View>}
      <Field label="What did you buy?" value={f.title} onChange={(title) => put({ title })} />
      <NumField label="Amount" prefix={f.currency} value={f.amount} onChange={(amount) => put({ amount })} />
      <Choice label="Type" value={f.category} options={KINDS.map((x) => [x, x] as const)} onChange={(category) => put({ category })} />
    </Sheet>
  );
}

/** Email, then a code. No password to forget. */
export function SignInSheet({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone?: () => void }) {
  const [email, setEmail] = useState(''), [code, setCode] = useState(''), [step, setStep] = useState<'email' | 'code'>('email'), [busy, setBusy] = useState(false), [wrong, setWrong] = useState('');
  useEffect(() => { if (open) { setStep('email'); setCode(''); setWrong(''); } }, [open]);
  const go = async () => {
    setBusy(true); setWrong('');
    try { if (step === 'email') { await sendCode(email); setStep('code'); } else { await checkCode(email, code); onClose(); say("You're signed in"); onDone?.(); } }
    catch (e) { const t = String((e as Error).message); setWrong(/rate|seconds/i.test(t) ? 'Too many tries. Wait a minute, then try again.' : step === 'code' ? "That code didn't work. Check it, or ask for a new one." : "Couldn't send the code. Check the email address and your connection."); }
    setBusy(false);
  };
  return (
    <Sheet open={open} onClose={onClose} title={step === 'email' ? 'Sign in or create an account' : 'Check your email'} width={440} foot={<><Button disabled={busy || (step === 'email' ? !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim()) : code.trim().length < 6)} onPress={go}>{busy ? 'One moment…' : step === 'email' ? 'Email me a code' : 'Sign in'}</Button>{step === 'code' && <Button kind="plain" onPress={() => setStep('email')}>Use another email</Button>}</>}>
      <Txt color="soft">{step === 'email' ? 'Your work is saved online, stays the same on every device, and your clients get real links.' : `We sent a code to ${email.trim()}. It can take a minute, and it may be in spam.`}</Txt>
      {step === 'email' ? <Field label="Email" value={email} onChange={setEmail} inputMode="email" autoCapitalize="none" autoComplete="email" onSubmitEditing={go} /> : <Field label="Code" value={code} onChange={(v) => setCode(v.replace(/\D/g, '').slice(0, 8))} inputMode="numeric" autoComplete="one-time-code" onSubmitEditing={go} />}
      {!!wrong && <Txt role="alert" color="red">{wrong}</Txt>}
    </Sheet>
  );
}

/** Two honest answers: what to charge for this job, and what your rate has to be. */
export function CalcSheet({ open, onClose, currency, rate, onUse }: { open: boolean; onClose: () => void; currency: Currency; rate: number; onUse?: (price: number) => void }) {
  const p = useStore((s) => s.profile);
  const [view, setView] = useState<'job' | 'rate'>('job'), [j, setJ] = useState({ hours: 30, rate, buffer: 15, rush: false, fee: 0 }), [r, setR] = useState({ takeHome: p.goal, costs: 0, tax: p.taxPercent, hoursWeek: 25, weeksOff: 5 });
  useEffect(() => { if (open) { setJ((x) => ({ ...x, rate: Math.round(rate) })); setView('job'); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const a = jobPrice(j), need = neededRate(r), row = (k: string, v: number) => v > 0 && <View key={k} style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Txt color="soft">{k}</Txt><Txt as="medium">{money(Math.round(v), currency)}</Txt></View>;
  return (
    <Sheet open={open} onClose={onClose} title="What should I charge?" foot={view === 'job' ? (onUse ? <Button disabled={!a.price} onPress={() => { onUse(a.price); onClose(); }}>{`Use ${money(a.price, currency)}`}</Button> : <Button kind="quiet" onPress={onClose}>Done</Button>) : <Button onPress={() => { act.profile({ rate: need }); say('Your rate is updated'); onClose(); }}>{`Use ${money(need, p.currency)} an hour`}</Button>}>
      <Switcher label="Calculator" value={view} options={[['job', 'This job'], ['rate', 'My rate']]} onChange={setView} />
      {view === 'job' ? <>
        <View><Txt as="display">{money(a.price, currency)}</Txt><Txt color="soft">{j.fee ? `You keep about ${money(Math.round(a.price - a.fee), currency)}` : 'A fair price for this job'}</Txt></View>
        <View style={{ flexDirection: 'row', gap: 12 }}><NumField style={{ flex: 1 }} label="Hours" value={j.hours} onChange={(hours) => setJ({ ...j, hours })} /><NumField style={{ flex: 1 }} label="Rate" prefix={currency} value={j.rate} onChange={(x) => setJ({ ...j, rate: x })} /></View>
        <View style={{ flexDirection: 'row', gap: 12 }}><NumField style={{ flex: 1 }} label="Room for surprises" suffix="%" value={j.buffer} onChange={(buffer) => setJ({ ...j, buffer })} /><NumField style={{ flex: 1 }} label="Platform fee" suffix="%" value={j.fee} onChange={(fee) => setJ({ ...j, fee })} /></View>
        <Toggle label="It's a rush" hint="Adds a quarter" on={j.rush} onChange={(rush) => setJ({ ...j, rush })} />
        <View style={{ gap: 7 }}>{[row('Your time', a.work), row('Room for surprises', a.extra), row('Rush', a.rush), row('Platform keeps', a.fee)]}</View>
      </> : <>
        <View><Txt as="display">{money(need, p.currency)}</Txt><Txt color="soft">an hour, to take home {money(r.takeHome, p.currency)} a month</Txt></View>
        <View style={{ flexDirection: 'row', gap: 12 }}><NumField style={{ flex: 1 }} label="Take home" prefix={p.currency} value={r.takeHome} onChange={(takeHome) => setR({ ...r, takeHome })} /><NumField style={{ flex: 1 }} label="Monthly costs" prefix={p.currency} value={r.costs} onChange={(costs) => setR({ ...r, costs })} /></View>
        <View style={{ flexDirection: 'row', gap: 12 }}><NumField style={{ flex: 1 }} label="Paid hours a week" value={r.hoursWeek} onChange={(hoursWeek) => setR({ ...r, hoursWeek })} /><NumField style={{ flex: 1 }} label="Weeks off a year" value={r.weeksOff} onChange={(weeksOff) => setR({ ...r, weeksOff })} /></View>
        <NumField label="Tax" suffix="%" value={r.tax} onChange={(tax) => setR({ ...r, tax })} hint="Count only hours clients pay for. Admin and finding work take the rest." />
      </>}
    </Sheet>
  );
}

/** Rough notes in, ticked tasks out. Nothing is added until you say so. */
export function NotesSheet({ open, onClose, project, onMessage }: { open: boolean; onClose: () => void; project: Project; onMessage: (text: string) => void }) {
  const [notes, setNotes] = useState(''), [found, setFound] = useState<{ t: string; on: boolean }[] | null>(null), [message, setMessage] = useState(''), [busy, setBusy] = useState(false);
  const live = project.milestones.filter((m) => !m.done), [to, setTo] = useState('');
  useEffect(() => { if (open) { setNotes(''); setFound(null); setMessage(''); setTo(live[0]?.id ?? project.milestones.at(-1)?.id ?? ''); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const read = async () => { setBusy(true); const r = await tasksFrom(notes, project.title); setFound(r.tasks.map((t) => ({ t, on: true }))); setMessage(r.message); setBusy(false); };
  const picked = found?.filter((x) => x.on && x.t.trim()) ?? [];
  return (
    <Sheet open={open} onClose={onClose} title={found ? 'Add these tasks?' : 'Turn notes into tasks'} foot={found ? <><Button disabled={!picked.length || !to} onPress={() => { act.addTasks(project.id, to, picked.map((x) => x.t.trim())); onClose(); if (message) onMessage(message); }}>{picked.length === 1 ? 'Add 1 task' : `Add ${picked.length} tasks`}</Button><Button kind="plain" onPress={() => setFound(null)}>Back to notes</Button></> : <Button disabled={busy || notes.trim().length < 6} onPress={read}>{busy ? 'Reading…' : 'Find the tasks'}</Button>}>
      {!found ? <VoiceField value={notes} onChange={setNotes} lines={9} placeholder="Paste or speak your meeting notes" aria-label="Meeting notes" /> : <>
        {!found.length && <Txt color="soft">No clear tasks in there. Start lines with what to do, like “Send the logo files”.</Txt>}
        <View>{found.map((x, i) => <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><Check on={x.on} label={x.t} onPress={() => setFound(found.map((y, n) => (n === i ? { ...y, on: !y.on } : y)))} /><Field bare lines={1} style={{ flex: 1 }} value={x.t} aria-label={`Task ${i + 1}`} onChange={(t) => setFound(found.map((y, n) => (n === i ? { ...y, t } : y)))} /></View>)}</View>
        {live.length > 1 && <View style={{ gap: 10 }}><Txt as="medium" color="soft">Add them to</Txt><Choice label="Add them to" value={to} options={live.map((m) => [m.id, m.title] as const)} onChange={setTo} /></View>}
      </>}
    </Sheet>
  );
}

export function QuestionsSheet({ open, onClose, project }: { open: boolean; onClose: () => void; project: Project }) {
  const c = useTheme(), craft = useStore((s) => s.profile.craft), [qs, setQs] = useState<string[]>([]);
  useEffect(() => { if (open) setQs(project.questions.length ? project.questions.map((q) => q.q) : START_QUESTIONS[craft]); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Sheet open={open} onClose={onClose} title="Questions for your client" foot={<Button onPress={() => { act.questions(project.id, qs.map((q) => q.trim()).filter(Boolean)); onClose(); }}>Save questions</Button>}>
      <Txt color="soft">They answer on their page, in their own time, so you don't have to chase details by email.</Txt>
      <View>{qs.map((q, i) => <View key={i} style={{ flexDirection: 'row', alignItems: 'center' }}><Field bare lines={1} style={{ flex: 1 }} value={q} aria-label={`Question ${i + 1}`} onChange={(v) => setQs(qs.map((x, n) => (n === i ? v : x)))} /><IconButton icon="x" size={34} color={c.faint} label="Remove question" onPress={() => setQs(qs.filter((_, n) => n !== i))} /></View>)}<Button kind="plain" small icon="plus" onPress={() => setQs([...qs, ''])} style={{ alignSelf: 'flex-start', marginLeft: -14 }}>Add a question</Button></View>
    </Sheet>
  );
}

export function WorkSheet({ open, onClose, work, start }: { open: boolean; onClose: () => void; work?: Work; start?: Partial<Work> }) {
  const blank = { title: '', client: '', result: '', story: '', link: '' }, [f, setF] = useState(blank);
  useEffect(() => { if (open) setF({ ...blank, ...start, ...work }); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const put = (p: Partial<typeof f>) => setF((x) => ({ ...x, ...p }));
  return (
    <Sheet open={open} onClose={onClose} title={work ? 'Past work' : 'Add past work'} foot={<><Button disabled={!f.title.trim()} onPress={() => { if (work) act.editWork(work.id, f); else { act.work({ ...f, title: f.title.trim(), projectId: start?.projectId }); say('Added to your showcase'); } onClose(); }}>{work ? 'Save' : 'Add to showcase'}</Button>{work && <Button kind="danger" icon="trash" onPress={() => { act.removeWork(work.id); onClose(); }}>Delete</Button>}</>}>
      <View style={{ flexDirection: 'row', gap: 12 }}><Field style={{ flex: 1 }} label="What was it?" value={f.title} onChange={(title) => put({ title })} /><Field style={{ flex: 1 }} label="Who for?" value={f.client} onChange={(client) => put({ client })} /></View>
      <Field label="Best result" value={f.result} onChange={(result) => put({ result })} hint="One line, with a number if you have a real one." />
      <Field label="The story" value={f.story} onChange={(story) => put({ story })} lines={5} />
      <Field label="Link" value={f.link} onChange={(link) => put({ link })} inputMode="url" autoCapitalize="none" placeholder="https://" />
    </Sheet>
  );
}

export function LogSheet({ open, onClose, projectId }: { open: boolean; onClose: () => void; projectId: string }) {
  const [h, setH] = useState(1), [m, setM] = useState(0), [note, setNote] = useState('');
  useEffect(() => { if (open) { setH(1); setM(0); setNote(''); } }, [open]);
  const total = Math.round(h * 60 + m);
  return (
    <Sheet open={open} onClose={onClose} title="Log time" width={440} foot={<Button disabled={total < 1} onPress={() => { act.log(projectId, total, note.trim()); onClose(); }}>Log time</Button>}>
      <View style={{ flexDirection: 'row', gap: 12 }}><NumField style={{ flex: 1 }} label="Hours" value={h} onChange={setH} /><NumField style={{ flex: 1 }} label="Minutes" value={m} onChange={setM} /></View>
      <Field label="What did you work on?" value={note} onChange={setNote} />
    </Sheet>
  );
}

export function ProjectSheet({ open, onClose, onDone, clientId }: { open: boolean; onClose: () => void; onDone: (id: string) => void; clientId?: string }) {
  const clients = useStore((s) => s.clients);
  const [who, setWho] = useState(clientId ?? ''), [title, setTitle] = useState(''), [price, setPrice] = useState(0), [days, setDays] = useState(30), [scope, setScope] = useState('');
  useEffect(() => { if (open) { setWho(clientId ?? clients[0]?.id ?? ''); setTitle(''); setPrice(0); setScope(''); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const c = clients.find((x) => x.id === who);
  return (
    <Sheet open={open} onClose={onClose} title="New project" foot={<Button disabled={!c || !title.trim()} onPress={() => { const id = act.project({ clientId: who, title: title.trim(), price, currency: c!.currency, dueAt: Date.now() + Math.max(1, days) * DAY, scope: scope.split('\n').map((s) => s.trim()).filter(Boolean) }); onClose(); onDone(id); }}>Create project</Button>}>
      {clients.length ? <View style={{ gap: 10 }}><Txt as="medium" color="soft">Who is it for?</Txt><Choice label="Who is it for?" value={who} options={clients.map((x) => [x.id, x.company || x.name] as const)} onChange={setWho} /></View> : <Txt color="soft">Add a client first, then create the project.</Txt>}
      <Field label="Project name" value={title} onChange={setTitle} />
      <View style={{ flexDirection: 'row', gap: 12 }}><NumField style={{ flex: 1 }} label="Price" prefix={c?.currency ?? ''} value={price} onChange={setPrice} /><NumField style={{ flex: 1 }} label="Days to finish" value={days} onChange={setDays} /></View>
      <Field label="What's included" value={scope} onChange={setScope} lines={3} placeholder="One thing on each line" hint="Scope guard checks new requests against this list." />
    </Sheet>
  );
}
