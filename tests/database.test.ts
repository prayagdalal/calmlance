import type { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';
import { startDb } from './pg';

/** Runs the real migration in a real Postgres, then tries to break the rules as each kind of visitor. */
let db: PGlite;
let as: Awaited<ReturnType<typeof startDb>>['as'];
const A = '00000000-0000-4000-8000-00000000000a', B = '00000000-0000-4000-8000-00000000000b';
const T = 'tok_aaaaaaaaaaaaaaaaaaaaaaaa', TP = 'tok_pppppppppppppppppppppppp', TE = 'tok_eeeeeeeeeeeeeeeeeeeeeeee';
const event = (t: string, k: string, b: object = {}) => as<{ r: { ok: boolean; accepted?: { price: number; by: string } } }>(null, 'select public.share_event($1,$2,$3) r', [t, k, JSON.stringify(b)]).then((x) => x[0].r);
const push = (who: string, ...items: object[]) => as<{ n: number }>(who, 'select public.push_records($1) n', [JSON.stringify(items)]).then((x) => x[0].n);

beforeAll(async () => {
  ({ db, as } = await startDb([A, B]));
  await as(A, `insert into public.shares (token, kind, ref_id, payload) values ($1,'proposal','p1',$2), ($3,'project','j1',$4), ($5,'enquiry','me','{}')`,
    [T, JSON.stringify({ proposal: { title: 'Site', options: [{ id: 'o1', price: 100 }, { id: 'o2', price: 250 }] } }), TP, JSON.stringify({ project: { files: [{ id: 'f1' }] } }), TE]);
}, 60000);

describe('private data', () => {
  it('each person sees only their own records', async () => {
    await push(A, { kind: 'clients', id: 'c1', data: { name: 'Secret' }, changed_at: 10 });
    expect(await as(A, 'select id from public.records')).toHaveLength(1);
    expect(await as(B, 'select id from public.records')).toHaveLength(0);
    await expect(as(null, 'select id from public.records')).rejects.toThrow(/permission denied/);
  });
  it('nobody can write into another account', async () => {
    await expect(as(B, `insert into public.records (user_id,kind,id,data,changed_at,rev) values ('${A}','clients','x','{}',1,1)`)).rejects.toThrow(/row-level security/);
    await push(B, { kind: 'clients', id: 'c1', data: { name: 'Mine' }, changed_at: 99 });
    expect((await as<{ data: { name: string } }>(A, `select data from public.records where id='c1'`))[0].data.name).toBe('Secret');
  });
  it('the latest edit wins, even if it arrives first', async () => {
    await push(A, { kind: 'clients', id: 'c2', data: { v: 'new' }, changed_at: 200 });
    expect(await push(A, { kind: 'clients', id: 'c2', data: { v: 'old' }, changed_at: 100 })).toBe(0);
    expect((await as<{ data: { v: string } }>(A, `select data from public.records where id='c2'`))[0].data.v).toBe('new');
  });
  it('a device with a wrong clock cannot lock a record forever', async () => {
    await push(A, { kind: 'clients', id: 'c3', data: {}, changed_at: 9e15 });
    expect(Number((await as<{ changed_at: string }>(A, `select changed_at from public.records where id='c3'`))[0].changed_at)).toBeLessThan(Date.now() + 120000);
  });
  it('files stay inside the owner folder', async () => {
    await as(A, `insert into storage.objects (bucket_id,name) values ('files','${A}/x.pdf')`);
    await expect(as(B, `insert into storage.objects (bucket_id,name) values ('files','${A}/y.pdf')`)).rejects.toThrow(/row-level security/);
    expect(await as(B, 'select * from storage.objects')).toHaveLength(0);
  });
});

describe('client links', () => {
  it('opens with the token and never lists other links', async () => {
    expect((await as<{ r: { kind: string } }>(null, 'select public.share_get($1) r', [T]))[0].r.kind).toBe('proposal');
    expect((await as<{ r: null }>(null, 'select public.share_get($1) r', ['tok_wrongwrongwrongwrongwrong']))[0].r).toBeNull();
    await expect(as(null, 'select * from public.shares')).rejects.toThrow(/permission denied/);
    expect(await as(B, 'select * from public.shares')).toHaveLength(0);
  });
  it('short, guessable tokens are refused', async () => { await expect(as(A, `insert into public.shares (token,kind,ref_id,payload) values ('abc','invoice','i','{}')`)).rejects.toThrow(/check/); });
  it('counts one open in ten minutes', async () => {
    await event(T, 'opened'); await event(T, 'opened');
    expect(await as(A, `select * from public.events where kind='opened'`)).toHaveLength(1);
  });
  it('a yes uses the real price, happens once, and freezes the proposal', async () => {
    await expect(event(T, 'accept', { by: 'Mia', optionId: 'nope' })).rejects.toThrow(/option not found/);
    await expect(event(T, 'accept', { by: '  ', optionId: 'o2' })).rejects.toThrow(/name needed/);
    expect((await event(T, 'accept', { by: 'Mia', optionId: 'o2', price: 1 })).accepted).toMatchObject({ by: 'Mia', price: 250 });
    expect((await event(T, 'accept', { by: 'Eve', optionId: 'o1' })).accepted).toMatchObject({ by: 'Mia', price: 250 });
    expect(await as(A, `select * from public.events where kind='accept'`)).toHaveLength(1);
    await as(A, `update public.shares set payload='{"proposal":{"title":"Changed"}}' where token=$1`, [T]);
    expect((await as<{ r: { payload: { proposal: { title: string } } } }>(null, 'select public.share_get($1) r', [T]))[0].r.payload.proposal.title).toBe('Site');
  });
  it('the freelancer cannot fake or edit a yes', async () => {
    await expect(as(A, `update public.shares set accepted='{"by":"Fake"}' where token=$1`, [TP])).rejects.toThrow(/permission denied/);
    await expect(as(A, `insert into public.events (user_id,token,share,ref_id,kind) values ('${A}','x','proposal','p','accept')`)).rejects.toThrow(/permission denied/);
    await expect(as(A, `update public.events set body='{}'`)).rejects.toThrow(/permission denied/);
  });
  it('each link only allows its own actions', async () => {
    await expect(event(T, 'message', { text: 'hi' })).rejects.toThrow(/not allowed/);
    await expect(event(TP, 'accept', { by: 'x', optionId: 'o1' })).rejects.toThrow(/not allowed/);
    await expect(event(TP, 'approve', { fileId: 'zz' })).rejects.toThrow(/file not found/);
    expect((await event(TP, 'approve', { fileId: 'f1' })).ok).toBe(true);
    await expect(event(TP, 'message', { text: '   ' })).rejects.toThrow(/empty/);
    expect((await event(TP, 'answers', { answers: 'not a list' })).ok).toBe(true);
    await expect(event(TE, 'enquiry', { name: 'A', email: 'nope', text: 'hi' })).rejects.toThrow(/details missing/);
    expect((await event(TE, 'enquiry', { name: 'A', email: 'a@b.co', text: 'hi', secret: 'x' })).ok).toBe(true);
    expect((await as<{ body: object }>(A, `select body from public.events where kind='enquiry'`))[0].body).not.toHaveProperty('secret');
  });
  it('spam is slowed down', async () => {
    let stopped = 0;
    for (let i = 0; i < 45; i++) await event(TE, 'enquiry', { name: 'S', email: 's@s.co', text: 'spam' }).catch((e) => { expect(String(e)).toMatch(/slow down/); stopped++; });
    expect(stopped).toBeGreaterThan(0);
  });
  it('a link that is switched off stops working', async () => {
    await as(A, `update public.shares set live=false where token=$1`, [TP]);
    expect((await as<{ r: null }>(null, 'select public.share_get($1) r', [TP]))[0].r).toBeNull();
    await expect(event(TP, 'message', { text: 'hi' })).rejects.toThrow(/not found/);
  });
});

describe('AI allowance and account', () => {
  it('stops at the monthly limit and cannot be reset by the user', async () => {
    let last = { ok: true };
    for (let i = 0; i < 41; i++) last = (await as<{ r: { ok: boolean } }>(A, 'select public.ai_take() r'))[0].r;
    expect(last.ok).toBe(false);
    await expect(as(A, `select public.ai_give_back('${A}')`)).rejects.toThrow(/permission denied/);
    await expect(as(A, 'update public.ai_usage set used=0')).rejects.toThrow(/permission denied/);
    await expect(as(null, 'select public.ai_take()')).rejects.toThrow(/permission denied/);
  });
  it('deleting an account removes everything of theirs and nothing else', async () => {
    await as(A, 'select public.delete_me()');
    for (const t of ['records', 'shares', 'events', 'ai_usage']) expect((await db.query(`select * from public.${t} where user_id='${A}'`)).rows).toHaveLength(0);
    expect(await as(B, 'select id from public.records')).toHaveLength(1);
    await expect(as(null, 'select public.delete_me()')).rejects.toThrow(/permission denied/);
  });
});
