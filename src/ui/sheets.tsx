import * as Clipboard from 'expo-clipboard';
import { useEffect, useState } from 'react';
import { Linking, View } from 'react-native';
import { DAY, money } from '@/lib/format';
import { invoiceTotal } from '@/lib/insight';
import type { Client, Craft, Currency, PayVia, Source } from '@/lib/types';
import { act, say, useStore } from '@/store';
import { Button, Choice, Field, NumField, preview, Sheet, tap, Txt } from './kit';

export const VIAS = ['Mulya', 'PayPal', 'Stripe', 'Wise', 'Upwork', 'Fiverr', 'Bank'] as const;
export const CURRENCIES = ['USD', 'EUR', 'GBP', 'INR', 'AUD', 'CAD', 'AED'] as const;
export const SOURCES: readonly (readonly [Source, string])[] = [['direct', 'Direct'], ['referral', 'Referral'], ['linkedin', 'LinkedIn'], ['upwork', 'Upwork'], ['fiverr', 'Fiverr']];
export const CRAFTS: readonly (readonly [Craft, string])[] = [['software', 'Software'], ['design', 'Design'], ['video', 'Video'], ['cad', 'CAD'], ['writing', 'Writing']];

export async function copy(text: string, done = 'Copied') {
  try { await Clipboard.setStringAsync(text); say(done); return true; } catch { say("Couldn't copy. Select the text and copy it yourself."); return false; }
}

/** Shows the words first. They only leave through the person's own email or WhatsApp. */
export function SendSheet({ open, onClose, title, start, client, subject, onSent, ask }: { open: boolean; onClose: () => void; title: string; start: string; client?: Client; subject: string; onSent?: () => void; ask?: string }) {
  const [text, setText] = useState(start);
  const [went, setWent] = useState(false);
  useEffect(() => { if (open) { setText(start); setWent(false); } }, [open, start]);
  const out = async (url: string) => { tap(true); setWent(true); try { await Linking.openURL(url); } catch { await copy(text, "Couldn't open that app, so the message is copied"); } };
  const phone = (client?.phone ?? '').replace(/\D/g, '');
  return (
    <Sheet open={open} onClose={onClose} title={title} foot={
      went && onSent
        ? <><Txt as="medium">Did you send it?</Txt><View style={{ flexDirection: 'row', gap: 10 }}><Button onPress={() => { onSent(); onClose(); }} style={{ flex: 1 }}>Yes, sent</Button><Button kind="quiet" onPress={() => setWent(false)} style={{ flex: 1 }}>Not yet</Button></View></>
        : preview ? <><Button icon="copy" onPress={async () => { await copy(text); setWent(true); }}>Copy message</Button><Txt as="small" color="faint" center>Email and WhatsApp buttons work in the real app, not in this preview.</Txt></>
        : <><View style={{ flexDirection: 'row', gap: 10 }}><Button icon="envelope-simple" style={{ flex: 1 }} onPress={() => out(`mailto:${client?.email ?? ''}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`)}>Email</Button><Button icon="whatsapp-logo" kind="quiet" style={{ flex: 1 }} onPress={() => out(`https://wa.me/${phone}?text=${encodeURIComponent(text)}`)}>WhatsApp</Button></View><Button kind="plain" icon="copy" onPress={async () => { if (await copy(text)) setWent(true); }}>Copy message</Button></>}>
      {ask && <Txt color="soft">{ask}</Txt>}
      <Field label="Message" value={text} onChange={setText} lines={7} />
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
  const home = useStore((s) => s.profile.currency);
  const blank = { name: '', company: '', email: '', phone: '', source: 'direct' as Source, currency: home as Currency, note: '', leadValue: 0 };
  const [f, setF] = useState(blank);
  useEffect(() => { if (open) setF(client ? { ...blank, ...client, leadValue: client.leadValue ?? 0 } : blank); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const put = (p: Partial<typeof f>) => setF((x) => ({ ...x, ...p }));
  return (
    <Sheet open={open} onClose={onClose} title={client ? 'Client details' : 'New client'} foot={<Button disabled={!f.name.trim() && !f.company.trim()} onPress={() => {
      const v = { ...f, name: f.name.trim() || f.company.trim(), company: f.company.trim(), leadValue: f.leadValue || undefined };
      if (client) { act.editClient(client.id, v); onClose(); } else { const id = act.client(v); onClose(); onDone?.(id); }
    }}>{client ? 'Save' : 'Add client'}</Button>}>
      <View style={{ flexDirection: 'row', gap: 12 }}><Field style={{ flex: 1 }} label="Name" value={f.name} onChange={(name) => put({ name })} autoComplete="off" /><Field style={{ flex: 1 }} label="Company" value={f.company} onChange={(company) => put({ company })} /></View>
      <Field label="Email" value={f.email} onChange={(email) => put({ email })} inputMode="email" autoCapitalize="none" />
      <Field label="WhatsApp number" value={f.phone} onChange={(phone) => put({ phone })} inputMode="tel" placeholder="With country code" />
      <View style={{ gap: 10 }}><Txt as="medium" color="soft">Where did they come from?</Txt><Choice label="Where did they come from?" value={f.source} options={SOURCES} onChange={(source) => put({ source })} />{f.source === 'upwork' && <Txt as="small" color="faint">Work from Upwork stays on Upwork. You can track time and payments here, but not send links or invoices.</Txt>}</View>
      <View style={{ gap: 10 }}><Txt as="medium" color="soft">They pay in</Txt><Choice label="They pay in" value={f.currency} options={CURRENCIES.map((x) => [x, x] as const)} onChange={(currency) => put({ currency })} /></View>
      <Field label="Notes" value={f.note} onChange={(note) => put({ note })} lines={2} />
    </Sheet>
  );
}

export function ExpenseSheet({ open, onClose, projectId }: { open: boolean; onClose: () => void; projectId?: string }) {
  const home = useStore((s) => s.profile.currency);
  const [title, setTitle] = useState(''), [amount, setAmount] = useState(0), [category, setCategory] = useState('Software');
  useEffect(() => { if (open) { setTitle(''); setAmount(0); } }, [open]);
  return (
    <Sheet open={open} onClose={onClose} title="New expense" foot={<Button disabled={amount <= 0 || !title.trim()} onPress={() => { act.expense({ title: title.trim(), amount, currency: home, category, projectId }); onClose(); }}>Add expense</Button>}>
      <Field label="What did you buy?" value={title} onChange={setTitle} />
      <NumField label="Amount" prefix={home} value={amount} onChange={setAmount} />
      <Choice label="Type" value={category} options={['Software', 'Assets', 'Equipment', 'Workspace', 'Travel', 'Other'].map((x) => [x, x] as const)} onChange={setCategory} />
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
