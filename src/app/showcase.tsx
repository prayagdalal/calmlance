import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { connected, linkFor, signedIn } from '@/lib/cloud';
import type { Work } from '@/lib/types';
import { act, useStore } from '@/store';
import { useWide } from '@/theme';
import { Button, Empty, Field, Line, Section, Toggle, Txt } from '@/ui/kit';
import { Page, Split } from '@/ui/shell';
import { copy, WorkSheet } from '@/ui/sheets';

/** Past work, kind words, and the page where new clients can write to you. */
export default function Showcase() {
  const d = useStore(), wide = useWide(), p = d.profile, praise = d.projects.filter((x) => x.praise);
  const [open, setOpen] = useState(false), [work, setWork] = useState<Work | undefined>(), [busy, setBusy] = useState(false);
  const share = async () => { setBusy(true); const url = await linkFor('enquiry', 'me').catch(() => ''); setBusy(false); if (url) await copy(url, 'Link copied. Put it on your profile or website'); };
  return (
    <Page title="Showcase" back={wide ? undefined : '/clients'} actions={<Button small icon="plus" onPress={() => { setWork(undefined); setOpen(true); }}>Add past work</Button>}>
      <Split main={<>
        <Section title="Past work"><View>{d.portfolio.map((w, i) => (
          <Line key={w.id} first={!i} label={w.title} onPress={() => { setWork(w); setOpen(true); }}><View style={{ flex: 1, minWidth: 0, gap: 2 }}><Txt as="strong">{w.title}{w.client ? `, ${w.client}` : ''}</Txt><Txt as="small" color="soft" numberOfLines={2}>{w.result || w.story || 'Add a result'}</Txt></View></Line>
        ))}{!d.portfolio.length && <Empty title="Nothing here yet" text="Add two or three projects you're proud of. You can show them under any proposal with one tap." action="Add past work" onPress={() => { setWork(undefined); setOpen(true); }} />}</View></Section>
        <Section title="Kind words"><View>{praise.map((x, i) => (
          <Line key={x.id} first={!i} label={`Testimonial from ${x.praise!.by}`} onPress={() => router.push(`/project/${x.id}` as never)}><View style={{ flex: 1, gap: 3 }}><Txt>“{x.praise!.text}”</Txt><Txt as="small" color="soft">{x.praise!.by}{x.praise!.public ? '' : ', only you can see this'}</Txt></View></Line>
        ))}{!praise.length && <Txt color="soft">When you finish a project, ask for a testimonial from its Wrap up tab. It will be kept here.</Txt>}</View></Section>
      </>} side={
        <Section title="Your enquiry page">
          <Txt color="soft">A page with your work and a short form. What people write arrives as a lead, ready to answer with a proposal.</Txt>
          <Toggle label="Take enquiries" on={p.enquiryOn} onChange={(enquiryOn) => act.profile({ enquiryOn })} />
          {p.enquiryOn && <Field label="Headline" value={p.enquiryTitle} onChange={(enquiryTitle) => act.profile({ enquiryTitle })} placeholder="Tell me about your project" />}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}><Button small kind="quiet" icon="eye" onPress={() => router.push('/view/enquiry' as never)}>See the page</Button>{p.enquiryOn && connected && signedIn() && !d.sample && <Button small icon="link-simple" disabled={busy} onPress={share}>{busy ? 'One moment…' : 'Copy link'}</Button>}</View>
          {p.enquiryOn && !(connected && signedIn()) && <Txt as="small" color="faint">{connected ? 'Sign in from Settings to get a link you can share.' : 'You can try the page here. A link to share comes once accounts are connected.'}</Txt>}
        </Section>
      } />
      <WorkSheet open={open} onClose={() => setOpen(false)} work={work} />
    </Page>
  );
}
