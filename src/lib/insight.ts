import { convert, daysBetween, startOfMonth } from './format';
import type { Client, Data, Invoice, Project } from './types';

export const invoiceTotal = (i: Invoice) => i.items.reduce((s, x) => s + x.amount, 0);
export const isLate = (i: Invoice, now = Date.now()) => i.kind === 'invoice' && i.status === 'sent' && daysBetween(i.dueAt, now) > 0;

export const projectPrice = (p: Project) =>
  p.milestones.reduce((s, m) => s + m.amount, 0) + p.extras.filter((x) => x.status === 'accepted').reduce((s, x) => s + x.price, 0);

/** Share of the work that is finished, from 0 to 1. Tasks count inside their milestone. */
export function progress(p: Project) {
  if (p.done) return 1;
  // A deposit is money, not work, so it doesn't move the water.
  const parts = p.milestones.filter((m) => m.tasks.length || !/^deposit$/i.test(m.title));
  if (!parts.length) return 0;
  const each = parts.map((m) => (m.done ? 1 : m.tasks.length ? m.tasks.filter((t) => t.done).length / m.tasks.length : 0));
  return each.reduce((a, b) => a + b, 0) / each.length;
}
export const minutesOn = (p: Project) => p.time.reduce((s, t) => s + t.minutes, 0);
export const nextMilestone = (p: Project) => p.milestones.find((m) => !m.done);

type Paid = { invoice: Invoice; gross: number; fee: number; net: number };
export function payments(d: Data, from = 0, to = Infinity): Paid[] {
  return d.invoices.filter((i) => i.paid && i.paid.at >= from && i.paid.at < to).map((invoice) => {
    const gross = convert(invoiceTotal(invoice), invoice.currency, d.profile.currency);
    const fee = convert(invoice.paid!.fee, invoice.currency, d.profile.currency);
    return { invoice, gross, fee, net: gross - fee };
  });
}
const sum = (xs: Paid[], k: 'gross' | 'fee' | 'net') => xs.reduce((s, x) => s + x[k], 0);

export function earnings(d: Data, from = 0, to = Infinity) {
  const p = payments(d, from, to);
  const costs = d.expenses.filter((e) => e.at >= from && e.at < to).reduce((s, e) => s + convert(e.amount, e.currency, d.profile.currency), 0);
  const gross = sum(p, 'gross'), fees = sum(p, 'fee');
  const kept = gross - fees - costs;
  return { gross, fees, costs, kept, tax: Math.max(0, (kept * d.profile.taxPercent) / 100) };
}

export function months(d: Data, count = 6, now = Date.now()) {
  return Array.from({ length: count }, (_, i) => {
    const from = startOfMonth(now, count - 1 - i);
    return { at: from, ...earnings(d, from, startOfMonth(now, count - 2 - i)) };
  });
}

export function byPlatform(d: Data, from = 0) {
  const m = new Map<string, { via: string; gross: number; fee: number }>();
  for (const p of payments(d, from)) {
    const via = p.invoice.paid!.via;
    const row = m.get(via) ?? { via, gross: 0, fee: 0 };
    row.gross += p.gross; row.fee += p.fee; m.set(via, row);
  }
  return [...m.values()].sort((a, b) => b.gross - a.gross);
}

export function owed(d: Data) {
  return d.invoices.filter((i) => i.status === 'sent').reduce((s, i) => s + convert(invoiceTotal(i), i.currency, d.profile.currency), 0);
}

/** Real money per hour on a project: what arrived after fees and costs, over hours logged. */
export function realRate(d: Data, p: Project) {
  const h = minutesOn(p) / 60;
  if (h < 1) return null;
  const inn = payments(d).filter((x) => x.invoice.projectId === p.id).reduce((s, x) => s + x.net, 0);
  const out = d.expenses.filter((e) => e.projectId === p.id).reduce((s, e) => s + convert(e.amount, e.currency, d.profile.currency), 0);
  return inn > 0 ? Math.round((inn - out) / h) : null;
}

export function clientEarned(d: Data, c: Client) {
  return payments(d).filter((p) => p.invoice.clientId === c.id).reduce((s, p) => s + p.gross, 0);
}

