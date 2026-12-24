// Supabase client for the auth pages and dashboard.
import cfg from './config.js';
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.50.0/+esm';

export const configured = Boolean(cfg.url && cfg.key);
// "Keep me signed in" unticked: the session only lasts while this browser tab is open.
try {
  if (localStorage.getItem('enc-keep') === '0' && !sessionStorage.getItem('enc-alive')) {
    Object.keys(localStorage).filter((k) => /^sb-.*-auth-token/.test(k)).forEach((k) => localStorage.removeItem(k));
    localStorage.removeItem('enc-keep');
  } else sessionStorage.setItem('enc-alive', '1');
} catch { /* storage off */ }
export const sb = configured ? createClient(cfg.url, cfg.key, { auth: { persistSession: true, detectSessionInUrl: true } }) : null;

// ---------- View as (Encirco staff only) ----------
// The admin console opens /dashboard/?view_as=<user id> or /partners/?view_as=<partner id> in a new tab. That tab
// then shows the customer's app or the partner's portal exactly as they see it, read-only: nothing can be saved,
// paid, sent or uploaded from it. The database still decides what staff can read. Each view is logged.
const VA_KEYS = { customer: 'enc-view-as', partner: 'enc-view-partner' };
export const VIEW_AS = (() => {
  try {
    const p = location.pathname;
    const kind = p.startsWith('/partners/') ? 'partner' : p.startsWith('/dashboard/') && !p.startsWith('/dashboard/ops') ? 'customer' : '';
    if (!kind) return null;
    const q = new URLSearchParams(location.search), id = q.get('view_as');
    if (id && /^[0-9a-f-]{36}$/.test(id)) {
      sessionStorage.setItem(VA_KEYS[kind], JSON.stringify({ id }));
      q.delete('view_as'); history.replaceState(null, '', location.pathname + (q.toString() ? `?${q}` : '') + location.hash);
    }
    const v = JSON.parse(sessionStorage.getItem(VA_KEYS[kind]) || 'null');
    return v?.id ? { kind, ...v } : null;
  } catch { return null; }
})();
export function exitViewAs() { try { Object.values(VA_KEYS).forEach((k) => sessionStorage.removeItem(k)); } catch { /* storage off */ } }
export function setViewAs(kind, v) { try { sessionStorage.setItem(VA_KEYS[kind], JSON.stringify(v)); } catch { /* storage off */ } }
export const VIEW_ONLY = 'View only: you’re seeing this as Encirco staff, so nothing can be changed here.';
// Reads that are safe to run while viewing as someone.
const READ_RPC = new Set(['enc_is_staff', 'enc_partner_referrals', 'enc_wallet_balance', 'enc_oauth_my_apps', 'enc_admin_customers']);
if (VIEW_AS && sb) {
  const blocked = { data: null, error: { message: VIEW_ONLY, code: 'view_only' } };
  // Any chain (.insert(...).select().single(), .update().eq()...) resolves to the same "view only" error.
  const chain = () => new Proxy(function blockedChain() {}, { get: (_, k) => (k === 'then' ? (res, rej) => Promise.resolve(blocked).then(res, rej) : chain()), apply: () => chain() });
  const from = sb.from.bind(sb);
  sb.from = (t) => { const q = from(t); for (const m of ['insert', 'update', 'upsert', 'delete']) q[m] = () => chain(); return q; };
  const rpc = sb.rpc.bind(sb);
  sb.rpc = (n, a, o) => (READ_RPC.has(n) ? rpc(n, a, o) : chain());
  Object.defineProperty(sb, 'functions', { configurable: true, value: { invoke: async () => blocked } });
  const store = sb.storage;
  Object.defineProperty(sb, 'storage', { configurable: true, value: { from: (b) => { const s = store.from(b); for (const m of ['upload', 'update', 'remove', 'move', 'copy']) s[m] = async () => blocked; return s; } } });
}
// The bar at the top of a "view as" tab.
export function viewAsBar(name, extra = '') {
  if (!VIEW_AS || document.querySelector('.va-bar')) return;
  const bar = document.createElement('div');
  bar.className = 'va-bar'; bar.setAttribute('role', 'status');
  bar.innerHTML = `<span><b>Viewing as ${esc(name || 'this account')}</b> · read-only${extra ? ` · ${esc(extra)}` : ''}</span><button type="button">Exit</button>`;
  bar.querySelector('button').addEventListener('click', () => { exitViewAs(); if (window.opener) window.close(); location.href = VIEW_AS.kind === 'partner' ? `/dashboard/ops/partners/${VIEW_AS.id}/` : `/dashboard/ops/customer/${VIEW_AS.id}/`; });
  document.body.prepend(bar);
  document.documentElement.classList.add('va-on');
}
// Log each view in the admin audit trail, once per tab.
export async function logViewAs(what, target) {
  try {
    const k = `enc-va-logged-${target}`; if (sessionStorage.getItem(k)) return; sessionStorage.setItem(k, '1');
    const { data: { user } } = await sb.auth.getUser();
    const { data: st } = await sb.from('enc_staff').select('name').eq('user_id', user.id).maybeSingle();
    // Writes are blocked in this tab, so log through the untouched client method.
    await createClient(cfg.url, cfg.key, { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: `Bearer ${(await sb.auth.getSession()).data.session?.access_token}` } } })
      .from('enc_audit').insert({ actor: user.id, actor_kind: 'staff', actor_name: st?.name || user.email, action: what, ref: target });
  } catch { /* logging must never break the view */ }
}

