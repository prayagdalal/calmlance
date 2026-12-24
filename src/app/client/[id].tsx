import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { date, money, near } from '@/lib/format';
import { clientEarned, invoiceTotal, isLate, nextMilestone, progress, referrals } from '@/lib/insight';
import { act, useStore } from '@/store';
import { Button, Empty, Line, Section, Status, Txt } from '@/ui/kit';
import { Page, Split } from '@/ui/shell';
import { ClientSheet, PlatformSheet, ProjectSheet, SOURCES } from '@/ui/sheets';
import { Well } from '@/ui/water';

export const proposalState = (p: { status: string; openedAt?: number }) => (p.status === 'sent' && p.openedAt ? 'Opened' : { draft: 'Draft', sent: 'Sent', accepted: 'Accepted', declined: 'Said no' }[p.status] ?? '');
export default function ClientPage() {
  const { id } = useLocalSearchParams<{ id: string }>(), d = useStore();
  const [edit, setEdit] = useState(false), [pay, setPay] = useState(false), [add, setAdd] = useState(false);
  const x = d.clients.find((k) => k.id === id);
  if (!x) return <Page title="Client not found" back="/clients"><Txt color="soft">It may have been deleted.</Txt></Page>;
  const proposals = d.proposals.filter((p) => p.clientId === id), projects = d.projects.filter((p) => p.clientId === id), invoices = d.invoices.filter((i) => i.clientId === id);
  const market = x.source === 'upwork' || x.source === 'fiverr';
  const earned = clientEarned(d, x);
  const by = d.clients.find((k) => k.id === x.referredBy), sent = referrals(d, x.id);
  const facts = [['Email', x.email], ['WhatsApp', x.phone], ['Found through', SOURCES.find(([k]) => k === x.source)?.[1] ?? ''], ['Sent by', by ? by.company || by.name : ''], ['Pays in', x.currency], ['Client since', date(x.createdAt)]].filter(([, v]) => v);
  return (
    <Page title={x.company || x.name} back="/clients" lead={<Txt color="soft">{x.company ? x.name : x.lead ? 'Lead' : 'Client'}{earned ? `, ${money(earned, d.profile.currency)} earned together` : ''}</Txt>}
      actions={<><Button kind="quiet" small icon="pencil-simple" onPress={() => setEdit(true)}>Edit</Button>{market && <Button kind="quiet" small icon="coins" onPress={() => setPay(true)}>Add payment</Button>}<Button small icon="note-pencil" onPress={() => router.push(`/proposal/new?client=${x.id}` as never)}>Write a proposal</Button></>}>
      <Split
        main={<>
          {!!x.ask && <Section title="What they asked for"><Txt selectable>{x.ask}</Txt>{!proposals.length && <Button icon="note-pencil" onPress={() => router.push(`/proposal/new?client=${x.id}` as never)} style={{ alignSelf: 'flex-start', marginTop: 6 }}>Answer with a proposal</Button>}</Section>}
          <Section title="Projects" side={<Button kind="plain" small icon="plus" onPress={() => setAdd(true)}>New project</Button>}>
            <View>{projects.map((p, i) => <Line key={p.id} first={!i} label={p.title} onPress={() => router.push(`/project/${p.id}` as never)}><Well level={progress(p)} size={46} /><View style={{ flex: 1, minWidth: 0 }}><Txt as="strong" numberOfLines={1}>{p.title}</Txt><Txt as="small" color="soft">{p.done ? 'Finished' : nextMilestone(p) ? `${nextMilestone(p)!.title} ${near(nextMilestone(p)!.due)}` : `Due ${near(p.dueAt)}`}</Txt></View></Line>)}
              {!projects.length && <Txt color="soft">A project appears here when a proposal is accepted.</Txt>}</View>
          </Section>
          <Section title="Proposals"><View>{proposals.map((p, i) => <Line key={p.id} first={!i} label={p.title} onPress={() => router.push(`/proposal/${p.id}` as never)}><View style={{ flex: 1, minWidth: 0 }}><Txt as="strong" numberOfLines={1}>{p.title}</Txt><Txt as="small" color="soft">{p.accepted ? `Accepted by ${p.accepted.by}, ${date(p.accepted.at)}` : p.sentAt ? `Sent ${near(p.sentAt)}` : `Started ${near(p.createdAt)}`}</Txt></View><Status tone={p.status === 'accepted' ? 'lake' : 'calm'}>{proposalState(p)}</Status></Line>)}{!proposals.length && <Empty title="No proposal yet" text="Paste their message and you'll have one to check in a moment." />}</View></Section>
          <Section title={market ? 'Payments' : 'Invoices'}><View>{invoices.map((i, n) => <Line key={i.id} first={!n} label={i.number} onPress={i.kind === 'invoice' ? () => router.push(`/invoice/${i.id}` as never) : undefined}><View style={{ flex: 1, minWidth: 0 }}><Txt as="strong" numberOfLines={1}>{i.items[0]?.title}</Txt><Txt as="small" color={isLate(i) ? 'sunInk' : 'soft'}>{i.kind === 'platform' ? `${i.paid!.via}, ${date(i.paid!.at)}` : `${i.number}, ${i.paid ? `paid ${date(i.paid.at)}` : i.status === 'draft' ? 'draft' : `due ${near(i.dueAt)}`}`}</Txt></View><Txt as="medium">{money(invoiceTotal(i), i.currency)}</Txt></Line>)}{!invoices.length && <Txt color="soft">Nothing billed yet.</Txt>}</View></Section>
        </>}
        side={<>
          <Section title="Details"><View style={{ gap: 12 }}>{facts.map(([k, v]) => <View key={k} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 14 }}><Txt color="soft">{k}</Txt><Txt selectable style={{ flexShrink: 1, textAlign: 'right' }}>{v}</Txt></View>)}</View></Section>
          {sent.length > 0 && <Section title="Clients they sent you"><View>{sent.map(({ client: k, earned: e }, n) => <Line key={k.id} first={!n} pad={9} label={k.company || k.name} onPress={() => router.push(`/client/${k.id}` as never)}><Txt style={{ flex: 1 }}>{k.company || k.name}</Txt><Txt as="medium">{e ? money(e, d.profile.currency) : 'Lead'}</Txt></Line>)}</View><Txt as="small" color="faint">A thank-you goes a long way.</Txt></Section>}
          {!!x.note && <Section title="Notes"><Txt color="soft">{x.note}</Txt></Section>}
          {x.source === 'upwork' && <Section title="Working through Upwork"><Txt color="soft">Upwork asks you to keep contact and payment on Upwork for clients you met there. So Solobrook tracks your time and payments for them, but doesn't send links or invoices.</Txt></Section>}
          <View style={{ alignItems: 'flex-start', marginLeft: -12 }}><Button kind="danger" small icon="trash" onPress={() => { router.replace('/clients' as never); act.removeClient(x.id); }}>Delete client</Button></View>
        </>}
      />
      <ClientSheet open={edit} onClose={() => setEdit(false)} client={x} />
      <PlatformSheet open={pay} onClose={() => setPay(false)} client={x} />
      <ProjectSheet open={add} onClose={() => setAdd(false)} clientId={x.id} onDone={(p) => router.push(`/project/${p}` as never)} />
    </Page>
  );
}
