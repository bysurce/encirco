// Cloudflare Worker "encirco-booking-pages". Routes: *.encir.co/* and encir.co/b/* (www, api and start
// have their own routes with no Worker, so they never come here).
// 1. Serves <slug>.encir.co from encir.co: pages get the /b/ shell (book-public.js reads the slug from the
//    hostname); assets pass through to the same path on encir.co. Vercel can't hold a certificate for every
//    <slug>.encir.co while Cloudflare runs encir.co's DNS, hence this.
// 2. Puts each booking page's own title, description and preview image (from the enc-og Supabase function)
//    into the HTML, so WhatsApp, iMessage, X, Slack and LinkedIn previews show that business, not Encirco.
const SKIP = new Set(['www', 'api', 'start', 'app', 'mail', 'send']);
const ASSET = /^\/(js|css|assets|fonts|b)\/|^\/(favicon|icon-|apple-touch|site\.webmanifest|robots\.txt)/;
const OG = 'https://fgppaqohseolxvskmymf.supabase.co/functions/v1/enc-og';
const SLUG = /^[a-z0-9-]{1,60}$/;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

async function withMeta(res, slug, ev) {
  if (!(res.headers.get('content-type') || '').includes('text/html')) return res;
  let m = null;
  try {
    const r = await fetch(`${OG}?slug=${slug}${ev ? `&ev=${ev}` : ''}&format=meta`, { cf: { cacheTtl: 300, cacheEverything: true } });
    if (r.ok) m = await r.json();
  } catch (e) { /* keep the page's own tags */ }
  if (!m || !m.found) return res;
  const t = esc(m.title), d = esc(m.desc), i = esc(m.image), u = esc(m.url);
  const tags = `<meta name="description" content="${d}"><link rel="canonical" href="${u}">`
    + `<meta property="og:type" content="website"><meta property="og:site_name" content="Encirco"><meta property="og:url" content="${u}">`
    + `<meta property="og:title" content="${t}"><meta property="og:description" content="${d}">`
    + `<meta property="og:image" content="${i}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${t}">`
    + `<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${t}"><meta name="twitter:description" content="${d}"><meta name="twitter:image" content="${i}">`;
  return new HTMLRewriter()
    .on('title', { element(e) { e.setInnerContent(`${m.title} | Encirco`); } })
    .on('meta[property^="og:"], meta[name^="twitter:"], meta[name="description"], link[rel="canonical"]', { element(e) { e.remove(); } })
    .on('head', { element(e) { e.append(tags, { html: true }); } })
    .transform(res);
}

export default {
  async fetch(request) {
    const url = new URL(request.url);
    // encir.co/b/<slug>/<event>/ : same page, served by Vercel; add its tags.
    if (url.hostname === 'encir.co') {
      const p = url.pathname.split('/').filter(Boolean);
      const res = await fetch(request);
      if (p[0] === 'b' && SLUG.test(p[1] || '') && p[1] !== 'booking') return withMeta(res, p[1], SLUG.test(p[2] || '') ? p[2] : '');
      return res;
    }
    const m = url.hostname.match(/^([a-z0-9-]+)\.encir\.co$/);
    if (!m || SKIP.has(m[1])) return fetch(request);
    if (ASSET.test(url.pathname)) return fetch(new Request('https://encir.co' + url.pathname + url.search, request), { redirect: 'manual' });
    const res = await fetch(new Request('https://encir.co/b/', request), { redirect: 'manual' });
    const ev = url.pathname.split('/').filter(Boolean)[0] || '';
    return withMeta(new Response(res.body, res), m[1], SLUG.test(ev) && ev !== 'booking' ? ev : '');
  },
};
