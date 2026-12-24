import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { money } from '@/lib/format';
import type { Profile } from '@/lib/types';
import { allowReminders, canRemind } from '@/lib/morning';
import { connected, deleteAccount, signOut, sync } from '@/lib/cloud';
import { useSync } from '@/lib/sync';
import { act, say, useStore } from '@/store';
import { Button, Choice, Field, NumField, Section, Sheet, Toggle, Txt } from '@/ui/kit';
import { Page, Split } from '@/ui/shell';
import { CalcSheet, copy, CRAFTS, CURRENCIES, SignInSheet } from '@/ui/sheets';

function Account() {
  const s = useSync(), [open, setOpen] = useState(false), [gone, setGone] = useState(false), [busy, setBusy] = useState(false);
  const run = async (f: () => Promise<void>, done: string) => { setBusy(true); try { await f(); router.replace('/welcome' as never); say(done); } catch (e) { say((e as Error).message); } setBusy(false); setGone(false); };
  if (!connected) return <Section title="Account"><Txt color="soft">Your work is saved on this device. Online accounts aren't connected in this version yet.</Txt></Section>;
  if (!s.email) return <Section title="Account"><Txt color="soft">Your work is saved on this device only. Sign in to keep it safe online, use it on your phone and laptop, and send clients real links.</Txt><Button onPress={() => setOpen(true)} style={{ alignSelf: 'flex-start' }}>Sign in</Button><SignInSheet open={open} onClose={() => setOpen(false)} /></Section>;
  return (
    <Section title="Account">
      <Txt>{s.email}</Txt><Txt as="small" color="soft">{s.state === 'offline' ? "Not online right now. Your changes are safe here and will be sent later." : s.state === 'busy' ? 'Saving…' : 'Everything is saved online.'}</Txt>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginLeft: -14 }}><Button small kind="plain" icon="cloud-check" disabled={busy} onPress={() => sync.run()}>Sync now</Button><Button small kind="plain" icon="sign-out" disabled={busy} onPress={() => run(signOut, "You're signed out")}>Sign out</Button><Button small kind="danger" icon="trash" disabled={busy} onPress={() => setGone(true)}>Delete account</Button></View>
      <Sheet open={gone} onClose={() => setGone(false)} title="Delete your account?" width={440}><Txt color="soft">This deletes your account, all your work, your files and every client link, online and on this device. It can't be undone.</Txt><View style={{ gap: 10 }}><Button disabled={busy} onPress={() => run(deleteAccount, 'Your account is deleted')}>{busy ? 'Deleting…' : 'Delete my account'}</Button><Button kind="quiet" onPress={() => setGone(false)}>Keep it</Button></View></Sheet>
    </Section>
  );
}

