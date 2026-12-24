import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { money, near, plural } from '@/lib/format';
import { clientEarned } from '@/lib/insight';
import type { Client, Proposal } from '@/lib/types';
import { useStore } from '@/store';
import { useTheme, useWide } from '@/theme';
import { Button, Empty, Line, Status, Switcher, Tap, Txt } from '@/ui/kit';
import { Page } from '@/ui/shell';
import { ClientSheet, SOURCES } from '@/ui/sheets';

const best = (ps: Proposal[]) => [...ps].sort((a, b) => b.createdAt - a.createdAt)[0];
export default function Clients() {
  const c = useTheme(), wide = useWide(), d = useStore();
  const [view, setView] = useState<'leads' | 'all'>('leads'), [adding, setAdding] = useState(false);
  const open = (id: string) => router.push(`/client/${id}` as never);
  const leads = d.clients.filter((x) => x.lead);
  const stage = (x: Client) => { const p = best(d.proposals.filter((y) => y.clientId === x.id)); return !p || p.status === 'draft' ? 0 : p.status === 'declined' ? 3 : p.openedAt ? 2 : 1; };
  const worth = (x: Client) => { const p = best(d.proposals.filter((y) => y.clientId === x.id)); return p?.options.length ? (p.options[Math.min(1, p.options.length - 1)].price) : x.leadValue ?? 0; };
  const when = (x: Client) => { const p = best(d.proposals.filter((y) => y.clientId === x.id)); return !p ? x.ask ? `Wrote to you ${near(x.createdAt)}` : `Added ${near(x.createdAt)}` : p.status === 'draft' ? 'Draft not sent' : p.openedAt ? `Opened ${plural(p.opens, 'time')}` : `Sent ${near(p.sentAt ?? p.createdAt)}`; };
  const cols = ['To answer', 'Proposal sent', 'Reading it', 'Said no'].map((title, i) => ({ title, items: leads.filter((x) => stage(x) === i) })).filter((x, i) => i < 3 || x.items.length);
  const row = (x: Client) => (
    <Tap key={x.id} label={x.company || x.name} onPress={() => open(x.id)} style={(s) => ({ paddingVertical: 14, paddingHorizontal: 16, borderRadius: 17, gap: 3, backgroundColor: s.pressed ? c.press : s.hovered ? c.press : c.wash })}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10 }}><Txt as="strong" numberOfLines={1} style={{ flex: 1 }}>{x.company || x.name}</Txt>{worth(x) > 0 && <Txt as="medium">{money(worth(x), x.currency)}</Txt>}</View>
      <Txt as="small" color="soft">{when(x)}</Txt>
    </Tap>
  );
  return (
    <Page title="Clients" actions={<>{!wide && <Button kind="quiet" small onPress={() => router.push('/showcase' as never)}>Showcase</Button>}<Button kind="quiet" small icon={wide ? 'user-plus' : undefined} onPress={() => setAdding(true)}>{wide ? 'Add client' : 'Add'}</Button><Button small icon="note-pencil" onPress={() => router.push('/proposal/new' as never)}>{wide ? 'Write a proposal' : 'Proposal'}</Button></>}>
      <Switcher label="Show" value={view} options={[['leads', `Leads ${leads.length || ''}`.trim()], ['all', 'Everyone']]} onChange={setView} />
      {view === 'leads' ? (
        !leads.length ? <Empty title="No open leads" text="When someone asks about work, add them here or paste their message into a proposal." action="Add a lead" onPress={() => setAdding(true)} /> :
        wide ? <View style={{ flexDirection: 'row', gap: 28 }}>{cols.map((k) => <View key={k.title} style={{ flex: 1, gap: 10, minWidth: 0 }}><View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingBottom: 4 }}><Txt as="strong">{k.title}</Txt><Txt as="medium" color="faint">{money(k.items.reduce((s, x) => s + worth(x), 0), d.profile.currency)}</Txt></View>{k.items.map(row)}{!k.items.length && <Txt as="small" color="faint">No one here</Txt>}</View>)}</View>
          : <View style={{ gap: 26 }}>{cols.filter((k) => k.items.length).map((k) => <View key={k.title} style={{ gap: 10 }}><Txt as="strong" color="soft">{k.title}</Txt>{k.items.map(row)}</View>)}</View>
      ) : (
        <View>{d.clients.map((x, i) => {
          const live = d.projects.filter((p) => p.clientId === x.id && !p.done).length, sum = clientEarned(d, x);
          return (
            <Line key={x.id} first={!i} label={x.company || x.name} onPress={() => open(x.id)}>
              <View style={{ flex: 1.4, minWidth: 0 }}><Txt as="strong" numberOfLines={1}>{x.company || x.name}</Txt><Txt as="small" color="soft" numberOfLines={1}>{[x.company && x.name, SOURCES.find(([k]) => k === x.source)?.[1]].filter(Boolean).join(', ')}</Txt></View>
              {wide && <View style={{ flex: 1 }}><Status tone={x.lead ? 'calm' : live ? 'lake' : 'plain'}>{x.lead ? 'Lead' : live ? plural(live, 'live project') : 'No live work'}</Status></View>}
              <View style={{ alignItems: 'flex-end' }}><Txt as="medium">{sum ? money(sum, d.profile.currency) : ''}</Txt>{!wide && <Txt as="small" color="faint">{x.lead ? 'Lead' : live ? 'Live' : ''}</Txt>}</View>
            </Line>
          );
        })}{!d.clients.length && <Empty title="No clients yet" text="Add the people you work with, or start from a message they sent you." action="Add client" onPress={() => setAdding(true)} />}</View>
      )}
      <ClientSheet open={adding} onClose={() => setAdding(false)} onDone={open} />
    </Page>
  );
}
