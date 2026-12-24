import { invoiceTotal, isLate, nextMilestone, progress } from './insight';
import type { Currency, Data, Invoice, Option, Project, Proposal } from './types';

/**
 * What a client is allowed to see. Everything public is built here and nowhere else.
 * Your rate, notes, hours, costs, fees and other clients never enter these objects.
 */
export type From = { name: string; business: string; email: string };
export type PaperData = {
  number: string; kind: 'invoice' | 'export'; from: From & { address: string; gstin: string; lut: string; payDetails: string; payLink: string };
  to: { name: string; company: string }; items: { title: string; amount: number }[]; total: number; currency: Currency; issuedAt: number; dueAt: number; paidAt: number | null; paid: boolean;
};
export type PublicWork = { title: string; client: string; result: string; story: string; link: string };
export type ProposalShare = { from: From; client: { name: string; company: string }; proposal: Pick<Proposal, 'title' | 'summary' | 'notIncluded' | 'questions' | 'depositPercent' | 'revisions' | 'lateFeePercent' | 'currency'> & { options: Option[]; work: PublicWork[] } };
export type ProjectShare = {
  from: From; client: { name: string; company: string };
  project: {
    title: string; done: boolean; progress: number; next: { title: string; due: number } | null;
    plan: { title: string; due: number; done: boolean }[]; news: { id: string; at: number; from: 'me' | 'client'; text: string }[];
    files: { id: string; name: string; approved: boolean; locked: boolean; url: string }[];
    questions: { id: string; q: string; a: string }[]; bills: PaperData[]; askPraise: boolean; praised: boolean;
  };
};
export type EnquiryShare = { from: From; title: string; work: PublicWork[]; praise: { text: string; by: string }[] };
export type Accepted = { by: string; at: number; optionId: string; price: number };

const from = (d: Data): From => ({ name: d.profile.name, business: d.profile.business, email: d.profile.email });
const who = (d: Data, id: string) => { const c = d.clients.find((x) => x.id === id); return { name: c?.name ?? '', company: c?.company ?? '' }; };
const works = (d: Data, ids?: string[]): PublicWork[] => d.portfolio.filter((w) => !ids || ids.includes(w.id)).map(({ title, client, result, story, link }) => ({ title, client, result, story, link }));

export function paper(d: Data, i: Invoice): PaperData {
  const p = d.profile;
  return {
    number: i.number, kind: i.exportUnderLut ? 'export' : 'invoice', from: { ...from(d), address: p.address, gstin: p.gstin, lut: i.exportUnderLut ? p.lut : '', payDetails: p.payDetails, payLink: p.payLink },
    to: who(d, i.clientId), items: i.items, total: invoiceTotal(i), currency: i.currency, issuedAt: i.issuedAt, dueAt: i.dueAt, paid: i.status === 'paid', paidAt: i.paid?.at ?? null,
  };
}
export const proposalShare = (d: Data, p: Proposal): ProposalShare => ({
  from: from(d), client: who(d, p.clientId),
  proposal: { title: p.title, summary: p.summary, options: p.options.map((o) => ({ ...o, includes: o.includes.filter(Boolean) })), notIncluded: p.notIncluded.filter(Boolean), questions: p.questions.filter(Boolean), depositPercent: p.depositPercent, revisions: p.revisions, lateFeePercent: p.lateFeePercent, currency: p.currency, work: works(d, p.workIds) },
});
/** Locked files open once nothing billed on the project is unpaid. */
export const filesOpen = (d: Data, p: Project) => !d.invoices.some((i) => i.projectId === p.id && i.status !== 'paid') && !p.milestones.some((m) => m.amount > 0 && !m.invoiceId);
export function projectShare(d: Data, p: Project): ProjectShare {
  const n = nextMilestone(p), open = filesOpen(d, p);
  return {
    from: from(d), client: who(d, p.clientId),
    project: {
      title: p.title, done: p.done, progress: progress(p), next: n ? { title: n.title, due: n.due } : null,
      plan: p.milestones.map(({ title, due, done }) => ({ title, due, done })), news: p.updates.map(({ id, at, from, text }) => ({ id, at, from, text })),
      files: p.files.map((f) => { const locked = !!f.locked && !open; return { id: f.id, name: f.name, approved: f.approved, locked, url: locked ? '' : f.url ?? '' }; }),
      questions: p.questions.map(({ id, q, a }) => ({ id, q, a })),
      bills: d.invoices.filter((i) => i.projectId === p.id && i.kind === 'invoice' && i.status === 'sent').map((i) => paper(d, i)),
      askPraise: !!p.askedPraise, praised: !!p.praise,
    },
  };
}
export const enquiryShare = (d: Data): EnquiryShare => ({
  from: from(d), title: d.profile.enquiryTitle, work: works(d),
  praise: d.projects.filter((p) => p.praise?.public).map((p) => ({ text: p.praise!.text, by: p.praise!.by })),
});

export type ShareKind = 'proposal' | 'project' | 'invoice' | 'enquiry';
export type Link = { token: string; kind: ShareKind; ref_id: string; payload: object };
/** Every live link with its current contents, ready to send to the server. */
export function links(d: Data): Link[] {
  const out: Link[] = [];
  const market = new Set(d.clients.filter((c) => c.source === 'upwork').map((c) => c.id));
  for (const p of d.proposals) if (p.token && !market.has(p.clientId)) out.push({ token: p.token, kind: 'proposal', ref_id: p.id, payload: proposalShare(d, p) });
  for (const p of d.projects) if (p.token && !market.has(p.clientId)) out.push({ token: p.token, kind: 'project', ref_id: p.id, payload: projectShare(d, p) });
  for (const i of d.invoices) if (i.token && !market.has(i.clientId)) out.push({ token: i.token, kind: 'invoice', ref_id: i.id, payload: paper(d, i) });
  if (d.profile.enquiryOn && d.profile.enquiryToken) out.push({ token: d.profile.enquiryToken, kind: 'enquiry', ref_id: 'me', payload: enquiryShare(d) });
  return out;
}

export type ClientEvent = { id: string; share: ShareKind; ref_id: string; kind: 'opened' | 'accept' | 'message' | 'approve' | 'answers' | 'testimonial' | 'enquiry'; body: Record<string, unknown>; at: number };

/** Extra owed on a late invoice, only when the client agreed to it. */
export function lateFee(d: Data, i: Invoice): number {
  const p = d.projects.find((x) => x.id === i.projectId);
  return p?.lateFeePercent && isLate(i) && !i.lateFeeAt ? Math.round(invoiceTotal(i) * p.lateFeePercent) / 100 : 0;
}