export default function Settings() {
  const d = useStore(), p = d.profile, put = (v: Partial<Profile>) => act.profile(v);
  const [sure, setSure] = useState(false), [calc, setCalc] = useState(false), email = useSync((s) => s.email);
  return (
    <Page title="Settings" back="/" max={980} lead={<Txt color="soft">Changes save as you type.</Txt>}>
      <Split ratio={1} main={<>
        <Account />
        <Section title="You"><View style={{ gap: 16 }}><Field label="Name" value={p.name} onChange={(name) => put({ name })} /><Field label="Business name" value={p.business} onChange={(business) => put({ business })} hint="Shown on proposals and invoices. Leave it empty to use your name." /><Field label="Email" value={p.email} onChange={(email) => put({ email })} inputMode="email" autoCapitalize="none" /><View style={{ gap: 10 }}><Txt as="medium" color="soft">Your work</Txt><Choice label="Your work" value={p.craft} options={CRAFTS} onChange={(craft) => put({ craft })} /></View><Field label="About your work" value={p.about} onChange={(about) => put({ about })} lines={3} placeholder="Past projects, results, how you like to work" hint="Helps proposals sound like you." /></View></Section>
        <Section title="Look"><Choice label="Look" value={p.theme} options={[['auto', 'Match my device'], ['light', 'Light'], ['dark', 'Dark']]} onChange={(theme) => put({ theme })} />{canRemind && <Toggle label="Morning summary" hint="One quiet note at 9, with what needs you" on={p.morning} onChange={async (on) => { if (on && !(await allowReminders())) { say('Allow notifications in your phone settings first'); return; } put({ morning: on }); }} />}</Section>
      </>} side={<>
        <Section title="Money"><View style={{ gap: 16 }}><View style={{ flexDirection: 'row', gap: 12 }}><NumField style={{ flex: 1 }} label="Hourly rate" prefix={p.currency} value={p.rate} onChange={(rate) => put({ rate })} /><NumField style={{ flex: 1 }} label="Monthly goal" prefix={p.currency} value={p.goal} onChange={(goal) => put({ goal })} /></View><Button small kind="quiet" icon="calculator" onPress={() => setCalc(true)} style={{ alignSelf: 'flex-start' }}>Work out my rate</Button><NumField label="Put aside for tax" suffix="%" value={p.taxPercent} onChange={(n) => put({ taxPercent: Math.min(90, n) })} hint="A simple reminder, not tax advice." /><View style={{ gap: 10 }}><Txt as="medium" color="soft">Show my money in</Txt><Choice label="Show my money in" value={p.currency} options={CURRENCIES.map((x) => [x, x] as const)} onChange={(currency) => put({ currency })} /></View>{p.rate > 0 && p.goal > 0 && <Txt as="small" color="faint">{money(p.goal, p.currency)} is about {Math.ceil(p.goal / p.rate)} paid hours a month at your rate.</Txt>}</View></Section>
        <Section title="On your invoices"><View style={{ gap: 16 }}><Field label="How to pay you" value={p.payDetails} onChange={(payDetails) => put({ payDetails })} lines={3} placeholder="For example, your Mulya or Wise account details" /><Field label="Payment link" value={p.payLink} onChange={(payLink) => put({ payLink })} inputMode="url" autoCapitalize="none" placeholder="PayPal, Stripe or another link" /><Field label="Address" value={p.address} onChange={(address) => put({ address })} lines={2} /><View style={{ flexDirection: 'row', gap: 12 }}><Field style={{ flex: 1 }} label="GSTIN" value={p.gstin} onChange={(gstin) => put({ gstin })} autoCapitalize="characters" /><Field style={{ flex: 1 }} label="LUT number" value={p.lut} onChange={(lut) => put({ lut })} /></View></View></Section>
        <Section title="Your data"><View style={{ alignItems: 'flex-start', marginLeft: -14 }}><Button small kind="plain" icon="copy" onPress={() => copy(JSON.stringify({ clients: d.clients, proposals: d.proposals, projects: d.projects, invoices: d.invoices, expenses: d.expenses, portfolio: d.portfolio, profile: d.profile }, null, 2), 'All your data is copied')}>Copy all my data</Button>{d.sample && <Button small kind="plain" icon="arrow-counter-clockwise" onPress={act.clearSample}>Clear sample work</Button>}{!email && <Button small kind="danger" icon="trash" onPress={() => setSure(true)}>Delete everything</Button>}</View></Section>
      </>} />
      <CalcSheet open={calc} onClose={() => setCalc(false)} currency={p.currency} rate={p.rate} />
      <Sheet open={sure} onClose={() => setSure(false)} title="Delete everything?" width={440}><Txt color="soft">This removes all clients, projects, invoices and settings from this device. It can't be undone.</Txt><View style={{ gap: 10 }}><Button onPress={() => { setSure(false); act.startOver(); router.replace('/welcome' as never); }}>Delete everything</Button><Button kind="quiet" onPress={() => setSure(false)}>Keep my work</Button></View></Sheet>
    </Page>
  );
}
