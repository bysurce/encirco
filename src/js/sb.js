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
export function aiHtml(text) {
  const NEW = { company: 'Register a company', 'business-name': 'Register a business name', scuml: 'Get a SCUML certificate', trademark: 'Register a trademark', 'annual-returns': 'File annual returns', 'change-of-directors': 'Change directors', 'change-of-address': 'Change your address', 'share-capital': 'Change share capital' };
  const NAMES = { '': 'Dashboard', ask: 'AI mode', new: 'Start a filing', filings: 'Filings', invoices: 'Invoices', vault: 'Vault', 'vault/expiring': 'Expiring documents', settings: 'Settings', 'settings/billing': 'Billing', team: 'Team', people: 'People', compliance: 'Compliance', deadlines: 'Deadlines' };
  const label = (p) => { const k = p.replace(/^\/dashboard\/?/, '').replace(/\/$/, ''); const m = k.match(/^new\/([\w-]+)/); if (m) return NEW[m[1]] || 'Start a filing'; return NAMES[k] || NAMES[k.split('/')[0]] || 'Open in Encirco'; };
  const link = (s) => s.replace(/(^|[\s(])(\/dashboard\/[\w\-/]*)/g, (_, a, p) => `${a}<a href="${p.endsWith('/') ? p : p + '/'}" data-link>${label(p)}</a>`);
  const out = []; let list = null;
  for (const raw of String(text).replace(/\*\*(.+?)\*\*/g, '$1').split('\n')) {
    const line = raw.trim();
    const li = line.match(/^(?:[-•*]|\d+[.)])\s+(.*)$/);
    if (li) { (list ||= []).push(`<li>${link(esc(li[1]))}</li>`); continue; }
    if (list) { out.push(`<ul>${list.join('')}</ul>`); list = null; }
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
