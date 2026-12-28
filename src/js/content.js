// Content layer shared by the build (Node) and the browser.
// Fetches published rows from Supabase and turns them into the page sections.

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const naira = (n) => '₦' + Number(n).toLocaleString('en-NG');
const ico = (name, size) => `<i class="i${size ? ' i-' + size : ''}" style="--i:url(/assets/icons/${name}.svg?v=3)" aria-hidden="true"></i>`;
const CHECK = '<img class="icon" src="/assets/icons/check.svg" alt="">';
const CATS = { startups: 'Startups', trademarks: 'Trademarks', guides: 'Guides', compliance: 'Compliance', tax: 'Tax', banking: 'Banking', product: 'Product', changelog: 'Changelog' };
const CAT_ICON = { startups: 'rocket', trademarks: 'shield', guides: 'book', compliance: 'shield', tax: 'invoice', banking: 'wallet', product: 'terminal', changelog: 'list' };
const catLabel = (c, extra = '') => `<span class="w-cat">${ico(CAT_ICON[c] || 'file', 15)}${esc(CATS[c] || c)}${extra}</span>`;
const fmtDate = (d) => (d ? new Date(String(d).length > 10 ? d : d + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '');
const initials = (name) => String(name || '').split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();

const QUERIES = {
  settings: 'enc_site_settings?select=key,value',
  services: 'enc_services?select=*&order=sort',
  plans: 'enc_plans?select=*&order=sort',
  filings: 'enc_filing_prices?select=*&order=sort',
  faqs: 'enc_faqs?select=*&order=sort',
  reviews: 'enc_reviews?select=*&order=sort',
  logos: 'enc_logos?select=*&order=sort',
  posts: 'enc_posts?select=slug,title,excerpt,category,author_name,author_role,cover_url,cover_alt,cover_color,read_minutes,featured,published_at&order=published_at.desc',
  tools: 'enc_mcp_tools?select=*&order=sort',
  footer: 'enc_footer_links?select=*&published=eq.true&order=sort',
};

// New-style publishable keys (sb_publishable_…) go in the apikey header only; legacy anon JWTs also as Bearer.
export const restHeaders = (key) => (key.startsWith('sb_') ? { apikey: key } : { apikey: key, Authorization: `Bearer ${key}` });

export async function fetchContent(url, key, only = Object.keys(QUERIES)) {
  const headers = restHeaders(key);
  const entries = await Promise.all(only.map(async (name) => {
    const res = await fetch(`${url}/rest/v1/${QUERIES[name]}`, { headers });
    if (!res.ok) throw new Error(`Supabase ${name}: ${res.status} ${await res.text()}`);
    return [name, await res.json()];
  }));
  const data = Object.fromEntries(entries);
  if (data.settings) data.settings = Object.fromEntries(data.settings.map((r) => [r.key, r.value]));
  return data;
}

export async function fetchPost(url, key, slug) {
  const res = await fetch(`${url}/rest/v1/enc_posts?select=*&slug=eq.${encodeURIComponent(slug)}`, { headers: restHeaders(key) });
  if (!res.ok) throw new Error(`Supabase post: ${res.status}`);
  return (await res.json())[0] || null;
}

// ---------- Section renderers (each returns the inner HTML of a [data-live] slot) ----------
export const render = {
  // Announcement bar (Figma Website / Announcement bar: Navy, Blue or Light), edited in Ops > Website & CMS.
  ann: (d) => {
    const S = d.settings || {};
    if (!['true', 'on'].includes(String(S.announcement_on)) || !S.announcement_text) return '';
    const style = ['navy', 'blue', 'light'].includes(S.announcement_style) ? S.announcement_style : 'navy';
    const key = Array.from(`${S.announcement_text}|${S.announcement_link}`).reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7).toString(36);
    const short = S.announcement_text_short || S.announcement_text;
    const link = S.announcement_link ? `<a href="${esc(S.announcement_link)}">${esc(S.announcement_link_label || 'Learn more')}${ico('arrow-right', 13)}</a>` : '';
    return `<div class="w-ann ${style}" data-ann="${key}" role="region" aria-label="Announcement"><p>${S.announcement_tag ? `<span class="tag">${esc(S.announcement_tag)}</span>` : ''}<span class="lg">${esc(S.announcement_text)}</span><span class="sm">${esc(short)}</span>${link}</p><button type="button" class="x" aria-label="Dismiss announcement"><svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M12 4 4 12M4 4l8 8"/></svg></button></div>`;
  },

  // Footer link columns with optional Kit / Tag (Blue, Green, Purple, Orange, Grey), edited in Ops > Website & CMS.
  footer: (d) => [['product', 'Product'], ['compliance', 'Compliance'], ['resources', 'Resources'], ['company', 'Company']].map(([k, t]) => {
    const rows = (d.footer || []).filter((r) => r.col === k);
    return `<div class="w-foot-col"><p>${t}</p>${rows.map((r) => `<a href="${esc(r.href)}">${esc(r.label)}${r.tag ? `<span class="w-ktag ${esc(r.tag_tone || 'blue')}">${esc(r.tag)}</span>` : ''}</a>`).join('')}</div>`;
  }).join(''),

  heroTrust: (d) => esc(d.settings?.hero_trust),
  ctaTrust: (d) => esc(d.settings?.cta_trust),
  rating: () => '',
  reviews: () => '',
  services: () => '',

  // Homepage logo strip: an endless marquee. The set repeats until it's wider than the screen, then is copied once so the loop is seamless.
  logosRow: (d) => {
    const logos = (d.logos || []).filter((l) => l.published !== false);
    if (!logos.length) return '';
    const item = (l, hide) => (l.image_url ? `<img src="${esc(l.image_url)}" alt="${hide ? '' : esc(l.name)}" height="28"${hide ? ' class="rep"' : ''}>` : `<span${hide ? ' class="rep" aria-hidden="true"' : ''}>${esc(l.name)}</span>`);
    const reps = Math.max(1, Math.ceil(10 / logos.length));
    const set = (hide) => `<div class="w-mq-set"${hide ? ' aria-hidden="true"' : ''}>${Array.from({ length: reps }, (_, r) => logos.map((l) => item(l, hide || r > 0)).join('')).join('')}</div>`;
    return `<div class="w-mq-track">${set(false)}${set(true)}</div>`;
  },

  logos: (d) => {
    const logos = d.logos || [];
    if (!logos.length) return '';
    // Marquee: the set is repeated until it is wide enough, then copied once so the loop is seamless.
    const item = (l, hide) => (l.image_url ? `<img src="${esc(l.image_url)}" alt="${hide ? '' : esc(l.name)}" height="26"${hide ? ' class="rep"' : ''}>` : `<span${hide ? ' class="rep" aria-hidden="true"' : ''}>${esc(l.name)}</span>`);
    const reps = Math.max(1, Math.ceil(8 / logos.length));
    const set = (hide) => `<div class="w-mq-set"${hide ? ' aria-hidden="true"' : ''}>${Array.from({ length: reps }, (_, r) => logos.map((l) => item(l, hide || r > 0)).join('')).join('')}</div>`;
    return `<section class="w-sec w-logos" aria-label="Customers"><p>You’re in good company</p><div class="w-logos-row w-mq"><div class="w-mq-track">${set(false)}${set(true)}</div></div></section>`;
  },

  plans: (d) => (d.plans || []).filter((p) => p.slug !== 'enterprise').map((p) => {
    const priced = p.price_monthly_ngn != null;
    const price = priced
      ? (() => { const y = p.price_yearly_ngn ?? p.price_monthly_ngn * 12, ym = Math.round(y / 12); return `<b data-monthly="${naira(p.price_monthly_ngn)}" data-yearly="${naira(ym)}">${naira(p.price_monthly_ngn)}</b><span data-monthly="/month" data-yearly="/month">/month</span><small class="w-plan-alt" data-monthly="or ${naira(ym)} a month, billed yearly" data-yearly="${naira(y)} billed yearly">or ${naira(ym)} a month, billed yearly</small>`; })()
      : `<b>${esc(p.price_label || 'Free')}</b>`;
    return `<div class="w-plan${p.featured ? ' featured' : ''}"><div class="w-plan-h"><h2>${esc(p.name)}</h2>${p.badge ? `<span class="w-pill">${esc(p.badge)}</span>` : ''}</div><div class="w-plan-p">${price}</div><p>${esc(p.description)}</p><a class="w-btn ${p.featured ? 'w-btn-acc' : 'w-btn-white'} w-btn-block" href="${esc(p.cta_href)}">${esc(p.cta_label)}</a><ul>${(p.features || []).map((f) => `<li>${ico('check')}${esc(f)}</li>`).join('')}</ul></div>`;
  }).join(''),

  enterprise: (d) => {
    const p = (d.plans || []).find((x) => x.slug === 'enterprise');
    if (!p) return '';
    return `<div class="w-ent"><div class="t"><h3>${esc(p.name)}</h3><p>${esc(p.description)}</p></div><a class="w-btn w-btn-dark" href="${esc(p.cta_href)}">${esc(p.cta_label)} ${ico('chevron-right')}</a></div>`;
  },

  filings: (d) => (d.filings || []).map((f) => `<tr id="${esc(f.slug)}"><th scope="row">${esc(f.service)}</th><td class="total" data-l="Price, all in">${Number(f.total_ngn) === 0 ? 'Free' : naira(f.total_ngn)}</td><td data-l="Typical time">${esc(f.typical_time)}</td></tr>`).join(''),

  contactEmail: (d) => (d.settings?.contact_email ? `<a class="link-accent" href="mailto:${esc(d.settings.contact_email)}">${esc(d.settings.contact_email)}</a>` : ''),

  // Plan picker on the old sign-up form (kept for compatibility)
  planPick: (d) => (d.plans || []).filter((p) => p.price_yearly_ngn != null || /free/i.test(p.price_label || '')).map((p, i) => `<label class="choice"><input type="radio" name="plan" value="${esc(p.slug)}"${i === 0 ? ' checked' : ''}><span>${esc(p.name)}<small>${p.price_yearly_ngn != null ? `${naira(p.price_yearly_ngn)}/mo` : esc(p.price_label)}</small></span></label>`).join(''),

  faqHome: (d) => faqList(d, 'home'),
  faqPricing: (d) => faqList(d, 'pricing'),

  tools: (d) => (d.tools || []).map((t) => `<tr><td><code>${esc(t.name)}</code></td><td>${esc(t.description)}</td><td>${esc(t.approval)}</td></tr>`).join(''),

  blogFeatured: (d) => {
    const p = featuredPost(d.posts);
    if (!p) return '<p class="w-empty">No articles yet. Subscribe below and we’ll send you the first one.</p>';
    return `<a class="w-bfeat" href="/blog/${esc(p.slug)}/" data-cat="${esc(p.category)}"><div class="img">${cover(p, p.cover_alt || '')}</div><div class="t">${catLabel(p.category, ' · Featured')}<h2>${esc(p.title)}</h2><p class="w-sub">${esc(p.excerpt)}</p><p class="w-small c3" style="margin:0">${byline(p)}</p><span class="w-link">Read article ${ico('arrow-right', 14)}</span></div></a>`;
  },
  blogGrid: (d) => {
    const posts = d.posts || [];
    const feat = featuredPost(posts);
    return posts.filter((p) => p !== feat).map((p) => postCard(p)).join('');
  },

  // Resources: Guides (step by step) and the Compliance library (rules, deadlines, tax and trademarks)
  guidesGrid: (d) => libGrid(d, ['guides', 'banking'], 'No guides yet.'),
  libraryGrid: (d) => libGrid(d, ['compliance', 'tax', 'trademarks'], 'Nothing in the library yet.'),

  // Latest article in the Resources menu
  menuPost: (d) => {
    const p = (d.posts || [])[0];
    if (!p) return '';
    return `<a class="w-feat" href="/blog/${esc(p.slug)}/">${p.cover_url ? `<img src="${esc(p.cover_url)}" alt="" loading="lazy" width="256" height="140">` : ''}<p class="w-over">Latest article</p><b>${esc(p.title)}</b><span>${esc(p.excerpt)}</span><span class="w-link">Read the article ${ico('arrow-right', 13)}</span></a>`;
  },
};

