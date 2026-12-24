import { beforeEach, describe, expect, it } from 'vitest';
import { caseStudy, findTasks, withLink } from '@/lib/draft';
import { DAY, money } from '@/lib/format';
import { forecast, needs, progress, quietClients, referrals } from '@/lib/insight';
import { invoiceHtml } from '@/lib/invoice-html';
import { jobPrice, neededRate } from '@/lib/price';
import { blankProfile } from '@/lib/sample';
import { filesOpen, lateFee, links, paper, projectShare } from '@/lib/share';
import { newToken } from '@/lib/token';
import { act, useStore, withDefaults } from '@/store';

const S = () => useStore.getState();
beforeEach(() => act.begin({ ...blankProfile, name: 'Asha', rate: 40 }, true));

describe('notes to tasks', () => {
  it('keeps what you have to do and leaves the rest', () => {
    expect(findTasks("Met Elena today, went well.\n- Send the logo files\n- update the cancel rules by Friday\nI'll check the domain tonight.\nClient will pay on Monday\nWhat about the shop?\n2) Test on an old phone;")).toEqual(['Send the logo files', 'Update the cancel rules by Friday', 'Check the domain tonight', 'Test on an old phone']);
  });
  it('finds nothing in small talk', () => expect(findTasks('Nice call. The weather was good.')).toEqual([]));
});
describe('prices', () => {
  it('still leaves you the full amount after the platform fee', () => { const p = jobPrice({ hours: 30, rate: 40, buffer: 15, rush: false, fee: 10 }); expect(p.price - p.fee).toBeGreaterThanOrEqual(1380); expect(jobPrice({ hours: 0, rate: 40, buffer: 0, rush: true, fee: 0 }).price).toBe(0); });
  it('a rush costs more', () => expect(jobPrice({ hours: 30, rate: 40, buffer: 0, rush: true, fee: 0 }).price).toBe(1500));
  it('works out the rate you need', () => expect(neededRate({ takeHome: 6000, costs: 300, tax: 20, hoursWeek: 25, weeksOff: 5 })).toBe(80));
});
describe('looking ahead', () => {
  it('counts billed and agreed work once each', () => {
    const now = Date.now(), all = forecast(S(), 3, now), total = all.reduce((s, r) => s + r.billed + r.planned, 0);
    const agreed = S().projects.flatMap((p) => p.milestones).filter((m) => m.amount > 0 && !m.invoiceId).reduce((s, m) => s + m.amount, 0);
    expect(all[0].billed).toBe(1260); expect(total).toBe(1260 + agreed);
  });
  it('puts late money in this month, not the past', () => expect(forecast(S())[0].billed).toBeGreaterThan(0));
});
describe('after a yes', () => {
  it('Home asks you to send the deposit invoice, and the water starts empty', () => {
    const id = act.accept('p2', 'o3', 'Priya')!; expect(needs(S(), (n, c) => money(n, c)).find((n) => n.kind === 'draft')?.title).toBe('Send Orrin Labs the $2,160 invoice');
    expect(progress(S().projects.find((p) => p.id === id)!)).toBe(0);
  });
  it('links sit above the sign-off', () => expect(withLink('Hi\n\nNews\n\nAsha', 'See:', 'https://x')).toBe('Hi\n\nNews\n\nSee: https://x\n\nAsha'));
});
describe('people', () => {
  it('knows what introductions were worth', () => expect(referrals(S(), 'c1')[0]).toMatchObject({ client: { company: 'Kitewell' } }));
  it('suggests an old client once, then waits', () => {
    act.editProject('j2', { done: true, dueAt: Date.now() - 200 * DAY }); useStore.setState({ invoices: S().invoices.map((i) => (i.clientId === 'c2' && i.paid ? { ...i, paid: { ...i.paid, at: Date.now() - 200 * DAY } } : i)) });
    expect(quietClients(S())[0].client.id).toBe('c2'); act.editClient('c2', { lastHello: Date.now() }); expect(quietClients(S())).toEqual([]);
  });
  it('an enquiry asks to be answered until there is a proposal', () => {
    act.apply({ id: 'e1', share: 'enquiry', ref_id: 'me', kind: 'enquiry', at: Date.now(), body: { name: 'Leo', email: 'l@x.co', text: 'Need a site' } });
    const has = () => needs(S(), (n, c) => money(n, c)).some((n) => n.kind === 'ask'); expect(has()).toBe(true);
    act.apply({ id: 'e1', share: 'enquiry', ref_id: 'me', kind: 'enquiry', at: Date.now(), body: { name: 'Leo', email: 'l@x.co', text: 'Need a site' } }); expect(S().clients.filter((c) => c.id === 'e1')).toHaveLength(1);
  });
});
describe('money rules', () => {
  it('a late fee needs an agreement, and is added once', () => {
    const i = () => S().invoices.find((x) => x.id === 'i2')!; expect(lateFee(S(), i())).toBe(25.2);
    act.addLateFee('i2'); expect(i().items).toHaveLength(2); expect(lateFee(S(), i())).toBe(0);
    act.begin(blankProfile, true); act.editProject('j1', { lateFeePercent: 0 }); expect(lateFee(S(), i())).toBe(0);
  });
  it('locked files stay shut until every part is billed and paid', () => {
    act.file('j1', { name: 'Final.zip', url: 'https://x/f', locked: true }); const p = () => S().projects.find((x) => x.id === 'j1')!;
    expect(filesOpen(S(), p())).toBe(false); expect(projectShare(S(), p()).project.files.at(-1)).toMatchObject({ locked: true, url: '' });
  });
});
describe('what leaves the app', () => {
  it('invoice text cannot run as code in the PDF', () => {
    act.editClient('c1', { company: '<img src=x onerror=alert(1)>' }); const html = invoiceHtml(paper(S(), S().invoices.find((i) => i.id === 'i2')!));
    expect(html).not.toContain('<img'); expect(html).toContain('INV-031'); expect(html).toContain('$1,260.00');
  });
  it('no client page ever holds private numbers', () => {
    act.profile({ rate: 98765, goal: 87654 }); act.editClient('c1', { note: 'PRIVATE' }); act.link('project', 'j1'); act.link('proposal', 'p2'); act.link('invoice', 'i2'); act.profile({ enquiryOn: true }); act.link('enquiry', 'me');
    const all = links(S()); expect(all).toHaveLength(4); expect(JSON.stringify(all)).not.toMatch(/98765|87654|PRIVATE|minutes|"fee"|"brief"/);
  });
  it('tokens are long and never repeat', () => { const t = new Set(Array.from({ length: 500 }, newToken)); expect(t.size).toBe(500); for (const x of t) expect(x).toMatch(/^[\w-]{32}$/); });
  it('a case study only uses known facts', () => expect(caseStudy(S().projects[0], S().clients[0]).text).toMatch(/^Harbour & Pine needed website design and build/));
  it('old saves open with the new parts filled in', () => { const old = JSON.parse(JSON.stringify({ projects: [{ id: 'a' }], proposals: [{ id: 'b' }], profile: { name: 'X' } })); const n = withDefaults(old) as ReturnType<typeof S>; expect(n.projects[0].questions).toEqual([]); expect(n.proposals[0].workIds).toEqual([]); expect(n.profile.morning).toBe(false); expect(n.portfolio).toEqual([]); });
});
