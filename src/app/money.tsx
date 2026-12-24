import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, View } from 'react-native';
import { date, money, monthName, near, startOfMonth } from '@/lib/format';
import { byPlatform, csv, earnings, forecast, invoiceTotal, isLate, months, owed, realRate } from '@/lib/insight';
import { act, say, useStore } from '@/store';
import { useTheme, useWide } from '@/theme';
import { Button, Empty, IconButton, Line, Section, Switcher, Tap, Txt, preview } from '@/ui/kit';
import { Page, Split } from '@/ui/shell';
import { copy, ExpenseSheet, PaidSheet } from '@/ui/sheets';

function Months({ pick, onPick }: { pick: number; onPick: (at: number) => void }) {
  const c = useTheme(), wide = useWide(), d = useStore(), rows = months(d), top = Math.max(1, ...rows.map((r) => r.gross)), h = wide ? 190 : 150;
  return (
    <View role="radiogroup" aria-label="Month" style={{ flexDirection: 'row', gap: wide ? 18 : 8 }}>
      {rows.map((r) => {
        const on = r.at === pick, kept = Math.max(0, r.kept);
        return (
          <Tap key={r.at} role="radio" checked={on} label={`${monthName(r.at)}: ${money(r.gross, d.profile.currency)} in, ${money(r.kept, d.profile.currency)} kept`} onPress={() => onPick(r.at)} style={{ flex: 1, borderRadius: 14, gap: 8, alignItems: 'center' }}>
            {(s) => <>
              <View style={{ height: h, width: '100%', maxWidth: 84, justifyContent: 'flex-end' }}>
                <View style={{ height: Math.max(3, (r.gross / top) * h), borderRadius: 12, backgroundColor: c.shallow, justifyContent: 'flex-end', overflow: 'hidden', opacity: on || s.hovered ? 1 : 0.9 }}><View style={{ height: `${r.gross ? (kept / r.gross) * 100 : 0}%`, backgroundColor: on ? c.water : c.dark ? '#2C6675' : '#8FBCC3' }} /></View>
              </View>
              <Txt as="small" style={{ fontFamily: on ? 'MonaSans_600SemiBold' : 'MonaSans_400Regular' }} color={on ? 'ink' : 'soft'}>{monthName(r.at, 'short')}</Txt>
            </>}
          </Tap>
        );
      })}
    </View>
  );
}

