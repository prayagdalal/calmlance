import { uid } from './format';
import type { Client, Craft, Currency, Option, Profile, Project, Proposal } from './types';

/**
 * Drafts from plain rules, on the device. It works offline and costs nothing.
 * When the AI server is connected, `ai.ts` calls that first and falls back here.
 */
/** `tag` is how you'd say it in a sentence. `title` is the line on the proposal. */
type Piece = { match: RegExp; title: string; tag: string; hours: number };

const PIECES: Record<Craft, Piece[]> = {
  software: [
    { match: /\b(landing page|website|web ?site|home ?page|pages?)\b/i, title: 'Website design and build', tag: 'a website', hours: 26 },
    { match: /\b(web ?app|dashboard|portal|platform|saas|mvp)\b/i, title: 'Web app with user accounts', tag: 'a web app', hours: 60 },
    { match: /\b(ios|android|mobile app|iphone|app store)\b/i, title: 'Mobile app for iPhone and Android', tag: 'a mobile app', hours: 80 },
    { match: /\b(book|booking|calendar|schedul\w*|appointments?)\b/i, title: 'Booking and calendar', tag: 'online booking', hours: 24 },
    { match: /\b(pay|payments?|checkout|stripe|subscriptions?|paypal)\b/i, title: 'Payments and receipts', tag: 'payments', hours: 16 },
    { match: /\b(login|log in|sign ?up|accounts?|auth\w*)\b/i, title: 'Sign up and login', tag: 'login', hours: 10 },
    { match: /\b(admin|manage|back ?office)\b/i, title: 'Admin area for your team', tag: 'an admin area', hours: 20 },
    { match: /\b(ai|chat ?bot|assistant|gpt|claude|agent)\b/i, title: 'AI assistant', tag: 'an AI assistant', hours: 28 },
    { match: /\b(api|integrat\w*|connect|sync|zapier|crm)\b/i, title: 'Connection to your other tools', tag: 'links to your other tools', hours: 14 },
    { match: /\b(emails?|notifications?|reminders?|sms)\b/i, title: 'Email notifications', tag: 'email notifications', hours: 8 },
    { match: /\b(migrat\w*|move from|rebuild|redo)\b/i, title: 'Moving your existing data across', tag: 'your old data moved across', hours: 14 },
    { match: /\b(shop|store|e-?commerce|products?)\b/i, title: 'Online shop', tag: 'an online shop', hours: 36 },
  ],
  design: [
    { match: /\blogos?\b/i, title: 'Logo with three first directions', tag: 'a logo', hours: 14 },
    { match: /\b(brand\w*|identity|guidelines?)\b/i, title: 'Brand guide: colours, type and usage', tag: 'a brand guide', hours: 18 },
    { match: /\b(ui|ux|app|screens?|figma|website|web ?site)\b/i, title: 'Screen designs in Figma', tag: 'screen designs', hours: 32 },
    { match: /\b(social|instagram|posts?|ads?|banner)\b/i, title: 'Social media templates', tag: 'social templates', hours: 10 },
    { match: /\b(packag\w*|labels?|box)\b/i, title: 'Packaging artwork, ready to print', tag: 'packaging', hours: 20 },
    { match: /\b(deck|presentation|slides?|pitch)\b/i, title: 'Presentation design', tag: 'a presentation', hours: 12 },
    { match: /\b(brochure|flyer|print|menu|business cards?)\b/i, title: 'Print pieces', tag: 'print pieces', hours: 9 },
  ],
  video: [
    { match: /\b(reels?|shorts?|tik ?toks?|vertical)\b/i, title: 'Vertical short videos with captions', tag: 'vertical shorts', hours: 12 },
    { match: /\b(youtube|episodes?|podcast|long[- ]form)\b/i, title: 'Full episode edit', tag: 'episode editing', hours: 14 },
    { match: /\b(motion|animat\w*|intro|outro|titles?)\b/i, title: 'Motion graphics and titles', tag: 'motion graphics', hours: 14 },
    { match: /\b(colou?r|grad\w+)\b/i, title: 'Colour grading', tag: 'colour grading', hours: 6 },
    { match: /\b(sound|audio|music|mix)\b/i, title: 'Sound clean-up and music', tag: 'sound and music', hours: 6 },
    { match: /\b(ads?|promo|commercial|launch)\b/i, title: 'Promo video', tag: 'a promo video', hours: 16 },
    { match: /\b(subtitles?|captions?)\b/i, title: 'Subtitles', tag: 'subtitles', hours: 4 },
  ],
  cad: [
    { match: /\b(floor ?plans?|layout|plans?)\b/i, title: 'Floor plans in DWG and PDF', tag: 'floor plans', hours: 16 },
    { match: /\b(elevations?|sections?)\b/i, title: 'Elevations and sections', tag: 'elevations', hours: 14 },
    { match: /\b(3d|model\w*|solidworks|revit|fusion)\b/i, title: '3D model', tag: 'a 3D model', hours: 24 },
    { match: /\b(render\w*|visuali[sz]\w*)\b/i, title: 'Rendered views', tag: 'rendered views', hours: 12 },
    { match: /\b(permit|council|approval|submission)\b/i, title: 'Drawing set for approval', tag: 'drawings for approval', hours: 18 },
    { match: /\b(convert|pdf to|redraw|trace)\b/i, title: 'Redrawing to clean CAD layers', tag: 'clean CAD redraws', hours: 8 },
    { match: /\b(shop drawings?|manufactur\w*|fabricat\w*|parts?)\b/i, title: 'Shop drawings with dimensions', tag: 'shop drawings', hours: 20 },
  ],
  writing: [
    { match: /\b(blog\w*|articles?|posts?)\b/i, title: 'Researched articles', tag: 'articles', hours: 12 },
    { match: /\b(landing|website|web ?site|copy)\b/i, title: 'Website copy', tag: 'website copy', hours: 14 },
    { match: /\b(emails?|newsletter|sequence)\b/i, title: 'Email sequence', tag: 'an email sequence', hours: 10 },
    { match: /\b(case stud\w*)\b/i, title: 'Case studies with client interviews', tag: 'case studies', hours: 10 },
    { match: /\b(script|video)\b/i, title: 'Video scripts', tag: 'video scripts', hours: 8 },
    { match: /\b(edit\w*|proofread\w*)\b/i, title: 'Editing pass', tag: 'editing', hours: 6 },
  ],
};
const BASE: Record<Craft, { title: string; tag: string; hours: number; extra: string; plus: string; not: string[] }> = {
  software: { title: 'Design and build', tag: 'design and build', hours: 30, extra: '30 days of support after launch', plus: 'Two extra rounds of improvements after launch', not: ['Hosting and paid third-party services', 'Writing content or taking photos'] },
  design: { title: 'Design work', tag: 'design work', hours: 20, extra: 'Source files, organised and named', plus: 'A one-hour handover call with your team', not: ['Stock photos and paid fonts', 'Printing costs'] },
  video: { title: 'Video edit', tag: 'a video edit', hours: 14, extra: 'Export in every size you need', plus: 'Three thumbnail designs', not: ['Filming', 'Paid music and stock footage'] },
  cad: { title: 'Technical drawings', tag: 'technical drawings', hours: 18, extra: 'Layered DWG files plus PDFs', plus: 'One site-change update after delivery', not: ['Site visits and measuring', 'Engineer sign-off'] },
  writing: { title: 'Writing', tag: 'writing', hours: 14, extra: 'Two headline choices for each piece', plus: 'A short style guide for your team', not: ['Images and page design', 'Paid research reports'] },
};

