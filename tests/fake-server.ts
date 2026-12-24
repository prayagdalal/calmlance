/**
 * A stand-in for Supabase, for trying the whole app on one computer. The database underneath is real:
 * it runs our migration and its security rules. Only email, file storage and Claude are pretend.
 * Run: node tests/fake-server.ts   Sign-in code is always 123456.
 */
import { createHash, randomUUID } from 'node:crypto';
import http from 'node:http';
import { handle } from '../supabase/functions/ai/handler.ts';
import { startDb } from './pg.ts';

const { db, as } = await startDb([]);
const people = new Map<string, string>(), files = new Map<string, { type: string; body: Buffer }>();
const jwt = (id: string, email: string) => [{ alg: 'HS256', typ: 'JWT' }, { sub: id, email, role: 'authenticated', exp: Math.floor(Date.now() / 1000) + 36000 }, 'x'].map((p) => Buffer.from(typeof p === 'string' ? p : JSON.stringify(p)).toString('base64url')).join('.');
const who = (auth = '') => { try { return (JSON.parse(Buffer.from(auth.split('.')[1], 'base64url').toString()).sub as string) ?? null; } catch { return null; } };
const session = (id: string, email: string) => ({ access_token: jwt(id, email), token_type: 'bearer', expires_in: 36000, expires_at: Math.floor(Date.now() / 1000) + 36000, refresh_token: id, user: { id, email, aud: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() } });
const answers: Record<string, object> = {
  proposal: { title: 'Class booking site', summary: 'Written by the pretend AI.', person: 'Clara Webb', company: 'Willow Yoga', options: [{ name: 'Start', price: 2000, days: 20, includes: ['Site', 'Booking'] }, { name: 'Full', price: 3500, days: 35, includes: ['Site', 'Booking', 'Payments'] }], notIncluded: ['Hosting'], questions: ['Who decides?'] },
  reply: { text: 'Improved wording.' }, tasks: { tasks: ['Send the logo'], updates: 'Thanks for the call.' }, story: { title: 'T', result: 'R', text: 'S' }, receipt: { title: 'Figma', amount: 15, currency: 'USD', date: '2026-12-01', category: 'Software' },
};

http.createServer(async (req, res) => {
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*' };
  const send = (code: number, body: unknown) => { res.writeHead(code, { ...cors, 'content-type': 'application/json' }); res.end(body === undefined ? '' : JSON.stringify(body)); };
  if (req.method === 'OPTIONS') return send(200, undefined);
  const chunks: Buffer[] = []; for await (const c of req) chunks.push(c as Buffer);
  const raw = Buffer.concat(chunks), url = new URL(req.url!, 'http://x'), p = url.pathname, me = who(req.headers.authorization);
  const json = () => JSON.parse(raw.toString() || '{}');
  try {
    if (p === '/auth/v1/otp') { const e = json().email as string; if (!people.has(e)) { const id = randomUUID(); people.set(e, id); await db.query('insert into auth.users values ($1)', [id]); } return send(200, {}); }
    if (p === '/auth/v1/verify') { const { email, token } = json(); return token === '123456' && people.has(email) ? send(200, session(people.get(email)!, email)) : send(403, { code: 403, error_code: 'otp_expired', msg: 'Token has expired or is invalid' }); }
    if (p === '/auth/v1/logout') return send(204, undefined);
    if (p === '/auth/v1/user') return send(200, session(me!, '').user);
    if (p.startsWith('/rest/v1/rpc/')) {
      const f = p.slice(13), b = json(), names = Object.keys(b);
      if (!/^\w+$/.test(f) || names.some((n) => !/^\w+$/.test(n))) return send(400, {});
      const rows = await as<{ r: unknown }>(me, `select public.${f}(${names.map((n, i) => `${n} => $${i + 1}`).join(', ')}) r`, names.map((n) => (typeof b[n] === 'object' ? JSON.stringify(b[n]) : b[n])));
      return send(200, rows[0]?.r ?? null);
    }
    if (p === '/rest/v1/records') return send(200, (await as<{ rev: string }>(me, 'select kind,id,data,deleted,rev from public.records where rev>$1 order by rev limit 500', [url.searchParams.get('rev')!.slice(3)])).map((r) => ({ ...r, rev: Number(r.rev) })));
    if (p === '/rest/v1/events') return send(200, (await as<{ seq: string }>(me, 'select seq,id,share,ref_id,kind,body,at from public.events where seq>$1 order by seq limit 200', [url.searchParams.get('seq')!.slice(3)])).map((r) => ({ ...r, seq: Number(r.seq) })));
    if (p === '/rest/v1/shares') {
      const b = json();
      if (req.method === 'PATCH') { const sets = Object.keys(b).filter((k) => /^\w+$/.test(k)); return send(200, await as(me, `update public.shares set ${sets.map((k, i) => `${k}=$${i + 2}`).join(',')} where token=$1 returning token`, [url.searchParams.get('token')!.slice(3), ...sets.map((k) => (typeof b[k] === 'object' ? JSON.stringify(b[k]) : b[k]))])); }
      await as(me, 'insert into public.shares (token,kind,ref_id,payload) values ($1,$2,$3,$4)', [b.token, b.kind, b.ref_id, JSON.stringify(b.payload)]); return send(201, undefined);
    }
    if (p.startsWith('/storage/v1/object/sign/files/')) { const path = p.slice(30); if (req.method === 'POST') return send(200, { signedURL: `/object/sign/files/${path}?token=${createHash('sha256').update(path).digest('hex')}` }); const f = files.get(path); res.writeHead(f ? 200 : 404, { ...cors, 'content-type': f?.type ?? 'text/plain' }); return res.end(f?.body ?? 'no'); }
    if (p.startsWith('/storage/v1/object/files/')) { const path = decodeURIComponent(p.slice(25)); if (!me || !path.startsWith(me + '/')) return send(403, { message: 'no' }); files.set(path, { type: 'application/octet-stream', body: raw }); return send(200, { Key: path }); }
    if (p.startsWith('/storage/v1/object/list')) return send(200, []);
    if (p === '/functions/v1/ai') {
      const r = await handle(new Request('http://x', { method: 'POST', headers: { authorization: req.headers.authorization ?? '' }, body: raw }), { key: 'k', model: 'm', user: async () => me, take: async () => (await as<{ r: { ok: boolean; left: number } }>(me, 'select public.ai_take() r'))[0].r, giveBack: async () => {}, fetch: (async () => new Response(JSON.stringify({ stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify(answers[json().job as string]) }] }))) as unknown as typeof fetch });
      return send(r.status, await r.json());
    }
    send(404, { message: `nothing at ${p}` });
  } catch (e) { send(400, { message: (e as Error).message, code: 'P0001' }); }
}).listen(54321, () => console.log('ready on 54321'));