export function relatedPosts(posts, slug) {
  const list = (posts || []).filter((p) => p.slug !== slug).slice(0, 3);
  if (!list.length) return '';
  return `<section class="w-sec" aria-labelledby="kr"><div class="w-relhead"><h2 class="w-pill" id="kr" style="margin:0">Keep reading</h2></div><div class="w-bgrid">${list.map((p) => postCard(p, true)).join('')}</div></section>`;
}

// Full article. body_html is written by editors in Supabase (anon can't write posts), so it is trusted.
export function renderPost(p) {
  const meta = [p.author_name, p.author_role, fmtDate(p.published_at), `${p.read_minutes} min read`].filter(Boolean).map(esc).join(' · ');
  return `<article data-postslug="${esc(p.slug)}"><header class="w-sec w-ahead"><nav class="w-crumb" aria-label="Breadcrumb"><a href="/blog/">Blog</a>${ico('chevron-right', 12)}<a class="w-pill" href="/blog/${esc(p.category)}/">${esc(CATS[p.category] || p.category)}</a></nav><h1 class="w-h1-52">${esc(p.title)}</h1><p class="w-lead">${esc(p.excerpt)}</p><div class="w-by"><span class="av">${esc(initials(p.author_name))}</span><span>${meta}</span></div></header>${p.cover_url ? `<div class="w-sec w-acover" style="border-bottom:0"><img src="${esc(p.cover_url)}" alt="${esc(p.cover_alt || '')}" width="1214" height="520">${p.cover_credit ? `<p class="w-credit">Photo by ${esc(p.cover_credit.replace(/^pexels:/, ''))} on ${/^pexels:/.test(p.cover_credit) ? '<a href="https://www.pexels.com/" target="_blank" rel="noopener nofollow">Pexels</a>' : '<a href="https://www.freepik.com/" target="_blank" rel="noopener nofollow">Freepik</a>'}</p>` : ''}</div>` : ''}<div class="w-sec w-abody"><div class="w-prose">${p.body_html || ''}</div></div></article>`;
}