const SYMBOLS: [RegExp, Currency][] = [[/₹|\binr\b|\brs\.?\s?\d/i, 'INR'], [/€|\beur\b/i, 'EUR'], [/£|\bgbp\b/i, 'GBP'], [/\baud\b|a\$/i, 'AUD'], [/\bcad\b|c\$/i, 'CAD'], [/\baed\b/i, 'AED'], [/\$|\busd\b/i, 'USD']];

export function readBrief(text: string, craft: Craft) {
  const cur = SYMBOLS.find(([re]) => re.test(text))?.[1] ?? null;
  const amounts = [...text.matchAll(/(?:[$€£₹]|\b(?:usd|eur|gbp|inr|rs\.?|aud|cad|aed)\s?)\s?(\d[\d,]*(?:\.\d+)?)\s?(k\b)?/gi)]
    .map((m) => parseFloat(m[1].replace(/,/g, '')) * (m[2] ? 1000 : 1)).filter((n) => n >= 20);
  const budget = amounts.length ? Math.max(...amounts) : null;
  const span = text.match(/\b(?:in|within|over|next|about|around)?\s*(\d+|a|one|two|three|four|five|six|eight)\s*(?:-|to\s*\d+\s*)?\s*(day|week|month)s?\b/i);
  const words: Record<string, number> = { a: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, eight: 8 };
  const n = span ? (words[span[1].toLowerCase()] ?? parseInt(span[1], 10)) : null;
  const days = span && n ? n * ({ day: 1, week: 7, month: 30 } as Record<string, number>)[span[2].toLowerCase()] : null;
  // A name on its own last line, or after "thanks," / "regards,"
  const sign = text.match(/(?:thanks|thank you|regards|best|cheers|sincerely)[,!.\s]*\n+\s*([A-Z][\p{L}'-]+(?:\s+[A-Z][\p{L}'-]+)?)\s*(?:$|\n|,)/iu);
  const intro = text.match(/\b(?:I'?m|I am|my name is|this is)\s+([A-Z][\p{L}'-]+(?:\s+[A-Z][\p{L}'-]+)?)/u);
  const from = text.match(/\b(?:from|run|own|founder of|at)\s+((?:[A-Z][\w&'-]+)(?:\s+[A-Z][\w&'-]+){0,2})/);
  const person = (sign?.[1] ?? intro?.[1] ?? '').trim();
  const company = (from?.[1] ?? '').trim();
  const pieces = PIECES[craft].filter((p) => p.match.test(text));
  return { currency: cur, budget, days, person, company: company === person ? '' : company, pieces };
}

const tidy = (n: number) => { const step = n >= 10000 ? 500 : n >= 2000 ? 100 : n >= 400 ? 50 : 10; return Math.max(step, Math.round(n / step) * step); };

export type Draft = Omit<Proposal, 'id' | 'clientId' | 'status' | 'createdAt' | 'opens'> & { person: string; company: string; budget: number | null; hours: number };

export function draftProposal(text: string, profile: Profile, rateIn: (c: Currency) => number, client?: Client): Draft {
  const base = BASE[profile.craft];
  const got = readBrief(text, profile.craft);
  const currency = got.currency ?? client?.currency ?? profile.currency;
  const pieces = got.pieces.length ? got.pieces.slice(0, 6) : [{ title: base.title, tag: base.tag, hours: base.hours }];
  const hours = pieces.reduce((s, p) => s + p.hours, 0);
  const rate = rateIn(currency);
  const mid = tidy(hours * rate);
  const days = got.days ?? Math.max(7, Math.ceil(hours / 5) + 4);
  const main = pieces.map((p) => p.title);
  const small = main.slice(0, Math.max(1, Math.ceil(main.length * 0.6)));
  const smallHours = pieces.slice(0, small.length).reduce((s, p) => s + p.hours, 0);
  const options: Option[] = [
    { id: uid(), name: 'Essential', price: tidy(Math.max(smallHours * rate * (small.length === main.length ? 0.75 : 1), mid * 0.5)), days: Math.max(5, Math.round(days * 0.7)), includes: small },
    { id: uid(), name: 'Complete', price: mid, days, includes: [...main, base.extra] },
    { id: uid(), name: 'Complete plus', price: tidy(mid * 1.35), days: Math.round(days * 1.25), includes: [...main, base.extra, base.plus] },
  ];
  const and = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : xs[0]);
  const bare = pieces.slice(0, 3).map((p) => p.tag.replace(/^(a|an) /, ''));
  const joined = profile.craft === 'software' && bare.length > 1 && /^(a|an) /.test(pieces[0].tag) ? `${bare[0]} with ${and(bare.slice(1))}` : and(bare);
  const what = joined[0].toUpperCase() + joined.slice(1);
  const who = got.company || client?.company || '';
  const list = and(pieces.map((p) => p.tag));
  const questions = [
    !got.days && 'Is there a date this has to be ready by?',
    !got.budget && 'Do you have a budget range in mind?',
    profile.craft === 'software' && !/\b(figma|design)\b/i.test(text) && 'Do you already have designs, or should I create them?',
    'Who will give the final yes on your side?',
  ].filter(Boolean) as string[];
  return {
    title: what, brief: text, person: got.person || client?.name || '', company: who, budget: got.budget, hours, currency,
    summary: `You need ${list}${who ? ` for ${who}` : ''}. I'll plan it with you first, share progress every few days, and hand over work that's finished and ready to use.`,
    options, notIncluded: base.not, questions: questions.slice(0, 3), depositPercent: 30, revisions: 2, lateFeePercent: 0, workIds: [],
  };
}

/* ---------- Scope guard ---------- */
const STOP = new Set('the a an and or to of in on for with we you i it is are be can could would should please also just quick small new add make change want need like our your my this that from at as so if do does have has will one more some into them they there what when how about by up out all any get us me hi hey thanks thank let know think maybe really good great'.split(' '));
const stem = (w: string) => w.replace(/(ings?|ed|es|s)$/, '');
const words = (s: string) => new Set((s.toLowerCase().match(/[a-z0-9]{2,}/g) ?? []).filter((w) => !STOP.has(w)).map(stem).filter((w) => w.length > 1));

export type ScopeResult = { verdict: 'included' | 'extra' | 'revision' | 'unclear'; why: string; price: number; hours: number; reply: string; /** Short enough for an invoice line. */ name: string };

function nameOf(message: string) {
  const line = message.split(/(?<=[.!?])\s+|\n+/).find((x) => /\b(add|also|need|want|build|make|create|can|could)\b/i.test(x)) ?? message;
  const t = line.replace(/^.*?\b(?:add|build|make|create|need|want|have|get)\b\s+(?:us\s+)?(?:an?|the|some|to)?\s*/i, '').replace(/[.?!]+$/, '').trim() || line.trim();
  const cut = t.length > 48 ? t.slice(0, 48).replace(/\s+\S*$/, '') : t;
  return cut[0].toUpperCase() + cut.slice(1);
}

export function checkScope(message: string, project: Project, rate: number, craft: Craft, who: string, fmt: (n: number) => string): ScopeResult {
  const asked = words(message);
  const hit = (line: string) => { const w = words(line); return [...w].filter((x) => asked.has(x)).length / Math.max(1, Math.min(w.size, 3)); };
  const name = nameOf(message);
  const inside = project.scope.map((s) => ({ s, h: hit(s) })).sort((a, b) => b.h - a.h)[0];
  const outside = project.notIncluded.map((s) => ({ s, h: hit(s) })).sort((a, b) => b.h - a.h)[0];
  const isNew = /\b(also|add|another|extra|new|as well|on top|one more|additional|could you (?:also )?(?:build|make|create|add)|can (?:you|we) (?:also )?(?:build|make|create|add|have|get))\b/i.test(message);
  const isTweak = /\b(change|tweak|move|colou?r|font|bigger|smaller|instead|adjust|swap|revise|revision|redo|wording|spacing)\b/i.test(message);
  // Any piece of work we recognise that the agreed list doesn't already cover.
  const known = PIECES[craft].filter((p) => p.match.test(message) && !project.scope.some((s) => p.match.test(s) || s === p.title));
  const label = known[0]?.title ?? name;
  const hoursNeeded = known.length ? known.reduce((s, p) => s + p.hours, 0) : Math.max(3, Math.min(12, Math.round(asked.size * 0.9)));
  const price = tidy(hoursNeeded * rate);
  const hello = who ? `Hi ${who}, ` : '';
  const extraReply = `${hello}happy to do that. It wasn't part of what we agreed, so I've priced it separately: ${fmt(price)}, about ${hoursNeeded} hours. Say yes and I'll add it to the plan. If you'd rather stay on budget, we can leave it for later.`;

  if (outside && outside.h >= 0.6) return { name: label, verdict: 'extra', why: `The proposal lists “${outside.s}” as not included.`, price, hours: hoursNeeded, reply: extraReply };
  if (known.length && isNew) return { name: label, verdict: 'extra', why: `${known[0].title} isn't in the work you agreed.`, price, hours: hoursNeeded, reply: extraReply };
  if (isTweak && !known.length) {
    const left = project.revisions.limit - project.revisions.used;
    return left > 0
      ? { name: label, verdict: 'revision', why: `This is a change to agreed work. ${left} of ${project.revisions.limit} rounds of changes left.`, price: 0, hours: 0, reply: `${hello}sure, I'll make that change. It counts as one of the rounds we agreed, which leaves ${left - 1 === 0 ? 'none' : left - 1}. If you have other changes, send them together and I'll do them in one go.` }
      : { name: label, verdict: 'extra', why: `All ${project.revisions.limit} rounds of changes are used.`, price, hours: hoursNeeded, reply: `${hello}I can do that. We've used the ${project.revisions.limit} rounds of changes in our agreement, so this one would be ${fmt(price)}. Shall I go ahead?` };
  }
  if (inside && inside.h >= 0.6) return { name: label, verdict: 'included', why: `It matches “${inside.s}” in the work you agreed.`, price: 0, hours: 0, reply: `${hello}yes, that's part of what we agreed. I'll include it and show you in the next update.` };
  if (known.length || isNew) return { name: label, verdict: 'extra', why: 'Nothing in the work you agreed covers this.', price, hours: hoursNeeded, reply: extraReply };
  return { name: label, verdict: 'unclear', why: 'The message doesn\'t say enough to tell. Ask one question before you agree.', price, hours: hoursNeeded, reply: `${hello}quick question so I get this right: what would you like it to do, and is it needed for launch? Then I can tell you if it's covered or give you a price.` };
}

/* ---------- Messages ---------- */
/** Lower-cases a title for use mid-sentence, but leaves names like AI and 3D alone. */
export const soft = (t: string) => (/^[A-Z0-9]{2}/.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1));

