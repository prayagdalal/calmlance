import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { act, pickData, say, useStore, withDefaults } from '../store';
import { emptyData } from './sample';
import { links, type ClientEvent, type Link } from './share';
import type { Data } from './types';

/** What the syncing needs from a server. The real one is in cloud.ts, and tests use a real database. */
export type Row = { kind: string; id: string; data: unknown; deleted: boolean; rev: number };
export type Cloud = {
  user: () => Promise<{ id: string; email: string } | null>;
  push: (items: { kind: string; id: string; data: unknown; deleted: boolean; changed_at: number }[]) => Promise<void>;
  pull: (after: number) => Promise<Row[]>;
  events: (after: number) => Promise<(ClientEvent & { seq: number })[]>;
  publish: (l: Link) => Promise<void>;
  unpublish: (token: string) => Promise<void>;
};

type Memory = { user: string; cursor: number; dirty: Record<string, number>; shared: Record<string, string> };
const blank = (user = ''): Memory => ({ user, cursor: 0, dirty: {}, shared: {} });
const KEY = 'solobrook.sync';
const LISTS = ['clients', 'proposals', 'projects', 'invoices', 'expenses', 'portfolio'] as const;
const when = { clients: 'createdAt', proposals: 'createdAt', projects: 'startAt', invoices: 'issuedAt', expenses: 'at', portfolio: 'at' } as const;

export const useSync = create<{ state: 'off' | 'busy' | 'ok' | 'offline'; email: string; at: number }>(() => ({ state: 'off', email: '', at: 0 }));

