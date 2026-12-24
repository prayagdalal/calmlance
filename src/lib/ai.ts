import { askAi, connected, signedIn } from './cloud';
import { caseStudy, draftProposal, findTasks, type Draft } from './draft';
import { uid } from './format';
import type { Client, Currency, Profile, Project, Work } from './types';

/** AI needs an account, because the free allowance is counted per person. Without it, rules on the device do the job. */
export const aiReady = () => connected && signedIn();

type Written = { title: string; summary: string; person: string; company: string; options: { name: string; price: number; days: number; includes: string[] }[]; notIncluded: string[]; questions: string[] };
export async function writeProposal(text: string, profile: Profile, rateIn: (c: Currency) => number, client: Client | undefined, work: Work[]): Promise<{ draft: Draft; note?: string }> {
  const draft = draftProposal(text, profile, rateIn, client);
  if (!aiReady()) return { draft };
  try {
    const w = await askAi<Written>('proposal', {
      text, craft: profile.craft, about: profile.about, rate: `${rateIn(draft.currency)} ${draft.currency}`, portfolio: work.slice(0, 8).map((x) => ({ title: x.title, client: x.client, result: x.result })),
      start: { currency: draft.currency, budget: draft.budget, title: draft.title, options: draft.options.map(({ name, price, days, includes }) => ({ name, price, days, includes })) },
    });
    const options = w.options.filter((o) => o.price > 0 && o.includes.length).slice(0, 3).map((o) => ({ ...o, id: uid(), days: Math.max(1, Math.round(o.days)) }));
    return { draft: { ...draft, title: w.title || draft.title, summary: w.summary || draft.summary, person: draft.person || w.person, company: draft.company || w.company, options: options.length ? options : draft.options, notIncluded: w.notIncluded, questions: w.questions } };
  } catch (e) { return { draft, note: (e as Error).message }; }
}
export const polish = async (text: string, profile: Profile, purpose: string, said = '') => (await askAi<{ text: string }>('reply', { text, about: profile.about, purpose, client: said })).text;
export async function tasksFrom(notes: string, project: string): Promise<{ tasks: string[]; message: string }> {
  if (!aiReady()) return { tasks: findTasks(notes), message: '' };
  try { const r = await askAi<{ tasks: string[]; updates: string }>('tasks', { text: notes, project }); return { tasks: r.tasks.slice(0, 25), message: r.updates }; } catch { return { tasks: findTasks(notes), message: '' }; }
}
export async function story(p: Project, client: Client): Promise<{ title: string; result: string; text: string }> {
  const plain = caseStudy(p, client);
  if (!aiReady()) return plain;
  try { return await askAi('story', { facts: { project: p.title, client: client.company || client.name, work: p.scope, parts: p.milestones.map((m) => m.title), updates: p.updates.filter((u) => u.from === 'me').slice(-6).map((u) => u.text), testimonial: p.praise?.text ?? '' } }); } catch { return plain; }
}
export const readReceipt = (image: string) => askAi<{ title: string; amount: number; currency: string; date: string; category: string }>('receipt', { image });
