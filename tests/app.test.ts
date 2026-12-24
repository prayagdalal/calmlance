import { beforeEach, describe, expect, it } from 'vitest';
import { understand } from '@/lib/command';
import { checkScope, draftProposal, readBrief, reminder } from '@/lib/draft';
import { convert, DAY, money } from '@/lib/format';
import { csv, earnings, invoiceTotal, needs, progress, realRate } from '@/lib/insight';
import { blankProfile, sampleData } from '@/lib/sample';
import { act, undo, useStore } from '@/store';

const me = { ...blankProfile, name: 'Asha', rate: 40 };
const S = () => useStore.getState();
const rate = () => 40;
const yoga = "Hi, I run Willow Yoga and we're losing bookings.\n\nWe need a website where people can book a spot and pay online. A small admin area too. Budget is around $4,000 and we'd like it live in 6 weeks.\n\nThanks,\nClara Webb";
beforeEach(() => { useStore.setState({ toast: null }); act.begin(me, true); });

describe('reading a client message', () => {
  it('finds the name, company, budget and time', () => {
    const r = readBrief(yoga, 'software');
    expect(r).toMatchObject({ person: 'Clara Webb', company: 'Willow Yoga', budget: 4000, days: 42, currency: 'USD' });
    expect(r.pieces.map((p) => p.title)).toContain('Booking and calendar');
  });
  it.each([['Budget 3k euros €3k', 3000], ['₹1,50,000 total', 150000], ['no money mentioned, 3 pages', null], ['between $500 and $900', 900]])('reads the budget in “%s”', (t, n) => expect(readBrief(t, 'software').budget).toBe(n));
  it('gives three rising prices from the rate, and never shows the rate', () => {
    const d = draftProposal(yoga, me, rate);
    const p = d.options.map((o) => o.price);
    expect(p).toHaveLength(3); expect(p[0]).toBeLessThan(p[1]); expect(p[1]).toBeLessThan(p[2]);
    expect(JSON.stringify({ s: d.summary, o: d.options })).not.toContain('40/h');
  });
  it('still works for a message with nothing it knows', () => expect(draftProposal('hello can you help me please', me, rate).options[1].price).toBeGreaterThan(0));
});

describe('titles read like a person wrote them', () => {
  it.each([['software', yoga, 'Website with online booking and payments'], ['design', 'I need a logo, brand guidelines and packaging', 'Logo, brand guide and packaging'], ['software', 'We want a chatbot', 'AI assistant']] as const)('%s', (craft, text, want) => expect(draftProposal(text, { ...me, craft }, rate).title).toBe(want));
});

describe('scope guard', () => {
  const p = () => S().projects.find((x) => x.id === 'j1')!;
  const ask = (t: string) => checkScope(t, p(), 40, 'software', 'Elena', (n) => money(n, 'USD'));
  it('catches new work', () => { const r = ask('Could you also add a small shop so guests can order firewood?'); expect(r.verdict).toBe('extra'); expect(r.price).toBeGreaterThan(0); expect(r.reply).toContain('priced it separately'); expect(r.name).toBe('Online shop'); });
  it('names unknown extras briefly', () => expect(ask('Hey! Can you also make a printable parking map for each cabin?').name).toBe('Printable parking map for each cabin'));
  it('catches work listed as not included', () => expect(ask('can you handle taking photos and writing the content for us').verdict).toBe('extra'));
  it('counts a tweak as a round of changes', () => expect(ask('please change the button colour to blue').verdict).toBe('revision'));
  it('prices a tweak when the rounds are used up', () => { act.revision('j1'); expect(ask('please change the button colour to blue').verdict).toBe('extra'); });
  it('knows agreed work', () => expect(ask('is the booking calendar still coming').verdict).toBe('included'));
  it('asks when it cannot tell', () => expect(ask('what about tuesday').verdict).toBe('unclear'));
});

describe('from yes to paid', () => {
  it('accepting makes a project and a deposit invoice that add up', () => {
    const pid = act.accept('p2', 'o3', 'Priya Nair')!;
    const p = S().projects.find((x) => x.id === pid)!;
    expect(p.milestones.reduce((s, m) => s + m.amount, 0)).toBe(7200);
    const inv = S().invoices.find((i) => i.id === p.milestones[0].invoiceId)!;
    expect(invoiceTotal(inv)).toBe(2160); expect(inv.status).toBe('draft'); expect(inv.number).toBe('INV-032');
    expect(S().clients.find((c) => c.id === 'c3')!.lead).toBe(false);
  });
  it('a proposal is accepted once and its record cannot change', () => {
    act.accept('p2', 'o3', 'Priya Nair');
    expect(act.accept('p2', 'o4', 'Someone else')).toBeNull();
    act.editProposal('p2', { title: 'Changed' });
    const p = S().proposals.find((x) => x.id === 'p2')!;
    expect(p.title).toBe('AI assistant for lab reports'); expect(p.accepted!.by).toBe('Priya Nair');
  });
  it('an Upwork client never gets an invoice', () => {
    act.editClient('c3', { source: 'upwork' });
    const before = S().invoices.length; act.accept('p2', 'o3', 'Priya'); expect(S().invoices.length).toBe(before);
  });
  it('payment raises income by the right amount, and undo takes it back', () => {
    const a = earnings(S()); act.paid('i2', 'Mulya', 25);
    const b = earnings(S()); expect(b.gross - a.gross).toBe(1260); expect(b.fees - a.fees).toBe(25);
    undo(); expect(earnings(S())).toEqual(a);
  });
  it('a paid invoice is locked', () => { act.paid('i2', 'Mulya', 0); act.editInvoice('i2', { items: [{ title: 'x', amount: 1 }] }); expect(invoiceTotal(S().invoices.find((i) => i.id === 'i2')!)).toBe(1260); });
  it('a monthly invoice drafts the next one', () => { act.editInvoice('i2', { repeat: 'monthly' }); const n = S().invoices.length; act.paid('i2', 'Wise', 0); expect(S().invoices.length).toBe(n + 1); expect(S().invoices[0].status).toBe('draft'); });
  it('deleting an invoice lets the part be billed again', () => { act.removeInvoice('i2'); expect(S().projects[0].milestones[1].invoiceId).toBeUndefined(); });
  it('deleting a client keeps the money already earned', () => { const g = earnings(S()).gross; act.removeClient('c1'); expect(earnings(S()).gross).toBe(g); });
});