/** Notes every change with the moment it happened, sends it, and brings in what other devices and clients did. */
export function createSync(cloud: Cloud, tell: (text: string) => void = say) {
  let mem = blank(), quiet = false, running: Promise<void> | null = null, again = false, timer: ReturnType<typeof setTimeout> | undefined, last: Data | null = null, stop: (() => void) | undefined;
  const save = () => AsyncStorage.setItem(KEY, JSON.stringify(mem)).catch(() => {});

  const flat = (d: Data) => {
    const m = new Map<string, unknown>();
    for (const k of LISTS) for (const x of d[k]) m.set(`${k}/${x.id}`, x);
    m.set('profile/me', d.profile); m.set('timer/me', d.timer); m.set('meta/seen', d.seen);
    return m;
  };
  function noticed(now: Data) {
    if (!last || quiet || useStore.getState().sample) { last = now; return; }
    const was = last; last = now;
    if (LISTS.every((k) => was[k] === now[k]) && was.profile === now.profile && was.timer === now.timer && was.seen === now.seen) return;
    const a = flat(was), b = flat(now), t = Date.now();
    for (const [k, v] of b) if (a.get(k) !== v) mem.dirty[k] = t;
    for (const k of a.keys()) if (!b.has(k)) mem.dirty[k] = t;
    void save();
    clearTimeout(timer);
    timer = setTimeout(() => void run(), 1500);
  }

  /** Puts server rows into the store, except where this device has a newer edit still to send. */
  function bring(rows: Row[]) {
    const s = pickData(useStore.getState()), next: Data = { ...s };
    let hit = false;
    for (const r of rows) {
      if (mem.dirty[`${r.kind}/${r.id}`]) continue;
      if (r.kind === 'profile' && r.data) { next.profile = r.data as Data['profile']; hit = true; }
      else if (r.kind === 'timer') { next.timer = r.data as Data['timer']; hit = true; }
      else if (r.kind === 'meta') { next.seen = Math.max(next.seen, Number(r.data) || 0); hit = true; }
      else if ((LISTS as readonly string[]).includes(r.kind)) {
        const k = r.kind as (typeof LISTS)[number], list = next[k] as { id: string }[], at = list.findIndex((x) => x.id === r.id);
        let to: { id: string }[];
        if (r.deleted || !r.data) to = list.filter((x) => x.id !== r.id);
        else if (at >= 0) to = list.map((x, i) => (i === at ? (r.data as { id: string }) : x));
        else to = [r.data as { id: string }, ...list].sort((a, b) => Number((b as never)[when[k]]) - Number((a as never)[when[k]]));
        (next[k] as unknown) = to; hit = true;
      }
    }
    if (!hit) return;
    const t = useStore.getState().toast;
    // An undo saved before this point would wipe what just arrived.
    useStore.setState({ ...withDefaults(next), toast: t ? { ...t, undo: undefined } : t });
  }

  async function once() {
    const user = await cloud.user();
    if (!user) { useSync.setState({ state: 'off', email: '' }); return; }
    if (mem.user !== user.id) await adopt(user.id);
    useSync.setState({ state: 'busy', email: user.email });

    for (let keys = Object.keys(mem.dirty); keys.length; keys = keys.slice(200)) {
      const now = flat(pickData(useStore.getState())), sent = keys.slice(0, 200).map((k) => [k, mem.dirty[k]] as const);
      await cloud.push(sent.map(([k, at]) => { const i = k.indexOf('/'); return { kind: k.slice(0, i), id: k.slice(i + 1), data: now.get(k) ?? null, deleted: !now.has(k), changed_at: at }; }));
      for (const [k, at] of sent) if (mem.dirty[k] === at) delete mem.dirty[k];
    }
    await receive();
    const said: string[] = [];
    for (;;) {
      const list = await cloud.events(useStore.getState().seen);
      if (!list.length) break;
      for (const e of list) { const line = act.apply(e); if (line) said.push(line); useStore.setState({ seen: e.seq }); }
    }
    if (said.length) tell(said.length === 1 ? said[0] : `${said.at(-1)}, and ${said.length - 1} more`);

    const live = links(pickData(useStore.getState())), tokens = new Set(live.map((l) => l.token));
    for (const l of live) { const text = JSON.stringify(l.payload); if (mem.shared[l.token] !== text) { await cloud.publish(l); mem.shared[l.token] = text; } }
    for (const t of Object.keys(mem.shared)) if (!tokens.has(t)) { await cloud.unpublish(t); delete mem.shared[t]; }
    await save();
    useSync.setState({ state: 'ok', at: Date.now() });
  }
  async function receive() {
    for (;;) {
      const rows = await cloud.pull(mem.cursor);
      quiet = true; bring(rows); quiet = false; last = pickData(useStore.getState());
      if (rows.length) mem.cursor = Math.max(...rows.map((r) => r.rev));
      if (rows.length < 500) break;
    }
  }
  /** First sync for this account on this device. Sample work never goes to the server. */
  async function adopt(user: string) {
    const s = useStore.getState();
    const other = mem.user && mem.user !== user;
    mem = blank(user);
    quiet = true;
    if (s.sample || other) useStore.setState({ ...emptyData(s.sample ? s.profile : undefined), sample: false, toast: null });
    quiet = false;
    last = pickData(useStore.getState());
    // Time 1 means "only if the account has nothing there yet".
    if (s.started && !other) for (const k of flat(last).keys()) if (k !== 'timer/me' && k !== 'meta/seen') mem.dirty[k] = 1;
    const before = { ...mem.dirty };
    mem.dirty = {}; await receive();
    const have = pickData(useStore.getState());
    for (const k of Object.keys(before)) if (k !== 'profile/me' || !have.profile.name || have.profile === s.profile) mem.dirty[k] = 1;
    if (have.profile.name && !s.started) useStore.setState({ started: true });
    await save();
  }

  function run(): Promise<void> {
    if (running) { again = true; return running; }
    running = once().catch((e) => { console.warn('sync', String(e?.message ?? e)); useSync.setState((x) => ({ state: x.email ? 'offline' : 'off' })); })
      .finally(() => { running = null; if (again) { again = false; void run(); } });
    return running;
  }
  return {
    async start() {
      if (stop) return;
      try { const t = await AsyncStorage.getItem(KEY); if (t) mem = { ...blank(), ...JSON.parse(t) }; } catch { /* starts fresh */ }
      last = pickData(useStore.getState());
      stop = useStore.subscribe((s) => noticed(pickData(s)));
      await run();
    },
    run,
    waiting: () => Object.keys(mem.dirty).length,
    /** After signing out, this device forgets the account's work. It stays safe on the server. */
    async forget() { clearTimeout(timer); mem = blank(); await save(); quiet = true; act.startOver(); quiet = false; last = pickData(useStore.getState()); useSync.setState({ state: 'off', email: '', at: 0 }); },
    stop() { stop?.(); stop = undefined; clearTimeout(timer); },
  };
}
