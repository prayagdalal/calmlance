import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { money } from '@/lib/format';
import type { Craft, Currency } from '@/lib/types';
import { connected } from '@/lib/cloud';
import { act, say, useStore } from '@/store';
import { useTheme, useWide } from '@/theme';
import { Button, Choice, Field, NumField, Txt } from '@/ui/kit';
import { CRAFTS, CURRENCIES, SignInSheet } from '@/ui/sheets';
import { Mark, Water } from '@/ui/water';

export default function Welcome() {
  const c = useTheme(), wide = useWide(), safe = useSafeAreaInsets();
  const [name, setName] = useState(''), [craft, setCraft] = useState<Craft>('software'), [currency, setCurrency] = useState<Currency>('USD'), [goal, setGoal] = useState(6000), [signIn, setSignIn] = useState(false);
  const filled = [name.trim(), craft, currency, goal > 0].filter(Boolean).length / 4;
  const begin = (sample: boolean) => { act.begin({ name: name.trim(), craft, currency, goal: goal || 6000, rate: currency === 'INR' ? 3000 : 40 }, sample); router.replace('/'); };
  return (
    <View style={{ flex: 1, flexDirection: wide ? 'row' : 'column', backgroundColor: c.bg }}>
      <View style={{ flex: wide ? 1.05 : undefined, height: wide ? undefined : 268 + safe.top, backgroundColor: c.lake, overflow: 'hidden', paddingTop: (wide ? 44 : 20) + safe.top, paddingHorizontal: wide ? 56 : 24 }}>
        <Water level={0.18 + filled * (wide ? 0.34 : 0.2)} height={wide ? 900 : 268} deep={c.water} top={c.foam} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}><Mark size={30} onDark /><Txt as="strong" style={{ color: '#fff', fontSize: 20, letterSpacing: -0.5 }}>Solobrook</Txt></View>
        <Txt as="display" style={{ color: '#fff', marginTop: wide ? 88 : 24, maxWidth: 460, fontSize: wide ? 60 : 36, lineHeight: wide ? 63 : 39, letterSpacing: wide ? -2.4 : -1.2 }}>{'Win the work.\nDo the work.\nGet paid.'}</Txt>
        {wide && <Txt style={{ color: c.onLakeSoft, marginTop: 20, maxWidth: 400, fontSize: 18, lineHeight: 27 }}>Proposals, projects, invoices and what you really earn, in one quiet place.</Txt>}
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, justifyContent: wide ? 'center' : 'flex-start', padding: wide ? 64 : 24, paddingBottom: 28 + safe.bottom, gap: 24, maxWidth: wide ? 600 : undefined }}>
        <Field label="Your name" value={name} onChange={setName} autoComplete="name" autoCapitalize="words" />
        <View style={{ gap: 10 }}><Txt as="medium" color="soft">What do you do?</Txt><Choice label="What do you do?" value={craft} options={CRAFTS} onChange={setCraft} /></View>
        <View style={{ gap: 10 }}><Txt as="medium" color="soft">Show my money in</Txt><Choice label="Show my money in" value={currency} options={CURRENCIES.map((x) => [x, x] as const)} onChange={(v) => { setCurrency(v); setGoal(v === 'INR' ? 200000 : 6000); }} /></View>
        <NumField label="What do you want to earn each month?" value={goal} onChange={setGoal} prefix={currency} hint={goal ? `That's about ${money(Math.round(goal / 21), currency)} for each working day.` : undefined} />
        <View style={{ gap: 10, marginTop: 4 }}><Button disabled={!name.trim()} onPress={() => begin(true)}>Look around with sample work</Button><Button kind="quiet" disabled={!name.trim()} onPress={() => begin(false)}>Start empty</Button>{connected && <Button kind="plain" onPress={() => setSignIn(true)}>I already have an account</Button>}</View>
        <SignInSheet open={signIn} onClose={() => setSignIn(false)} onDone={() => { if (useStore.getState().started) router.replace('/'); else say("You're signed in. Tell us your name to begin"); }} />
      </ScrollView>
    </View>
  );
}