describe('home list', () => {
  const list = () => needs(S(), (n, c) => money(n, c));
  it('puts late money first', () => expect(list()[0]).toMatchObject({ kind: 'late', title: 'Harbour & Pine owes $1,260' }));
  it('goes quiet for a few days after a follow-up', () => { act.reminded('i2'); expect(list().some((n) => n.kind === 'late')).toBe(false); });
  it('is empty with no work', () => { act.begin(me, false); expect(list()).toEqual([]); });
  it('drops the reply once you answer', () => { act.update('j1', 'On it'); expect(list().some((n) => n.kind === 'reply')).toBe(false); });
});

describe('command bar', () => {
  const top = (t: string) => understand(t, S())[0];
  it.each([
    ['invoice kitewell milestone 2', { do: 'invoice', projectId: 'j2', milestoneId: 'm6' }],
    ['invoice kitewell 500', { do: 'invoice', clientId: 'c2', amount: 500 }],
    ['2h on dashboard', { do: 'log', projectId: 'j2', minutes: 120 }],
    ['log 1:30 cabins', { do: 'log', projectId: 'j1', minutes: 90 }],
    ['start booking', { do: 'timer', projectId: 'j1' }],
    ['spent 15 on Figma', { do: 'expense', amount: 15, title: 'figma' }],
    ['harbour paid', { do: 'paid', invoiceId: 'i2' }],
    ['add client Maya Iyer', { do: 'client', name: 'Maya Iyer' }],
    ['proposal for lind', { do: 'proposal', clientId: 'c5' }],
    ['orrin', { do: 'open', to: '/client/c3' }],
    ['settings', { do: 'open', to: '/settings' }],
  ])('“%s”', (t, want) => expect(top(t)).toMatchObject(want));
  it('stays quiet when nothing matches', () => expect(understand('zzzz qqqq', S())).toEqual([]));
});

describe('numbers', () => {
  it('formats money the local way', () => { expect(money(150000, 'INR')).toBe('₹1,50,000'); expect(money(1260, 'USD', true)).toBe('$1,260.00'); expect(money(12.5, 'USD')).toBe('$12.50'); });
  it('converts both ways', () => expect(convert(convert(100, 'USD', 'INR'), 'INR', 'USD')).toBeCloseTo(100));
  it('counts tasks inside a part', () => expect(progress(S().projects[0])).toBeCloseTo((1 + 1 + 0.5 + 0) / 4));
  it('works out a real hourly rate', () => { const r = realRate(S(), S().projects[0])!; expect(r).toBe(Math.round((1620 - 32 - 39) / (2525 / 60))); });
  it('keeps formulas out of the spreadsheet', () => { act.expense({ title: '=HYPERLINK("x")', amount: 1, currency: 'USD', category: 'Other' }); expect(csv(S())).toContain(`"'=HYPERLINK(""x"")"`); });
  it('sample income stays inside this month on the 1st', () => { const first = new Date(2027, 2, 1, 10).getTime(); const d = sampleData(me, first); expect(d.invoices.filter((i) => i.paid && i.paid.at > first)).toEqual([]); });
  it('reminders get firmer', () => { const t = [0, 1, 2].map((n) => reminder(n, 'Elena', 'INV-1', '$10', 9, 'Asha', '')); expect(new Set(t).size).toBe(3); expect(t[2]).toContain('pause'); });
  it('timer under a minute saves nothing', () => { act.startTimer('j1'); const n = S().projects[0].time.length; act.stopTimer(); expect(S().projects[0].time.length).toBe(n); });
  it('timer saves the minutes', () => { useStore.setState({ timer: { projectId: 'j1', startedAt: Date.now() - 45 * 60000 } }); act.stopTimer(); expect(S().projects[0].time.at(-1)!.minutes).toBe(45); });
  it('a repeat due date keeps its length when sent late', () => { const id = act.invoice({ clientId: 'c2', currency: 'USD', items: [{ title: 'a', amount: 5 }], dueIn: 14 }); act.sendInvoice(id); const i = S().invoices.find((x) => x.id === id)!; expect(Math.round((i.dueAt - i.issuedAt) / DAY)).toBe(14); });
});