export function setMsg(el, text, kind = 'err') {
  el.className = `form-msg ${kind}`;
  el.textContent = text;
}

// Plain-language versions of the errors people actually hit.
export function friendly(error) {
  const m = (error?.message || '').toLowerCase();
  if (m.includes('invalid login')) return 'That email and password don’t match. Try again or reset your password.';
  if (m.includes('email not confirmed')) return 'Confirm your email first, we sent you a link when you signed up.';
  if (m.includes('already registered')) return 'There’s already an account with that email. Log in instead.';
  if (m.includes('password should be')) return 'Use a password of at least 8 characters.';
  if (m.includes('rate limit') || m.includes('security purposes')) return 'Too many attempts. Wait a minute and try again.';
  if (m.includes('session missing') || m.includes('expired')) return 'This link has expired. Request a new one.';
  if (m.includes('fetch')) return 'We couldn’t reach Encirco. Check your connection and try again.';
  return error?.message || 'Something went wrong. Try again.';
}

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- Compass (AI answers from the enc-ai edge function; the key stays on the server) ----------
const AI_ERR = {
  signin: 'Sign in again to ask Compass.',
  limit: 'You’ve reached today’s Compass limit. It resets 24 hours after your first question.',
  limit_free: 'You’ve used your 20 Compass questions this month on Free. Upgrade to Growth for unlimited questions at /dashboard/upgrade/, or message us and Queen will reply.',
  busy: 'Compass is busy right now. Try again in a minute.',
  key_rejected: 'Compass can’t connect to its AI provider right now. Message us and a filing agent will reply.',
  not_configured: 'Compass isn’t switched on yet. Message us and a filing agent will reply.',
};
export async function compass({ mode = 'ask', q, history = [], business_id } = {}) {
  if (!sb) throw new Error('Compass isn’t available here.');
  const { data, error } = await sb.functions.invoke('enc-ai', { body: { mode, q, history, business_id } });
  if (error) {
    let code = '';
    try { code = (await error.context?.json())?.error || ''; } catch { /* not JSON */ }
    throw new Error(AI_ERR[code] || (/fetch|network/i.test(error.message || '') ? 'We couldn’t reach Encirco. Check your connection and try again.' : 'Compass couldn’t answer that. Try again.'));
  }
  if (!data?.text) throw new Error('Compass couldn’t answer that. Try again.');
  return data.text;
}
// Plain text from Compass → safe HTML: paragraphs, "- " lists, and /dashboard/… paths as in-app links.
// Compass can propose a booking setup as [[booking]]{json}[[/booking]]; it shows as a card the owner taps to create
// it (v1-book.js does the work, so nothing is set up without that tap).
function bookingCard(raw) {
  let j; try { j = JSON.parse(raw); } catch { return ''; }
  const ev = Array.isArray(j?.events) ? j.events.slice(0, 8) : [];
  if (!ev.length && !j?.page) return '';
  const len = (m) => (m >= 60 && m % 60 === 0 ? `${m / 60} hour${m === 60 ? '' : 's'}` : `${m} min`);
  const place = { meet: 'Google Meet', zoom: 'Zoom', whatsapp: 'WhatsApp call', phone: 'Phone call', in_person: 'In person' };
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const t12 = (t) => { const [h, m] = String(t).split(':').map(Number); return `${((h + 11) % 12) + 1}${m ? `:${String(m).padStart(2, '0')}` : ''}${h < 12 ? 'am' : 'pm'}`; };
  const hours = Array.isArray(j?.page?.hours) ? j.page.hours.filter((d) => d.on && d.r?.length).map((d) => `${days[d.d - 1]} ${d.r.map((r) => `${t12(r[0])}–${t12(r[1])}`).join(', ')}`).join(' · ') : '';
  return `<div class="bk-ai" data-bkai="${esc(encodeURIComponent(JSON.stringify(j)))}"><b>Your booking setup</b>
    ${ev.map((e) => `<div class="r"><span>${esc(e.title || 'Booking')}</span><small>${esc([len(Number(e.duration_min) || 30), place[e.location] || 'Google Meet', Number(e.price) > 0 ? `₦${Number(e.price).toLocaleString('en-NG')}` : 'Free'].join(' · '))}</small></div>`).join('')}
    ${hours ? `<p class="h">${esc(hours)}</p>` : ''}<div class="a"><button type="button" class="iv-b pri" data-bkai-go>Set it up</button><a class="iv-b ghost" href="/dashboard/bookings/setup/" data-link>Do it myself</a></div><p class="st" role="status"></p></div>`;
}
export function aiHtml(text) {
  const cards = [];
  text = String(text).replace(/\[\[booking\]\]([\s\S]*?)\[\[\/booking\]\]/g, (_, j) => { cards.push(bookingCard(j.trim().replace(/^```(?:json)?|```$/g, ''))); return `\n@@card${cards.length - 1}@@\n`; });
  const NAMES = { '': 'Home', new: 'Start something new', registrations: 'Registrations', 'registrations/new': 'Start a registration', scuml: 'SCUML', 'scuml/new': 'Get a SCUML certificate', trademarks: 'Trademarks', 'trademarks/new': 'Register a trademark', 'bank-accounts': 'Bank accounts', 'bank-accounts/new': 'Open a business bank account', 'business-email': 'Business email', invoices: 'Invoices', 'invoices/new': 'New invoice', 'invoices/customers': 'Customers', 'invoices/styles': 'Invoice styles', 'invoices/settings': 'Bank and tax details', vault: 'Vault', notifications: 'Notifications', settings: 'Settings', 'settings/billing': 'Plan and billing', upgrade: 'Change plan', support: 'Get help', compass: 'Compass' };
  const TYPE = { company: 'Register a company', 'business-name': 'Register a business name' };
  const SITE = { '/pricing/': 'See pricing', '/name-check/': 'Check a business name', '/refer/': 'Refer and earn', '/docs/mcp/': 'Use Encirco from Claude or ChatGPT', '/signup/': 'Create your account', '/call': 'Book a call' };
  const label = (p) => { const [path, qs] = p.split('?'); const k = path.replace(/^\/dashboard\/?/, '').replace(/\/$/, ''); const t = (qs || '').match(/type=([\w-]+)/); if (t && TYPE[t[1]]) return TYPE[t[1]]; return NAMES[k] || NAMES[k.split('/')[0]] || 'Open in Encirco'; };
  const link = (s) => s
    .replace(/(^|[\s(])(\/dashboard\/[\w\-/]*(?:\?[\w=&;-]+)?)/g, (_, a, p) => { const [path, qs] = p.split('?'); const h = (path.endsWith('/') ? path : path + '/') + (qs ? '?' + qs : ''); return `${a}<a href="${h}" data-link>${label(p)}</a>`; })
    .replace(/(^|[\s(])(\/blog\/([\w-]+)\/?)/g, (_, a, p, slug) => `${a}<a href="/blog/${slug}/" target="_blank" rel="noopener">${slug.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase()).replace(/\b(cac|scuml|ai|ltd|id|cama)\b/gi, (w) => w.toUpperCase()).replace(/\bnigeria\b/gi, 'Nigeria')}</a>`)
    .replace(/(^|[\s(])(\/(?:pricing|name-check|refer|signup|docs\/mcp)\/|\/call)(?=[\s.,)]|$)/g, (_, a, p) => `${a}<a href="${p}" target="_blank" rel="noopener">${SITE[p]}</a>`);
  const out = []; let list = null;
  for (const raw of String(text).replace(/\*\*(.+?)\*\*/g, '$1').split('\n')) {
    const line = raw.trim();
    const li = line.match(/^(?:[-•*]|\d+[.)])\s+(.*)$/);
    if (li) { (list ||= []).push(`<li>${link(esc(li[1]))}</li>`); continue; }
    if (list) { out.push(`<ul>${list.join('')}</ul>`); list = null; }
    const cm = line.match(/^@@card(\d+)@@$/);
    if (cm) { out.push(cards[Number(cm[1])] || ''); continue; }
    if (line) out.push(`<p>${link(esc(line))}</p>`);
  }
  if (list) out.push(`<ul>${list.join('')}</ul>`);
  return out.join('');
}

// ---------- Appearance: System / Light / Dark (saved on this device) ----------
// build.mjs turns every "prefers-color-scheme: dark" block into rules keyed on <html data-theme>,
// and an inline script in <head> applies the saved choice before the page paints.
export function getTheme() { try { return localStorage.getItem('enc-theme') || 'system'; } catch { return 'system'; } }
const motionOk = () => typeof matchMedia === 'function' && !matchMedia('(prefers-reduced-motion: reduce)').matches;
function applyTheme(t) {
  if (t === 'light' || t === 'dark') document.documentElement.setAttribute('data-theme', t); else document.documentElement.removeAttribute('data-theme');
}
export function setTheme(t) {
  try { if (t === 'light' || t === 'dark') localStorage.setItem('enc-theme', t); else localStorage.removeItem('enc-theme'); } catch { /* storage blocked: applies to this page only */ }
  const was = document.documentElement.getAttribute('data-theme') || '';
  const next = t === 'light' || t === 'dark' ? t : '';
  if (was !== next && motionOk()) {
    // Colours ease across instead of flashing: a view transition where the browser has one, a short CSS fade otherwise.
    if (document.startViewTransition) { try { document.startViewTransition(() => applyTheme(t)); } catch { applyTheme(t); } }
    else { const h = document.documentElement; h.classList.add('mo-theme'); applyTheme(t); clearTimeout(setTheme._t); setTheme._t = setTimeout(() => h.classList.remove('mo-theme'), 420); }
  } else applyTheme(t);
  for (const b of document.querySelectorAll('[data-theme-set]')) b.setAttribute('aria-checked', String(b.dataset.themeSet === t));
  for (const b of document.querySelectorAll('[data-theme-ico]')) { b.innerHTML = themeIco(t); b.classList.remove('mo-spun'); void b.offsetWidth; b.classList.add('mo-spun'); b.setAttribute('aria-label', `Appearance: ${themeName(t)}`); }
}
const TH_ICO = {
  light: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"/></svg>',
  dark: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg>',
  system: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/></svg>',
};
const themeIco = (t) => TH_ICO[t] || TH_ICO.system;
const themeName = (t) => ({ light: 'Light', dark: 'Dark' }[t] || 'System');
const CK = '<svg class="ck" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
// The small appearance switch that sits beside Upgrade. `down` opens the menu below the button instead of above it.
export const themeSeg = () => { const cur = getTheme(); return `<div class="th-seg" role="radiogroup" aria-label="Appearance">${[['system', 'System'], ['light', 'Light'], ['dark', 'Dark']].map(([k, t]) => `<button type="button" role="radio" data-theme-set="${k}" aria-checked="${cur === k}">${t}</button>`).join('')}</div>`; };
export const themeMini = ({ down = false } = {}) => { const cur = getTheme(); return `<div class="th-mini"><button type="button" class="th-mini-b" data-theme-open data-theme-ico aria-haspopup="menu" aria-expanded="false" aria-label="Appearance: ${themeName(cur)}" title="Light or dark">${themeIco(cur)}</button><div class="th-pop${down ? ' down' : ''}" role="menu" aria-label="Appearance" hidden><span class="h">Appearance</span>${['system', 'light', 'dark'].map((k) => `<button type="button" role="menuitemradio" data-theme-set="${k}" aria-checked="${cur === k}">${themeIco(k)}${themeName(k)}${CK}</button>`).join('')}</div></div>`; };
const closeThemePops = (except) => { for (const p of document.querySelectorAll('.th-pop:not([hidden])')) { if (p === except) continue; p.hidden = true; p.previousElementSibling?.setAttribute('aria-expanded', 'false'); } };
if (typeof document !== 'undefined') {
  document.addEventListener('click', (e) => {
    const o = e.target.closest?.('[data-theme-open]');
    if (o) { const pop = o.nextElementSibling; closeThemePops(pop); pop.hidden = !pop.hidden; o.setAttribute('aria-expanded', String(!pop.hidden)); if (!pop.hidden) pop.querySelector('[aria-checked=true]')?.focus(); return; }
    const inPop = e.target.closest?.('.th-pop');
    if (inPop && e.target.closest('[data-theme-set]')) { setTimeout(() => { inPop.hidden = true; inPop.previousElementSibling?.setAttribute('aria-expanded', 'false'); inPop.previousElementSibling?.focus(); }, 140); return; }
    if (!inPop) closeThemePops();
  });
  document.addEventListener('keydown', (e) => {
    const pop = e.target.closest?.('.th-pop'); if (!pop && e.key !== 'Escape') return;
    if (e.key === 'Escape') { const open = document.querySelector('.th-pop:not([hidden])'); if (open) { open.hidden = true; const b = open.previousElementSibling; b?.setAttribute('aria-expanded', 'false'); b?.focus(); e.stopPropagation(); } return; }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { const items = [...pop.querySelectorAll('[data-theme-set]')]; const i = items.indexOf(document.activeElement); items[(i + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length]?.focus(); e.preventDefault(); }
  }, true);
}
// Plays a closing animation on an overlay, toast or sheet, then calls done (straight away when motion is off).
export function leave(el, done) {
  if (!el) { done?.(); return; }
  if (!motionOk() || el.classList.contains('mo-leaving')) { el.classList.remove('mo-leaving'); done?.(); return; }
  let fin = false; const end = () => { if (fin) return; fin = true; el.classList.remove('mo-leaving'); done?.(); };
  el.classList.add('mo-leaving');
  el.addEventListener('animationend', (ev) => { if (ev.target === el || el.contains(ev.target)) setTimeout(end, 30); }, { once: true });
  setTimeout(end, 260);
}
// Skeleton placeholder in the shape of a page, used while data loads.
export const skeleton = (kind = 'page') => kind === 'list'
  ? `<div class="mo-sk" aria-hidden="true"><i class="l1"></i><i class="ln"></i><i class="ln"></i><i class="ln"></i><i class="ln"></i></div>`
  : `<div class="mo-sk" aria-hidden="true"><i class="l1"></i><i class="l2"></i><div class="row"><i></i><i></i><i></i><i></i></div><i class="blk"></i></div>`;
// Marks a button busy (spinner) while a promise runs; restores it afterwards.
export async function busy(btn, fn) {
  if (!btn) return fn();
  btn.setAttribute('aria-busy', 'true'); btn.disabled = true;
  try { return await fn(); } finally { btn.removeAttribute('aria-busy'); btn.disabled = false; }
}
if (typeof document !== 'undefined') document.addEventListener('click', (e) => { const b = e.target.closest?.('[data-theme-set]'); if (b) setTheme(b.dataset.themeSet); });
