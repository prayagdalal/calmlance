import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { hello, nudge, reminder, withLink } from '@/lib/draft';
import { daysBetween, first, money } from '@/lib/format';
import { invoiceTotal, type Need } from '@/lib/insight';
import { act, useStore } from '@/store';
import { Button, Sheet, Txt } from './kit';
import { PaidSheet, SendSheet } from './sheets';

/** Asks "has it been paid?" first, so a client who already paid is never chased. */
export function FollowUp({ need, onClose }: { need: Pick<Need, 'kind' | 'id' | 'to'> | null; onClose: () => void }) {
  const [step, setStep] = useState<'ask' | 'write' | 'paid'>('ask');
  const [keep, setKeep] = useState(need);
  useEffect(() => { if (need) { setKeep(need); setStep(need.kind === 'late' ? 'ask' : 'write'); } }, [need]);
  const s = useStore();
  const inv = keep?.kind === 'late' ? s.invoices.find((i) => i.id === keep.id) : undefined;
  const old = keep?.kind === 'hello' ? s.clients.find((x) => x.id === keep.id) : undefined;
  const prop = keep && keep.kind !== 'late' && !old ? s.proposals.find((p) => p.id === keep.id) : undefined;
  const client = old ?? s.clients.find((c) => c.id === (inv?.clientId ?? prop?.clientId));
  if (!keep || !client || (!inv && !prop && !old)) return null;
  const me = s.profile.name || s.profile.business;
  const lastWork = s.projects.filter((p) => p.clientId === client.id).sort((a, b) => b.dueAt - a.dueAt)[0]?.title ?? '';
  const market = client.source === 'upwork';
  const text = (link: string) => old ? hello(first(client.name), me, lastWork) : inv
    ? reminder(inv.reminders.length, first(client.name), inv.number, money(invoiceTotal(inv), inv.currency), Math.max(1, daysBetween(inv.dueAt, Date.now())), me, link || s.profile.payLink)
    : withLink(nudge(first(client.name), prop!.title, me), 'Here it is again:', link);
  return (
    <>
      <Sheet open={!!need && step === 'ask'} onClose={onClose} title="Has this been paid?" width={440}>
        {inv && <Txt color="soft">{client.company || client.name}, {inv.number} for {money(invoiceTotal(inv), inv.currency)}. Check your account first, so you don't chase someone who has already paid.</Txt>}
        <View style={{ gap: 10 }}><Button onPress={() => setStep('write')}>Not yet, write a reminder</Button><Button kind="quiet" onPress={() => setStep('paid')}>Yes, it arrived</Button></View>
      </Sheet>
      <SendSheet open={!!need && step === 'write'} onClose={onClose} client={client} start={text} title={`Message ${first(client.name)}`} subject={old ? 'Hello again' : inv ? `Invoice ${inv.number}` : prop!.title} purpose={old ? 'Saying hello to a past client' : inv ? 'Reminding a client about a late invoice' : 'Following up on a proposal'} share={old || market ? undefined : inv ? { kind: 'invoice', id: inv.id } : { kind: 'proposal', id: prop!.id }} onSent={() => (old ? act.editClient(old.id, { lastHello: Date.now() }) : inv ? act.reminded(inv.id) : undefined)} />
      <PaidSheet invoiceId={need && step === 'paid' && inv ? inv.id : null} onClose={onClose} />
    </>
  );
}
