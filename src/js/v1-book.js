// V1 · Bookings, built to Figma "V1 · 11 Bookings" (694:499): Upcoming 695:321, Event types 696:489,
// Edit event type 699:3526, Availability 696:700, Booking page 696:930, Background 699:839.
// The owner's page, event types and bookings are their own rows (RLS). People book on the public page
// (/b/<slug>/, book-public.js) through security-definer RPCs. Payment is a bank transfer straight to the owner.
import { esc, ngn, priceTxt, len, lenLong, dayKey, todayKey, tm, dShort, addDays, PLACES, placeName, placeMark, PHOTOS, GRADIENTS, photoUrl, bgCss,
  calHTML, monthOf, shiftMonth, dLong, pageAddr, pageUrl, PAGE_HOST, SUBDOMAINS, hm12, initials } from './book-shared.js';

let C;
export function install(ctx) {
  C = ctx; C.ROUTES.bookings = route;
  // "Set it up" on a booking setup Compass proposed (sb.js bookingCard), wherever Compass answered.
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-bkai-go]'); if (b) aiSetup(b.closest('[data-bkai]'), b); });
}

// Creates what Compass proposed: page hours and rules, then each event type. Returns the booking page link.
const KINDS = ['meet', 'zoom', 'whatsapp', 'phone', 'in_person'];
const HM = /^([01]\d|2[0-3]):[0-5]\d$|^23:59$/;
async function aiSetup(card, btn) {
  if (!card || btn.getAttribute('aria-busy') === 'true') return;
  let spec; try { spec = JSON.parse(decodeURIComponent(card.dataset.bkai)); } catch { return; }
  const st = card.querySelector('.st'); btn.setAttribute('aria-busy', 'true'); st.textContent = 'Setting it up…';
  try {
    const me = C.D.user.id;
    let { data: page } = await C.sb.from('enc_booking_pages').select('*').eq('owner_id', me).maybeSingle();
    if (!page) page = await firstPage();
    const pg = spec.page || {}, patch = {};
    if (Array.isArray(pg.hours)) {
      const hours = [1, 2, 3, 4, 5, 6, 7].map((d) => { const x = pg.hours.find((h) => Number(h.d) === d); const r = (x?.on ? (x.r || []) : []).filter((p) => HM.test(p[0]) && HM.test(p[1]) && p[1] > p[0]).slice(0, 4); return { d, on: !!(x?.on && r.length), r }; });
      if (hours.some((h) => h.on)) patch.hours = hours;
    }
    const num = (v, lo, hi) => { const n = Math.round(Number(v)); return Number.isFinite(n) && n >= lo && n <= hi ? n : undefined; };
    for (const [k, lo, hi] of [['min_notice_min', 0, 20160], ['buffer_min', 0, 240], ['horizon_days', 1, 365], ['daily_limit', 0, 50], ['cancel_hours', 0, 336]]) { const n = num(pg[k], lo, hi); if (n !== undefined) patch[k] = n; }
    if (typeof pg.block_holidays === 'boolean') patch.block_holidays = pg.block_holidays;
    if (typeof pg.confirm_manual === 'boolean') patch.confirm_manual = pg.confirm_manual;
    if (pg.about && !page.about) patch.about = String(pg.about).slice(0, 300);
    if (pg.title && !page.title) patch.title = String(pg.title).slice(0, 80);
    if (pg.phone) patch.phone = String(pg.phone).slice(0, 30);
    if (pg.address) patch.address = String(pg.address).slice(0, 200);
    if (pg.slug && pg.slug !== page.slug) { const sl = slugify(pg.slug); const { data: free } = await C.sb.rpc('enc_booking_slug_free', { p_slug: sl }); if (free) patch.slug = sl; }
    if (Object.keys(patch).length) { const { data, error } = await C.sb.from('enc_booking_pages').update(patch).eq('owner_id', me).select().single(); if (error) throw error; page = data; }
    const { data: have } = await C.sb.from('enc_event_types').select('slug').eq('owner_id', me);
    const taken = new Set((have || []).map((x) => x.slug));
    const rows = (Array.isArray(spec.events) ? spec.events : []).slice(0, 8).map((e, i) => {
      const kind = KINDS.includes(e.location) ? e.location : 'meet';
      let slug = slugify(e.slug || e.title) || `booking-${i + 1}`; const base = slug; let n = 2; while (taken.has(slug)) slug = `${base}-${n++}`; taken.add(slug);
      const loc = { kind, ...(kind === 'in_person' ? { detail: String(e.address || pg.address || page.address || '').slice(0, 200) || undefined } : {}), ...((kind === 'meet' || kind === 'zoom') && /^https:\/\/\S+$/.test(e.link || '') ? { link: e.link } : {}) };
      return { owner_id: me, slug, title: String(e.title || 'Booking').slice(0, 80), description: e.description ? String(e.description).slice(0, 500) : null,
        duration_min: num(e.duration_min, 5, 720) || 30, price: Math.max(0, Math.min(1e8, Number(e.price) || 0)), locations: [loc], visible: e.visible !== false, position: (have || []).length + i };
    });
    let skipped = 0;
    if (onFree()) { const room = Math.max(0, FREE_LINKS - (have || []).length); skipped = Math.max(0, rows.length - room); rows.splice(room); }
    let made = [];
    if (rows.length) { const { data, error } = await C.sb.from('enc_event_types').insert(rows).select(); if (error) throw error; made = data || []; }
    S.page = null; // fresh next time Bookings opens
    const { data: cn } = await C.sb.rpc('enc_my_connections'); const has = (p) => (cn || []).some((c) => c.provider === p);
    const needs = [...new Set(made.flatMap((e) => e.locations).filter((l) => PROV[l.kind] && !l.link && !has(PROV[l.kind])).map((l) => PLACES[l.kind].name))];
    const url = page.slug ? pageUrl(page.slug) : '';
    card.querySelector('.a').innerHTML = `${url ? `<a class="iv-b pri" href="${url}" target="_blank" rel="noopener">Open my booking page</a><button type="button" class="iv-b sec" data-bkai-copy="${esc(url)}">Copy link</button>` : ''}<a class="iv-b ghost" href="${B()}setup/" data-link>Edit in Bookings</a>`;
    st.innerHTML = `${url ? `Done. People can book you at <b>${esc(pageAddr(page.slug))}</b>.` : 'Done. Add your page address in Bookings to share it.'}${needs.length ? ` Connect ${needs.join(' and ')} in Bookings so each booking gets its own meeting link.` : ''}${skipped ? ` I left out ${skipped === 1 ? 'one booking link' : `${skipped} booking links`}: ${LIMIT_MSG}` : ''}`;
    card.querySelector('[data-bkai-copy]')?.addEventListener('click', async (e) => { const btnEl = e.currentTarget; try { await navigator.clipboard.writeText(btnEl.dataset.bkaiCopy); C.toast('Link copied.'); } catch { C.toast(url); } });
    card.classList.add('done');
  } catch (x) { btn.removeAttribute('aria-busy'); st.textContent = C.friendly(x); }
}