export type Need = {
  id: string; kind: 'ask' | 'hello' | 'late' | 'extra' | 'opened' | 'quiet' | 'bill' | 'due' | 'draft' | 'reply';
  title: string; detail: string; action: string; to: string; urgent: boolean; invoiceId?: string;
};

/** The short list on Home. Money first, then people waiting, then deadlines. */
export function needs(d: Data, fmt: (n: number, c: Invoice['currency']) => string, now = Date.now()): Need[] {
  const who = (id: string) => d.clients.find((c) => c.id === id);
  const name = (id: string) => who(id)?.company || who(id)?.name || 'Client';
  const out: (Need & { rank: number })[] = [];

  for (const i of d.invoices) if (isLate(i, now)) {
    const n = daysBetween(i.dueAt, now);
    const last = i.reminders.at(-1);
    if (last && daysBetween(last, now) < 3) continue;
    out.push({ rank: 100 + n, id: i.id, kind: 'late', invoiceId: i.id, urgent: true, to: `/invoice/${i.id}`,
      title: `${name(i.clientId)} owes ${fmt(invoiceTotal(i), i.currency)}`,
      detail: `${n === 1 ? '1 day' : `${n} days`} late${i.reminders.length ? `, reminded ${i.reminders.length === 1 ? 'once' : `${i.reminders.length} times`}` : ''}`, action: 'Follow up' });
  }
  for (const i of d.invoices) if (i.status === 'draft' && invoiceTotal(i) > 0) out.push({ rank: 85, id: i.id, kind: 'draft', urgent: false, to: `/invoice/${i.id}`,
    title: `Send ${name(i.clientId)} the ${fmt(invoiceTotal(i), i.currency)} invoice`, detail: `${i.items[0]?.title || i.number}, ready to go`, action: 'Open' });
  for (const p of d.projects) if (!p.done) {
    const last = p.updates.at(-1);
    if (last?.from === 'client') out.push({ rank: 90, id: last.id, kind: 'reply', urgent: false, to: `/project/${p.id}`,
      title: `${name(p.clientId)} is waiting for a reply`, detail: `“${last.text.length > 64 ? last.text.slice(0, 62).replace(/\s+\S*$/, '') + '…' : last.text}”`, action: 'Read' });
    for (const m of p.milestones) if (m.done && !m.invoiceId && m.amount > 0) out.push({ rank: 80, id: m.id, kind: 'bill', urgent: false, to: `/project/${p.id}`,
      title: `Bill ${fmt(m.amount, p.currency)} for ${m.title}`, detail: `Finished for ${name(p.clientId)}, not billed yet`, action: 'Bill it' });
    const nx = nextMilestone(p);
    if (nx && daysBetween(now, nx.due) <= 2) out.push({ rank: 60, id: nx.id + 'd', kind: 'due', urgent: daysBetween(now, nx.due) < 0, to: `/project/${p.id}`,
      title: `${nx.title} is due ${daysBetween(now, nx.due) < 0 ? 'already' : daysBetween(now, nx.due) === 0 ? 'today' : daysBetween(now, nx.due) === 1 ? 'tomorrow' : 'in 2 days'}`, detail: `${p.title}, ${name(p.clientId)}`, action: 'Open' });
  }
  for (const p of d.proposals) if (p.status === 'sent') {
    if (p.openedAt && daysBetween(p.openedAt, now) >= 1) out.push({ rank: 70, id: p.id, kind: 'opened', urgent: false, to: `/proposal/${p.id}`,
      title: `${name(p.clientId)} opened your proposal ${p.opens === 1 ? 'once' : p.opens === 2 ? 'twice' : `${p.opens} times`}`, detail: `No answer yet on ${p.title}`, action: 'Nudge' });
    else if (!p.openedAt && p.sentAt && daysBetween(p.sentAt, now) >= 3) out.push({ rank: 50, id: p.id, kind: 'quiet', urgent: false, to: `/proposal/${p.id}`,
      title: `${name(p.clientId)} hasn't opened your proposal`, detail: `Sent ${daysBetween(p.sentAt, now)} days ago`, action: 'Resend' });
  }
  for (const c of d.clients) if (c.lead && c.ask && !d.proposals.some((p) => p.clientId === c.id)) out.push({ rank: 95, id: c.id, kind: 'ask', urgent: false, to: `/proposal/new?client=${c.id}`,
    title: `${c.company || c.name} wants to work with you`, detail: `“${c.ask.length > 64 ? c.ask.slice(0, 62).replace(/\s+\S*$/, '') + '…' : c.ask}”`, action: 'Answer' });
  const old = quietClients(d, now)[0];
  if (old) out.push({ rank: 10, id: old.client.id, kind: 'hello', urgent: false, to: `/client/${old.client.id}`, title: `Say hello to ${old.client.company || old.client.name}`, detail: `You last worked together ${Math.round((now - old.last) / (30 * 86400000))} months ago`, action: 'Write' });
  return out.sort((a, b) => b.rank - a.rank).slice(0, 6);
}

