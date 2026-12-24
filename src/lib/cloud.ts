import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';
import { act, useStore } from '../store';
import type { Accepted, ShareKind } from './share';
import { createSync, useSync, type Cloud } from './sync';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '', key = process.env.EXPO_PUBLIC_SUPABASE_KEY ?? '';
/** False until the project's address and public key are in .env. The app works on one device without them. */
export const connected = !!url && !!key;

let client: SupabaseClient | null = null;
export const db = () => (client ??= createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, ...(Platform.OS === 'web' ? null : { storage: AsyncStorage }) } }));
const ok = <T,>({ data, error }: { data: T; error: { message: string } | null }) => { if (error) throw new Error(error.message); return data; };

const cloud: Cloud = {
  user: async () => { const s = (await db().auth.getSession()).data.session; return s ? { id: s.user.id, email: s.user.email ?? '' } : null; },
  push: async (items) => { ok(await db().rpc('push_records', { items })); },
  pull: async (after) => ok(await db().from('records').select('kind,id,data,deleted,rev').gt('rev', after).order('rev').limit(500)) as never,
  events: async (after) => (ok(await db().from('events').select('seq,id,share,ref_id,kind,body,at').gt('seq', after).order('seq').limit(200)) as { at: string }[]).map((e) => ({ ...e, at: Date.parse(e.at) })) as never,
  publish: async (l) => {
    const had = ok(await db().from('shares').update({ payload: l.payload, live: true }).eq('token', l.token).select('token')) as unknown[];
    if (!had.length) ok(await db().from('shares').insert({ token: l.token, kind: l.kind, ref_id: l.ref_id, payload: l.payload }));
  },
  unpublish: async (token) => { ok(await db().from('shares').update({ live: false }).eq('token', token)); },
};
export const sync = createSync(cloud);

export const signedIn = () => !!useSync.getState().email;
export async function sendCode(email: string) { ok(await db().auth.signInWithOtp({ email: email.trim() })); }
export async function checkCode(email: string, token: string) { ok(await db().auth.verifyOtp({ email: email.trim(), token: token.trim(), type: 'email' })); await sync.run(); }
export async function signOut() {
  await sync.run();
  if (sync.waiting()) throw new Error('Some changes are not saved online yet. Connect to the internet and try again.');
  await db().auth.signOut(); await sync.forget();
}
export async function deleteAccount() {
  const me = await cloud.user();
  if (me) for (let i = 0; i < 100; i++) {
    const list = ok(await db().storage.from('files').list(me.id, { limit: 100 })) ?? [];
    if (!list.length) break;
    ok(await db().storage.from('files').remove(list.map((f) => `${me.id}/${f.name}`)));
  }
  ok(await db().rpc('delete_me')); await db().auth.signOut().catch(() => {}); await sync.forget();
}

const site = () => process.env.EXPO_PUBLIC_SITE_URL ?? (Platform.OS === 'web' ? window.location.origin : '');
/** The private address for a client. Empty when there's no account to host it. */
export async function linkFor(kind: ShareKind, id: string): Promise<string> {
  if (!connected || !signedIn() || !site() || useStore.getState().sample) return '';
  const token = act.link(kind, id);
  await sync.run();
  return useSync.getState().state === 'ok' ? `${site()}/c/${token}` : '';
}

export type Opened = { kind: ShareKind; payload: unknown; accepted: Accepted | null };
export async function openLink(token: string): Promise<Opened | null> { return ok(await db().rpc('share_get', { t: token })) as Opened | null; }
export async function tellOwner(token: string, k: string, b: object = {}) { return ok(await db().rpc('share_event', { t: token, k, b })) as { ok: boolean; accepted?: Accepted }; }

/** Sends a file to the private store and returns a link that works for a year. */
export async function upload(name: string, body: Blob | ArrayBuffer, type: string): Promise<{ path: string; url: string }> {
  const me = await cloud.user();
  if (!me) throw new Error('Sign in first');
  const path = `${me.id}/${Date.now().toString(36)}-${name.normalize('NFKD').replace(/[^\w.-]+/g, '-').slice(-80)}`;
  ok(await db().storage.from('files').upload(path, body, { contentType: type || 'application/octet-stream' }));
  const { signedUrl } = ok(await db().storage.from('files').createSignedUrl(path, 31536000, { download: name }))!;
  return { path, url: signedUrl };
}
export async function removeUpload(path?: string) { if (connected && path) await db().storage.from('files').remove([path]).catch(() => {}); }

export async function askAi<T>(job: string, input: object): Promise<T> {
  const { data, error } = await db().functions.invoke('ai', { body: { job, ...input } });
  if (error) {
    const said = await (error as { context?: Response }).context?.json?.().catch(() => null);
    throw new Error(said?.error ?? "The AI didn't answer. Try again in a moment.");
  }
  return data.result as T;
}
