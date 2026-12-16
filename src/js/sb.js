// Supabase client for the auth pages and dashboard.
import cfg from './config.js';
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.50.0/+esm';

export const configured = Boolean(cfg.url && cfg.key);
export const sb = configured ? createClient(cfg.url, cfg.key, { auth: { persistSession: true, detectSessionInUrl: true } }) : null;

export function setMsg(el, text, kind = 'err') {
  el.className = `form-msg ${kind}`;
  el.textContent = text;
}

// Plain-language versions of the errors people actually hit.
export function friendly(error) {
  const m = (error?.message || '').toLowerCase();
  if (m.includes('invalid login')) return 'That email and password don’t match. Try again or reset your password.';
  if (m.includes('email not confirmed')) return 'Confirm your email first — we sent you a link when you signed up.';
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
  const link = (s) => s.replace(/(^|[\s(])(\/dashboard\/[\w\-/]*)/g, (_, a, p) => `${a}<a href="${p.endsWith('/') ? p : p + '/'}" data-link>${p}</a>`);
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
export function setTheme(t) {
  try { if (t === 'light' || t === 'dark') localStorage.setItem('enc-theme', t); else localStorage.removeItem('enc-theme'); } catch { /* storage blocked: applies to this page only */ }
  if (t === 'light' || t === 'dark') document.documentElement.setAttribute('data-theme', t); else document.documentElement.removeAttribute('data-theme');
  for (const b of document.querySelectorAll('[data-theme-set]')) b.setAttribute('aria-checked', String(b.dataset.themeSet === t));
}
export const themeSeg = () => { const cur = getTheme(); return `<div class="th-seg" role="radiogroup" aria-label="Appearance">${[['system', 'System'], ['light', 'Light'], ['dark', 'Dark']].map(([k, t]) => `<button type="button" role="radio" data-theme-set="${k}" aria-checked="${cur === k}">${t}</button>`).join('')}</div>`; };
if (typeof document !== 'undefined') document.addEventListener('click', (e) => { const b = e.target.closest?.('[data-theme-set]'); if (b) setTheme(b.dataset.themeSet); });