function byline(p) {
  return [p.author_name, fmtDate(p.published_at), `${p.read_minutes} min read`].filter(Boolean).map(esc).join(' · ');
}

function featuredPost(posts) {
  posts = posts || [];
  return posts.find((x) => x.featured) || posts[0];
}

function libGrid(d, cats, none) {
  const list = (d.posts || []).filter((p) => cats.includes(p.category));
  return list.length ? list.map((p) => postCard(p)).join('') : `<p class="w-empty">${esc(none)}</p>`;
}

function postCard(p, compact) {
  const img = p.cover_url ? `<div class="img"><img src="${esc(p.cover_url)}" alt="" loading="lazy"></div>` : `<div class="img fill-${esc(p.cover_color || 'blue')}"></div>`;
  return `<a class="w-card" href="/blog/${esc(p.slug)}/" data-cat="${esc(p.category)}">${catLabel(p.category)}<h3>${esc(p.title)}</h3>${compact ? '' : `<p class="by">${esc(p.author_name)} · ${p.read_minutes} min read ${ico('arrow-right', 13)}</p>`}${img}</a>`;
}

function cover(p, alt) {
  return p.cover_url ? `<img src="${esc(p.cover_url)}" alt="${esc(alt)}">` : '';
}

function faqList(d, page) {
  return (d.faqs || []).filter((f) => f.page === page).map((f, i) => `<details${i === 0 ? ' open' : ''}><summary>${esc(f.question)}</summary><p>${esc(f.answer)}</p></details>`).join('');
}

export { postCard };
export const helpers = { esc, naira, fmtDate, initials, CATS, ico };