/** The months ahead: what's already billed, what's agreed but not billed, and what usually goes out. */
function Ahead() {
  const c = useTheme(), wide = useWide(), d = useStore(), rows = forecast(d), cur = d.profile.currency, top = Math.max(d.profile.goal, ...rows.map((r) => r.received + r.billed + r.planned), 1);
  if (!rows.some((r) => r.billed + r.planned)) return null;
  return (
    <Section title="The months ahead">
      <View style={{ gap: 18 }}>{rows.map((r) => { const all = r.received + r.billed + r.planned, short = d.profile.goal - all; return (
        <View key={r.at} style={{ flexDirection: wide ? 'row' : 'column', alignItems: wide ? 'center' : 'stretch', gap: wide ? 20 : 7 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', width: wide ? 210 : undefined }}><Txt as="medium">{monthName(r.at)}</Txt><Txt as="medium">{money(all, cur)}</Txt></View>
          <View style={{ flex: wide ? 1 : undefined, height: 12, borderRadius: 6, backgroundColor: c.wash, flexDirection: 'row', overflow: 'hidden' }}><View style={{ width: `${(r.received / top) * 100}%`, backgroundColor: c.lake }} /><View style={{ width: `${(r.billed / top) * 100}%`, backgroundColor: c.foam }} /><View style={{ width: `${(r.planned / top) * 100}%`, backgroundColor: c.dark ? '#3F7C8B' : '#9CC9CE' }} /></View>
          <Txt as="small" color={short > d.profile.goal * 0.5 ? 'sunInk' : 'soft'} style={{ width: wide ? 190 : undefined }}>{short > 0 ? `${money(Math.round(short), cur)} below your goal` : 'Above your goal'}</Txt>
        </View>); })}</View>
      <Txt as="small" color="faint">From dark to light: received, billed, then agreed but not billed yet.{rows[0].costs > 0 ? ` You usually spend about ${money(Math.round(rows[0].costs), cur)} a month.` : ''}</Txt>
    </Section>
  );
}

export default function Money() {
  const c = useTheme(), wide = useWide(), d = useStore(), cur = d.profile.currency;
  const [pick, setPick] = useState(startOfMonth(Date.now())), [show, setShow] = useState<'open' | 'all'>('open'), [spend, setSpend] = useState(false), [paying, setPaying] = useState<string | null>(null);
  const next = new Date(pick); next.setMonth(next.getMonth() + 1);
  const e = earnings(d, pick, next.getTime());
  const plat = byPlatform(d, startOfMonth(Date.now(), 5)), most = Math.max(1, ...plat.map((p) => p.gross));
  const invoices = d.invoices.filter((i) => i.kind === 'invoice' && (show === 'all' || i.status !== 'paid')).sort((a, b) => b.issuedAt - a.issuedAt);
  const who = (id: string) => { const k = d.clients.find((x) => x.id === id); return k?.company || k?.name || 'Deleted client'; };
  const rates = d.projects.map((p) => ({ p, r: realRate(d, p) })).filter((x) => x.r).sort((a, b) => b.r! - a.r!);
  const save = async () => {
    const text = csv(d);
    if (Platform.OS === 'web' && !preview) {
      try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + text], { type: 'text/csv' })); a.download = 'solobrook-money.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); say('File saved. If nothing downloaded, use Copy'); return; } catch { /* falls through to copying */ }
    }
    await copy(text, 'Copied. Paste it into a spreadsheet');
  };
  const parts: [string, number][] = [['Came in', e.gross], ['Platform fees', -e.fees], ['Expenses', -e.costs]];
  return (
    <Page title="Money" actions={<><Button small kind="quiet" icon="coins" onPress={() => setSpend(true)}>Add expense</Button><Button small kind="quiet" icon="export" onPress={save}>{wide ? 'For your accountant' : 'Export'}</Button></>}>
      <Split ratio={1.35} main={<Months pick={pick} onPick={setPick} />} side={
        <View style={{ gap: 14, justifyContent: 'flex-end', flex: wide ? 1 : undefined }}>
          <View><Txt color="soft">What you really earned in {monthName(pick)}</Txt><Txt as="figure" style={wide ? null : { fontSize: 48, lineHeight: 54, letterSpacing: -2 }}>{money(e.kept, cur)}</Txt></View>
          <View style={{ gap: 8 }}>{parts.map(([k, v]) => <View key={k} style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Txt color="soft">{k}</Txt><Txt as="medium">{v < 0 ? '−' : ''}{money(Math.abs(v), cur)}</Txt></View>)}<View style={{ height: 1, backgroundColor: c.line, marginVertical: 3 }} /><View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Txt color="soft">Put aside for tax, {d.profile.taxPercent}%</Txt><Txt as="medium">{money(e.tax, cur)}</Txt></View></View>
        </View>
      } />
      <Ahead />
      <Split main={<>
        <Section title={show === 'open' && owed(d) ? `${money(owed(d), cur)} on its way` : 'Invoices'} side={<Switcher label="Invoices" value={show} options={[['open', 'Open'], ['all', 'All']]} onChange={setShow} />}>
          <View>{invoices.map((i, n) => (
            <Line key={i.id} first={!n} label={`${i.number}, ${who(i.clientId)}`} onPress={() => router.push(`/invoice/${i.id}` as never)}>
              <View style={{ flex: 1, minWidth: 0 }}><Txt as="strong" numberOfLines={1}>{who(i.clientId)}</Txt><Txt as="small" color={isLate(i) ? 'sunInk' : 'soft'} numberOfLines={1}>{i.number}, {i.paid ? `paid ${date(i.paid.at)}` : i.status === 'draft' ? 'draft' : isLate(i) ? `was due ${near(i.dueAt)}` : `due ${near(i.dueAt)}`}</Txt></View>
              <Txt as="medium">{money(invoiceTotal(i), i.currency)}</Txt>{i.status === 'sent' && <Button small kind="quiet" onPress={() => setPaying(i.id)}>Paid</Button>}
            </Line>
          ))}{!invoices.length && <Empty title={show === 'open' ? 'Nothing waiting' : 'No invoices yet'} text="Finish a part of a project and bill it with one tap." />}</View>
        </Section>
        <Section title="Expenses"><View>{d.expenses.slice(0, 12).map((x, n) => <Line key={x.id} first={!n} pad={9}><View style={{ flex: 1, minWidth: 0 }}><Txt as="medium">{x.title}</Txt><Txt as="small" color="soft">{x.category}, {date(x.at)}</Txt></View><Txt as="medium">{money(x.amount, x.currency)}</Txt><IconButton icon="trash" size={36} color={c.faint} label={`Delete ${x.title}`} onPress={() => act.removeExpense(x.id)} /></Line>)}{!d.expenses.length && <Txt color="soft">Nothing added yet.</Txt>}</View></Section>
      </>} side={<>
        {plat.length > 0 && <Section title="Where it came from"><Txt as="small" color="faint">Last six months</Txt><View style={{ gap: 18, marginTop: 4 }}>{plat.map((x) => <View key={x.via} style={{ gap: 7 }}><View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Txt as="medium">{x.via}</Txt><Txt as="medium">{money(x.gross, cur)}</Txt></View><View style={{ height: 10, borderRadius: 5, backgroundColor: c.wash }}><View style={{ height: 10, borderRadius: 5, width: `${(x.gross / most) * 100}%`, backgroundColor: c.foam }} /></View><Txt as="small" color="soft">Kept {money(x.fee, cur)} in fees, {Math.round((x.fee / x.gross) * 1000) / 10}%</Txt></View>)}</View></Section>}
        {rates.length > 0 && <Section title="What an hour was worth"><View>{rates.map(({ p, r }, n) => <Line key={p.id} first={!n} pad={10} label={p.title} onPress={() => router.push(`/project/${p.id}` as never)}><Txt style={{ flex: 1 }} numberOfLines={1}>{p.title}</Txt><Txt as="strong">{money(r!, cur)}</Txt></Line>)}</View><Txt as="small" color="faint">After fees and costs, from what has been paid so far. Your rate is {money(d.profile.rate, cur)}.</Txt></Section>}
      </>} />
      <Txt as="small" color="faint">Other currencies are added up at rounded rates, so totals are close, not exact.</Txt>
      <ExpenseSheet open={spend} onClose={() => setSpend(false)} /><PaidSheet invoiceId={paying} onClose={() => setPaying(null)} />
    </Page>
  );
}
