import { beforeEach, describe, expect, it, vi } from 'vitest';
import { startDb } from './pg';
import type { Cloud } from '../src/lib/sync';
import type { ClientEvent, ShareKind } from '../src/lib/share';

const ME = '00000000-0000-4000-8000-00000000000a', OTHER = '00000000-0000-4000-8000-00000000000b';
let pg: Awaited<ReturnType<typeof startDb>>;

/** A whole separate phone or laptop: its own memory, its own saved data, the same account. */
async function device(user = ME) {
  vi.resetModules();
  const { useStore, act } = await import('../src/store');
  const { createSync } = await import('../src/lib/sync');
  const net = { online: true, said: [] as string[], user };
  const as: typeof pg.as = (w, q, a) => { if (!net.online) throw new Error('no internet'); return pg.as(w, q, a); };
  const cloud: Cloud = {
    user: async () => ({ id: net.user, email: 'me@x.co' }),
    push: async (items) => { await as(net.user, 'select public.push_records($1)', [JSON.stringify(items)]); },
    pull: async (after) => (await as<never>(net.user, 'select kind,id,data,deleted,rev from public.records where rev>$1 order by rev limit 500', [after])).map((r: { rev: string }) => ({ ...r, rev: Number(r.rev) })) as never,
    events: async (after) => (await as<never>(net.user, 'select seq,id,share,ref_id,kind,body,at from public.events where seq>$1 order by seq limit 200', [after])).map((r: { seq: string; at: Date }) => ({ ...r, seq: Number(r.seq), at: r.at.getTime() })) as unknown as (ClientEvent & { seq: number })[],
    publish: async (l) => { const r = await as(net.user, 'update public.shares set payload=$1, live=true where token=$2 returning token', [JSON.stringify(l.payload), l.token]); if (!r.length) await as(net.user, 'insert into public.shares (token,kind,ref_id,payload) values ($1,$2,$3,$4)', [l.token, l.kind, l.ref_id, JSON.stringify(l.payload)]); },
    unpublish: async (t) => { await as(net.user, 'update public.shares set live=false where token=$1', [t]); },
  };
  const sync = createSync(cloud, (t) => net.said.push(t));
  return { S: () => useStore.getState(), act, sync, net, start: () => sync.start() };
}
const see = async (token: string) => (await pg.as<{ r: { kind: ShareKind; payload: never } | null }>(null, 'select public.share_get($1) r', [token]))[0].r;
const does = (token: string, k: string, b: object = {}) => pg.as(null, 'select public.share_event($1,$2,$3)', [token, k, JSON.stringify(b)]);
const me = { name: 'Asha', rate: 77 };

beforeEach(async () => { vi.spyOn(console, 'warn').mockImplementation(() => {}); pg = await startDb([ME, OTHER]); }, 60000);

describe('two devices, one account', () => {
  it('work made on the phone appears on the laptop, and edits travel both ways', async () => {
    const phone = await device(); phone.act.begin(me, false); const id = phone.act.client({ name: 'Mia', company: 'Oak' }); await phone.start();
    const laptop = await device(); await laptop.start();
    expect(laptop.S().started).toBe(true); expect(laptop.S().profile.name).toBe('Asha'); expect(laptop.S().clients[0].company).toBe('Oak');
    laptop.act.editClient(id, { company: 'Oakley' }); await laptop.sync.run(); await phone.sync.run();
    expect(phone.S().clients[0].company).toBe('Oakley');
    phone.act.removeClient(id); await phone.sync.run(); await laptop.sync.run();
    expect(laptop.S().clients).toEqual([]);
  });
  it('work done offline is kept and sent later, and the newest edit wins', async () => {
    const a = await device(); a.act.begin(me, false); const id = a.act.client({ name: 'Mia' }); await a.start();
    const b = await device(); await b.start();
    a.net.online = false; a.act.editClient(id, { note: 'older, offline' }); await a.sync.run(); expect(a.sync.waiting()).toBeGreaterThan(0);
    await new Promise((r) => setTimeout(r, 15));
    b.act.editClient(id, { note: 'newer' }); await b.sync.run();
    a.net.online = true; await a.sync.run(); await b.sync.run(); await a.sync.run();
    expect(a.S().clients[0].note).toBe('newer'); expect(b.S().clients[0].note).toBe('newer'); expect(a.sync.waiting()).toBe(0);
  });
  it('sample work never reaches the server', async () => {
    const a = await device(); a.act.begin(me, true); await a.start();
    expect(a.S().clients).toEqual([]); expect(a.S().profile.name).toBe('Asha');
    expect((await pg.db.query(`select * from public.records where kind='clients'`)).rows).toEqual([]);
  });
  it('a second person on the same device never sees the first one’s work', async () => {
    const a = await device(); a.act.begin(me, false); a.act.client({ name: 'Private' }); await a.start();
    a.net.user = OTHER; await a.sync.run();
    expect(a.S().clients).toEqual([]);
    expect((await pg.db.query(`select * from public.records where user_id='${OTHER}' and kind='clients'`)).rows).toEqual([]);
  });
});