const B = () => `${C.BASE}bookings/`;
const S = { page: null, ev: null, bk: null, bank: null, conn: [], loading: false, err: null };
// Google (Meet and Calendar) and Zoom connections, made once in enc-connect.
const conn = (p) => (S.conn || []).find((c) => c.provider === p);
const PROV = { meet: 'google', zoom: 'zoom' };
async function connect(provider) {
  try {
    const { data, error } = await C.sb.functions.invoke('enc-connect', { body: { action: 'start', provider, back: location.pathname } });
    if (error) { const ctx = await error.context?.json?.().catch(() => null); throw new Error(ctx?.error === 'not_configured' ? `${provider === 'google' ? 'Google Meet' : 'Zoom'} isn’t switched on for Encirco yet. Paste your own link for now.` : 'Couldn’t start connecting. Try again.'); }
    location.href = data.url;
  } catch (x) { C.toast(x.message); }
}
async function disconnect(provider) {
  const { error } = await C.sb.functions.invoke('enc-connect', { body: { action: 'disconnect', provider } });
  if (error) return C.toast('Couldn’t disconnect. Try again.');
  S.conn = S.conn.filter((c) => c.provider !== provider); C.toast(`${provider === 'google' ? 'Google' : 'Zoom'} disconnected.`); C.render();
}
const W = { tab: 'upcoming', day: null, mo: null, menu: null, modal: null, form: null, formFor: null, hours: null, rules: null, pg: null, bg: null, saving: false, slugOk: null, slugT: 0 };
const ic = (n, s = 16) => C.ic(n, s);
const btn = (kind, label, icon, attrs = '') => `<button class="iv-b ${kind}" type="button" ${attrs}>${icon ? ic(icon) : ''}${label}</button>`;
const lnk = (kind, label, icon, href, attrs = '') => `<a class="iv-b ${kind}" href="${href}" data-link ${attrs}>${icon ? ic(icon) : ''}${label}</a>`;
const tog = (name, on, label) => `<button type="button" class="iv-tg" role="switch" aria-checked="${!!on}" data-tg="${name}" aria-label="${esc(label)}"></button>`;
const field = (label, inner, cls = '') => `<label class="iv-f ${cls}"><span>${label}</span>${inner}</label>`;
const sel = (name, opts, v) => `<span class="iv-in sel"><select name="${name}">${opts.map(([k, t]) => `<option value="${esc(k)}"${String(k) === String(v) ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>${ic('Chevron down', 14)}</span>`;
const slugify = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/\b(limited|ltd|enterprises?|nigeria|nig)\b/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
// Free plan: up to 3 booking links (event types). The database refuses a 4th too (enc_event_types_limit).
const FREE_LINKS = 3;
const onFree = () => C.plan().slug === 'starter';
const atLimit = () => onFree() && S.ev.length >= FREE_LINKS;
const LIMIT_MSG = `The Free plan includes ${FREE_LINKS} booking links. Upgrade to add more.`;
const newBtn = (attrs = '') => (atLimit() ? lnk('pri', 'Upgrade for more links', 'Arrow up circle', `${C.BASE}upgrade/`, attrs) : lnk('pri', 'New event type', 'Plus', `${B()}event/new/`, attrs));
const bizName = () => { const b = C.curBiz(); const n = b?.name || C.D.profile?.workspace_name || C.D.profile?.full_name || ''; return n && n === n.toUpperCase() ? n.toLowerCase().replace(/\b\w/g, (m) => m.toUpperCase()).replace(/ Limited$/, ' Ltd') : n; };

// ---------- Data ----------
async function load() {
  if (S.loading) return; S.loading = true;
  try {
    const me = C.D.user.id;
    const since = new Date(Date.now() - 400 * 864e5).toISOString();
    const [p, e, b, s, cn] = await Promise.all([
      C.sb.from('enc_booking_pages').select('*').eq('owner_id', me).maybeSingle(),
      C.sb.from('enc_event_types').select('*').eq('owner_id', me).order('position').order('created_at'),
      C.sb.from('enc_bookings').select('*').eq('owner_id', me).gte('start_at', since).order('start_at').limit(2000),
      C.sb.from('enc_invoice_settings').select('bank,account_no,account_name,email').eq('owner_id', me).maybeSingle(),
      C.sb.rpc('enc_my_connections'),
    ]);
    const err = [p, e, b, s].find((r) => r.error)?.error; if (err) throw err;
    S.page = p.data || (await firstPage()); S.ev = e.data || []; S.bk = b.data || []; S.bank = s.data || null; S.conn = Array.isArray(cn.data) ? cn.data : []; S.err = null;
  } catch (x) { S.err = x; }
  S.loading = false; C.render();
}
// The first visit makes the page, with an address from the business name when it's free.
async function firstPage() {
  const name = bizName(), base = slugify(name) || slugify(C.D.profile?.full_name) || 'book';
  let slug = null;
  for (const c of [base, `${base}-ng`, `${base}-${Math.floor(100 + Math.random() * 900)}`]) {
    if (c.length < 3) continue;
    const { data } = await C.sb.rpc('enc_booking_slug_free', { p_slug: c }); if (data) { slug = c; break; }
  }
  const row = { owner_id: C.D.user.id, business_id: C.curBiz()?.id || null, slug, title: name || null };
  const { data, error } = await C.sb.from('enc_booking_pages').insert(row).select().single();
  if (error) { const r = await C.sb.from('enc_booking_pages').select('*').eq('owner_id', C.D.user.id).maybeSingle(); if (r.data) return r.data; throw error; }
  return data;
}
async function savePage(patch) {
  const { data, error } = await C.sb.from('enc_booking_pages').update(patch).eq('owner_id', C.D.user.id).select().single();
  if (error) throw error; S.page = data; return data;
}
async function refreshBookings() {
  const since = new Date(Date.now() - 400 * 864e5).toISOString();
  const { data, error } = await C.sb.from('enc_bookings').select('*').eq('owner_id', C.D.user.id).gte('start_at', since).order('start_at').limit(2000);
  if (!error) S.bk = data || [];
}
const evOf = (b) => S.ev.find((e) => e.id === b.event_type_id);
const addr = () => pageAddr(S.page?.slug) || 'Add your page address';
async function copy(text, msg) { try { await navigator.clipboard.writeText(text); C.toast(msg); } catch { C.toast(text); } }

// ---------- Router ----------
function route(parts) {
  if (S.page === null) { if (!S.loading && !S.err) load(); return loadingView(); }
  const [a, b] = parts;
  // Moving to another screen drops what wasn't saved on the last one.
  const key = parts.join('/');
  if (key !== W.key) { W.key = key; W.menu = null; W.modal = null; if (a !== 'event') { W.form = null; W.formFor = null; } W.mv = null; W.hours = W.rules = W.pg = W.bg = null; W.slugOk = null;
    const q = new URLSearchParams(location.search), t = q.get('tab'); if (!a && t) W.tab = t;
    const ok = q.get('connected'), bad = q.get('connect_error');
    if (ok || bad) { setTimeout(() => C.toast(ok ? `${ok === 'google' ? 'Google' : 'Zoom'} connected. New bookings get their own meeting link.` : bad === 'access_denied' || bad === 'cancelled' ? 'Connecting was cancelled.' : 'That didn’t connect. Try again.'), 300); q.delete('connected'); q.delete('connect_error'); history.replaceState(history.state, '', location.pathname + (q.toString() ? `?${q}` : '')); } }
  if (!a) return upcoming();
  if (a === 'setup') return setup(b || 'events');
  if (a === 'event') return editEvent(b);
  if (a === 'b' && b) return parts[2] === 'edit' ? editBooking(b) : bookingView(b);
  return upcoming();
}
const loadingView = () => ({ crumbs: [['Bookings']], html: `<div class="ls1"><p class="em1">${S.err ? esc(C.friendly(S.err)) : 'Loading your bookings…'}</p>${S.err ? '<button class="iv-b sec" type="button" data-bkretry style="align-self:flex-start">Try again</button>' : ''}</div>`,
  bind: () => document.querySelector('[data-bkretry]')?.addEventListener('click', () => { S.err = null; load(); C.render(); }) });

// ---------- Upcoming (695:321) ----------
const now = () => Date.now();
const live = (b) => b.status !== 'cancelled';
function groups() {
  const all = S.bk || [];
  return {
    upcoming: all.filter((b) => b.status === 'confirmed' && new Date(b.end_at) > now()),
    reply: all.filter((b) => b.status === 'pending' && new Date(b.end_at) > now()),
    past: all.filter((b) => live(b) && new Date(b.end_at) <= now()).reverse(),
    cancelled: all.filter((b) => b.status === 'cancelled').sort((x, y) => new Date(y.start_at) - new Date(x.start_at)),
  };
}
const PAY = (b) => {
  if (Number(b.price) <= 0 || b.pay_status === 'none') return '';
  if (b.pay_status === 'paid') return `<span class="bk-tag green">Paid ${ngn(b.price)}</span>`;
  if (b.pay_status === 'claimed') return `<span class="bk-tag orange">Says they’ve paid ${ngn(b.price)}</span>`;
  return '<span class="bk-tag orange">Waiting for payment</span>';
};
function whereLine(b) {
  const l = b.location || {}, k = l.kind;
  if (k === 'phone' || k === 'whatsapp') return `${ic(k === 'phone' ? 'Phone' : 'WhatsApp', 14)}<span>${esc(PLACES[k].name)}${b.phone ? ` · ${esc(b.phone)}` : ''}</span>`;
  if (k === 'in_person') return `${ic('Location', 14)}<span>${esc(l.detail || 'In person')}</span>`;
  if (PLACES[k]) return `${placeMark(l, ic, 14)}<span>${PLACES[k].name}</span>`;
  return '';
}
function joinHref(b) {
  const l = b.location || {};
  if ((l.kind === 'meet' || l.kind === 'zoom') && /^https:\/\//.test(l.link || '')) return l.link;
  if (l.kind === 'whatsapp' && b.phone) return `https://wa.me/${String(b.phone).replace(/\D/g, '').replace(/^0/, '234')}`;
  if (l.kind === 'phone' && b.phone) return `tel:${String(b.phone).replace(/[^\d+]/g, '')}`;
  if (l.kind === 'in_person' && l.detail) return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(l.detail)}`;
  return '';
}
function row(b, tab) {
  const who = [b.name + ((b.guests || []).length ? ` and ${(b.guests || []).length} guest${b.guests.length === 1 ? '' : 's'}` : ''), b.email].filter(Boolean).map(esc).join(' · ');
  const href = joinHref(b);
  const act = tab === 'reply' ? `${btn('sec', 'Decline', '', `data-act="decline" data-id="${b.id}"`)}${btn('pri', 'Accept', '', `data-act="accept" data-id="${b.id}"`)}`
    : b.status !== 'cancelled' && new Date(b.start_at) > now() ? lnk('sec', 'Edit', '', `${B()}b/${b.id}/edit/`) : '';
  return `<div class="bk-row go" data-bk="${b.id}" data-open="${B()}b/${b.id}/">
    <div class="t"><b>${tm(b.start_at)}</b><small>${len(b.duration_min)}</small></div>
    <div class="m"><b>${esc(b.title)}</b><span class="who">${who}</span><span class="wh">${whereLine(b)}${PAY(b)}${!b.seen_at && tab !== 'past' && tab !== 'cancelled' ? '<span class="bk-tag">New</span>' : ''}${b.status === 'cancelled' ? `<span class="bk-tag">Cancelled by ${b.cancelled_by === 'owner' ? 'you' : 'them'}</span>` : ''}</span></div>
    <div class="a">${act}</div>
    <div class="iv-pop"><button type="button" class="iv-x" data-more="${b.id}" aria-label="More for ${esc(b.name)}">${ic('More', 16)}</button>${W.menu === b.id ? menu(b) : ''}</div>
  </div>`;
}
function menu(b) {
  const items = [];
  if (b.status === 'pending') items.push(['accept', 'Accept'], ['decline', 'Decline']);
  if (['waiting', 'claimed'].includes(b.pay_status) && b.status !== 'cancelled') items.push(['paid', 'Mark as paid']);
  items.push(['email', `Email ${b.name.split(' ')[0]}`]);
  if (b.status !== 'cancelled' && new Date(b.start_at) > now()) items.push(['cancel', 'Cancel booking']);
  return `<div class="iv-menu right" role="menu">${items.map(([k, t]) => `<button type="button" role="menuitem" data-act="${k}" data-id="${b.id}">${t}</button>`).join('')}</div>`;
}
function dayHead(k) {
  const t = todayKey();
  const lab = k === t ? 'Today' : k === addDays(t, 1) ? 'Tomorrow' : dShort(k);
  return `<div class="bk-dh"><b>${lab}</b>${lab !== dShort(k) ? `<small>${dShort(k)}</small>` : ''}</div>`;
}
function upcoming() {
  const tab = ['upcoming', 'reply', 'past', 'cancelled'].includes(W.tab) ? W.tab : 'upcoming';
  const g = groups();
  let rows = g[tab];
  if (W.day) rows = rows.filter((b) => dayKey(b.start_at) === W.day);
  const tabs = [['upcoming', 'Upcoming'], ['reply', 'Needs a reply'], ['past', 'Past'], ['cancelled', 'Cancelled']]
    .map(([k, t]) => `<a href="${B()}?tab=${k}" data-tab="${k}"${k === tab ? ' aria-current="page"' : ''}>${t}<small>${g[k].length}</small></a>`).join('');
  let list = '', last = '';
  rows.slice(0, 300).forEach((b) => { const k = dayKey(b.start_at); if (k !== last) { list += dayHead(k); last = k; } list += row(b, tab); });
  const empty = !S.ev.length
    ? `<div class="iv-empty"><b>Make your first event type</b>An event type is something people can book, like a 30 minute consultation.${lnk('pri', 'New event type', 'Plus', `${B()}event/new/`, 'style="margin-top:8px"')}</div>`
    : `<div class="iv-empty"><b>${W.day ? `Nothing on ${dShort(W.day)}` : { upcoming: 'No upcoming bookings', reply: 'Nothing needs a reply', past: 'No past bookings yet', cancelled: 'No cancelled bookings' }[tab]}</b>${tab === 'upcoming' && !W.day ? 'Share your booking page and bookings will show here.' : ''}</div>`;
  const html = `<div class="bk-up"><div class="bk-main">
    <div class="iv-hd"><div><h1>Bookings</h1><p>People book you at ${esc(addr())}</p></div><span class="sp"></span>
      ${btn('sec', 'Copy link', 'Link', 'data-copylink')}${newBtn()}</div>
    <nav class="iv-tabs bk-tabs" aria-label="Bookings">${tabs}</nav>
    <div class="bk-list">${list || empty}</div></div>
    ${side()}</div>`;
  return { crumbs: [['Bookings']], html, bind: bindUpcoming };
}
function side() {
  const t = todayKey(), mo = W.mo || monthOf(W.day || t);
  const has = new Set((S.bk || []).filter(live).map((b) => dayKey(b.start_at)));
  const cal = calHTML(mo, (k) => ({ cls: [k === (W.day || t) ? 'on' : has.has(k) ? 'has' : '', k < t ? 'old' : ''].join(' '), dot: k === t, attrs: `data-day="${k}" aria-label="${dShort(k)}${has.has(k) ? ', has bookings' : ''}"${k === W.day ? ' aria-pressed="true"' : ''}` }));
  // This week: Sunday to Saturday.
  const dow = new Date(`${t}T12:00:00Z`).getUTCDay(), ws = addDays(t, -dow), we = addDays(ws, 7);
  const wk = (S.bk || []).filter((b) => live(b) && dayKey(b.start_at) >= ws && dayKey(b.start_at) < we);
  const paid = wk.filter((b) => b.pay_status === 'paid').reduce((s, b) => s + Number(b.price || 0), 0);
  return `<aside class="bk-side">${cal}
    <div class="bk-key"><span><i></i>Has bookings</span><span><i class="on"></i>Selected</span>${W.day ? '<button type="button" class="iv-lk2" data-day="">Show all days</button>' : ''}</div>
    <hr>
    <div class="bk-wkst"><span>This week</span><div><div class="bk-st"><b>${wk.length}</b><small>booking${wk.length === 1 ? '' : 's'}</small></div><div class="bk-st"><b>${ngn(paid)}</b><small>paid upfront</small></div></div></div>
    <div class="bk-pagec"><span>Your booking page</span>
      <div class="ad">${ic('Globe', 14)}<b>${esc(addr())}</b><span class="sp"></span>${S.page?.slug ? `<button type="button" class="iv-x" data-copylink aria-label="Copy link">${ic('Copy', 14)}</button>` : ''}</div>
      <div class="bt">${S.page?.slug ? btn('sec', 'Share', 'Share', 'data-share') : ''}${lnk('ghost', 'Edit page', '', `${B()}setup/page/`)}</div></div>
    ${conn('google') ? `<div class="bk-sync on">${ic('Calendar check', 16)}<div><b>Google Calendar connected</b><small>${conn('google').error ? 'We couldn’t reach it last time. Reconnect it in Settings.' : 'Busy times are blocked automatically'}</small></div></div>`
      : `<div class="bk-sync">${ic('Calendar check', 16)}<div><b>Connect Google Calendar</b><small>Block your busy times and get a Meet link for every booking</small><button type="button" class="iv-lk2" data-connect="google">Connect Google</button></div></div>`}
  </aside>`;
}
function bindUpcoming() {
  const root = document.querySelector('.bk-up'); if (!root) return;
  root.querySelectorAll('[data-tab]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); W.tab = a.dataset.tab; W.menu = null; C.render(); }));
  root.querySelectorAll('[data-day]').forEach((d) => d.addEventListener('click', () => { const k = d.dataset.day || null; W.day = W.day === k ? null : k; if (k) W.mo = monthOf(k); C.render(); }));
  root.querySelectorAll('[data-mo]').forEach((x) => x.addEventListener('click', () => { W.mo = shiftMonth(W.mo || monthOf(W.day || todayKey()), Number(x.dataset.mo)); C.render(); }));
  root.querySelectorAll('[data-connect]').forEach((x) => x.addEventListener('click', () => connect(x.dataset.connect)));
  root.querySelectorAll('[data-copylink]').forEach((x) => x.addEventListener('click', () => S.page?.slug ? copy(pageUrl(S.page.slug), 'Link copied.') : C.nav(`${B()}setup/page/`)));
  root.querySelector('[data-share]')?.addEventListener('click', async () => { const url = pageUrl(S.page.slug); if (navigator.share) { try { await navigator.share({ title: S.page.title || 'Book a time', url }); } catch { /* closed */ } } else copy(url, 'Link copied. Paste it on WhatsApp, Instagram or your email signature.'); });
  root.querySelectorAll('[data-more]').forEach((x) => x.addEventListener('click', (e) => { e.stopPropagation(); W.menu = W.menu === x.dataset.more ? null : x.dataset.more; C.render(); }));
  if (W.menu) { const off = (e) => { if (!e.target.closest('.iv-menu')) { removeEventListener('click', off); W.menu = null; C.render(); } }; setTimeout(() => addEventListener('click', off)); }
  root.querySelectorAll('[data-act]').forEach((x) => x.addEventListener('click', (e) => { e.stopPropagation(); act(x.dataset.act, x.dataset.id); }));
  // The whole row opens the booking; its own buttons, links and menu keep working.
  root.querySelectorAll('.bk-row[data-open]').forEach((r) => {
    r.tabIndex = 0; r.setAttribute('role', 'link'); r.setAttribute('aria-label', `Open ${r.querySelector('.m>b')?.textContent || 'booking'}`);
    r.addEventListener('click', (e) => { if (e.target.closest('a,button,.iv-pop') || getSelection()?.toString()) return; C.nav(r.dataset.open); });
    r.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target === r) C.nav(r.dataset.open); });
  });
  // Seen: bookings on screen lose their "New" tag next time.
  const unseen = (S.bk || []).filter((b) => !b.seen_at && root.querySelector(`[data-bk="${b.id}"]`));
  if (unseen.length) setTimeout(() => unseen.slice(0, 20).forEach((b) => C.sb.rpc('enc_booking_owner', { p_id: b.id, p_action: 'seen' }).then(() => { b.seen_at = new Date().toISOString(); }, () => {})), 1500);
  if (W.modal) bindCancel();
}
async function act(k, id) {
  W.menu = null;
  const b = S.bk.find((x) => x.id === id); if (!b) return;
  if (k === 'email') { location.href = `mailto:${b.email}?subject=${encodeURIComponent(`${b.title} on ${dShort(dayKey(b.start_at))}`)}`; return; }
  if (k === 'cancel' || k === 'decline') { W.modal = { k, id }; C.render(); return; }
  try {
    const { error } = await C.sb.rpc('enc_booking_owner', { p_id: id, p_action: k }); if (error) throw error;
    await refreshBookings();
    C.toast(k === 'accept' ? `Accepted. We emailed ${b.name.split(' ')[0]}.` : k === 'paid' ? `Marked as paid. We sent ${b.name.split(' ')[0]} a receipt.` : 'Done.');
  } catch (x) { C.toast(C.friendly(x)); }
  C.render();
}
function cancelModal() {
  const m = W.modal, b = S.bk.find((x) => x.id === m?.id); if (!b) return '';
  const dec = m.k === 'decline';
  return `<div class="iv-scrim" data-scrim></div><div class="iv-md sm" role="dialog" aria-modal="true" aria-labelledby="bk-md-h"><div class="hd"><div><h2 id="bk-md-h">${dec ? 'Decline this booking?' : 'Cancel this booking?'}</h2><p>${esc(b.title)} with ${esc(b.name)}, ${dShort(dayKey(b.start_at))} at ${tm(b.start_at)}. We’ll email ${esc(b.name.split(' ')[0])}.</p></div><button type="button" class="iv-x" data-close aria-label="Close">${ic('Close', 16)}</button></div>
    <div class="bd">${field('Message to them (optional)', '<span class="iv-in ta"><textarea name="reason" rows="3" maxlength="500" placeholder="Sorry, something came up. Pick another time that suits you."></textarea></span>')}
    ${b.pay_status === 'paid' ? `<p class="iv-tip">${ic('Info', 16)}They paid ${ngn(b.price)}. Refund them by transfer; Encirco doesn’t hold the money.</p>` : ''}</div>
    <div class="ft"><span class="sp" style="flex:1"></span>${btn('sec', 'Keep it', '', 'data-close')}${btn('pri', dec ? 'Decline' : 'Cancel booking', '', 'data-go')}</div></div>`;
}
function bindCancel() {
  document.querySelector('.bk-md-host')?.remove();
  const host = document.createElement('div'); host.className = 'bk-md-host'; host.innerHTML = cancelModal(); document.body.appendChild(host);
  const close = () => { W.modal = null; host.remove(); };
  host.querySelectorAll('[data-close],[data-scrim]').forEach((x) => x.addEventListener('click', close));
  host.querySelector('textarea')?.focus();
  host.querySelector('[data-go]')?.addEventListener('click', async (e) => { const btnEl = e.currentTarget;
    const m = W.modal; btnEl.setAttribute('aria-busy', 'true');
    try { const { error } = await C.sb.rpc('enc_booking_owner', { p_id: m.id, p_action: m.k, p_reason: host.querySelector('textarea').value }); if (error) throw error; await refreshBookings(); C.toast(m.k === 'decline' ? 'Declined. We let them know.' : 'Cancelled. We let them know.'); close(); C.render(); }
    catch (x) { C.toast(C.friendly(x)); btnEl?.removeAttribute('aria-busy'); }
  });
  addEventListener('keydown', function k(e) { if (e.key === 'Escape') { removeEventListener('keydown', k); close(); } });
}

// ---------- One booking: details and edit ----------
const findBk = (id) => (S.bk || []).find((x) => x.id === id) || (S.one?.id === id ? S.one : null);
function needOne(id) {
  if (findBk(id) || S.oneLoading === id) return false;
  S.oneLoading = id;
  C.sb.from('enc_bookings').select('*').eq('id', id).maybeSingle().then(({ data }) => { S.one = data || { id, missing: true }; S.oneLoading = null; C.render(); });
  return true;
}
const notFound = () => ({ crumbs: [['Bookings', B()], ['Not found']], html: `<div class="ls1"><div class="cd2"><p class="q">We couldn’t find that booking</p>${lnk('sec', 'Back to Bookings', '', B())}</div></div>` });
function statusTags(b) {
  const past = new Date(b.end_at) <= now();
  const st = b.status === 'cancelled' ? `<span class="bk-tag">Cancelled by ${b.cancelled_by === 'owner' ? 'you' : 'them'}</span>`
    : b.status === 'pending' ? '<span class="bk-tag orange">Needs a reply</span>' : past ? '<span class="bk-tag">Done</span>' : '<span class="bk-tag green">Confirmed</span>';
  return `${st}${PAY(b)}`;
}
function bookingView(id) {
  const b = findBk(id);
  if (!b) { needOne(id); return S.one?.missing ? notFound() : { crumbs: [['Bookings', B()], ['Booking']], html: '<div class="ls1"><p class="em1">Loading the booking…</p></div>' }; }
  if (b.missing) return notFound();
  const href = joinHref(b), soon = b.status !== 'cancelled' && new Date(b.end_at) > now(), canEdit = b.status !== 'cancelled' && new Date(b.start_at) > now();
  const l = b.location || {};
  const where = `${whereLine(b)}${href && soon ? `<a href="${esc(href)}" target="_blank" rel="noopener" class="lk">${(l.kind === 'meet' || l.kind === 'zoom') ? esc(href.replace(/^https:\/\//, '')) : l.kind === 'in_person' ? 'Open in Maps' : 'Open'}</a>` : (l.kind === 'meet' || l.kind === 'zoom') && soon ? '<small>The meeting link is added when the booking is made. Connect Google or Zoom in Settings.</small>' : ''}`;
  const rows = [
    ['When', `${esc(dLong(dayKey(b.start_at)))}<br>${tm(b.start_at)} to ${tm(b.end_at)} · ${len(b.duration_min)}`],
    ['Who', `${esc(b.name)}<br><a href="mailto:${esc(b.email)}">${esc(b.email)}</a>${b.phone ? `<br><a href="tel:${esc(String(b.phone).replace(/[^\d+]/g, ''))}">${esc(b.phone)}</a>` : ''}`],
    (b.guests || []).length ? ['Guests', (b.guests || []).map(esc).join('<br>')] : null,
    ['Where', `<span class="bk-wh">${where}</span>`],
    Number(b.price) > 0 ? ['Price', `${ngn(b.price)}${b.pay_status === 'paid' ? ' · Paid' : b.pay_status === 'claimed' ? ' · They say they’ve paid' : b.pay_status === 'waiting' ? ' · Waiting for payment' : ''}`] : null,
    b.notes ? ['Their note', esc(b.notes).replace(/\n/g, '<br>')] : null,
    b.status === 'cancelled' && b.cancel_reason ? ['Reason', esc(b.cancel_reason)] : null,
    ['Booked', `${esc(dShort(dayKey(b.created_at)))} at ${tm(b.created_at)}${b.code ? ` · Code ${esc(b.code)}` : ''}`],
  ].filter(Boolean);
  const html = `<div class="iv-pg bk-one">
    <div class="iv-hd"><div><h1>${esc(b.title)}</h1><p>${esc(dShort(dayKey(b.start_at)))}, ${tm(b.start_at)} with ${esc(b.name)}</p></div><span class="sp"></span>
      ${b.status === 'pending' ? `${btn('sec', 'Decline', '', `data-act="decline" data-id="${b.id}"`)}${btn('pri', 'Accept', '', `data-act="accept" data-id="${b.id}"`)}` : ''}
      ${href && soon && b.status === 'confirmed' ? `<a class="iv-b sec" href="${esc(href)}" target="_blank" rel="noopener">Join</a>` : ''}
      ${canEdit ? lnk(b.status === 'pending' ? 'sec' : 'pri', 'Edit', 'Edit', `${B()}b/${b.id}/edit/`) : ''}
      <div class="iv-pop"><button type="button" class="iv-x" data-more="${b.id}" aria-label="More for ${esc(b.name)}">${ic('More', 16)}</button>${W.menu === b.id ? menu(b) : ''}</div></div>
    <div class="bk-tags">${statusTags(b)}</div>
    <dl class="bk-dl">${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
  </div>`;
  return { crumbs: [['Bookings', B()], [b.title]], html, bind: bindOne };
}
function bindOne() {
  const root = document.querySelector('.bk-one'); if (!root) return;
  root.querySelectorAll('[data-more]').forEach((x) => x.addEventListener('click', (e) => { e.stopPropagation(); W.menu = W.menu === x.dataset.more ? null : x.dataset.more; C.render(); }));
  if (W.menu) { const off = (e) => { if (!e.target.closest('.iv-menu')) { removeEventListener('click', off); W.menu = null; C.render(); } }; setTimeout(() => addEventListener('click', off)); }
  root.querySelectorAll('[data-act]').forEach((x) => x.addEventListener('click', (e) => { e.stopPropagation(); act(x.dataset.act, x.dataset.id); }));
  if (W.modal) bindCancel();
}
async function loadTimes(b, mo) {
  const mv = W.mv; if (!mv || mv.got[mo] || mv.getting === mo) return;
  mv.getting = mo;
  const from = `${mo}-01`, to = addDays(`${shiftMonth(mo, 1)}-01`, -1);
  const { data, error } = await C.sb.rpc('enc_booking_owner_times', { p_id: b.id, p_from: from, p_to: to });
  if (W.mv !== mv) return;
  mv.getting = null; if (error) { mv.err = C.friendly(error); } else { Object.assign(mv.days, data || {}); mv.got[mo] = true; }
  C.render();
}
function editBooking(id) {
  const b = findBk(id);
  if (!b) { needOne(id); return S.one?.missing ? notFound() : { crumbs: [['Bookings', B()], ['Edit booking']], html: '<div class="ls1"><p class="em1">Loading the booking…</p></div>' }; }
  if (b.missing) return notFound();
  if (b.status === 'cancelled' || new Date(b.start_at) <= now()) return { crumbs: [['Bookings', B()], [b.title, `${B()}b/${b.id}/`], ['Edit']], html: `<div class="ls1"><div class="cd2"><p class="q">${b.status === 'cancelled' ? 'This booking was cancelled' : 'This booking has already started'}</p><p>You can only change bookings that haven’t started.</p>${lnk('sec', 'Back to the booking', '', `${B()}b/${b.id}/`)}</div></div>` };
  const k0 = dayKey(b.start_at), t0 = (() => { const d = new Date(b.start_at); return new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Africa/Lagos' }).format(d); })();
  if (!W.mv || W.mv.id !== id) W.mv = { id, mo: monthOf(k0), day: k0, time: t0, k0, t0, days: {}, got: {}, getting: null, err: null, name: b.name, email: b.email, phone: b.phone || '' };
  const mv = W.mv; loadTimes(b, mv.mo);
  const t = todayKey();
  const cal = calHTML(mv.mo, (k) => { const n = (mv.days[k] || []).length; return { cls: [k === mv.day ? 'on' : n ? 'has' : '', k < t ? 'old' : ''].join(' '), dot: k === t, attrs: n && k >= t ? `data-mvday="${k}" aria-label="${dLong(k)}, ${n} open times"${k === mv.day ? ' aria-pressed="true"' : ''}` : '' }; }, { prev: mv.mo > monthOf(t) });
  const times = mv.days[mv.day] || [];
  const tl = !mv.got[mv.mo] ? '<p class="bk-none">Finding open times…</p>' : !times.length ? '<p class="bk-none">No open times on this day. Pick another day.</p>'
    : `<div class="bk-times">${times.map((x) => `<button type="button" class="bk-time${x === mv.time ? ' on' : ''}" data-mvtime="${x}" aria-pressed="${x === mv.time}">${hm12(x)}${mv.day === mv.k0 && x === mv.t0 ? '<small>Now</small>' : ''}</button>`).join('')}</div>`;
  const moved = mv.day !== mv.k0 || mv.time !== mv.t0;
  const html = `<div class="iv-pg bk-mv">
    <div class="iv-hd"><div><h1>Edit booking</h1><p>${esc(b.title)} with ${esc(b.name)}</p></div><span class="sp"></span>
      ${lnk('sec', 'Cancel', '', `${B()}b/${b.id}/`)}${btn('pri', 'Save', '', 'data-mvsave')}</div>
    <div class="bk-blk"><b>Time</b><p>Now ${esc(dShort(k0))} at ${hm12(t0)}. Pick a new open time to move it. We’ll email ${esc(b.name.split(' ')[0])} the new time${b.location?.meeting_id ? ' and move the meeting' : ''}.</p></div>
    <div class="bk-mvg">${cal}<div class="bk-mvt"><b>${esc(dShort(mv.day))}</b>${mv.err ? `<p class="bk-no">${esc(mv.err)}</p>` : tl}</div></div>
    ${moved ? `<p class="bk-ok">${ic('Check circle', 14)}New time: ${esc(dShort(mv.day))} at ${hm12(mv.time)}</p>` : ''}
    <div class="bk-blk"><b>Their details</b></div>
    <div class="iv-2">${field('Name', `<span class="iv-in"><input name="name" value="${esc(mv.name)}" maxlength="120" autocomplete="off"></span>`)}${field('Email', `<span class="iv-in"><input name="email" type="email" value="${esc(mv.email)}" maxlength="200" autocomplete="off"></span>`)}</div>
    <div class="iv-2">${field('Phone', `<span class="iv-in"><input name="phone" type="tel" value="${esc(mv.phone)}" maxlength="30" autocomplete="off"></span>`)}<span></span></div>
  </div>`;
  return { crumbs: [['Bookings', B()], [b.title, `${B()}b/${b.id}/`], ['Edit']], html, bind: () => bindMove(b) };
}
function bindMove(b) {
  const root = document.querySelector('.bk-mv'); if (!root) return;
  const mv = W.mv;
  root.addEventListener('input', (e) => { const n = e.target.name; if (['name', 'email', 'phone'].includes(n)) mv[n] = e.target.value; });
  root.querySelectorAll('[data-mo]').forEach((x) => x.addEventListener('click', () => { mv.mo = shiftMonth(mv.mo, Number(x.dataset.mo)); C.render(); }));
  root.querySelectorAll('[data-mvday]').forEach((x) => x.addEventListener('click', () => { mv.day = x.dataset.mvday; mv.dayPicked = mv.day; if (!(mv.days[mv.day] || []).includes(mv.time)) mv.time = (mv.days[mv.day] || [])[0] || mv.time; C.render(); }));
  root.querySelectorAll('[data-mvtime]').forEach((x) => x.addEventListener('click', () => { mv.time = x.dataset.mvtime; mv.dayPicked = mv.day; C.render(); }));
  root.querySelector('[data-mvsave]').addEventListener('click', async (e) => {
    const btnEl = e.currentTarget;
    const moved = mv.day !== mv.k0 || mv.time !== mv.t0;
    if (moved && !(mv.days[mv.day] || []).includes(mv.time)) return C.toast('Pick one of the open times.');
    if (!mv.name.trim()) return C.toast('Add their name.');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mv.email.trim())) return C.toast('Check their email address.');
    btnEl.setAttribute('aria-busy', 'true');
    try {
      const { data, error } = await C.sb.rpc('enc_booking_owner_edit', { p_id: b.id, p_start: moved ? new Date(`${mv.day}T${mv.time}:00+01:00`).toISOString() : null, p_name: mv.name, p_email: mv.email, p_phone: mv.phone });
      if (error) throw error;
      await refreshBookings(); S.one = null; W.mv = null;
      C.toast(data?.moved ? `Moved to ${dShort(mv.day)} at ${hm12(mv.time)}. We emailed ${mv.name.split(' ')[0]}.` : 'Saved.');
      C.nav(`${B()}b/${b.id}/`);
    } catch (x) { C.toast(C.friendly(x)); btnEl?.removeAttribute('aria-busy'); }
  });
}

// ---------- Booking setup (696:489, 696:700, 696:930, 699:839) ----------
const TABS = [['events', 'Event types', ''], ['availability', 'Availability', 'availability/'], ['page', 'Booking page', 'page/'], ['background', 'Background', 'background/'], ['settings', 'Settings', 'settings/']];
const CRUMB = { events: 'Event types', availability: 'Availability', page: 'Booking page', background: 'Booking page', settings: 'Settings' };
function setupHead(t, right) {
  return `<div class="iv-hd"><h1>Booking setup</h1><span class="sp"></span>${right}</div>
    <nav class="iv-tabs bk-tabs" aria-label="Booking setup">${TABS.map(([k, n, h]) => `<a href="${B()}setup/${h}" data-link${k === t ? ' aria-current="page"' : ''}>${n}</a>`).join('')}</nav>`;
}
function setup(t) {
  const crumbs = [['Bookings', B()], [CRUMB[t] || 'Event types']];
  if (t === 'availability') return { crumbs, html: availability(), bind: bindAvailability };
  if (t === 'page') return { crumbs, html: pageTab(), bind: bindPage };
  if (t === 'background') return { crumbs, html: bgTab(), bind: bindBg };
  if (t === 'settings') return { crumbs, html: settingsTab(), bind: bindSettings };
  return { crumbs, html: eventsTab(), bind: bindEvents };
}

// Event types (696:489)
const chips = (e) => [len(e.duration_min), ...((e.locations || []).map((l) => ({ l, t: PLACES[l.kind]?.name || '' }))), priceTxt(e.price)]
  .map((c) => typeof c === 'string' ? `<span class="bk-chip">${esc(c)}</span>` : `<span class="bk-chip">${PLACES[c.l.kind]?.logo ? placeMark(c.l, ic, 13) : ''}${esc(c.t)}</span>`).join('');
function eventsTab() {
  const rows = S.ev.map((e) => `<div class="bk-ev" data-ev="${e.id}">
      <a class="m" href="${B()}event/${e.id}/" data-link><span class="h"><b>${esc(e.title)}</b><small>/${esc(e.slug)}</small></span><span class="c">${chips(e)}</span></a>
      <span class="vis">${e.visible ? 'On your page' : 'Hidden'}</span>${tog(`vis-${e.id}`, e.visible, `Show ${e.title} on your page`)}
      <button type="button" class="iv-x" data-evlink="${e.id}" aria-label="Copy the link to ${esc(e.title)}">${ic('Link', 16)}</button>
      <div class="iv-pop"><button type="button" class="iv-x" data-evmore="${e.id}" aria-label="More for ${esc(e.title)}">${ic('More', 16)}</button>${W.menu === `ev-${e.id}` ? `<div class="iv-menu right" role="menu"><a href="${B()}event/${e.id}/" data-link role="menuitem">Edit</a><button type="button" role="menuitem" data-evdup="${e.id}">Duplicate</button>${S.page?.slug ? `<a href="${pageUrl(S.page.slug, e.slug)}" target="_blank" rel="noopener" role="menuitem">Open booking page</a>` : ''}<hr><button type="button" role="menuitem" data-evdel="${e.id}">Delete</button></div>` : ''}</div>
    </div>`).join('');
  return `<div class="iv-pg bk-set">${setupHead('events', newBtn())}
    ${onFree() ? `<p class="bk-lim">${S.ev.length > FREE_LINKS ? `You have ${S.ev.length} booking links. Free includes ${FREE_LINKS}, so you can’t add more.` : `${S.ev.length} of ${FREE_LINKS} booking links on Free.`} <a href="${C.BASE}upgrade/" data-link>Upgrade</a> for as many as you need.</p>` : ''}
    ${S.ev.length ? `<div class="bk-evs">${rows}</div>` : `<div class="iv-empty"><b>No event types yet</b>Make one for each thing people can book, like a free intro call or a paid consultation.</div>`}</div>`;
}
function bindEvents() {
  const root = document.querySelector('.bk-set'); if (!root) return;
  root.querySelectorAll('[data-tg^="vis-"]').forEach((t) => t.addEventListener('click', async () => {
    const id = t.dataset.tg.slice(4), e = S.ev.find((x) => x.id === id); const v = !e.visible;
    const { error } = await C.sb.from('enc_event_types').update({ visible: v }).eq('id', id); if (error) return C.toast(C.friendly(error));
    e.visible = v; C.toast(v ? `${e.title} is on your page.` : `${e.title} is hidden. Its link still works.`); C.render();
  }));
  root.querySelectorAll('[data-evlink]').forEach((x) => x.addEventListener('click', () => { const e = S.ev.find((y) => y.id === x.dataset.evlink); if (!S.page?.slug) return C.nav(`${B()}setup/page/`); copy(pageUrl(S.page.slug, e.slug), e.visible ? 'Link copied.' : 'Secret link copied. Only people with it can book this.'); }));
  root.querySelectorAll('[data-evmore]').forEach((x) => x.addEventListener('click', (ev) => { ev.stopPropagation(); W.menu = W.menu === `ev-${x.dataset.evmore}` ? null : `ev-${x.dataset.evmore}`; C.render(); }));
  if (W.menu) { const off = (e) => { if (!e.target.closest('.iv-menu')) { removeEventListener('click', off); W.menu = null; C.render(); } }; setTimeout(() => addEventListener('click', off)); }
  root.querySelectorAll('[data-evdup]').forEach((x) => x.addEventListener('click', async () => {
    W.menu = null; if (atLimit()) { C.render(); return C.toast(LIMIT_MSG); } const e = S.ev.find((y) => y.id === x.dataset.evdup); let slug = `${e.slug}-2`.slice(0, 50), i = 2;
    while (S.ev.some((y) => y.slug === slug)) slug = `${e.slug}-${++i}`.slice(0, 50);
    const { data, error } = await C.sb.from('enc_event_types').insert({ owner_id: C.D.user.id, slug, title: `${e.title} (copy)`.slice(0, 80), description: e.description, duration_min: e.duration_min, price: e.price, locations: e.locations, visible: false, position: S.ev.length }).select().single();
    if (error) return C.toast(C.friendly(error)); S.ev.push(data); C.toast('Copied. The copy is hidden until you turn it on.'); C.render();
  }));
  root.querySelectorAll('[data-evdel]').forEach((x) => x.addEventListener('click', async () => {
    W.menu = null; const e = S.ev.find((y) => y.id === x.dataset.evdel);
    if (!confirmInline(x, `Delete ${e.title}? Bookings already made stay.`)) return;
    const { error } = await C.sb.from('enc_event_types').delete().eq('id', e.id); if (error) return C.toast(C.friendly(error));
    S.ev = S.ev.filter((y) => y.id !== e.id); C.toast(`${e.title} deleted.`); C.render();
  }));
}
// A second click confirms, so nothing is deleted by one slip.
function confirmInline(el, msg) { if (el.dataset.sure) return true; el.dataset.sure = '1'; el.textContent = 'Click again to delete'; C.toast(msg); setTimeout(() => { if (el.isConnected) { delete el.dataset.sure; el.textContent = 'Delete'; } }, 4000); return false; }

// Edit event type (699:3526)
const LENGTHS = [15, 20, 30, 45, 60, 90, 120, 180, 240, 360, 480];
function formFor(id) {
  if (W.formFor === id && W.form) return W.form;
  const e = S.ev.find((x) => x.id === id);
  W.formFor = id;
  W.form = e ? { title: e.title, description: e.description || '', duration: e.duration_min, price: Number(e.price) ? String(Number(e.price)) : '', slug: e.slug, visible: e.visible, locations: structuredClone(e.locations || []), multi: (e.locations || []).length > 1 }
    : { title: '', description: '', duration: 30, price: '', slug: '', visible: true, locations: [{ kind: 'meet' }], multi: false, fresh: true };
  return W.form;
}
function editEvent(id) {
  const isNew = !id || id === 'new';
  const e = isNew ? null : S.ev.find((x) => x.id === id);
  if (isNew && atLimit()) return { crumbs: [['Bookings', B()], ['New event type']], html: `<div class="ls1"><div class="cd2"><p class="q">You have ${S.ev.length} booking links</p><p>${LIMIT_MSG} You can also edit or delete one you have.</p><div class="bk-lim-a">${lnk('pri', 'Upgrade', 'Arrow up circle', `${C.BASE}upgrade/`)}${lnk('sec', 'Back to event types', '', `${B()}setup/events/`)}</div></div></div>` };
  if (!isNew && !e) return { crumbs: [['Bookings', B()], ['Not found']], html: `<div class="ls1"><div class="cd2"><p class="q">We couldn’t find that event type</p>${lnk('sec', 'Back to event types', '', `${B()}setup/`)}</div></div>` };
  const f = formFor(isNew ? 'new' : id);
  const slugShown = f.slug || slugify(f.title) || 'your-link';
  const has = (k) => f.locations.some((l) => l.kind === k);
  const loc = (k) => f.locations.find((l) => l.kind === k) || {};
  const card = (k) => {
    const p = PLACES[k], on = has(k), l = loc(k);
    const mark = p.logo ? `<img src="${p.logo}" alt="" width="${p.round ? 28 : 29}" height="${p.round ? 28 : 24}">` : ic(p.icon, 22);
    const sub = k === 'phone' ? (S.page?.phone ? `You call them, or they call ${esc(S.page.phone)}` : p.sub) : k === 'in_person' ? (l.detail ? esc(l.detail) : p.sub) : p.sub;
    const cx = PROV[k] && conn(PROV[k]);
    const badge = PROV[k] ? (cx ? '<span class="bk-tag green">Connected</span>' : `<button type="button" class="iv-b sec" data-connect="${PROV[k]}">Connect</button>`) : '';
    const sub2 = PROV[k] ? (cx ? `A new ${p.name} link for every booking${cx.email ? ` · ${esc(cx.email)}` : ''}` : k === 'meet' ? 'Connect once and every booking gets its own Meet link' : 'Connect your Zoom account once') : null;
    const extra = on && PROV[k] && !cx ? `<span class="iv-in bk-locin"><input name="link-${k}" value="${esc(l.link || '')}" placeholder="Or paste your own ${p.name} link" inputmode="url" aria-label="Your ${p.name} link"></span>`
      : on && k === 'in_person' ? `<span class="iv-in bk-locin"><input name="addr" value="${esc(l.detail || S.page?.address || '')}" placeholder="12 Admiralty Way, Lekki Phase 1" aria-label="Address"></span>`
      : on && k === 'phone' ? `<span class="iv-in bk-locin"><input name="ownphone" value="${esc(S.page?.phone || '')}" placeholder="Your number, if they should call you (optional)" inputmode="tel" aria-label="Your phone number"></span>` : '';
    return `<div class="bk-loc${on ? ' on' : ''}" data-loc="${k}" role="${f.multi ? 'checkbox' : 'radio'}" aria-checked="${on}" tabindex="0">
      <span class="rd${f.multi ? ' sq' : ''}" aria-hidden="true">${f.multi && on ? ic('Check', 12) : ''}</span><span class="lg">${mark}</span>
      <span class="tx"><b>${p.name}</b><small>${sub2 || sub}</small></span>${badge}</div>${extra}`;
  };
  const html = `<div class="iv-pg bk-edit">
    <div class="iv-hd"><div><h1>${esc(f.title || 'New event type')}</h1><p>${esc(pageAddr(S.page?.slug) || pageAddr('yourpage'))}/${esc(slugShown)}</p></div><span class="sp"></span>
      <span class="bk-vis">On your page</span>${tog('visible', f.visible, 'Show on your page')}
      ${!isNew && S.page?.slug ? `<a class="iv-b sec" href="${pageUrl(S.page.slug, e.slug)}" target="_blank" rel="noopener">${ic('Eye')}Preview</a>` : ''}
      ${btn('pri', 'Save', '', 'data-save')}</div>
    <div class="bk-cols">
      <form class="bk-det" novalidate>
        ${field('Title', `<span class="iv-in"><input name="title" value="${esc(f.title)}" maxlength="80" placeholder="Brand consultation" required></span>`)}
        ${field('Description', `<span class="iv-in"><input name="description" value="${esc(f.description)}" maxlength="500" placeholder="A 30 minute call to talk through your brand and leave with a plan."></span>`)}
        <div class="iv-2">${field('Length', sel('duration', LENGTHS.concat(LENGTHS.includes(Number(f.duration)) ? [] : [Number(f.duration)]).sort((a, b) => a - b).map((m) => [m, lenLong(m)]), f.duration))}
          ${field('Price', `<span class="iv-in"><span class="pre">₦</span><input name="price" value="${esc(f.price ? Number(f.price).toLocaleString('en-NG') : '')}" inputmode="decimal" placeholder="0 for free"></span>`)}</div>
        ${field('Link', `<span class="iv-in"><span class="pre">${esc(pageAddr(S.page?.slug) || pageAddr('yourpage'))}/</span><input name="slug" value="${esc(f.slug)}" placeholder="${esc(slugify(f.title) || 'consultation')}" maxlength="50"></span>`)}
        ${Number(String(f.price).replace(/[^\d.]/g, '')) > 0 && S.page?.take_payment && !S.bank?.account_no ? `<p class="iv-tip">${ic('Info', 16)}<span>People pay you by bank transfer. <a href="${C.BASE}invoices/settings/" data-link>Add your bank details</a> so they know where to send it.</span></p>` : ''}
      </form>
      <div class="bk-where"><h3>Where it happens</h3><p>${f.multi ? 'People pick one when they book.' : 'We add this to the booking and the confirmation email.'}</p>
        ${['meet', 'zoom', 'whatsapp', 'phone', 'in_person'].map(card).join('')}
        <button type="button" class="iv-lk2 bk-multi" data-multi>${ic(f.multi ? 'Minus' : 'Plus', 14)}${f.multi ? 'Only offer one place' : 'Let people choose from more than one'}</button></div>
    </div></div>`;
  return { crumbs: [['Bookings', B()], [f.title || 'New event type']], html, bind: () => bindEdit(isNew ? null : id) };
}
function bindEdit(id) {
  const root = document.querySelector('.bk-edit'); if (!root) return;
  const f = W.form;
  const keep = () => {
    const q = (n) => root.querySelector(`[name="${n}"]`);
    f.title = q('title').value; f.description = q('description').value; f.duration = Number(q('duration').value); f.price = q('price').value.replace(/[^\d.]/g, ''); f.slug = q('slug').value.toLowerCase().replace(/[^a-z0-9-]/g, '');
    for (const k of ['meet', 'zoom']) { const i = q(`link-${k}`); const l = f.locations.find((x) => x.kind === k); if (i && l) l.link = i.value.trim(); }
    const a = q('addr'); const ip = f.locations.find((x) => x.kind === 'in_person'); if (a && ip) ip.detail = a.value.trim();
    const op = q('ownphone'); if (op) f.ownphone = op.value.trim();
  };
  root.addEventListener('input', (e) => { keep(); if (e.target.name === 'title') { root.querySelector('.iv-hd h1').textContent = f.title || 'New event type'; } });
  root.querySelector('[name="price"]').addEventListener('change', () => { keep(); C.render(); });
  root.querySelector('[data-tg="visible"]').addEventListener('click', (e) => { f.visible = !f.visible; e.currentTarget.setAttribute('aria-checked', String(f.visible)); });
  root.querySelectorAll('[data-connect]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); keep(); connect(b.dataset.connect); }));
  root.querySelectorAll('[data-loc]').forEach((c) => {
    const pick = () => {
      keep(); const k = c.dataset.loc, on = f.locations.some((l) => l.kind === k);
      if (f.multi) { if (on && f.locations.length > 1) f.locations = f.locations.filter((l) => l.kind !== k); else if (!on) f.locations.push({ kind: k, ...(k === 'in_person' && S.page?.address ? { detail: S.page.address } : {}) }); }
      else if (!on) f.locations = [{ kind: k, ...(k === 'in_person' && S.page?.address ? { detail: S.page.address } : {}) }];
      C.render(); setTimeout(() => document.querySelector(`.bk-loc[data-loc="${k}"] + .bk-locin input`)?.focus());
    };
    c.addEventListener('click', pick); c.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); pick(); } });
  });
  root.querySelector('[data-multi]').addEventListener('click', () => { keep(); f.multi = !f.multi; if (!f.multi) f.locations = f.locations.slice(0, 1); C.render(); });
  root.querySelector('[data-save]').addEventListener('click', async (e) => { const btnEl = e.currentTarget;
    keep();
    if (!f.title.trim()) { C.toast('Add a title.'); return root.querySelector('[name="title"]').focus(); }
    const slug = (f.slug || slugify(f.title)).replace(/^-+|-+$/g, '').slice(0, 50);
    if (!slug) { C.toast('Add a link.'); return root.querySelector('[name="slug"]').focus(); }
    if (S.ev.some((x) => x.slug === slug && x.id !== id)) { C.toast('You already have an event type with that link.'); return root.querySelector('[name="slug"]').focus(); }
    const bad = f.locations.find((l) => PROV[l.kind] && !conn(PROV[l.kind]) && !/^https:\/\/\S+\.\S+/.test(l.link || ''));
    if (bad) { C.toast(`Connect ${PLACES[bad.kind].name}, or paste your own link, so people can join.`); return root.querySelector(`[name="link-${bad.kind}"]`)?.focus(); }
    if (f.locations.some((l) => l.kind === 'in_person' && !l.detail)) { C.toast('Add the address people come to.'); return root.querySelector('[name="addr"]')?.focus(); }
    f.locations = f.locations.map((l) => (PROV[l.kind] && conn(PROV[l.kind]) ? { kind: l.kind } : l));
    const row = { title: f.title.trim(), description: f.description.trim() || null, duration_min: f.duration, price: Number(f.price) || 0, slug, visible: f.visible, locations: f.locations };
    btnEl.setAttribute('aria-busy', 'true');
    try {
      if (f.ownphone !== undefined && f.ownphone !== (S.page?.phone || '')) await savePage({ phone: f.ownphone || null });
      const ip = f.locations.find((l) => l.kind === 'in_person'); if (ip?.detail && !S.page?.address) await savePage({ address: ip.detail });
      if (id) { const { data, error } = await C.sb.from('enc_event_types').update(row).eq('id', id).select().single(); if (error) throw error; S.ev[S.ev.findIndex((x) => x.id === id)] = data; }
      else { const { data, error } = await C.sb.from('enc_event_types').insert({ ...row, owner_id: C.D.user.id, position: S.ev.length }).select().single(); if (error) throw error; S.ev.push(data); }
      W.form = null; W.formFor = null; C.toast('Saved.'); C.nav(`${B()}setup/`);
    } catch (x) { C.toast(/duplicate|unique/i.test(x.message || '') ? 'You already have an event type with that link.' : C.friendly(x)); btnEl?.removeAttribute('aria-busy'); }
  });
}

// Availability (696:700)
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const TIMES = Array.from({ length: 48 }, (_, i) => `${String(Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`).concat(['23:59']);
const tsel = (name, v) => `<span class="iv-in sel bk-time"><select name="${name}">${TIMES.map((t) => `<option value="${t}"${t === v ? ' selected' : ''}>${t === '23:59' ? '11:59pm' : hm12(t)}</option>`).join('')}</select></span>`;
const NOTICE = [[0, 'No notice'], [60, '1 hour before'], [120, '2 hours before'], [240, '4 hours before'], [720, '12 hours before'], [1440, '1 day before'], [2880, '2 days before'], [10080, '1 week before']];
const BUFFER = [[0, 'No buffer'], [5, '5 minutes'], [10, '10 minutes'], [15, '15 minutes'], [30, '30 minutes'], [60, '1 hour']];
const AHEAD = [[7, '7 days'], [14, '14 days'], [30, '30 days'], [60, '60 days'], [90, '90 days'], [180, '6 months'], [365, '1 year']];
const LIMIT = [[0, 'No limit'], ...[1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20].map((n) => [n, `${n} booking${n === 1 ? '' : 's'}`])];
function availability() {
  const p = S.page;
  if (!W.hours) W.hours = structuredClone(p.hours || []);
  if (!W.rules) W.rules = { min_notice_min: p.min_notice_min, buffer_min: p.buffer_min, horizon_days: p.horizon_days, daily_limit: p.daily_limit, block_holidays: p.block_holidays };
  const H = W.hours, R = W.rules;
  const rows = DAYS.map((n, i) => {
    const d = H.find((x) => x.d === i + 1) || { d: i + 1, on: false, r: [] };
    if (!d.on) return `<div class="bk-day off">${tog(`day-${i + 1}`, false, n)}<b>${n}</b><span class="un">Unavailable</span></div>`;
    return `<div class="bk-day">${tog(`day-${i + 1}`, true, n)}<b>${n}</b><div class="rs">${(d.r.length ? d.r : [['09:00', '17:00']]).map((r, j) => `<div class="rg">${tsel(`f-${i + 1}-${j}`, r[0])}<span class="to">to</span>${tsel(`t-${i + 1}-${j}`, r[1])}${j ? `<button type="button" class="iv-x" data-rmrg="${i + 1}-${j}" aria-label="Remove these hours">${ic('Close', 14)}</button>` : ''}</div>`).join('')}</div>
      <button type="button" class="iv-x bk-add" data-addrg="${i + 1}" aria-label="Add more hours on ${n}">${ic('Plus', 16)}</button></div>`;
  }).join('');
  return `<div class="iv-pg bk-set">${setupHead('availability', btn('pri', 'Save', '', 'data-save'))}
    <div class="bk-av"><div class="bk-hours"><div class="bk-hh"><b>Working hours</b><small>${esc(p.tz)}</small></div>${rows}</div>
      <div class="bk-rules"><h3>Booking rules</h3>
        ${field('Minimum notice', sel('min_notice_min', NOTICE, R.min_notice_min))}
        ${field('Buffer between bookings', sel('buffer_min', BUFFER, R.buffer_min))}
        ${field('How far ahead people can book', sel('horizon_days', AHEAD.some(([k]) => k === R.horizon_days) ? AHEAD : AHEAD.concat([[R.horizon_days, `${R.horizon_days} days`]]), R.horizon_days))}
        ${field('Limit per day', sel('daily_limit', LIMIT, R.daily_limit))}
        <div class="bk-sw"><div><b>Block public holidays</b><small>Nigerian holidays, like Eid and Democracy Day</small></div>${tog('block_holidays', R.block_holidays, 'Block public holidays')}</div>
      </div></div></div>`;
}
function bindAvailability() {
  const root = document.querySelector('.bk-set'); if (!root) return;
  const H = W.hours, R = W.rules;
  const day = (n) => { let d = H.find((x) => x.d === n); if (!d) { d = { d: n, on: false, r: [] }; H.push(d); } return d; };
  root.querySelectorAll('[data-tg^="day-"]').forEach((t) => t.addEventListener('click', () => { const d = day(Number(t.dataset.tg.slice(4))); d.on = !d.on; if (d.on && !d.r.length) d.r = [['09:00', '17:00']]; C.render(); }));
  root.querySelectorAll('[data-addrg]').forEach((b) => b.addEventListener('click', () => { const d = day(Number(b.dataset.addrg)); const last = d.r[d.r.length - 1] || ['09:00', '12:00']; const s = last[1] < '22:00' ? addHour(last[1], 1) : '18:00'; d.r.push([s, s < '22:00' ? addHour(s, 2) : '23:59']); C.render(); }));
  root.querySelectorAll('[data-rmrg]').forEach((b) => b.addEventListener('click', () => { const [n, j] = b.dataset.rmrg.split('-').map(Number); day(n).r.splice(j, 1); C.render(); }));
  root.addEventListener('change', (e) => {
    const m = /^([ft])-(\d)-(\d+)$/.exec(e.target.name || '');
    if (m) { const d = day(Number(m[2])); if (!d.r.length) d.r = [['09:00', '17:00']]; d.r[Number(m[3])][m[1] === 'f' ? 0 : 1] = e.target.value; return; }
    if (e.target.name in R) R[e.target.name] = Number(e.target.value);
  });
  root.querySelector('[data-tg="block_holidays"]').addEventListener('click', (e) => { R.block_holidays = !R.block_holidays; e.currentTarget.setAttribute('aria-checked', String(R.block_holidays)); });
  root.querySelector('[data-save]').addEventListener('click', async (e) => { const btnEl = e.currentTarget;
    for (const d of H) { if (!d.on) continue; for (const r of d.r) if (r[1] <= r[0]) { C.toast(`On ${DAYS[d.d - 1]}, the end time must be after the start time.`); return; } }
    btnEl.setAttribute('aria-busy', 'true');
    try { const hours = DAYS.map((_, i) => { const d = H.find((x) => x.d === i + 1) || { d: i + 1, on: false, r: [] }; return { d: i + 1, on: !!d.on, r: d.on ? d.r : [] }; }); await savePage({ hours, ...R }); W.hours = null; W.rules = null; C.toast('Saved. New bookings follow these hours.'); C.render(); }
    catch (x) { C.toast(C.friendly(x)); btnEl?.removeAttribute('aria-busy'); }
  });
}
const addHour = (t, n) => { const [h, m] = t.split(':').map(Number); return `${String(Math.min(23, h + n)).padStart(2, '0')}:${String(m).padStart(2, '0')}`; };

// Booking page (696:930)
const slugNote = (g, p) => (W.slugOk === null ? (g.slug && g.slug === p.slug ? `<p class="bk-ok">${ic('Check circle', 14)}${esc(pageAddr(g.slug))} is yours</p>` : '')
  : W.slugOk ? `<p class="bk-ok">${ic('Check circle', 14)}${esc(pageAddr(g.slug))} is free</p>` : `<p class="bk-no">${ic('Warning circle', 14)}That address is taken or can’t be used. Use 3 to 40 letters, numbers or dashes.</p>`);
function pageTab() {
  const p = S.page;
  if (!W.pg) W.pg = { slug: p.slug || '', title: p.title || bizName(), about: p.about || '', logo_url: p.logo_url || '', show_rc: p.show_rc, take_payment: p.take_payment };
  const g = W.pg, rc = C.curBiz()?.rc_number;
  const slugMsg = `<div data-slugmsg>${slugNote(g, p)}</div>`;
  return `<div class="iv-pg bk-set">${setupHead('page', `${p.slug ? `<a class="iv-b sec" href="${pageUrl(p.slug)}" target="_blank" rel="noopener">${ic('External link')}View page</a>` : ''}${btn('pri', 'Save', '', 'data-save')}`)}
    <div class="bk-pg"><div class="bk-pgf">
      <div class="bk-blk"><b>Page address</b><p>Your own link on encir.co. Share it on WhatsApp, Instagram or your email signature.</p>
        <div class="bk-sub${SUBDOMAINS ? ' sfx' : ''}">${SUBDOMAINS ? '' : `<span class="pre">${PAGE_HOST}</span>`}<input name="slug" value="${esc(g.slug)}" maxlength="40" placeholder="yourbusiness" aria-label="Page address" autocapitalize="off" spellcheck="false">${SUBDOMAINS ? `<span class="post">${PAGE_HOST}</span>` : ''}</div>${slugMsg}</div>
      <div class="bk-dom"><div class="h"><b>Use your own domain</b><span class="bk-tag">Growth plan</span></div><p>Point book.yourbusiness.ng at your page. Ask Queen and we’ll set up the records for you if your domain is with Encirco.</p>
        <a class="iv-b sec" href="${C.BASE}compass/?q=${encodeURIComponent('I want my booking page on my own domain')}" data-link>Connect a domain</a></div>
      <div class="iv-2">${field('Page title', `<span class="iv-in"><input name="title" value="${esc(g.title)}" maxlength="80"></span>`)}
        ${field('Logo', `<span class="iv-in bk-file"><span class="nm">${g.logo_url ? esc(decodeURIComponent(g.logo_url.split('/').pop().replace(/^\d+-/, ''))) : '<span class="ph">Add a logo (PNG or JPG)</span>'}</span>${g.logo_url ? `<button type="button" class="iv-x" data-rmlogo aria-label="Remove logo">${ic('Close', 14)}</button>` : ''}<input type="file" name="logo" accept="image/png,image/jpeg,image/webp" aria-label="Logo"></span>`)}</div>
      ${field('About', `<span class="iv-in"><input name="about" value="${esc(g.about)}" maxlength="300" placeholder="What you do, in a sentence. Book a time that suits you."></span>`)}
      <div class="bk-sw"><div><b>Show that you are a registered business</b><small>${rc ? `Adds a small badge with your RC number (${esc(rc)})` : 'Adds a small badge with your RC number, once you’re registered'}</small></div>${tog('show_rc', g.show_rc, 'Show registered business badge')}</div>
      <div class="bk-sw"><div><b>Take payment when people book</b><small>${S.bank?.account_no ? `Paid by transfer into your ${esc(S.bank.bank || 'bank')} account. Encirco never holds it.` : 'Paid by bank transfer straight to you. <a href="' + C.BASE + 'invoices/settings/" data-link>Add your bank details</a>'}</small></div>${tog('take_payment', g.take_payment, 'Take payment when people book')}</div>
    </div>
    <div class="bk-prev"><span class="lb">Preview</span>${miniPage(g)}</div></div></div>`;
}
function miniPage(g, bg = S.page?.bg) {
  const evs = S.ev.filter((e) => e.visible).slice(0, 4);
  return `<div class="bk-mini"><div class="bar"><i></i><i></i><i></i><span>${esc(pageAddr(g?.slug || S.page?.slug) || PAGE_HOST)}</span></div>
    <div class="bd" style="${bgCss(bg)}"><div class="cd${bg?.card === 'dark' ? ' dk' : ''}"><div class="hd">${g?.logo_url ? `<img src="${esc(g.logo_url)}" alt="">` : `<span class="av">${esc(initials(g?.title || ''))}</span>`}<b>${esc(g?.title || '')}</b><small>${esc(g?.about || '')}</small>${g?.show_rc && C.curBiz()?.rc_number ? `<em>${ic('Badge check', 6)}Registered business · RC ${esc(C.curBiz().rc_number)}</em>` : ''}</div>
      ${evs.map((e) => `<div class="ev"><div><b>${esc(e.title)}</b><small>${esc(e.description || '')}</small><span>${chips(e)}</span></div><em>${priceTxt(e.price)}</em></div>`).join('') || '<div class="ev"><div><small>Your event types show here.</small></div></div>'}</div>
      <p class="ft">Get your own booking page on <b>Encirco</b></p></div></div>`;
}
function bindPage() {
  const root = document.querySelector('.bk-set'); if (!root) return;
  const g = W.pg;
  root.addEventListener('input', (e) => {
    const n = e.target.name; if (!n || n === 'logo') return;
    if (n === 'slug') {
      g.slug = e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''); if (e.target.value !== g.slug) e.target.value = g.slug;
      clearTimeout(W.slugT); W.slugOk = null;
      const note = () => { const m = root.querySelector('[data-slugmsg]'); if (m) m.innerHTML = slugNote(g, S.page); const pv = root.querySelector('.bk-prev'); if (pv) pv.innerHTML = `<span class="lb">Preview</span>${miniPage(g)}`; };
      note();
      if (g.slug && g.slug !== S.page.slug) { const want = g.slug; W.slugT = setTimeout(async () => { const { data } = await C.sb.rpc('enc_booking_slug_free', { p_slug: want }); if (g.slug === want) { W.slugOk = !!data; note(); } }, 400); }
      return;
    }
    g[n] = e.target.value; const pv = root.querySelector('.bk-prev'); if (pv) pv.innerHTML = `<span class="lb">Preview</span>${miniPage(g)}`;
  });
  for (const k of ['show_rc', 'take_payment']) root.querySelector(`[data-tg="${k}"]`).addEventListener('click', () => { g[k] = !g[k]; C.render(); });
  root.querySelector('[data-rmlogo]')?.addEventListener('click', () => { g.logo_url = ''; C.render(); });
  root.querySelector('[name="logo"]').addEventListener('change', async (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    if (f.size > 2 * 1024 * 1024) return C.toast('Use a logo under 2 MB.');
    const path = `${C.D.user.id}/booking/${Date.now()}-${f.name.replace(/[^\w.-]+/g, '-').slice(-60)}`;
    C.toast('Uploading your logo…');
    const { error } = await C.sb.storage.from('enc-logos').upload(path, f, { upsert: true, contentType: f.type }); if (error) return C.toast(C.friendly(error));
    g.logo_url = C.sb.storage.from('enc-logos').getPublicUrl(path).data.publicUrl; C.toast('Logo added. Save to put it on your page.'); C.render();
  });
  root.querySelector('[data-save]').addEventListener('click', async (e) => { const btnEl = e.currentTarget;
    if (g.slug && g.slug !== S.page.slug) { const { data } = await C.sb.rpc('enc_booking_slug_free', { p_slug: g.slug }); if (!data) { W.slugOk = false; C.render(); return C.toast('Pick another page address.'); } }
    if (!g.slug) return C.toast('Add a page address.');
    btnEl.setAttribute('aria-busy', 'true');
    try { await savePage({ slug: g.slug, title: g.title.trim() || null, about: g.about.trim() || null, logo_url: g.logo_url || null, show_rc: g.show_rc, take_payment: g.take_payment, business_id: S.page.business_id || C.curBiz()?.id || null }); W.pg = null; W.slugOk = null; C.toast('Saved. Your page is up to date.'); C.render(); }
    catch (x) { C.toast(/unique|duplicate/i.test(x.message || '') ? 'That address was just taken. Pick another.' : C.friendly(x)); btnEl?.removeAttribute('aria-busy'); }
  });
}

// Background (699:839)
function bgTab() {
  if (!W.bg) W.bg = { ...{ kind: 'plain', value: 'plain', dim: 20, card: 'light' }, ...(S.page.bg || {}), all: S.page.bg_all, seg: (S.page.bg?.kind === 'gradient' ? 'gradients' : S.page.bg?.kind === 'colour' ? 'colour' : S.page.bg?.kind === 'upload' ? 'upload' : 'photos'), view: 'desktop' };
  const g = W.bg;
  const isOn = (kind, v) => (kind === 'photo' && v === 'plain' ? (g.kind === 'plain' || (g.kind === 'photo' && g.value === 'plain')) : g.kind === kind && g.value === v);
  const sw = (kind, v, name, style) => `<button type="button" class="bk-swt${isOn(kind, v) ? ' on' : ''}" data-bg="${kind}:${v}" aria-pressed="${isOn(kind, v)}"><span class="im" style="${style}"></span><span class="nm">${name}</span></button>`;
  const photos = PHOTOS.map(([k, n]) => sw('photo', k, n, k === 'plain' ? 'background:#f4f4f5' : `background-image:url('${photoUrl(k)}')`)).join('');
  const grads = Object.entries(GRADIENTS).map(([k, [n, css]]) => sw('gradient', k, n, `background:${css}`)).join('');
  const segs = [['photos', 'Photos'], ['gradients', 'Gradients'], ['colour', 'Colour'], ['upload', 'Upload']];
  const body = g.seg === 'gradients' ? `<div class="bk-sws">${grads}</div>`
    : g.seg === 'colour' ? `<div class="bk-col"><label class="iv-f"><span>Colour</span><span class="iv-in"><input type="color" name="colour" value="${/^#[0-9a-f]{6}$/i.test(g.kind === 'colour' ? g.value : '') ? g.value : '#f4f4f5'}" aria-label="Pick a colour"><input name="hex" value="${esc(g.kind === 'colour' ? g.value : '#f4f4f5')}" maxlength="7" aria-label="Colour code"></span></label></div>`
    : g.seg === 'upload' ? `<div class="bk-up1"><label class="bk-drop">${ic('Upload', 20)}<b>${g.kind === 'upload' ? 'Replace your photo' : 'Upload a photo'}</b><small>JPG or PNG, at least 1600 pixels wide, under 5 MB</small><input type="file" name="bgfile" accept="image/jpeg,image/png,image/webp"></label>${g.kind === 'upload' ? `<span class="bk-swt on"><span class="im" style="background-image:url('${esc(g.value)}')"></span><span class="nm">Your photo</span></span>` : ''}</div>`
    : `<div class="bk-sws">${photos}</div><span class="bk-lab">Gradients</span><div class="bk-sws">${grads}</div>`;
  const photoish = g.kind === 'photo' && g.value !== 'plain' || g.kind === 'upload';
  return `<div class="iv-pg bk-set">${setupHead('background', `${S.page.slug ? `<a class="iv-b sec" href="${pageUrl(S.page.slug)}" target="_blank" rel="noopener">${ic('External link')}View page</a>` : ''}${btn('pri', 'Save', '', 'data-save')}`)}
    <div class="bk-bg"><div class="bk-pick">
      <div class="bk-blk"><b class="h15">Background</b><p>Pick what people see behind your booking page. Your details always sit on a clean card.</p></div>
      <div class="bk-seg" role="tablist">${segs.map(([k, n]) => `<button type="button" role="tab" data-seg="${k}" aria-selected="${g.seg === k}">${n}</button>`).join('')}</div>
      ${body}
      <hr>
      <div class="bk-dim${photoish ? '' : ' off'}"><span>Dim the photo</span><input type="range" name="dim" min="0" max="60" step="5" value="${Number(g.dim ?? 20)}" ${photoish ? '' : 'disabled'} aria-label="Dim the photo"><output>${Number(g.dim ?? 20)}%</output></div>
      <div class="bk-sw"><div><b>Card style</b><small>Light works on most photos</small></div><div class="bk-seg sm">${['light', 'dark'].map((k) => `<button type="button" data-card="${k}" aria-pressed="${(g.card || 'light') === k}">${k === 'light' ? 'Light' : 'Dark'}</button>`).join('')}</div></div>
      <div class="bk-sw"><div><b>Use on all my pages</b><small>Booking, invoices and receipts links</small></div>${tog('all', g.all, 'Use on all my pages')}</div>
    </div>
    <div class="bk-prv2"><div class="h"><span class="lb">Preview</span><span class="sp"></span><div class="bk-seg sm">${['desktop', 'mobile'].map((k) => `<button type="button" data-view="${k}" aria-pressed="${g.view === k}">${k === 'desktop' ? 'Desktop' : 'Mobile'}</button>`).join('')}</div></div>${bgPreview(g)}</div>
    </div></div>`;
}
function bgPreview(g) {
  const e = S.ev.find((x) => x.visible) || S.ev[0] || { title: 'Brand consultation', duration_min: 30, price: 15000, description: 'A 30 minute call to talk through your brand.', locations: [{ kind: 'meet' }] };
  const t = todayKey(), mo = monthOf(t);
  const cal = calHTML(mo, (k) => { const w = new Date(`${k}T12:00:00Z`).getUTCDay(); return { cls: k < t ? '' : w === 0 || w === 6 ? '' : k === addDays(t, 3) ? 'on' : 'has', dot: k === t }; });
  const times = ['9:00am', '9:30am', '10:00am', '11:30am', '12:00pm', '2:00pm', '2:30pm', '3:00pm', '4:30pm'];
  return `<div class="bk-bpv ${g.view}"><div class="bar"><i></i><i></i><i></i><span>${esc(pageUrl(S.page.slug, e.slug || '').replace('https://', '') || PAGE_HOST)}</span></div>
    <div class="bd" style="${bgCss(g)}"><div class="cd${g.card === 'dark' ? ' dk' : ''}">
      <div class="c1"><span class="av">${S.page.logo_url ? `<img src="${esc(S.page.logo_url)}" alt="">` : esc(initials(S.page.title || bizName()))}</span><small>${esc(S.page.title || bizName())}</small><b>${esc(e.title)}</b><p>${esc(e.description || '')}</p>
        <span>${ic('Clock', 6)}${len(e.duration_min)}</span>${(e.locations || []).slice(0, 1).map((l) => `<span>${placeMark(l, ic, 6)}${esc(placeName(l))}</span>`).join('')}<span>${ic('Naira', 6)}${priceTxt(e.price)}${Number(e.price) > 0 ? ', paid when you book' : ''}</span><span>${ic('Globe', 6)}Africa/Lagos</span></div>
      <div class="c2">${cal}</div>
      <div class="c3"><b>${dShort(addDays(t, 3)).split(' ').slice(0, 2).join(' ')}</b>${times.map((x) => `<span><i></i>${x}</span>`).join('')}</div></div>
      <p class="pw">Booking by <b>Encirco</b></p></div></div>`;
}
function bindBg() {
  const root = document.querySelector('.bk-set'); if (!root) return;
  const g = W.bg;
  const repaint = () => { const pv = root.querySelector('.bk-bpv'); if (pv) pv.outerHTML = bgPreview(g); };
  root.querySelectorAll('[data-seg]').forEach((b) => b.addEventListener('click', () => { g.seg = b.dataset.seg; C.render(); }));
  root.querySelectorAll('[data-bg]').forEach((b) => b.addEventListener('click', () => { const [k, v] = b.dataset.bg.split(':'); if (k === 'photo' && v === 'plain') { g.kind = 'plain'; g.value = 'plain'; } else { g.kind = k; g.value = v; } if (k === 'gradient' && v === 'dusk') g.card = g.card || 'light'; C.render(); }));
  root.querySelectorAll('[data-card]').forEach((b) => b.addEventListener('click', () => { g.card = b.dataset.card; C.render(); }));
  root.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => { g.view = b.dataset.view; C.render(); }));
  root.querySelector('[data-tg="all"]').addEventListener('click', (e) => { g.all = !g.all; e.currentTarget.setAttribute('aria-checked', String(g.all)); });
  const dim = root.querySelector('[name="dim"]'); dim?.addEventListener('input', () => { g.dim = Number(dim.value); root.querySelector('.bk-dim output').textContent = `${g.dim}%`; repaint(); });
  const col = root.querySelector('[name="colour"]'), hex = root.querySelector('[name="hex"]');
  col?.addEventListener('input', () => { g.kind = 'colour'; g.value = col.value; hex.value = col.value; repaint(); });
  hex?.addEventListener('input', () => { if (/^#[0-9a-f]{6}$/i.test(hex.value)) { g.kind = 'colour'; g.value = hex.value.toLowerCase(); col.value = g.value; repaint(); } });
  root.querySelector('[name="bgfile"]')?.addEventListener('change', async (e) => {
    const f = e.target.files?.[0]; if (!f) return; if (f.size > 5 * 1024 * 1024) return C.toast('Use a photo under 5 MB.');
    const path = `${C.D.user.id}/booking/bg-${Date.now()}.${(f.type.split('/')[1] || 'jpg').replace('jpeg', 'jpg')}`;
    C.toast('Uploading your photo…');
    const { error } = await C.sb.storage.from('enc-logos').upload(path, f, { upsert: true, contentType: f.type }); if (error) return C.toast(C.friendly(error));
    g.kind = 'upload'; g.value = C.sb.storage.from('enc-logos').getPublicUrl(path).data.publicUrl; C.toast('Photo added. Save to use it.'); C.render();
  });
  root.querySelector('[data-save]').addEventListener('click', async (e) => { const btnEl = e.currentTarget;
    btnEl.setAttribute('aria-busy', 'true');
    try { await savePage({ bg: { kind: g.kind, value: g.value, dim: Number(g.dim ?? 20), card: g.card || 'light' }, bg_all: !!g.all }); W.bg = null; C.toast('Saved. Your booking page has its new background.'); C.render(); }
    catch (x) { C.toast(C.friendly(x)); btnEl?.removeAttribute('aria-busy'); }
  });
}

// Settings
function settingsTab() {
  const p = S.page;
  return `<div class="iv-pg bk-set">${setupHead('settings', btn('pri', 'Save', '', 'data-save'))}
    <div class="bk-pgf" style="max-width:560px;margin-top:20px">
      <div class="bk-sw"><div><b>Confirm each booking yourself</b><small>New bookings wait in Needs a reply until you accept them</small></div>${tog('confirm_manual', p.confirm_manual, 'Confirm each booking yourself')}</div>
      ${field('Free cancellation', sel('cancel_hours', [[0, 'Any time before'], [2, 'Up to 2 hours before'], [12, 'Up to 12 hours before'], [24, 'Up to 24 hours before'], [48, 'Up to 48 hours before'], [168, 'Up to a week before']], p.cancel_hours))}
      <p class="iv-muted sm">Shown to people when they book. You decide refunds; Encirco never holds the money.</p>
      <div class="bk-apps"><b>Connected apps</b>${[['google', 'Google Meet and Calendar', '/assets/book/meet.png', 'A Meet link for every booking, bookings in your calendar, busy times blocked'], ['zoom', 'Zoom', '/assets/book/zoom.png', 'A Zoom link for every booking']].map(([k, n, img, d]) => { const c = conn(k); return `<div class="bk-app"><span class="lg"><img src="${img}" alt="" width="24" height="${k === 'zoom' ? 24 : 20}"></span><div><b>${n}</b><small>${c ? `Connected${c.email ? ` as ${esc(c.email)}` : ''}${c.error ? ' · couldn’t reach it last time, reconnect' : ''}` : d}</small></div>${c ? `${c.error ? `<button type="button" class="iv-b sec" data-connect="${k}">Reconnect</button>` : ''}<button type="button" class="iv-b ghost" data-disconnect="${k}">Disconnect</button>` : `<button type="button" class="iv-b sec" data-connect="${k}">Connect</button>`}</div>`; }).join('')}</div>
      ${field('Phone number for phone calls (optional)', `<span class="iv-in"><input name="phone" value="${esc(p.phone || '')}" inputmode="tel" maxlength="30" placeholder="0803 555 0192"></span>`)}
      ${field('Address for in-person bookings (optional)', `<span class="iv-in"><input name="address" value="${esc(p.address || '')}" maxlength="200" placeholder="12 Admiralty Way, Lekki Phase 1"></span>`)}
    </div></div>`;
}
function bindSettings() {
  const root = document.querySelector('.bk-set'); if (!root) return;
  root.querySelectorAll('[data-connect]').forEach((x) => x.addEventListener('click', () => connect(x.dataset.connect)));
  root.querySelectorAll('[data-disconnect]').forEach((x) => x.addEventListener('click', () => disconnect(x.dataset.disconnect)));
  let manual = S.page.confirm_manual;
  root.querySelector('[data-tg="confirm_manual"]').addEventListener('click', (e) => { manual = !manual; e.currentTarget.setAttribute('aria-checked', String(manual)); });
  root.querySelector('[data-save]').addEventListener('click', async (e) => { const btnEl = e.currentTarget;
    btnEl.setAttribute('aria-busy', 'true');
    try { await savePage({ confirm_manual: manual, cancel_hours: Number(root.querySelector('[name="cancel_hours"]').value), phone: root.querySelector('[name="phone"]').value.trim() || null, address: root.querySelector('[name="address"]').value.trim() || null }); C.toast('Saved.'); C.render(); }
    catch (x) { C.toast(C.friendly(x)); btnEl?.removeAttribute('aria-busy'); }
  });
}
