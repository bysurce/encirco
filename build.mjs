// Static build: pulls published content from Supabase, renders it into the pages,
// generates one page per blog post, and inlines the shared partials.
//
// Content source, in order:
//   1. SUPABASE_URL + SUPABASE_ANON_KEY env vars (Vercel build)
//   2. supabase.config.json (url + anonKey, both public) if filled in
//   3. content/snapshot.json (offline fallback, refreshed by every online build run locally)
import { readFileSync, writeFileSync, mkdirSync, cpSync, rmSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { createHash } from 'node:crypto';
import { fetchContent, fetchPost, render, renderPost, relatedPosts, helpers } from './src/js/content.js';

// Public address used for canonical links, the sitemap and social previews.
// Set SITE_URL in Vercel (e.g. https://encir.co) once that domain points at this project.
const SRC = 'src', OUT = 'dist', SITE = (process.env.SITE_URL || 'https://encircov2.vercel.app').replace(/\/$/, '');
const SNAPSHOT = 'content/snapshot.json';

const fileCfg = existsSync('supabase.config.json') ? JSON.parse(readFileSync('supabase.config.json', 'utf8')) : {};
const cfg = {
  url: (process.env.SUPABASE_URL || fileCfg.url || '').replace(/\/$/, ''),
  key: process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_PUBLISHABLE_KEY || fileCfg.anonKey || '',
};

async function loadContent() {
  if (cfg.url && cfg.key) {
    let data;
    try {
      data = await fetchContent(cfg.url, cfg.key);
    } catch (e) {
      // On Vercel a failed fetch fails the build, so stale content is never deployed.
      if (process.env.VERCEL || !existsSync(SNAPSHOT)) throw e;
      console.warn(`content: Supabase unreachable (${e.message}), using ${SNAPSHOT}`);
      return JSON.parse(readFileSync(SNAPSHOT, 'utf8'));
    }
    data.fullPosts = await Promise.all(data.posts.map((p) => fetchPost(cfg.url, cfg.key, p.slug)));
    if (!process.env.VERCEL) {
      mkdirSync('content', { recursive: true });
      writeFileSync(SNAPSHOT, JSON.stringify(data, null, 1));
    }
    console.log(`content: Supabase (${cfg.url})`);
    return data;
  }
  if (existsSync(SNAPSHOT)) {
    console.log('content: snapshot (set SUPABASE_URL and SUPABASE_ANON_KEY for live data)');
    return JSON.parse(readFileSync(SNAPSHOT, 'utf8'));
  }
  throw new Error('No content source: set SUPABASE_URL and SUPABASE_ANON_KEY, or add content/snapshot.json');
}

const data = await loadContent();

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
for (const d of ['css', 'fonts', 'assets', 'js']) cpSync(join(SRC, d), join(OUT, d), { recursive: true });
// Files served from the site root: favicon.ico, touch and app icons.
if (existsSync(join(SRC, 'root'))) cpSync(join(SRC, 'root'), OUT, { recursive: true });
writeFileSync(join(OUT, 'site.webmanifest'), JSON.stringify({
  name: 'Encirco', short_name: 'Encirco', description: 'Start, run and grow a compliant business in Nigeria.',
  start_url: '/', display: 'standalone', background_color: '#fcfcfc', theme_color: '#111111',
  icons: [
    { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
    { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
  ],
}, null, 1));
writeFileSync(join(OUT, 'js/config.js'), `export default ${JSON.stringify({ url: cfg.url, key: cfg.key })};\n`);

// Large files are uploaded in parts (name.js.part1, name.js.part2, …, also .css); join them back here.
for (const d of ['css', 'js']) {
  const parts = readdirSync(join(OUT, d)).filter((f) => /\.part\d+$/.test(f));
  const groups = {};
  for (const f of parts) (groups[f.replace(/\.part\d+$/, '')] ||= []).push(f);
  for (const [name, fs] of Object.entries(groups)) {
    fs.sort((a, b) => Number(a.match(/\d+$/)[0]) - Number(b.match(/\d+$/)[0]));
    writeFileSync(join(OUT, d, name), fs.map((f) => readFileSync(join(OUT, d, f), 'utf8')).join(''));
    for (const f of fs) rmSync(join(OUT, d, f));
  }
}

// Appearance switch: every "@media (prefers-color-scheme:dark){...}" block in the app stylesheets becomes
//   the same block, but skipped when <html data-theme="light"> (System or Dark on a dark device), plus
//   a copy that always applies when <html data-theme="dark">.
const splitSel = (sel) => { const out = []; let d = 0, cur = ''; for (const c of sel) { if (c === '(' || c === '[') d++; if (c === ')' || c === ']') d--; if (c === ',' && !d) { out.push(cur); cur = ''; } else cur += c; } out.push(cur); return out.map((x) => x.trim()).filter(Boolean); };
const prefixRules = (css, pre) => { let out = '', i = 0; while (i < css.length) { const o = css.indexOf('{', i); if (o < 0) break; let d = 1, j = o + 1; while (j < css.length && d) { if (css[j] === '{') d++; else if (css[j] === '}') d--; j++; } const sel = css.slice(i, o).trim(); const body = css.slice(o, j); out += sel.startsWith('@') ? `${sel}${body}` : `${splitSel(sel).map((x) => `${pre} ${x}`).join(',')}${body}`; i = j; } return out; };
function themeable(css) {
  const re = /@media\s*\(prefers-color-scheme:\s*dark\)\s*\{/g; let out = '', last = 0, m;
  while ((m = re.exec(css))) {
    let d = 1, j = re.lastIndex; while (j < css.length && d) { if (css[j] === '{') d++; else if (css[j] === '}') d--; j++; }
    const inner = css.slice(re.lastIndex, j - 1);
    out += css.slice(last, m.index) + `@media (prefers-color-scheme:dark){${prefixRules(inner, ':root:not([data-theme=light])')}}` + prefixRules(inner, ':root[data-theme=dark]');
    last = re.lastIndex = j;
  }
  return out + css.slice(last);
}
for (const f of ['appm.css', 'desk.css', 'partners.css']) { const file = join(OUT, 'css', f); if (existsSync(file)) writeFileSync(file, themeable(readFileSync(file, 'utf8'))); }

// Cache busting: Cloudflare tells browsers to keep CSS/JS for hours, so every link to them carries a
// version that changes whenever any stylesheet or script changes (?v=…), including imports between modules.
const V = (() => {
  const h = createHash('sha1');
  for (const d of ['css', 'js']) for (const f of readdirSync(join(OUT, d)).sort()) h.update(f).update(readFileSync(join(OUT, d, f)));
  return h.digest('hex').slice(0, 10);
})();
const versioned = (html) => html.replace(/(src|href)="(\/(?:js|css)\/[\w.-]+\.(?:js|css))"/g, `$1="$2?v=${V}"`);
for (const f of readdirSync(join(OUT, 'js')).filter((f) => f.endsWith('.js'))) {
  const file = join(OUT, 'js', f);
  writeFileSync(file, readFileSync(file, 'utf8').replace(/((?:from|import)\s*\(?\s*['"])(\.\/[\w.-]+\.js)(['"])/g, `$1$2?v=${V}$3`));
}

const partial = (n) => readFileSync(join(SRC, 'partials', n + '.html'), 'utf8');
const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
const attr = (s) => String(s).replace(/"/g, '&quot;');

const OG_DEFAULT = '/assets/og/share.jpg?v=3';
// Every title reads "Encirco | Page". Pages declare "Page — Encirco" (or "Page — Encirco Docs"); this puts the brand first.
const brandTitle = (t) => (/^Encirco /.test(t) && !t.includes(' | ') ? t.replace(/^Encirco (.+)$/, 'Encirco | $1') : t.replace(/^(.+?)\s+—\s+(Encirco.*)$/, '$2 | $1'));
const abs = (u) => (u.startsWith('http') ? u : SITE + u);
const ld = (o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>\n`;
const head = ({ title: rawTitle, desc, body, path, live, image, noindex, jsonld = [], article }) => { const title = brandTitle(rawTitle); return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta name="description" content="${attr(desc)}">
<link rel="canonical" href="${SITE}${path}">
${noindex ? '<meta name="robots" content="noindex, nofollow">\n' : ''}<meta property="og:site_name" content="Encirco">
<meta name="application-name" content="Encirco">
<meta name="apple-mobile-web-app-title" content="Encirco">
<meta property="og:locale" content="en_NG">
<meta property="og:title" content="${attr(title)}">
<meta property="og:description" content="${attr(desc)}">
<meta property="og:type" content="${article ? 'article' : 'website'}">
<meta property="og:url" content="${SITE}${path}">
<meta property="og:image" content="${abs(image || OG_DEFAULT)}">
${image ? '' : '<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n'}${article ? '' : `<meta property="og:image:alt" content="${attr(title)}">\n`}${article ? [`<meta property="article:published_time" content="${article.published}">`, article.modified ? `<meta property="article:modified_time" content="${article.modified}">` : '', article.section ? `<meta property="article:section" content="${attr(article.section)}">` : '', article.author ? `<meta name="author" content="${attr(article.author)}">` : '', ...(article.tags || []).map((t) => `<meta property="article:tag" content="${attr(t)}">`), article.keywords ? `<meta name="keywords" content="${attr(article.keywords)}">` : ''].filter(Boolean).join('\n') + '\n' : ''}${image && article ? `<meta property="og:image:alt" content="${attr(article.imageAlt || title)}">\n` : ''}<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${attr(title)}">
<meta name="twitter:description" content="${attr(desc)}">
<meta name="twitter:image" content="${abs(image || OG_DEFAULT)}">
<meta name="theme-color" content="#fcfcfc">
<link rel="icon" href="/favicon.ico?v=2" sizes="48x48">
<link rel="icon" href="/assets/icons/favicon.svg?v=2" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png?v=2">
<link rel="manifest" href="/site.webmanifest">
<link rel="preload" href="/fonts/Calamantus-Regular.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/fonts/Calamantus-Medium.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">
${body === 'app' ? '<script>/* Admin console: light unless you switch it to dark */try{var t=localStorage.getItem("enc-ops-theme");document.documentElement.setAttribute("data-theme",t==="dark"?"dark":"light")}catch(e){document.documentElement.setAttribute("data-theme","light")}</script>\n' : body === 'pp' ? '<script>/* Partner portal: always light */document.documentElement.setAttribute("data-theme","light")</script>\n' : body === 'ob-page' ? '<script>try{var t=localStorage.getItem("enc-theme");if(t==="light"||t==="dark")document.documentElement.setAttribute("data-theme",t)}catch(e){}</script>\n' : ''}${/^v1\b/.test(body || '') ? '<link rel="stylesheet" href="/css/kit.css">\n' : `<link rel="stylesheet" href="/css/styles.css">
${body === 'w' ? '<script>/* Page-load animation: hide the hero until site.js plays it in (never longer than 2.5s) */try{if(!matchMedia("(prefers-reduced-motion: reduce)").matches){var h=document.documentElement;h.classList.add("anim","pre");setTimeout(function(){h.classList.remove("pre")},2500)}}catch(e){}</script>\n' : ''}<link rel="stylesheet" href="/css/app.css">
<link rel="stylesheet" href="/css/web.css">
<link rel="stylesheet" href="/css/motion.css">
${body === 'ob-page' || body === 'app' ? '<link rel="stylesheet" href="/css/appm.css">\n' + (body === 'app' ? '<link rel="stylesheet" href="/css/desk.css">\n' : '') : ''}${body === 'pp' ? '<link rel="stylesheet" href="/css/partners.css">\n' : ''}${body === 'ob-page' || body === 'app' || body === 'pp' ? '<link rel="stylesheet" href="/css/motion-app.css">\n' : ''}`}${jsonld.map(ld).join('')}${live ? '<script type="module" src="/js/live.js"></script>\n' : ''}</head>
<body${body ? ` class="${body}"` : ''}>
`; };

const pages = [];
function emit(path, html, meta) {
  html = html.replace(/<!--@(\w+)-->/g, (_, n) => partial(n));
  html = html.replace(/href="\/blog\/#([a-z]+)"/g, 'href="/blog/$1/"'); // blog categories have their own pages
  html = html.replace(/<!--@live:(\w+)-->/g, (_, n) => render[n](data));
  html = html.replace(/\[\[i:([\w-]+)(?::(\d+))?\]\]/g, (_, n, sz) => helpers.ico(n, sz));
  html = html.replaceAll('[[year]]', String(new Date().getFullYear()));
  // Blog filters: hide categories with no published articles.
  if (html.includes('data-filter')) { const used = new Set((data.posts || []).map((p) => p.category)); html = html.replace(/\s*<button class="w-chip" type="button" aria-pressed="false" data-cat="([a-z]+)">[^<]*<\/button>/g, (m, c) => (used.has(c) ? m : '')); }
  const out = join(OUT, path, 'index.html');
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, versioned(head({ ...meta, path, live: /data-(live|post)\b/.test(html) }) + html + '</body>\n</html>\n'));
  if (!meta.noindex) pages.push({ path, lastmod: meta.lastmod, image: meta.image });
}

// Structured data (schema.org) for search engines and AI answers
const ORG = {
  '@type': 'Organization', '@id': SITE + '/#org', name: 'Encirco', alternateName: ['Encirco Africa', 'Encirco Nigeria', 'Encirco app'], url: SITE + '/',
  description: 'Encirco helps people start and run a business in Nigeria: CAC company and business name registration, SCUML, trademarks, business bank accounts and business email, from one account.',
  parentOrganization: { '@type': 'Organization', name: 'Surce Inc.', legalName: 'Surce Inc.' },
  knowsAbout: ['CAC registration', 'Company registration in Nigeria', 'Business name registration', 'SCUML', 'Trademark registration in Nigeria', 'Annual returns'],
  logo: SITE + '/icon-512.png', email: 'hello@encir.co', areaServed: 'NG',
  sameAs: ['https://x.com/encircos', 'https://www.linkedin.com/company/encircos', 'https://www.instagram.com/encircos', 'https://www.youtube.com/@encircos', 'https://www.tiktok.com/@encircos'],
  address: { '@type': 'PostalAddress', streetAddress: '8 The Green, Suite R', addressLocality: 'Dover', addressRegion: 'DE', postalCode: '19901', addressCountry: 'US' },
};
const faqLd = (page) => {
  const qs = (data.faqs || []).filter((f) => f.page === page);
  return qs.length ? [{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: qs.map((f) => ({ '@type': 'Question', name: f.question, acceptedAnswer: { '@type': 'Answer', text: f.answer } })) }] : [];
};
// FAQ structured data from a page's own questions (the .w-faq-r details), so Google can show them in results.
const strip = (h) => h.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const htmlFaqLd = (html) => {
  const box = html.match(/<div class="w-faq-r">([\s\S]*?)<\/div>\s*<\/section>/); if (!box) return [];
  const qs = [...box[1].matchAll(/<details[^>]*><summary>([\s\S]*?)<\/summary>\s*<p>([\s\S]*?)<\/p><\/details>/g)].map((m) => ({ q: strip(m[1]), a: strip(m[2]) })).filter((x) => x.q && x.a);
  return qs.length ? [{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: qs.map((x) => ({ '@type': 'Question', name: x.q, acceptedAnswer: { '@type': 'Answer', text: x.a } })) }] : [];
};
const GUIDE = '/start-a-business-in-nigeria/';
const guideLd = () => [{ '@context': 'https://schema.org', '@type': 'Article', headline: 'How to start a business in Nigeria', description: 'Every step to register and run a business in Nigeria in 2026: business name or company, CAC registration, tax ID, SCUML, bank account and costs.', mainEntityOfPage: SITE + GUIDE, datePublished: '2026-12-26', dateModified: '2026-12-26', inLanguage: 'en-NG', author: { '@id': SITE + '/#org' }, publisher: ORG, image: SITE + OG_DEFAULT.split('?')[0], about: ['Company registration in Nigeria', 'Business name registration', 'CAC registration'] },
  { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Home', item: SITE + '/' }, { '@type': 'ListItem', position: 2, name: 'Guides', item: SITE + '/guides/' }, { '@type': 'ListItem', position: 3, name: 'Start a business in Nigeria', item: SITE + GUIDE }] }];
function pageLd(url, html = '') {
  if (url === GUIDE) return [...guideLd(), ...htmlFaqLd(html)];
  // Site name in Google results: a standalone WebSite block on the home page (Google's site-name guidance).
  if (url === '/') return [{ '@context': 'https://schema.org', '@type': 'WebSite', '@id': SITE + '/#site', name: 'Encirco', alternateName: ['Encirco Africa', 'Encirco Nigeria', 'Encirco app'], url: SITE + '/', publisher: { '@id': SITE + '/#org' }, inLanguage: 'en-NG' }, { '@context': 'https://schema.org', '@graph': [ORG] }, ...faqLd('home')];
  if (url === '/pricing/') return faqLd('pricing');
  return htmlFaqLd(html);
}

// 1. Pages
const day = (d) => (d ? String(d).slice(0, 10) : undefined);
const newest = (posts) => day((posts || []).map((p) => p.updated_at || p.published_at).filter(Boolean).sort().pop());
let blogSrc;
for (const file of walk(join(SRC, 'pages'))) {
  const html = readFileSync(file, 'utf8');
  const m = html.match(/<!--@head title="([^"]*)" desc="([^"]*)"(?: body="([^"]*)")?(?: image="([^"]*)")?(?: noindex)?\s*-->\n?/);
  if (!m) throw new Error(`${file}: missing <!--@head--> marker`);
  const path = '/' + relative(join(SRC, 'pages'), dirname(file)).replace(/\\/g, '/');
  const url = path === '/' ? '/' : path + '/';
  emit(url, html.replace(m[0], ''), { title: m[1], desc: m[2], body: m[3], image: m[4] || undefined, noindex: m[0].includes('noindex'), jsonld: pageLd(url, html), lastmod: url === '/blog/' ? newest(data.posts) : undefined });
  if (url === '/blog/') blogSrc = { html: html.replace(m[0], ''), body: m[3] };
}

// The 404 page is served by Vercel for any unknown address.
if (existsSync(join(OUT, '404', 'index.html'))) cpSync(join(OUT, '404', 'index.html'), join(OUT, '404.html'));

// FAQ structured data from a post's own questions (a .w-pfaq block of details in its body).
function postFaq(html = '') {
  const box = html.match(/<div class="w-pfaq">([\s\S]*?)<\/div>/); if (!box) return [];
  const qs = [...box[1].matchAll(/<details[^>]*><summary>([\s\S]*?)<\/summary>\s*<p>([\s\S]*?)<\/p><\/details>/g)].map((m) => ({ q: strip(m[1]), a: strip(m[2]) })).filter((x) => x.q && x.a);
  return qs.length ? [{ '@type': 'FAQPage', mainEntity: qs.map((x) => ({ '@type': 'Question', name: x.q, acceptedAnswer: { '@type': 'Answer', text: x.a } })) }] : [];
}
// 2. One page per published post
const tpl = readFileSync(join(SRC, 'templates/post.html'), 'utf8');
for (const p of data.fullPosts.filter(Boolean)) {
  const html = tpl.replace('<!--@post-->', renderPost(p)).replace('<!--@related-->', relatedPosts(data.posts, p.slug));
  const url = `/blog/${p.slug}/`;
  const sect = helpers.CATS[p.category] || p.category;
  const kw = (p.keywords || '').split(',').map((k) => k.trim()).filter(Boolean);
  const text = (p.body_html || '').replace(/<[^>]+>/g, ' ');
  const mod = (p.updated_at || p.published_at || '').slice(0, 10);
  const img = abs(p.cover_url || OG_DEFAULT);
  emit(url, html, {
    // Search titles lead with the topic; the brand goes last.
    title: `${helpers.esc(p.seo_title || p.title)} | Encirco`, desc: p.seo_description || p.excerpt, image: p.cover_url, body: 'w',
    article: { published: p.published_at, modified: mod, section: sect, author: p.author_name, tags: kw, keywords: kw.join(', '), imageAlt: p.cover_alt || p.title },
    lastmod: mod,
    jsonld: [{ '@context': 'https://schema.org', '@graph': [
      { '@type': 'BlogPosting', '@id': SITE + url + '#article', headline: (p.seo_title || p.title).slice(0, 110), name: p.title, description: p.seo_description || p.excerpt,
        image: { '@type': 'ImageObject', url: img, ...(p.cover_url ? { width: 1600 } : { width: 1200, height: 630 }) },
        datePublished: p.published_at, dateModified: mod, inLanguage: 'en-NG', articleSection: sect, wordCount: text.split(/\s+/).filter(Boolean).length,
        ...(kw.length ? { keywords: kw.join(', ') } : {}),
        author: p.author_name === 'Encirco' ? { '@type': 'Organization', name: 'Encirco', url: SITE + '/' } : { '@type': 'Person', name: p.author_name, ...(p.author_role ? { jobTitle: p.author_role } : {}), worksFor: { '@id': SITE + '/#org' } },
        publisher: { '@type': 'Organization', '@id': SITE + '/#org', name: 'Encirco', url: SITE + '/', logo: { '@type': 'ImageObject', url: SITE + '/icon-512.png', width: 512, height: 512 } },
        mainEntityOfPage: { '@type': 'WebPage', '@id': SITE + url }, isPartOf: { '@type': 'Blog', name: 'Encirco Blog', url: SITE + '/blog/' }, about: { '@type': 'Place', name: 'Nigeria' } },
      { '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Encirco', item: SITE + '/' },
        { '@type': 'ListItem', position: 2, name: 'Blog', item: SITE + '/blog/' },
        { '@type': 'ListItem', position: 3, name: sect, item: SITE + `/blog/${p.category}/` },
        { '@type': 'ListItem', position: 4, name: p.title, item: SITE + url }] },
      ...postFaq(p.body_html),
    ] }],
  });
}
// One page per blog category (/blog/guides/ …). Categories without articles stay out of search results.
const CAT_DESC = {
  guides: 'Step-by-step guides for Nigerian founders: CAC registration, business names, bank accounts and more.',
  compliance: 'Compliance explained for Nigerian businesses: annual returns, SCUML, CAMA 2020 and filing deadlines.',
  tax: 'Tax for Nigerian businesses in plain English: VAT, withholding tax, TIN and filing on time.',
  banking: 'Business banking in Nigeria: opening a corporate account, partner banks and what you need.',
  product: 'What’s new in Encirco: product updates and new features.',
  changelog: 'What shipped in Encirco this month.',
  startups: 'Founder lessons for building a startup in Nigeria and Africa: ideas, co-founders, funding, customers and branding.',
  trademarks: 'Trademarks in Nigeria explained: classes, searches, filing and protecting your brand.',
};
if (blogSrc) for (const [cat, label] of Object.entries(helpers.CATS)) {
  const inCat = (data.posts || []).filter((p) => p.category === cat);
  emit(`/blog/${cat}/`, blogSrc.html, { title: `${label} — Encirco Blog`, desc: CAT_DESC[cat] || `${label} articles from Encirco.`, body: blogSrc.body, noindex: !inCat.length, lastmod: newest(inCat) });
}

// Fallback for posts published after this build: rendered in the browser (see vercel.json rewrite).
emit('/blog/_post/', tpl.replace('<!--@post-->', '<div class="w-sec w-ahead" data-post><p class="w-lead">Loading article…</p></div>').replace('<!--@related-->', '<div data-related></div>'), { title: 'Blog — Encirco', desc: 'Guides and compliance updates for Nigerian businesses.', noindex: true, body: 'w' });

// 3. sitemap + robots
// Sitemap index -> one sitemap for site pages, one for the blog (with article cover images).
const xmlEsc = (v) => String(v).replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[c]));
const urlTag = (p) => `  <url>\n    <loc>${xmlEsc(SITE + p.path)}</loc>${p.lastmod ? `\n    <lastmod>${p.lastmod}</lastmod>` : ''}${p.image ? `\n    <image:image><image:loc>${xmlEsc(abs(p.image))}</image:loc></image:image>` : ''}\n  </url>`;
const urlset = (list) => `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${list.map(urlTag).join('\n')}\n</urlset>\n`;
const byPath = (a, b) => (a.path === '/' ? -1 : b.path === '/' ? 1 : a.path.localeCompare(b.path));
const blogPages = pages.filter((p) => p.path.startsWith('/blog/')).sort(byPath);
const sitePages = pages.filter((p) => !p.path.startsWith('/blog/')).sort(byPath);
const maps = [['sitemap-pages.xml', sitePages], ['sitemap-blog.xml', blogPages]];
for (const [name, list] of maps) writeFileSync(join(OUT, name), urlset(list));
writeFileSync(join(OUT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${maps.map(([name, list]) => { const lm = list.map((p) => p.lastmod).filter(Boolean).sort().pop(); return `  <sitemap>\n    <loc>${SITE}/${name}</loc>${lm ? `\n    <lastmod>${lm}</lastmod>` : ''}\n  </sitemap>`; }).join('\n')}\n</sitemapindex>\n`);
writeFileSync(join(OUT, 'robots.txt'), `User-agent: *\nDisallow: /dashboard/\nDisallow: /partners/\nDisallow: /blog/_post/\nDisallow: /404/\nSitemap: ${SITE}/sitemap.xml\n`);
// Plain-text summary for AI assistants and answer engines (llmstxt.org)
writeFileSync(join(OUT, 'llms.txt'), `# Encirco

> Encirco helps founders start, run and grow a compliant business in Nigeria: CAC company and business-name registration, annual returns, SCUML, trademarks, tax filing, invoicing and a document vault. Government fees are charged at cost and nothing is filed without the customer's approval.

## Pages
- [Home](${SITE}/): what Encirco does
- [Pricing](${SITE}/pricing/): plans and the full price of every filing
- [Docs](${SITE}/docs/): REST API and MCP server for developers
- [Blog](${SITE}/blog/): guides on CAC, tax, SCUML and trademarks
- [Security](${SITE}/security/): how customer data is protected
- [Contact](${SITE}/contact/): hello@encir.co

## Articles
${(data.posts || []).map((p) => `- [${p.title}](${SITE}/blog/${p.slug}/): ${p.excerpt}`).join('\n')}
`);
console.log(`built ${pages.length} pages, ${data.fullPosts.length} posts`);
