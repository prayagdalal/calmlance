import { draftProposal, type Draft } from './draft';
import type { Client, Currency, Profile } from './types';

const server = process.env.EXPO_PUBLIC_AI_URL;
export const aiConnected = !!server;

/** Asks our server for a draft when one is connected. The AI key never sits in the app. */
export async function writeProposal(text: string, profile: Profile, rateIn: (c: Currency) => number, client?: Client): Promise<Draft> {
  const local = draftProposal(text, profile, rateIn, client);
  if (!server) return local;
  try {
    const stop = new AbortController();
    const t = setTimeout(() => stop.abort(), 45000);
    const r = await fetch(`${server}/draft`, { method: 'POST', signal: stop.signal, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text, craft: profile.craft, about: profile.about, start: local }) });
    clearTimeout(t);
    if (!r.ok) return local;
    return { ...local, ...(await r.json()) };
  } catch {
    return local;
  }
}
