import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';
import { DAY, uid } from './lib/format';
import { blankProfile, emptyData, sampleData } from './lib/sample';
import { lateFee, type ClientEvent, type ShareKind } from './lib/share';
import { newToken } from './lib/token';
import type { Client, Data, Expense, FileItem, Invoice, Milestone, PayVia, Profile, Project, Proposal, Work } from './lib/types';

/** Some browsers block storage. The app still works then, it just forgets on reload. */
const safe: StateStorage = {
  getItem: async (k) => { try { return await AsyncStorage.getItem(k); } catch { return null; } },
  setItem: async (k, v) => { try { await AsyncStorage.setItem(k, v); } catch {} },
  removeItem: async (k) => { try { await AsyncStorage.removeItem(k); } catch {} },
};

type Toast = { id: number; text: string; undo?: Data } | null;
type State = Data & { started: boolean; sample: boolean; loaded: boolean; toast: Toast };

export const pickData = (s: Data): Data => ({ portfolio: s.portfolio, seen: s.seen, clients: s.clients, proposals: s.proposals, projects: s.projects, invoices: s.invoices, expenses: s.expenses, profile: s.profile, timer: s.timer });

/** Fills in anything an older save didn't have yet. */
export function withDefaults<T extends Partial<Data>>(s: T): T {
  return {
    ...s, portfolio: s.portfolio ?? [], seen: s.seen ?? 0, profile: { ...blankProfile, ...s.profile },
    proposals: (s.proposals ?? []).map((p) => ({ ...p, lateFeePercent: p.lateFeePercent ?? 0, workIds: p.workIds ?? [] })),
    projects: (s.projects ?? []).map((p) => ({ ...p, lateFeePercent: p.lateFeePercent ?? 0, questions: p.questions ?? [] })),
  };
}

export const useStore = create<State>()(
  persist((): State => ({ ...emptyData(), started: false, sample: false, loaded: false, toast: null }), {
    name: 'solobrook.v1', version: 2, migrate: (old) => withDefaults(old as State), storage: createJSONStorage(() => safe),
    partialize: (s) => ({ ...pickData(s), started: s.started, sample: s.sample }) as State,
    onRehydrateStorage: () => () => useStore.setState({ loaded: true }),
  }),
);
const set = useStore.setState, get = useStore.getState;

const edit = <T extends { id: string }>(xs: T[], id: string, f: (x: T) => T) => xs.map((x) => (x.id === id ? f(x) : x));
let count = 0;
export function say(text: string, undo?: Data) { set({ toast: { id: ++count, text, undo } }); }
/** Runs a change and offers Undo for it. */
function change(text: string, run: () => void) { const before = pickData(get()); run(); say(text, before); }
export const undo = () => { const t = get().toast; if (t?.undo) set({ ...t.undo, toast: null }); };

const project = (id: string, f: (p: Project) => Project) => set((s) => ({ projects: edit(s.projects, id, f) }));

export const nextNumber = (xs: Invoice[]) => `INV-${String(Math.max(0, ...xs.map((i) => +(i.number.match(/(\d+)$/)?.[1] ?? 0))) + 1).padStart(3, '0')}`;

