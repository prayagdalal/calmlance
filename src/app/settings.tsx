import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { money } from '@/lib/format';
import type { Profile } from '@/lib/types';
import { act, useStore } from '@/store';
import { Button, Choice, Field, NumField, Section, Sheet, Txt } from '@/ui/kit';
import { Page, Split } from '@/ui/shell';
import { copy, CRAFTS, CURRENCIES } from '@/ui/sheets';

export default function Settings() {
  const d = useStore(), p = d.profile, put = (v: Partial<Profile>) => act.profile(v);
  const [sure, setSure] = useState(false);
  return (
    <Page title="Settings" back="/" max={980} lead={<Txt color="soft">Changes save as you type.</Txt>}>
      <Split ratio={1} main={<>
        <Section title="You"><View style={{ gap: 16 }}><Field label="Name" value={p.name} onChange={(name) => put({ name })} /><Field label="Business name" value={p.business} onChange={(business) => put({ business })} hint="Shown on proposals and invoices. Leave it empty to use your name." /><Field label="Email" value={p.email} onChange={(email) => put({ email })} inputMode="email" autoCapitalize="none" /><View style={{ gap: 10 }}><Txt as="medium" color="soft">Your work</Txt><Choice label="Your work" value={p.craft} options={CRAFTS} onChange={(craft) => put({ craft })} /></View><Field label="About your work" value={p.about} onChange={(about) => put({ about })} lines={3} placeholder="Past projects, results, how you like to work" hint="Used to make proposals sound like you once AI writing is connected." /></View></Section>
        <Section title="Look"><Choice label="Look" value={p.theme} options={[['auto', 'Match my device'], ['light', 'Light'], ['dark', 'Dark']]} onChange={(theme) => put({ theme })} /></Section>
      </>} side={<>
        <Section title="Money"><View style={{ gap: 16 }}><View style={{ flexDirection: 'row', gap: 12 }}><NumField style={{ flex: 1 }} label="Hourly rate" prefix={p.currency} value={p.rate} onChange={(rate) => put({ rate })} /><NumField style={{ flex: 1 }} label="Monthly goal" prefix={p.currency} value={p.goal} onChange={(goal) => put({ goal })} /></View><NumField label="Put aside for tax" suffix="%" value={p.taxPercent} onChange={(n) => put({ taxPercent: Math.min(90, n) })} hint="A simple reminder, not tax advice." /><View style={{ gap: 10 }}><Txt as="medium" color="soft">Show my money in</Txt><Choice label="Show my money in" value={p.currency} options={CURRENCIES.map((x) => [x, x] as const)} onChange={(currency) => put({ currency })} /></View>{p.rate > 0 && p.goal > 0 && <Txt as="small" color="faint">{money(p.goal, p.currency)} is about {Math.ceil(p.goal / p.rate)} paid hours a month at your rate.</Txt>}</View></Section>
        <Section title="On your invoices"><View style={{ gap: 16 }}><Field label="How to pay you" value={p.payDetails} onChange={(payDetails) => put({ payDetails })} lines={3} placeholder="For example, your Mulya or Wise account details" /><Field label="Payment link" value={p.payLink} onChange={(payLink) => put({ payLink })} inputMode="url" autoCapitalize="none" placeholder="PayPal, Stripe or another link" /><Field label="Address" value={p.address} onChange={(address) => put({ address })} lines={2} /><View style={{ flexDirection: 'row', gap: 12 }}><Field style={{ flex: 1 }} label="GSTIN" value={p.gstin} onChange={(gstin) => put({ gstin })} autoCapitalize="characters" /><Field style={{ flex: 1 }} label="LUT number" value={p.lut} onChange={(lut) => put({ lut })} /></View></View></Section>
        <Section title="Your data"><Txt color="soft">Everything is saved on this device only. Accounts and syncing between devices come next.</Txt><View style={{ alignItems: 'flex-start', marginLeft: -14 }}><Button small kind="plain" icon="copy" onPress={() => copy(JSON.stringify({ clients: d.clients, proposals: d.proposals, projects: d.projects, invoices: d.invoices, expenses: d.expenses, profile: d.profile }, null, 2), 'All your data is copied')}>Copy all my data</Button>{d.sample && <Button small kind="plain" icon="arrow-counter-clockwise" onPress={act.clearSample}>Clear sample work</Button>}<Button small kind="danger" icon="trash" onPress={() => setSure(true)}>Delete everything</Button></View></Section>
      </>} />
      <Sheet open={sure} onClose={() => setSure(false)} title="Delete everything?" width={440}><Txt color="soft">This removes all clients, projects, invoices and settings from this device. It can't be undone.</Txt><View style={{ gap: 10 }}><Button onPress={() => { setSure(false); act.startOver(); router.replace('/welcome' as never); }}>Delete everything</Button><Button kind="quiet" onPress={() => setSure(false)}>Keep my work</Button></View></Sheet>
    </Page>
  );
}
