import { DAY, startOfMonth, uid } from './format';
import type { Data, Invoice, Milestone, Profile } from './types';

export const blankProfile: Profile = {
  name: '', business: '', email: '', craft: 'software', currency: 'USD', rate: 40, goal: 6000, taxPercent: 20,
  payDetails: '', payLink: '', gstin: '', lut: '', address: '', theme: 'auto', about: '', enquiryOn: false, enquiryTitle: '', morning: false,
};
export const emptyData = (profile = blankProfile): Data => ({ clients: [], proposals: [], projects: [], invoices: [], expenses: [], portfolio: [], profile, timer: null, seen: 0 });

/** Made-up clients and work, dated around today, so every screen has something real to show. */
export function sampleData(profile: Profile, now = Date.now()): Data {
  const ago = (d: number) => now - d * DAY, on = (d: number) => now + d * DAY;
  const thisMonth = (d: number) => Math.min(now, Math.max(startOfMonth(now) + 9 * 3600000, ago(d)));
  const monthsAgo = (m: number, day: number) => startOfMonth(now, m) + (day - 1) * DAY + 10 * 3600000;
  const t = (title: string, done = false) => ({ id: uid(), title, done });
  let n = 18;
  const paid = (id: string, clientId: string, title: string, amount: number, at: number, via: NonNullable<Invoice['paid']>['via'], fee: number, projectId?: string): Invoice => ({
    id, number: via === 'Upwork' ? 'Upwork' : `INV-${String(n++).padStart(3, '0')}`, clientId, projectId, kind: via === 'Upwork' ? 'platform' : 'invoice', items: [{ title, amount }],
    currency: 'USD', issuedAt: at - 6 * DAY, dueAt: at + DAY, status: 'paid', repeat: 'never', exportUnderLut: false, reminders: [], paid: { at, via, fee },
  });
  const ms = (id: string, title: string, amount: number, due: number, done: boolean, tasks: ReturnType<typeof t>[], invoiceId?: string): Milestone => ({ id, title, amount, due, done, tasks, invoiceId });

  return {
    profile, timer: null, seen: 0,
    portfolio: [
      { id: 'w1', title: 'Clinic website', client: 'Kitewell', result: 'Booking calls down by half in two months', story: 'Kitewell took every appointment by phone. The new site lets patients pick a time themselves, and the front desk now handles only the unusual cases.', link: '', at: ago(95) },
      { id: 'w2', title: 'Podcast player', client: 'Fieldnote Audio', result: 'Loads in under a second on a slow phone', story: 'A light player that keeps its place between devices.', link: '', at: ago(130) },
    ],
    clients: [
      { id: 'c1', name: 'Elena Marsh', company: 'Harbour & Pine', email: 'elena@harbourandpine.example', phone: '', source: 'direct', currency: 'USD', note: 'Runs four coastal cabins. Prefers short messages in the morning.', createdAt: ago(64), lead: false },
      { id: 'c2', name: 'Tomas Reik', company: 'Kitewell', email: 'tomas@kitewell.example', phone: '', source: 'referral', referredBy: 'c1', currency: 'USD', note: '', createdAt: ago(120), lead: false },
      { id: 'c3', name: 'Priya Nair', company: 'Orrin Labs', email: 'priya@orrinlabs.example', phone: '', source: 'linkedin', currency: 'USD', note: '', createdAt: ago(9), lead: true, leadValue: 7200 },
      { id: 'c4', name: 'Marcus Hale', company: 'Fieldnote Audio', email: '', phone: '', source: 'upwork', currency: 'USD', note: 'Weekly hours through Upwork.', createdAt: ago(150), lead: false },
      { id: 'c5', name: 'Sofie Lind', company: 'Lind Ceramics', email: 'sofie@lindceramics.example', phone: '', source: 'direct', currency: 'EUR', note: 'Wants a small shop before spring.', createdAt: ago(2), lead: true, leadValue: 2800 },
      { id: 'c6', name: 'Dan Okoro', company: 'Bright Row Homes', email: 'dan@brightrow.example', phone: '', source: 'referral', currency: 'USD', note: '', createdAt: ago(6), lead: true, leadValue: 4600 },
    ],
    proposals: [
      { id: 'p1', clientId: 'c1', title: 'Booking site for four cabins', brief: 'We need a website where guests can see the cabins and book them.', status: 'accepted', createdAt: ago(40), sentAt: ago(39), openedAt: ago(39), opens: 3, currency: 'USD',
        summary: 'A calm, fast booking site where guests can see each cabin, check free dates and pay a deposit.',
        options: [{ id: 'o1', name: 'Complete', price: 5400, days: 45, includes: ['Website design and build', 'Booking and calendar', 'Payments and receipts', '30 days of support after launch'] }],
        notIncluded: ['Hosting and paid third-party services', 'Writing content or taking photos'], questions: [], depositPercent: 30, revisions: 2, lateFeePercent: 0, workIds: [],
        accepted: { by: 'Elena Marsh', at: ago(37), optionId: 'o1', price: 5400 } },
      { id: 'p2', clientId: 'c3', title: 'AI assistant for lab reports', brief: 'We want an assistant that reads our lab reports and answers questions from the team.', status: 'sent', createdAt: ago(5), sentAt: ago(4), openedAt: ago(2), opens: 3, currency: 'USD',
        summary: 'You need an assistant that reads your lab reports and answers your team in plain language, with a link back to the exact page it used.',
        options: [
          { id: 'o2', name: 'Essential', price: 4200, days: 21, includes: ['AI assistant', 'Sign up and login'] },
          { id: 'o3', name: 'Complete', price: 7200, days: 35, includes: ['AI assistant', 'Sign up and login', 'Admin area for your team', '30 days of support after launch'] },
          { id: 'o4', name: 'Complete plus', price: 9500, days: 45, includes: ['AI assistant', 'Sign up and login', 'Admin area for your team', '30 days of support after launch', 'Two extra rounds of improvements after launch'] }],
        notIncluded: ['Hosting and paid third-party services'], questions: ['Who will give the final yes on your side?'], depositPercent: 30, revisions: 2, lateFeePercent: 0, workIds: [] },
      { id: 'p3', clientId: 'c6', title: 'Listings website', brief: '', status: 'sent', createdAt: ago(5), sentAt: ago(4), opens: 0, currency: 'USD',
        summary: 'A listings site your team can update without calling a developer.',
        options: [{ id: 'o5', name: 'Complete', price: 4600, days: 30, includes: ['Website design and build', 'Admin area for your team', 'Email notifications'] }], notIncluded: ['Taking photos'], questions: [], depositPercent: 30, revisions: 2, lateFeePercent: 0, workIds: [] },
    ],
    projects: [
      { id: 'j1', clientId: 'c1', proposalId: 'p1', title: 'Booking site for four cabins', currency: 'USD', startAt: ago(36), dueAt: on(12), done: false,
        milestones: [
          ms('m1', 'Deposit', 1620, ago(35), true, [], 'i1'),
          ms('m2', 'Design', 1260, ago(14), true, [t('Cabin pages', true), t('Booking screens', true), t('Phone layouts', true)], 'i2'),
          ms('m3', 'Booking and payments', 1440, on(1), false, [t('Availability calendar', true), t('Deposit payments', true), t('Confirmation emails'), t('Change and cancel rules')]),
          ms('m4', 'Launch', 1080, on(12), false, [t('Move the domain'), t('Test on real phones'), t('Handover call')]),
        ],
        scope: ['Website design and build', 'Booking and calendar', 'Payments and receipts', '30 days of support after launch'],
        notIncluded: ['Hosting and paid third-party services', 'Writing content or taking photos'],
        updates: [
          { id: 'u1', at: ago(9), from: 'me', text: 'The calendar now blocks dates across all four cabins. You can try it from your link.' },
          { id: 'u2', at: ago(1), from: 'client', text: 'This looks lovely! Could you also add a small shop so guests can order firewood and breakfast?' }],
        files: [{ id: 'f1', name: 'Cabin pages, final.pdf', at: ago(16), approved: true }, { id: 'f2', name: 'Booking screens v2.pdf', at: ago(3), approved: false }],
        time: [{ id: uid(), at: ago(20), minutes: 1260, note: 'Design' }, { id: uid(), at: ago(8), minutes: 840, note: 'Calendar' }, { id: uid(), at: ago(2), minutes: 330, note: 'Payments' }, { id: uid(), at: now - 5 * 3600000, minutes: 95, note: 'Emails' }],
        extras: [], revisions: { used: 1, limit: 2 }, lateFeePercent: 2, questions: [{ id: 'q1', q: 'Who owns the domain today, and can you log in to it?', a: 'I do, it is on Namecheap.' }, { id: 'q2', q: 'Which dates must stay blocked this year?', a: '' }] },
      { id: 'j2', clientId: 'c2', title: 'Clinic dashboard', currency: 'USD', startAt: ago(70), dueAt: on(26), done: false,
        milestones: [
          ms('m5', 'Deposit', 1500, ago(68), true, [], 'i3'),
          ms('m6', 'Reports', 1850, ago(2), true, [t('Weekly report', true), t('Export to spreadsheet', true)]),
          ms('m7', 'Team access', 1650, on(26), false, [t('Roles'), t('Invite by email'), t('Activity list')]),
        ],
        scope: ['Web app with user accounts', 'Admin area for your team'], notIncluded: ['Data entry'],
        updates: [{ id: 'u3', at: ago(2), from: 'me', text: 'Reports are finished. Exports open cleanly in Excel and Google Sheets.' }],
        files: [], time: [{ id: uid(), at: ago(30), minutes: 1500, note: '' }, { id: uid(), at: ago(4), minutes: 960, note: '' }], extras: [], revisions: { used: 0, limit: 2 }, lateFeePercent: 0, questions: [] },
      { id: 'j3', clientId: 'c4', title: 'Podcast player upkeep', currency: 'USD', startAt: ago(148), dueAt: on(40), done: false,
        milestones: [ms('m8', 'Next release', 0, on(9), false, [t('Speed fixes', true), t('New episode page', true), t('Offline downloads')])],
        scope: ['Weekly development hours'], notIncluded: [], updates: [], files: [],
        time: [{ id: uid(), at: ago(60), minutes: 13400, note: '' }, { id: uid(), at: ago(6), minutes: 1980, note: '' }], extras: [], revisions: { used: 0, limit: 0 }, lateFeePercent: 0, questions: [] },
    ],
    invoices: [
      paid('h1', 'c4', 'Weekly hours', 1480, monthsAgo(5, 24), 'Upwork', 148, 'j3'), paid('h2', 'c2', 'Clinic website', 2100, monthsAgo(5, 11), 'Mulya', 42),
      paid('h3', 'c4', 'Weekly hours', 1640, monthsAgo(4, 22), 'Upwork', 164, 'j3'), paid('h4', 'c2', 'Clinic website', 2100, monthsAgo(4, 8), 'Mulya', 42),
      paid('h5', 'c4', 'Weekly hours', 1520, monthsAgo(3, 20), 'Upwork', 152, 'j3'), paid('h6', 'c2', 'Website care', 900, monthsAgo(3, 12), 'PayPal', 41),
      paid('h7', 'c4', 'Weekly hours', 1760, monthsAgo(2, 21), 'Upwork', 176, 'j3'), paid('i3', 'c2', 'Clinic dashboard, deposit', 1500, monthsAgo(2, 16), 'Mulya', 30, 'j2'), paid('h8', 'c2', 'Website care', 900, monthsAgo(2, 6), 'PayPal', 41),
      paid('h9', 'c4', 'Weekly hours', 1880, monthsAgo(1, 23), 'Upwork', 188, 'j3'), paid('i1', 'c1', 'Booking site, deposit', 1620, monthsAgo(1, 21), 'Mulya', 32, 'j1'), paid('h10', 'c2', 'Website care', 900, monthsAgo(1, 5), 'PayPal', 41),
      paid('h11', 'c4', 'Weekly hours', 1960, thisMonth(3), 'Upwork', 196, 'j3'), paid('h12', 'c2', 'Website care', 900, thisMonth(11), 'PayPal', 41),
      { id: 'i2', number: 'INV-031', clientId: 'c1', projectId: 'j1', milestoneId: 'm2', kind: 'invoice', items: [{ title: 'Booking site, design', amount: 1260 }], currency: 'USD', issuedAt: ago(13), dueAt: ago(6), status: 'sent', repeat: 'never', exportUnderLut: false, reminders: [] },
    ],
    expenses: [
      { id: 'e1', title: 'Figma', amount: 15, currency: 'USD', at: thisMonth(8), category: 'Software' },
      { id: 'e2', title: 'Hosting', amount: 24, currency: 'USD', at: thisMonth(5), category: 'Software' },
      { id: 'e3', title: 'Co-working day pass', amount: 18, currency: 'USD', at: thisMonth(2), category: 'Workspace' },
      { id: 'e4', title: 'Icon licence', amount: 39, currency: 'USD', at: monthsAgo(1, 14), category: 'Assets', projectId: 'j1' },
    ],
  };
}