export const act = {
  begin(profile: Partial<Profile>, withSample: boolean) {
    const p = { ...blankProfile, ...profile };
    set({ ...(withSample ? sampleData(p) : emptyData(p)), started: true, sample: withSample });
  },
  /** Clears the made-up work but keeps the person's own settings. */
  clearSample() { change('Sample work cleared', () => set((s) => ({ ...emptyData(s.profile), sample: false }))); },
  startOver() { set({ ...emptyData(), started: false, sample: false, toast: null }); },
  profile(p: Partial<Profile>) { set((s) => ({ profile: { ...s.profile, ...p } })); },

  client(c: Partial<Client> & { name: string }): string {
    const id = uid();
    set((s) => ({ clients: [{ id, company: '', email: '', phone: '', source: 'direct', currency: s.profile.currency, note: '', lead: true, createdAt: Date.now(), ...c }, ...s.clients] }));
    return id;
  },
  editClient(id: string, c: Partial<Client>) { set((s) => ({ clients: edit(s.clients, id, (x) => ({ ...x, ...c })) })); },
  removeClient(id: string) {
    change('Client deleted', () => set((s) => ({
      clients: s.clients.filter((x) => x.id !== id), proposals: s.proposals.filter((x) => x.clientId !== id), projects: s.projects.filter((x) => x.clientId !== id),
      invoices: s.invoices.filter((x) => x.clientId !== id || x.status === 'paid'), timer: s.projects.some((p) => p.clientId === id && p.id === s.timer?.projectId) ? null : s.timer,
    })));
  },

  proposal(p: Omit<Proposal, 'id' | 'status' | 'createdAt' | 'opens'>): string {
    const id = uid();
    set((s) => ({ proposals: [{ ...p, id, status: 'draft', createdAt: Date.now(), opens: 0 }, ...s.proposals] }));
    return id;
  },
  editProposal(id: string, p: Partial<Proposal>) { set((s) => ({ proposals: edit(s.proposals, id, (x) => (x.accepted ? x : { ...x, ...p })) })); },
  removeProposal(id: string) { change('Proposal deleted', () => set((s) => ({ proposals: s.proposals.filter((x) => x.id !== id) }))); },
  sent(id: string) {
    set((s) => ({ proposals: edit(s.proposals, id, (x) => (x.accepted ? x : { ...x, status: 'sent', sentAt: Date.now() })) }));
    say('Marked as sent');
  },
  opened(id: string) { set((s) => ({ proposals: edit(s.proposals, id, (x) => (x.status === 'sent' ? { ...x, opens: x.opens + 1, openedAt: x.openedAt ?? Date.now() } : x)) })); },

  /** The client's yes. Writes the record once, then sets up the project and the deposit invoice. */
  accept(id: string, optionId: string, by: string, from?: { seed: string; at: number; price: number }): string | null {
    const s = get(), p = s.proposals.find((x) => x.id === id);
    const found = p?.options.find((x) => x.id === optionId) ?? (from ? p?.options[0] : undefined);
    if (!p || !found || p.accepted) return null;
    const o = from ? { ...found, price: from.price } : found;
    // Two devices can take in the same yes. The same ids on both means they end up as one project.
    let n = 0;
    const id2 = () => (from ? `${from.seed}-${n++}` : uid());
    const now = from?.at ?? Date.now(), pid = id2();
    const viaMarket = s.clients.find((c) => c.id === p.clientId)?.source === 'upwork';
    const deposit = Math.round((o.price * p.depositPercent) / 100);
    const parts = Math.min(3, Math.max(1, Math.floor(o.includes.length / 2)));
    const size = Math.ceil(o.includes.length / parts);
    const rest = o.price - deposit;
    const groups = Array.from({ length: parts }, (_, i) => o.includes.slice(i * size, (i + 1) * size)).filter((g) => g.length);
    const each = Math.floor(rest / groups.length / 10) * 10;
    const milestones: Milestone[] = groups.map((g, i) => ({
      id: id2(), title: g[0], amount: i === groups.length - 1 ? rest - each * (groups.length - 1) : each,
      due: now + Math.round((o.days * (i + 1)) / groups.length) * DAY, done: false, tasks: g.map((title) => ({ id: id2(), title, done: false })),
    }));
    let invoices = s.invoices;
    if (deposit > 0) {
      const m: Milestone = { id: id2(), title: 'Deposit', amount: deposit, due: now + 3 * DAY, done: true, tasks: [] };
      if (!viaMarket) {
        const inv = makeInvoice(s, { clientId: p.clientId, projectId: pid, milestoneId: m.id, currency: p.currency, items: [{ title: `${p.title}, deposit`, amount: deposit }], dueIn: 3, id: id2() });
        m.invoiceId = inv.id; invoices = [inv, ...invoices];
      }
      milestones.unshift(m);
    }
    const made: Project = {
      id: pid, clientId: p.clientId, proposalId: p.id, title: p.title, currency: p.currency, startAt: now, dueAt: now + o.days * DAY, done: false, milestones,
      scope: o.includes, notIncluded: p.notIncluded, updates: [], files: [], time: [], extras: [], revisions: { used: 0, limit: p.revisions }, lateFeePercent: p.lateFeePercent, questions: [],
    };
    set({
      proposals: edit(s.proposals, id, (x) => ({ ...x, status: 'accepted', accepted: { by, at: now, optionId, price: o.price } })),
      clients: edit(s.clients, p.clientId, (c) => ({ ...c, lead: false })), projects: [made, ...s.projects], invoices,
    });
    return pid;
  },

  project(p: { clientId: string; title: string; price: number; dueAt: number; currency: Project['currency']; scope: string[] }): string {
    const id = uid();
    set((s) => ({
      clients: edit(s.clients, p.clientId, (c) => ({ ...c, lead: false })),
      projects: [{ id, clientId: p.clientId, title: p.title, currency: p.currency, startAt: Date.now(), dueAt: p.dueAt, done: false, scope: p.scope, notIncluded: [], updates: [], files: [], time: [], extras: [], revisions: { used: 0, limit: 2 }, lateFeePercent: 0, questions: [],
        milestones: [{ id: uid(), title: 'Finish the work', amount: p.price, due: p.dueAt, done: false, tasks: p.scope.map((title) => ({ id: uid(), title, done: false })) }] }, ...s.projects],
    }));
    return id;
  },
  editProject(id: string, p: Partial<Project>) { project(id, (x) => ({ ...x, ...p })); },
  removeProject(id: string) { change('Project deleted', () => set((s) => ({ projects: s.projects.filter((x) => x.id !== id), timer: s.timer?.projectId === id ? null : s.timer, invoices: s.invoices.map((i) => (i.projectId === id ? { ...i, projectId: undefined, milestoneId: undefined } : i)) }))); },
  finishProject(id: string, done: boolean) { change(done ? 'Project finished' : 'Project reopened', () => project(id, (x) => ({ ...x, done }))); },
  task(pid: string, mid: string, tid: string) {
    project(pid, (p) => ({ ...p, milestones: edit(p.milestones, mid, (m) => ({ ...m, tasks: edit(m.tasks, tid, (t) => ({ ...t, done: !t.done })) })) }));
  },
  addTask(pid: string, mid: string, title: string) { project(pid, (p) => ({ ...p, milestones: edit(p.milestones, mid, (m) => ({ ...m, tasks: [...m.tasks, { id: uid(), title, done: false }] })) })); },
  removeTask(pid: string, mid: string, tid: string) { change('Task deleted', () => project(pid, (p) => ({ ...p, milestones: edit(p.milestones, mid, (m) => ({ ...m, tasks: m.tasks.filter((t) => t.id !== tid) })) }))); },
  addMilestone(pid: string, m: { title: string; amount: number; due: number }) { project(pid, (p) => ({ ...p, milestones: [...p.milestones, { id: uid(), done: false, tasks: [], ...m }], dueAt: Math.max(p.dueAt, m.due) })); },
  milestone(pid: string, mid: string) {
    project(pid, (p) => ({ ...p, milestones: edit(p.milestones, mid, (m) => ({ ...m, done: !m.done, tasks: m.done ? m.tasks : m.tasks.map((t) => ({ ...t, done: true })) })) }));
  },
  update(pid: string, text: string, from: 'me' | 'client' = 'me') { project(pid, (p) => ({ ...p, updates: [...p.updates, { id: uid(), at: Date.now(), text, from }] })); },
  file(pid: string, f: Partial<FileItem> & { name: string }): string { const id = uid(); project(pid, (p) => ({ ...p, files: [...p.files, { id, at: Date.now(), approved: false, ...f }] })); return id; },
  editFile(pid: string, fid: string, f: Partial<FileItem>) { project(pid, (p) => ({ ...p, files: edit(p.files, fid, (x) => ({ ...x, ...f })) })); },
  removeFile(pid: string, fid: string) { change('File removed', () => project(pid, (p) => ({ ...p, files: p.files.filter((x) => x.id !== fid) }))); },
  addTasks(pid: string, mid: string, titles: string[]) { change(`${titles.length} ${titles.length === 1 ? 'task' : 'tasks'} added`, () => project(pid, (p) => ({ ...p, milestones: edit(p.milestones, mid, (m) => ({ ...m, tasks: [...m.tasks, ...titles.map((title) => ({ id: uid(), title, done: false }))] })) }))); },
  questions(pid: string, qs: string[]) { project(pid, (p) => ({ ...p, questions: qs.map((q) => p.questions.find((x) => x.q === q) ?? { id: uid(), q, a: '' }) })); },
  answer(pid: string, answers: { id: string; a: string }[]) { project(pid, (p) => ({ ...p, questions: p.questions.map((q) => { const x = answers.find((y) => y.id === q.id); return x ? { ...q, a: x.a } : q; }) })); },
  praise(pid: string, p: { text: string; by: string; public: boolean; id?: string; at?: number }) { project(pid, (x) => ({ ...x, praise: { id: p.id ?? uid(), at: p.at ?? Date.now(), text: p.text, by: p.by, public: p.public } })); },

  work(w: Partial<Work> & { title: string }): string { const id = uid(); set((s) => ({ portfolio: [{ id, client: '', result: '', story: '', link: '', at: Date.now(), ...w }, ...s.portfolio] })); return id; },
  editWork(id: string, w: Partial<Work>) { set((s) => ({ portfolio: edit(s.portfolio, id, (x) => ({ ...x, ...w })) })); },
  removeWork(id: string) { change('Past work deleted', () => set((s) => ({ portfolio: s.portfolio.filter((x) => x.id !== id), proposals: s.proposals.map((p) => (p.accepted || !p.workIds.includes(id) ? p : { ...p, workIds: p.workIds.filter((w) => w !== id) })) }))); },
  approve(pid: string, fid: string) { project(pid, (p) => ({ ...p, files: edit(p.files, fid, (f) => ({ ...f, approved: true })) })); },
  revision(pid: string) { project(pid, (p) => ({ ...p, revisions: { ...p.revisions, used: p.revisions.used + 1 } })); },
  extra(pid: string, request: string, price: number) { project(pid, (p) => ({ ...p, extras: [...p.extras, { id: uid(), request, price, status: 'waiting' }] })); },
  acceptExtra(pid: string, xid: string) {
    project(pid, (p) => {
      const x = p.extras.find((e) => e.id === xid);
      if (!x || x.status === 'accepted') return p;
      return { ...p, extras: edit(p.extras, xid, (e) => ({ ...e, status: 'accepted' })), scope: [...p.scope, x.request] };
    });
  },

  startTimer(pid: string) { if (get().timer) act.stopTimer(); set({ timer: { projectId: pid, startedAt: Date.now() } }); },
  stopTimer() {
    const t = get().timer;
    if (!t) return;
    const minutes = Math.round((Date.now() - t.startedAt) / 60000);
    set({ timer: null });
    if (minutes < 1) { say('Under a minute, so nothing was saved'); return; }
    act.log(t.projectId, minutes);
  },
  log(pid: string, minutes: number, note = '') {
    change(`${Math.floor(minutes / 60) ? `${Math.floor(minutes / 60)}h ` : ''}${minutes % 60 ? `${minutes % 60}m ` : ''}logged`, () => project(pid, (p) => ({ ...p, time: [...p.time, { id: uid(), at: Date.now(), minutes, note }] })));
  },

  invoice(i: NewInvoice): string {
    const inv = makeInvoice(get(), i);
    set((s) => ({
      invoices: [inv, ...s.invoices],
      projects: i.projectId && i.milestoneId ? edit(s.projects, i.projectId, (p) => ({ ...p, milestones: edit(p.milestones, i.milestoneId!, (m) => ({ ...m, invoiceId: inv.id })) })) : s.projects,
    }));
    return inv.id;
  },
  editInvoice(id: string, i: Partial<Invoice>) { set((s) => ({ invoices: edit(s.invoices, id, (x) => (x.status === 'paid' ? x : { ...x, ...i })) })); },
  sendInvoice(id: string) { set((s) => ({ invoices: edit(s.invoices, id, (x) => (x.status === 'draft' ? { ...x, status: 'sent', issuedAt: Date.now(), dueAt: Date.now() + Math.max(1, Math.round((x.dueAt - x.issuedAt) / DAY)) * DAY } : x)) })); say('Marked as sent'); },
  removeInvoice(id: string) {
    change('Invoice deleted', () => set((s) => ({ invoices: s.invoices.filter((x) => x.id !== id), projects: s.projects.map((p) => ({ ...p, milestones: p.milestones.map((m) => (m.invoiceId === id ? { ...m, invoiceId: undefined } : m)) })) })));
  },
  paid(id: string, via: PayVia, fee: number, at = Date.now()) {
    change('Payment added', () => set((s) => {
      const was = s.invoices.find((x) => x.id === id);
      let invoices = edit(s.invoices, id, (x) => ({ ...x, status: 'paid' as const, paid: { at, via, fee } }));
      // A monthly invoice sets up next month's draft as soon as this one is paid.
      if (was && was.repeat === 'monthly' && was.status !== 'paid') invoices = [makeInvoice({ ...s, invoices }, { clientId: was.clientId, projectId: was.projectId, currency: was.currency, items: was.items, repeat: 'monthly', exportUnderLut: was.exportUnderLut, dueIn: 30 }), ...invoices];
      return { invoices };
    }));
  },
  addLateFee(id: string) {
    const s = get(), i = s.invoices.find((x) => x.id === id), fee = i ? lateFee(s, i) : 0;
    if (i && fee > 0) change('Late fee added', () => act.editInvoice(id, { items: [...i.items, { title: 'Late fee, as agreed in the proposal', amount: fee }], lateFeeAt: Date.now() }));
  },
  reminded(id: string) { set((s) => ({ invoices: edit(s.invoices, id, (x) => ({ ...x, reminders: [...x.reminders, Date.now()] })) })); say('Follow-up saved'); },
  /** Money a marketplace already paid out, such as an Upwork week. */
  platformPay(p: { clientId: string; projectId?: string; title: string; amount: number; fee: number; via: PayVia; currency: Invoice['currency'] }) {
    const now = Date.now();
    change('Payment added', () => set((s) => ({ invoices: [{ id: uid(), number: p.via, clientId: p.clientId, projectId: p.projectId, kind: 'platform', items: [{ title: p.title, amount: p.amount }], currency: p.currency, issuedAt: now, dueAt: now, status: 'paid', repeat: 'never', exportUnderLut: false, reminders: [], paid: { at: now, via: p.via, fee: p.fee } }, ...s.invoices] })));
  },

  /** Gives something a private link. The token is random and can't be guessed. */
  link(kind: ShareKind, id: string): string {
    const s = get();
    const had = kind === 'proposal' ? s.proposals.find((x) => x.id === id)?.token : kind === 'project' ? s.projects.find((x) => x.id === id)?.token : kind === 'invoice' ? s.invoices.find((x) => x.id === id)?.token : s.profile.enquiryToken;
    if (had) return had;
    const token = newToken();
    if (kind === 'proposal') set({ proposals: edit(s.proposals, id, (x) => ({ ...x, token })) });
    if (kind === 'project') set({ projects: edit(s.projects, id, (x) => ({ ...x, token })) });
    if (kind === 'invoice') set({ invoices: edit(s.invoices, id, (x) => ({ ...x, token })) });
    if (kind === 'enquiry') act.profile({ enquiryToken: token });
    return token;
  },

  /**
   * Takes in something a client did on their link. Safe to run twice with the same event,
   * and returns a line to tell the freelancer, or null when there's nothing worth saying.
   */
  apply(e: ClientEvent): string | null {
    const s = get(), b = e.body, text = (k: string) => (typeof b[k] === 'string' ? (b[k] as string).trim() : '');
    const name = (cid?: string) => { const c = s.clients.find((x) => x.id === cid); return c?.company || c?.name || 'Your client'; };
    const once = (ids?: string[]) => (ids?.includes(e.id) ? null : [...(ids ?? []), e.id].slice(-40));
    if (e.share === 'proposal') {
      const p = s.proposals.find((x) => x.id === e.ref_id);
      if (!p) return null;
      if (e.kind === 'opened') {
        const openIds = once(p.openIds);
        if (openIds && !p.accepted) set({ proposals: edit(s.proposals, p.id, (x) => ({ ...x, openIds, opens: x.opens + 1, openedAt: x.openedAt ?? e.at, status: x.status === 'draft' ? 'sent' : x.status, sentAt: x.sentAt ?? e.at })) });
        return openIds && !p.openedAt ? `${name(p.clientId)} opened your proposal` : null;
      }
      if (e.kind === 'accept') return act.accept(p.id, text('optionId'), text('by') || 'Your client', { seed: e.id, at: Number(b.at) || e.at, price: Number(b.price) || 0 }) ? `${name(p.clientId)} said yes to ${p.title}` : null;
    }
    if (e.share === 'invoice' && e.kind === 'opened') {
      const i = s.invoices.find((x) => x.id === e.ref_id), openIds = once(i?.openIds);
      if (i && openIds) set({ invoices: edit(s.invoices, i.id, (x) => ({ ...x, openIds, opens: (x.opens ?? 0) + 1, openedAt: x.openedAt ?? e.at })) });
      return null;
    }
    if (e.share === 'project') {
      const p = s.projects.find((x) => x.id === e.ref_id);
      if (!p) return null;
      if (e.kind === 'message' && text('text') && !p.updates.some((u) => u.id === e.id)) { project(p.id, (x) => ({ ...x, updates: [...x.updates, { id: e.id, at: e.at, from: 'client' as const, text: text('text') }].sort((a, c) => a.at - c.at) })); return `${name(p.clientId)} sent a message`; }
      if (e.kind === 'approve') { const f = p.files.find((x) => x.id === text('fileId')); if (f && !f.approved) { act.approve(p.id, f.id); return `${name(p.clientId)} approved ${f.name}`; } }
      if (e.kind === 'answers' && Array.isArray(b.answers)) { act.answer(p.id, (b.answers as { id: string; a: string }[]).filter((x) => typeof x?.a === 'string')); return `${name(p.clientId)} answered your questions`; }
      if (e.kind === 'testimonial' && text('text') && p.praise?.id !== e.id) { act.praise(p.id, { id: e.id, at: e.at, text: text('text'), by: text('by') || name(p.clientId), public: b.public === true }); return `${name(p.clientId)} wrote a testimonial`; }
    }
    if (e.kind === 'enquiry' && text('name') && !s.clients.some((c) => c.id === e.id)) {
      set({ clients: [{ id: e.id, name: text('name'), company: text('company'), email: text('email'), phone: '', source: 'direct', currency: s.profile.currency, note: '', lead: true, createdAt: e.at, ask: text('text') }, ...s.clients] });
      return `New enquiry from ${text('company') || text('name')}`;
    }
    return null;
  },

  expense(e: Omit<Expense, 'id' | 'at'> & { at?: number }) { change('Expense added', () => set((s) => ({ expenses: [{ id: uid(), at: Date.now(), ...e }, ...s.expenses] }))); },
  removeExpense(id: string) { change('Expense deleted', () => set((s) => ({ expenses: s.expenses.filter((x) => x.id !== id) }))); },
};

type NewInvoice = { id?: string; clientId: string; projectId?: string; milestoneId?: string; currency: Invoice['currency']; items: Invoice['items']; dueIn?: number; repeat?: Invoice['repeat']; exportUnderLut?: boolean };
function makeInvoice(s: Data, i: NewInvoice): Invoice {
  const now = Date.now();
  return {
    id: i.id ?? uid(), number: nextNumber(s.invoices), clientId: i.clientId, projectId: i.projectId, milestoneId: i.milestoneId, kind: 'invoice', items: i.items, currency: i.currency,
    issuedAt: now, dueAt: now + (i.dueIn ?? 7) * DAY, status: 'draft', repeat: i.repeat ?? 'never', reminders: [],
    exportUnderLut: i.exportUnderLut ?? (!!s.profile.lut && i.currency !== 'INR'),
  };
}