/** Puts a link line above the sign-off, where people expect it. */
export const withLink = (text: string, line: string, link: string) => { if (!link) return text; const cut = text.lastIndexOf('\n\n'); return cut < 0 ? `${text}\n\n${line} ${link}` : `${text.slice(0, cut)}\n\n${line} ${link}${text.slice(cut)}`; };

export const nudge = (who: string, title: string, me: string) =>
  `Hi ${who}, did you get a chance to look at the proposal for ${soft(title)}? If something doesn't fit, the price, the timing or the scope, tell me and I'll adjust it. If now isn't the right time, that's fine too.\n\n${me}`;

/** Pulls to-dos out of rough meeting notes, without AI. The person ticks what's right before anything is added. */
export function findTasks(notes: string): string[] {
  const verb = /^(add|build|call|change|check|clean|connect|create|design|draft|edit|email|export|finish|fix|get|import|make|move|prepare|redo|remove|rename|render|replace|review|rewrite|schedule|send|set ?up|share|show|test|update|upload|write)\b/i;
  const out: string[] = [];
  for (const raw of notes.split(/\n+|(?<=[.!?;])\s+/)) {
    const marked = /^\s*(?:[-*•]|\d+[.)]|\[ ?\])\s+/.test(raw);
    let t = raw.replace(/^\s*(?:[-*•]|\d+[.)]|\[ ?\])\s+/, '').replace(/^(?:ok|okay|so|and|then|also|todo|to do|action)[:,]?\s+/i, '').trim();
    if (/^(?:client|they|she|he)\s+(?:will|to|should|needs?)\b/i.test(t)) continue;
    t = t.replace(/^(?:i|we|me)(?:'ll| will| need to| have to| should| must| to)\s+/i, '').replace(/[.;,!]+$/, '');
    if (t.length < 4 || t.endsWith('?')) continue;
    if (!marked && !verb.test(t)) continue;
    if (t.length > 80) t = t.slice(0, 80).replace(/\s+\S*$/, '');
    t = t[0].toUpperCase() + t.slice(1);
    if (!out.some((x) => x.toLowerCase() === t.toLowerCase())) out.push(t);
  }
  return out.slice(0, 20);
}

