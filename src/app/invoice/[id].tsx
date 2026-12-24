import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { DAY, date, daysBetween, first, money, near } from '@/lib/format';
import { invoiceTotal, isLate } from '@/lib/insight';
import { savePdf } from '@/lib/pdf';
import { lateFee, paper } from '@/lib/share';
import type { Invoice } from '@/lib/types';
import { act, say, useStore } from '@/store';
import { useTheme } from '@/theme';
import { Button, Choice, Field, IconButton, NumField, Section, Status, Toggle, Txt, preview } from '@/ui/kit';
import { FollowUp } from '@/ui/followup';
import { Paper } from '@/ui/paper';
import { Page, Split } from '@/ui/shell';
import { PaidSheet, SendSheet } from '@/ui/sheets';

export default function InvoicePage() {
  const { id } = useLocalSearchParams<{ id: string }>(), c = useTheme(), all = useStore();
  const i = useStore((s) => s.invoices.find((x) => x.id === id)), client = useStore((s) => s.clients.find((x) => x.id === i?.clientId)), me = useStore((s) => s.profile);
  const [send, setSend] = useState(false), [pay, setPay] = useState(false), [chase, setChase] = useState(false);
  if (!i || !client) return <Page title="Invoice not found" back="/money"><Txt color="soft">It may have been deleted.</Txt></Page>;
  const fee = lateFee(all, i), project = all.projects.find((p) => p.id === i.projectId);
  const draft = i.status === 'draft', total = invoiceTotal(i), late = isLate(i), put = (v: Partial<Invoice>) => act.editInvoice(i.id, v);
  const items = (n: number, v: Partial<Invoice['items'][number]>) => put({ items: i.items.map((x, k) => (k === n ? { ...x, ...v } : x)) });
  const note = (link: string) => `Hi ${first(client.name)}, here's invoice ${i.number} for ${money(total, i.currency)}, for ${i.items.map((x) => x.title.toLowerCase()).join(' and ')}. It's due on ${date(i.dueAt)}.${link ? `\n\nSee it here: ${link}` : ''}${me.payLink ? `\n\nYou can pay here: ${me.payLink}` : me.payDetails ? `\n\n${me.payDetails}` : ''}\n\nThank you,\n${me.name || me.business}`;
  return (
    <Page back="/money" title={client.company || client.name} lead={<Status tone={i.paid ? 'lake' : late ? 'sun' : 'calm'}>{i.paid ? `Paid through ${i.paid.via}` : draft ? 'Draft' : late ? `${daysBetween(i.dueAt, Date.now()) === 1 ? '1 day' : `${daysBetween(i.dueAt, Date.now())} days`} late` : `Due ${near(i.dueAt)}`}</Status>}
      actions={i.paid ? undefined : draft ? <Button icon="paper-plane-tilt" disabled={total <= 0} onPress={() => setSend(true)}>Send invoice</Button> : <><Button kind="quiet" onPress={() => setChase(true)}>{late ? 'Follow up' : 'Send again'}</Button><Button icon="hand-coins" onPress={() => setPay(true)}>It's paid</Button></>}>
      <Split ratio={1.5} main={<Paper d={paper(all, i)} />} side={<>
        {draft && <Section title="What it's for"><View style={{ gap: 14 }}>
          {i.items.map((x, n) => <View key={n} style={{ gap: 8 }}><View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}><Field style={{ flex: 1 }} value={x.title} onChange={(title) => items(n, { title })} placeholder="What you did" aria-label={`Line ${n + 1}`} />{i.items.length > 1 && <IconButton icon="x" color={c.faint} label="Remove line" onPress={() => put({ items: i.items.filter((_, k) => k !== n) })} />}</View><NumField value={x.amount} onChange={(amount) => items(n, { amount })} prefix={i.currency} aria-label={`Line ${n + 1} amount`} /></View>)}
          <Button kind="plain" small icon="plus" onPress={() => put({ items: [...i.items, { title: '', amount: 0 }] })} style={{ alignSelf: 'flex-start', marginLeft: -14 }}>Add a line</Button>
        </View></Section>}
        {draft && <Section title="Due"><Choice label="Due" value={String(daysBetween(i.issuedAt, i.dueAt))} options={[['3', '3 days'], ['7', '7 days'], ['14', '14 days'], ['30', '30 days']]} onChange={(v) => put({ dueAt: i.issuedAt + +v * DAY })} /></Section>}
        {!i.paid && <View style={{ gap: 6 }}><Toggle label="Repeat every month" hint="A new draft appears when this one is paid" on={i.repeat === 'monthly'} onChange={(on) => put({ repeat: on ? 'monthly' : 'never' })} />{(me.currency === 'INR' || !!me.gstin || !!me.lut) && i.currency !== 'INR' && <Toggle label="Export under LUT" hint="Adds the wording used for exports from India without IGST" on={i.exportUnderLut} onChange={(exportUnderLut) => put({ exportUnderLut })} />}</View>}
        {i.paid && <Section title="Payment"><View style={{ gap: 10 }}>{[['Received', money(total, i.currency, true)], [`${i.paid.via} fee`, money(i.paid.fee, i.currency, true)], ['You kept', money(total - i.paid.fee, i.currency, true)]].map(([k, v]) => <View key={k} style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Txt color="soft">{k}</Txt><Txt as="medium">{v}</Txt></View>)}</View></Section>}
        {fee > 0 && <Section title="Late fee"><Txt color="soft">Your proposal says {project?.lateFeePercent}% is added to late invoices. That's {money(fee, i.currency, true)} here.</Txt><Button small kind="quiet" onPress={() => act.addLateFee(i.id)} style={{ alignSelf: 'flex-start' }}>Add the late fee</Button></Section>}
        {!!i.opens && !i.paid && <Section title="Seen by your client"><Txt color="soft">Opened {i.opens === 1 ? 'once' : `${i.opens} times`}, first {near(i.openedAt!)}.</Txt></Section>}
        {i.reminders.length > 0 && <Section title="Follow-ups">{i.reminders.map((t) => <Txt key={t} color="soft">Sent {near(t)}</Txt>)}</Section>}
        {!me.payDetails && !me.payLink && !i.paid && <Section title="Add how you get paid"><Txt color="soft">Your invoice has no payment details yet, so your client won't know where to send the money.</Txt><Button small kind="quiet" onPress={() => router.push('/settings' as never)} style={{ alignSelf: 'flex-start' }}>Add payment details</Button></Section>}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginLeft: -14 }}>{!preview && <Button small kind="plain" icon="export" onPress={() => savePdf(paper(all, i)).catch(() => say("Couldn't make the PDF. Try again"))}>Save as PDF</Button>}<Button small kind="plain" icon="eye" onPress={() => router.push(`/view/invoice/${i.id}` as never)}>Client view</Button>{!i.paid && <Button small kind="danger" icon="trash" onPress={() => { router.replace('/money' as never); act.removeInvoice(i.id); }}>Delete</Button>}</View>
      </>} />
      <SendSheet open={send} onClose={() => setSend(false)} client={client} title={`Send to ${first(client.name)}`} start={note} share={{ kind: 'invoice', id: i.id }} subject={`Invoice ${i.number}`} onSent={() => act.sendInvoice(i.id)} />
      <PaidSheet invoiceId={pay ? i.id : null} onClose={() => setPay(false)} />
      {late ? <FollowUp need={chase ? { kind: 'late', id: i.id, to: '' } : null} onClose={() => setChase(false)} /> : <SendSheet open={chase} onClose={() => setChase(false)} client={client} title={`Message ${first(client.name)}`} start={note} share={{ kind: 'invoice', id: i.id }} subject={`Invoice ${i.number}`} />}
    </Page>
  );
}
