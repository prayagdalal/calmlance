import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { aiReady, writeProposal } from '@/lib/ai';
import { convert } from '@/lib/format';
import type { Craft } from '@/lib/types';
import { act, say, useStore } from '@/store';
import { useWide } from '@/theme';
import { Button, Choice, NumField, Txt } from '@/ui/kit';
import { Page, Split } from '@/ui/shell';
import { CRAFTS, VoiceField } from '@/ui/sheets';

const EXAMPLE: Record<Craft, string> = {
  software: "Hi, I run Willow Yoga and we're losing bookings because everything happens over the phone.\n\nWe need a website where people can see classes, book a spot and pay online. A small admin area for my team would help too. Budget is around $4,000 and we'd like it live in 6 weeks.\n\nThanks,\nClara Webb",
  design: "Hello, I'm opening a coffee roastery called Ember Lane. I need a logo, brand guidelines and packaging for three bags. Budget is about $2,500 and we print in 5 weeks.\n\nThanks,\nJonas Falk",
  video: "Hi, I host a weekly podcast and want each episode edited for YouTube, plus 4 vertical shorts with captions. Can you also do an animated intro? Budget $1,800, first one due in 2 weeks.\n\nBest,\nAda Moss",
  cad: "Hello, I need floor plans and elevations for a two-storey house extension, ready for council approval. A 3D model would be useful. Budget $1,900, needed in 4 weeks.\n\nRegards,\nOwen Pryce",
  writing: "Hi, we need new website copy for five pages and four blog articles about home solar. Budget is $1,600 and we want it in 3 weeks.\n\nThanks,\nMina Cole",
};
export default function NewProposal() {
  const { client: cid } = useLocalSearchParams<{ client?: string }>(), wide = useWide();
  const profile = useStore((s) => s.profile), client = useStore((s) => s.clients.find((c) => c.id === cid)), clients = useStore((s) => s.clients), work = useStore((s) => s.portfolio);
  const [text, setText] = useState(client?.ask ?? ''), [busy, setBusy] = useState(false);
  const write = async () => {
    setBusy(true);
    const { draft: x, note } = await writeProposal(text, profile, (c) => convert(profile.rate, profile.currency, c), client, work);
    if (note) say(`${note} Here's a simple draft instead`);
    const known = client ?? clients.find((k) => (x.company && k.company.toLowerCase() === x.company.toLowerCase()) || (x.person && k.name.toLowerCase() === x.person.toLowerCase()));
    const id = known?.id ?? act.client({ name: x.person || x.company || 'New client', company: x.company, currency: x.currency, leadValue: x.options[1]?.price });
    const { person, company, budget, hours, ...draft } = x;
    router.replace(`/proposal/${act.proposal({ ...draft, clientId: id })}` as never);
  };
  return (
    <Page title={client ? `Proposal for ${client.company || client.name}` : 'What did they ask for?'} back="/clients" max={980}>
      <Split ratio={1.8} main={
        <View style={{ gap: 18 }}>
          <VoiceField value={text} onChange={setText} lines={wide ? 12 : 9} aria-label="Their message" placeholder="Paste their message, email or job post here" autoFocus={wide} />
          <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <Button icon="note-pencil" disabled={busy || text.trim().length < 12} onPress={write}>{busy ? 'Writing…' : 'Write my proposal'}</Button>
            {!text && <Button kind="plain" onPress={() => setText(EXAMPLE[profile.craft])}>Use an example message</Button>}
          </View>
          <Txt as="small" color="faint">{aiReady() ? 'Claude writes the first draft. Nothing goes to your client until you send it.' : 'The first draft uses your rate and the words in their message. Nothing goes to your client until you send it.'}</Txt>
        </View>
      } side={
        <View style={{ gap: 20 }}>
          <View style={{ gap: 10 }}><Txt as="medium" color="soft">Kind of work</Txt><Choice label="Kind of work" value={profile.craft} options={CRAFTS} onChange={(craft) => act.profile({ craft })} /></View>
          <NumField label="Your hourly rate" value={profile.rate} onChange={(rate) => act.profile({ rate })} prefix={profile.currency} hint="Prices are worked out from this. Your client never sees it." />
        </View>
      } />
    </Page>
  );
}
