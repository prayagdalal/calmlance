import { convert, daysBetween, startOfMonth } from './format';
import type { Client, Data, Invoice, Project } from './types';

export const invoiceTotal = (i: Invoice) => i.items.reduce((s, x) => s + x.amount, 0);
export const isLate = (i: Invoice, now = Date.now()) => i.kind === 'invoice' && i.status === 'sent' && daysBetween(i.dueAt, now) > 0;

export const projectPrice = (p: Project) =>
  p.milestones.reduce((s, m) => s + m.amount, 0) + p.extras.filter((x) => x.status === 'accepted').reduce((s, x) => s + x.price, 0);

/** Share of the work that is finished, from 0 to 1. Tasks count inside their milestone. */
export function progress(p: Project) {
  if (p.done) return 1;
  if (!p.milestones.length) return 0;
  const each = p.milestones.map((m) => (m.done ? 1 : m.tasks.length ? m.tasks.filter((t) => t.done).length / m.tasks.length : 0));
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
  id: string; kind: 'late' | 'extra' | 'opened' | 'quiet' | 'bill' | 'due' | 'draft' | 'reply';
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
