import type { Data } from './types';

/** What a typed sentence means. The command bar turns each of these into one tap. */
export type Command =
  | { do: 'invoice'; projectId?: string; clientId: string; milestoneId?: string; amount?: number }
  | { do: 'log'; projectId: string; minutes: number }
  | { do: 'timer'; projectId: string }
  | { do: 'stop' }
  | { do: 'expense'; title: string; amount: number }
  | { do: 'paid'; invoiceId: string }
  | { do: 'client'; name: string }
  | { do: 'proposal'; clientId?: string }
  | { do: 'open'; to: string; title: string; detail: string };

const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}.:]+/gu, ' ').trim();

export function understand(input: string, d: Data): Command[] {
  const text = norm(input);
  if (!text) return [];
  const tokens = text.split(' ').filter((t) => t.length > 1);
  const score = (...fields: string[]) => {
    const hay = norm(fields.join(' ')).split(' ');
    return tokens.reduce((s, t) => s + (hay.some((h) => h === t) ? 2 : t.length > 2 && hay.some((h) => h.startsWith(t)) ? 1 : 0), 0);
  };
  const who = (id: string) => d.clients.find((c) => c.id === id);
  const best = <T,>(xs: T[], f: (x: T) => number) => xs.map((x) => ({ x, s: f(x) })).filter((y) => y.s > 0).sort((a, b) => b.s - a.s)[0]?.x;
  const project = best(d.projects.filter((p) => !p.done), (p) => score(p.title, who(p.clientId)?.name ?? '', who(p.clientId)?.company ?? ''));
  const client = best(d.clients, (c) => score(c.name, c.company)) ?? (project && who(project.clientId));
  const out: Command[] = [];

  if (/^(stop|pause)\b/.test(text) && d.timer) out.push({ do: 'stop' });

  if (/\b(invoice|bill)\b/.test(text) && client) {
    const p = d.projects.filter((x) => x.clientId === client.id && !x.done).sort((a, b) => (a.id === project?.id ? -1 : b.id === project?.id ? 1 : 0))[0];
    const nth = text.match(/(?:milestone|part|stage|phase)\s*(\d+)/);
    const amt = text.replace(/(?:milestone|part|stage|phase)\s*\d+/, '').match(/\b(\d+(?:\.\d+)?)(k)?\b/);
    const m = nth ? p?.milestones[+nth[1] - 1] : amt ? undefined : p?.milestones.find((x) => !x.invoiceId && x.amount > 0);
    if (m && !m.invoiceId) out.push({ do: 'invoice', clientId: client.id, projectId: p!.id, milestoneId: m.id });
    else if (!nth) out.push({ do: 'invoice', clientId: client.id, projectId: p?.id, amount: amt ? +amt[1] * (amt[2] ? 1000 : 1) : undefined });
  }

  const h = text.match(/(\d+(?:\.\d+)?)\s*(?:h|hr|hrs|hour|hours)\b/), m = text.match(/(\d+)\s*(?:m|min|mins|minutes)\b/), hm = text.match(/\b(\d{1,2}):(\d{2})\b/);
  const minutes = hm ? +hm[1] * 60 + +hm[2] : (h ? parseFloat(h[1]) * 60 : 0) + (m ? +m[1] : 0);
  if (minutes > 0 && minutes <= 1440 && project) out.push({ do: 'log', projectId: project.id, minutes: Math.round(minutes) });
  if (/^(start|track|timer|time)\b/.test(text) && project && !minutes) out.push({ do: 'timer', projectId: project.id });

  if (/\b(paid|payment|received)\b/.test(text)) {
    const inv = best(d.invoices.filter((i) => i.status === 'sent'), (i) => score(i.number, who(i.clientId)?.name ?? '', who(i.clientId)?.company ?? ''));
    if (inv) out.push({ do: 'paid', invoiceId: inv.id });
  }
  const spend = text.match(/^(?:expense|spent|cost|bought|paid for)\s+(.*)$/);
  if (spend) {
    const amt = spend[1].match(/\b(\d+(?:\.\d+)?)\b/);
    if (amt) out.push({ do: 'expense', amount: +amt[1], title: spend[1].replace(amt[0], '').replace(/\b(on|for|usd|inr)\b/g, '').replace(/\s+/g, ' ').trim() || 'Expense' });
  }
  const add = input.match(/^\s*(?:add|new)\s+(?:client|lead)\s+(.+)$/i);
  if (add) out.push({ do: 'client', name: add[1].trim() });
  if (/\b(proposal|quote|propose|pitch)\b/.test(text)) out.push({ do: 'proposal', clientId: client?.id });

  const hits: { s: number; c: Command }[] = [];
  const push = (s: number, to: string, title: string, detail: string) => s > 0 && hits.push({ s, c: { do: 'open', to, title, detail } });
  for (const c of d.clients) push(score(c.name, c.company), `/client/${c.id}`, c.company || c.name, c.lead ? 'Lead' : 'Client');
  for (const p of d.projects) push(score(p.title, who(p.clientId)?.company ?? '') + 0.1, `/project/${p.id}`, p.title, 'Project');
  for (const p of d.proposals) push(score(p.title, who(p.clientId)?.company ?? ''), `/proposal/${p.id}`, p.title, 'Proposal');
  for (const i of d.invoices) if (i.kind === 'invoice') push(score(i.number, who(i.clientId)?.company ?? '') - 0.1, `/invoice/${i.id}`, `Invoice ${i.number}`, who(i.clientId)?.company ?? '');
  const pages: [string, string, string][] = [['Home', '/', 'today'], ['Clients', '/clients', 'leads pipeline'], ['Projects', '/projects', 'work'], ['Money', '/money', 'income earnings expenses fees tax'], ['Showcase', '/showcase', 'portfolio past work testimonials enquiry form'], ['Settings', '/settings', 'profile theme goal rate gst account sign in']];
  for (const [t, to, more] of pages) push(score(t, more), to, t, 'Go to');
  const min = Math.max(1, Math.ceil(tokens.length / 2));
  const found = hits.filter((x) => x.s >= min).sort((a, b) => b.s - a.s).map((x) => x.c);
  return [...out, ...found].slice(0, 7);
}
