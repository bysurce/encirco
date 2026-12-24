// Cloudflare Worker "encirco-booking-pages", routed on *.encir.co/*.
// Vercel can't hold a certificate for every <slug>.encir.co while Cloudflare runs encir.co's DNS,
// so this serves <slug>.encir.co from encir.co: pages get the /b/ shell (book-public.js reads the
// slug from the hostname), everything else is passed through to the same path on encir.co.
const SKIP = new Set(['www', 'api', 'start', 'app', 'mail', 'send']);
const ASSET = /^\/(js|css|assets|fonts|b)\/|^\/(favicon|icon-|apple-touch|site\.webmanifest|robots\.txt)/;
export default {
  async fetch(request) {
    const url = new URL(request.url);
    const m = url.hostname.match(/^([a-z0-9-]+)\.encir\.co$/);
    if (!m || SKIP.has(m[1])) return fetch(request);
    const path = ASSET.test(url.pathname) ? url.pathname + url.search : '/b/';
    const res = await fetch(new Request('https://encir.co' + path, request), { redirect: 'manual' });
    return new Response(res.body, res);
  },
};