export const START_QUESTIONS: Record<Craft, string[]> = {
  software: ['Do you have a domain and hosting, and can you log in to them?', 'Which tools does this need to work with?', 'Is there a site or app you like the feel of?', 'Who should I ask when something needs a decision?'],
  design: ['Do you have a logo, fonts or colours to keep?', 'Name two brands you like the look of. What do you like about them?', 'Where will this be used first?', 'Who gives the final yes?'],
  video: ['Where can I find the raw footage?', 'Share one video that has the feel you want.', 'Which sizes and platforms do you need?', 'Is there music you already have rights to?'],
  cad: ['Can you share existing drawings or measurements?', 'Which units and drawing standard do you use?', 'Who checks and approves the drawings?', 'Are there rules from the council or factory I should follow?'],
  writing: ['Who is the reader?', 'Is there a page or article with the tone you want?', 'Which facts or links must be included?', 'Who checks the drafts?'],
};
export const askPraise = (who: string, title: string, me: string, link: string) => `Hi ${who}, I enjoyed working on ${soft(title)} with you. Would you write two or three sentences about how it went? What it was like before, and what changed, is the most helpful part.${link ? `\n\nYou can write it here: ${link}` : ''}\n\nThank you,\n${me}`;
export const hello = (who: string, me: string, last: string) => `Hi ${who}, it's been a while since we worked on ${last ? soft(last) : 'your project'}. How is it doing? If anything needs a fix or a next step, I have some time coming up and I'd be glad to help.\n\n${me}`;
export function caseStudy(p: Project, client: Client): { title: string; result: string; text: string } {
  const work = p.scope.slice(0, 4).map((x) => soft(x));
  const weeks = Math.max(1, Math.round((Math.max(p.dueAt, p.startAt) - p.startAt) / 604800000));
  return { title: p.title, result: p.praise ? `“${p.praise.text.split(/(?<=[.!?])\s/)[0]}”` : '', text: `${client.company || client.name} needed ${work.length ? work.slice(0, -1).join(', ') + (work.length > 1 ? ' and ' : '') + work.at(-1) : soft(p.title)}. We planned it together in ${p.milestones.length} parts and finished it over about ${weeks} ${weeks === 1 ? 'week' : 'weeks'}.${p.praise ? `\n\n“${p.praise.text}”\n${p.praise.by}` : ''}` };
}