export function csv(d: Data) {
  const q = (v: string | number) => {
    let s = String(v);
    if (/^[=+\-@\t]/.test(s) && Number.isNaN(Number(s))) s = "'" + s; // stops a spreadsheet running it as a formula
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const day = (t: number) => { const x = new Date(t); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
  const who = (id: string) => { const c = d.clients.find((x) => x.id === id); return c ? c.company || c.name : ''; };
  const rows: (string | number)[][] = [['Date', 'Type', 'Reference', 'Who or what', 'Paid through', 'Currency', 'Amount', 'Fee', 'Net']];
  for (const i of d.invoices) if (i.paid) rows.push([day(i.paid.at), 'Income', i.number, who(i.clientId), i.paid.via, i.currency, invoiceTotal(i), i.paid.fee, invoiceTotal(i) - i.paid.fee]);
  for (const e of d.expenses) rows.push([day(e.at), 'Expense', e.category, e.title, '', e.currency, -e.amount, 0, -e.amount]);
  const [head, ...rest] = rows;
  return [head, ...rest.sort((a, b) => String(a[0]).localeCompare(String(b[0])))].map((r) => r.map(q).join(',')).join('\n');
}

/** Money likely to arrive over the next months, from bills already out, work agreed, and repeats. */
export function forecast(d: Data, count = 3, now = Date.now()) {
  const home = d.profile.currency;
  const rows = Array.from({ length: count }, (_, i) => ({ at: startOfMonth(now, -i), received: i ? 0 : payments(d, startOfMonth(now)).reduce((s, p) => s + p.gross, 0), billed: 0, planned: 0, costs: 0 }));
  const put = (at: number, key: 'billed' | 'planned', n: number) => { const t = Math.max(at, now); const r = rows.find((x, i) => t >= x.at && t < startOfMonth(now, -i - 1)); if (r) r[key] += n; };
  for (const i of d.invoices) {
    if (i.status === 'paid') continue;
    const n = convert(invoiceTotal(i), i.currency, home);
    put(i.dueAt, 'billed', n);
    if (i.repeat === 'monthly') for (let k = 1; k < count; k++) put(i.dueAt + k * 30 * 86400000, 'planned', n);
  }
  for (const p of d.projects) if (!p.done) for (const m of p.milestones) if (m.amount > 0 && !m.invoiceId) put(m.due + 7 * 86400000, 'planned', convert(m.amount, p.currency, home));
  const past = months(d, 4, now).slice(0, 3);
  const cost = past.reduce((s, m) => s + m.costs, 0) / past.length;
  return rows.map((r) => ({ ...r, costs: cost }));
}

/** Clients who were happy to pay before and have gone quiet. */
export function quietClients(d: Data, now = Date.now()) {
  return d.clients.filter((c) => !c.lead && c.source !== 'upwork' && !d.projects.some((p) => p.clientId === c.id && !p.done)).map((c) => {
    const last = Math.max(0, ...d.invoices.filter((i) => i.clientId === c.id && i.paid).map((i) => i.paid!.at), ...d.projects.filter((p) => p.clientId === c.id).map((p) => p.dueAt), c.lastHello ?? 0);
    return { client: c, last };
  }).filter((x) => x.last && now - x.last > 75 * 86400000).sort((a, b) => b.last - a.last);
}

/** What a client's introductions have been worth. */
export const referrals = (d: Data, id: string) => d.clients.filter((c) => c.referredBy === id).map((client) => ({ client, earned: clientEarned(d, client) }));