describe('a real client link', () => {
  const setup = async () => {
    const a = await device(); a.act.begin(me, false); await a.start();
    const client = a.act.client({ name: 'Mia Lund', company: 'Oak', note: 'SECRET NOTE' });
    const pid = a.act.proposal({ clientId: client, title: 'Shop', brief: 'SECRET BRIEF', summary: 'A shop', currency: 'USD', notIncluded: [], questions: [], depositPercent: 30, revisions: 2, lateFeePercent: 2, workIds: [], options: [{ id: 'o1', name: 'Full', price: 2000, days: 20, includes: ['Shop', 'Payments'] }] });
    const token = a.act.link('proposal', pid); await a.sync.run();
    return { a, client, pid, token };
  };
  it('shows the offer and nothing private', async () => {
    const { token } = await setup(); const text = JSON.stringify(await see(token));
    expect(text).toContain('A shop'); expect(text).not.toMatch(/SECRET|"rate"|77/);
  });
  it('a yes makes one project, even when two devices take it in', async () => {
    const { a, pid, token } = await setup();
    const b = await device(); await b.start();
    await does(token, 'opened'); await does(token, 'accept', { by: 'Mia Lund', optionId: 'o1' });
    await Promise.all([a.sync.run(), b.sync.run()]); await a.sync.run(); await b.sync.run(); await a.sync.run();
    for (const d of [a, b]) {
      expect(d.S().projects).toHaveLength(1); expect(d.S().invoices).toHaveLength(1);
      expect(d.S().proposals.find((p) => p.id === pid)!.accepted).toMatchObject({ by: 'Mia Lund', price: 2000 });
      expect(d.S().proposals[0].opens).toBe(1);
    }
    expect(a.S().projects[0]).toEqual(b.S().projects[0]);
    expect(a.S().projects[0].lateFeePercent).toBe(2);
    expect(a.net.said.join()).toContain('Oak said yes to Shop');
  });
  it('messages, approvals, answers and testimonials arrive once', async () => {
    const { a, token } = await setup(); await does(token, 'accept', { by: 'Mia', optionId: 'o1' }); await a.sync.run();
    const p = () => a.S().projects[0];
    const f = a.act.file(p().id, { name: 'Draft.pdf', url: 'https://files/x', locked: true }); a.act.questions(p().id, ['Which domain?']); a.act.editProject(p().id, { askedPraise: 1 });
    const t = a.act.link('project', p().id); await a.sync.run();
    const page = (await see(t))!.payload as { project: { files: { url: string; locked: boolean }[]; questions: { id: string }[] } };
    expect(page.project.files[0]).toMatchObject({ url: '', locked: true });
    await does(t, 'message', { text: 'Looks good' }); await does(t, 'approve', { fileId: f }); await does(t, 'answers', { answers: [{ id: page.project.questions[0].id, a: 'oak.com' }] }); await does(t, 'testimonial', { text: 'Great work', by: 'Mia', public: true });
    await a.sync.run(); await a.sync.run();
    expect(p().updates.map((u) => u.text)).toEqual(['Looks good']); expect(p().files[0].approved).toBe(true); expect(p().questions[0].a).toBe('oak.com'); expect(p().praise).toMatchObject({ text: 'Great work', public: true });
    // Once everything is billed and paid, the locked file opens by itself.
    for (const m of p().milestones) if (!m.invoiceId) a.act.invoice({ clientId: p().clientId, projectId: p().id, milestoneId: m.id, currency: 'USD', items: [{ title: m.title, amount: m.amount }] });
    for (const i of a.S().invoices) a.act.paid(i.id, 'Wise', 0);
    await a.sync.run();
    expect(((await see(t))!.payload as typeof page).project.files[0]).toMatchObject({ url: 'https://files/x', locked: false });
  });
  it('an enquiry becomes a lead, and a deleted lead does not come back on a new device', async () => {
    const { a } = await setup(); a.act.profile({ enquiryOn: true }); const t = a.act.link('enquiry', 'me'); await a.sync.run();
    await does(t, 'enquiry', { name: 'Leo', email: 'leo@x.co', text: 'Need a site' }); await a.sync.run();
    const lead = a.S().clients.find((c) => c.name === 'Leo')!; expect(lead).toMatchObject({ lead: true, ask: 'Need a site' });
    a.act.removeClient(lead.id); await a.sync.run();
    const b = await device(); await b.start(); expect(b.S().clients.some((c) => c.name === 'Leo')).toBe(false);
    a.act.profile({ enquiryOn: false }); await a.sync.run(); expect(await see(t)).toBeNull();
  });
  it('deleting a proposal switches its link off', async () => {
    const { a, pid, token } = await setup(); a.act.removeProposal(pid); await a.sync.run(); expect(await see(token)).toBeNull();
  });
  it('an Upwork client never gets a link', async () => {
    const { a, client, token } = await setup(); a.act.editClient(client, { source: 'upwork' }); await a.sync.run(); expect(await see(token)).toBeNull();
  });
});