export function reminder(step: number, who: string, number: string, amount: string, daysLate: number, me: string, link: string) {
  const end = `${link ? `\n\nYou can pay here: ${link}` : ''}\n\n${me}`;
  if (step <= 0) return `Hi ${who}, a quick reminder that invoice ${number} for ${amount} was due ${daysLate === 1 ? 'yesterday' : `${daysLate} days ago`}. Could you check it's on its way? If it's already sent, please ignore this.${end}`;
  if (step === 1) return `Hi ${who}, invoice ${number} for ${amount} is now ${daysLate} days late. Can you tell me which day it will be paid? If there's a problem with the invoice, let me know and I'll fix it today.${end}`;
  return `Hi ${who}, invoice ${number} for ${amount} is ${daysLate} days late and I haven't had a date for payment. I'll pause new work until it's settled and pick up again the same day it arrives. Please confirm when it will be sent.${end}`;
}

export function progressUpdate(p: Project, who: string, me: string) {
  const done = p.milestones.flatMap((m) => m.tasks.filter((t) => t.done).map((t) => t.title)).slice(-3);
  const next = p.milestones.flatMap((m) => m.tasks.filter((t) => !t.done).map((t) => t.title)).slice(0, 2);
  const lines = [`Hi ${who}, here's where ${p.title} stands.`];
  if (done.length) lines.push(`Finished: ${done.join(', ')}.`);
  if (next.length) lines.push(`Next: ${next.join(' and ')}.`);
  lines.push(next.length ? 'Nothing needed from you right now.' : "Everything on the list is done, so it's ready for your final look.");
  return lines.join('\n\n') + `\n\n${me}`;
}
