// Serves the web app. For client links it also fills in the title, so WhatsApp and email show
// "Class booking site, from Prayag" instead of a blank app. Looking at a preview never counts as an open.
const clean = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

export function describe(share) {
  const p = share?.payload;
  if (!p) return null;
  const from = clean(p.from?.business || p.from?.name, 60), by = from ? `, from ${from}` : '';
  if (share.kind === 'proposal') return { title: clean(p.proposal?.title, 90) + by, text: clean(p.proposal?.summary, 180) };
  if (share.kind === 'project') return { title: clean(p.project?.title, 90) + by, text: 'See where things stand, check files and send a message.' };
  if (share.kind === 'invoice') return { title: `Invoice ${clean(p.number, 30)}${by}`, text: 'Open to see the details and how to pay.' };
  return { title: clean(p.title, 90) || `Tell ${from || 'me'} about your project`, text: 'Write a few lines and get a reply with ideas and a price.' };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url), token = url.pathname.match(/^\/c\/([\w-]{22,64})\/?$/)?.[1];
    if (!url.pathname.startsWith('/c/')) return env.ASSETS.fetch(request);
    const page = await env.ASSETS.fetch(new Request(new URL('/', url))); // a fresh request, so a cached copy never answers for another link
    let info = null;
    if (token && env.SUPABASE_URL) {
      try {
        const r = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/share_get`, { method: 'POST', headers: { apikey: env.SUPABASE_KEY, authorization: `Bearer ${env.SUPABASE_KEY}`, 'content-type': 'application/json' }, body: JSON.stringify({ t: token }), signal: AbortSignal.timeout(2500) });
        if (r.ok) info = describe(await r.json());
      } catch { /* the page still opens, just without a preview */ }
    }
    const out = new Response(page.body, page);
    out.headers.delete('etag');
    out.headers.set('x-robots-tag', 'noindex, nofollow');
    out.headers.set('referrer-policy', 'no-referrer'); // keeps the private link out of other sites' logs
    out.headers.set('cache-control', 'private, no-store');
    if (!info) return out;
    return new HTMLRewriter()
      .on('title', { element(e) { e.setInnerContent(info.title); } })
      .on('head', { element(e) {
        for (const [k, name, v] of [['property', 'og:title', info.title], ['property', 'og:description', info.text], ['name', 'description', info.text], ['property', 'og:type', 'website']]) {
          e.append(`<meta ${k}="${name}" content="${v.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)}">`, { html: true });
        }
      } }).transform(out);
  },
};
