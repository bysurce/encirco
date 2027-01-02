// Encirco Partners (Figma Flow 11, PP1–PP7): banks open account requests, resellers track
// commission, developers manage API keys and webhooks. Every number and row comes from Supabase;
// when there is nothing yet the page says so instead of showing sample data.
import { sb, configured, friendly, esc, VIEW_AS, viewAsBar, logViewAs, exitViewAs, setViewAs } from './sb.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const BASE = '/partners/';
const WS_KEY = 'enc-pp-ws';
const KIND_KEY = 'enc-pp-kind';
const DESK = 'hello@encir.co';
const OTP_LEN = 6;
const ic = (n, s = 15) => `<i class="i i-${s}" style="--i:url(/assets/icons/${n}.svg)" aria-hidden="true"></i>`;
const say = (el, text, kind = 'err') => { if (!el) return; el.className = `pp-msg ${kind}`; el.textContent = text; };
const store = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* blocked */ } } };
const mailto = (subject) => `mailto:${DESK}?subject=${encodeURIComponent(subject)}`;
const safeUrl = (u) => (typeof u === 'string' && /^https:\/\/[^\s"'<>]+$/i.test(u) ? u : null);

// ---------- formatting ----------
const DASH = '—';
const ngn = (n) => `₦${Math.round(Number(n) || 0).toLocaleString('en-NG')}`;
const day = (iso) => (iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : DASH);
const dayTime = (iso) => (iso ? new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : DASH);
const clock = (iso) => (iso ? new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : DASH);
function ago(iso) {
  if (!iso) return DASH;
  const s = Math.max(0, (Date.now() - new Date(iso)) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 86400 * 7) return `${Math.floor(s / 86400)}d ago`;
  return day(iso);
}
const hours = (ms) => { const h = ms / 3600e3; return h < 1 ? `${Math.max(1, Math.round(h * 60))} min` : h < 48 ? `${Math.round(h)}h` : `${Math.round(h / 24)}d`; };
const initials = (s) => String(s || '?').trim().split(/[\s@._-]+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || '?';
const greet = (h = new Date().getHours()) => (h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening');
const sameMonth = (iso, d = new Date()) => { const x = new Date(iso); return x.getFullYear() === d.getFullYear() && x.getMonth() === d.getMonth(); };
const sameYear = (iso, d = new Date()) => new Date(iso).getFullYear() === d.getFullYear();
const mask = (v) => { const s = String(v ?? '').replace(/\s/g, ''); return s ? `•••••••${esc(s.slice(-3))}` : DASH; };

function csv(name, head, rows) {
  const cell = (v) => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const text = [head, ...rows].map((r) => r.map(cell).join(',')).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
  a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
async function copy(text, btn) {
  try { await navigator.clipboard.writeText(text); if (btn) { const t = btn.getAttribute('aria-label'); btn.setAttribute('aria-label', 'Copied'); btn.title = 'Copied'; setTimeout(() => { btn.setAttribute('aria-label', t || 'Copy'); btn.title = t || 'Copy'; }, 1500); } return true; } catch { return false; }
}

// ======================================================================
// PP1 · Sign in
// ======================================================================
const authEl = $('[data-auth]');
const appEl = $('[data-app]');
const bootEl = $('[data-boot]');
let email = '';
const PLACEHOLDER = { bank: 'you@example.com', reseller: 'you@example.com', developer: 'you@example.com' };
let pickedKind = ['bank', 'reseller', 'developer'].includes(store.get(KIND_KEY)) ? store.get(KIND_KEY) : 'bank';

function pickKind(k) {
  pickedKind = k;
  store.set(KIND_KEY, k);
  for (const b of $$('.pp-type [data-kind]')) b.setAttribute('aria-checked', String(b.dataset.kind === k));
  const input = $('[data-form="password"] [name=email]');
  if (input) input.placeholder = PLACEHOLDER[k];
}
$$('.pp-type [data-kind]').forEach((b) => b.addEventListener('click', () => pickKind(b.dataset.kind)));
$('.pp-type')?.addEventListener('keydown', (e) => {
  if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
  const ks = ['bank', 'reseller', 'developer'];
  const k = ks[(ks.indexOf(pickedKind) + (e.key === 'ArrowRight' ? 1 : 2)) % 3];
  pickKind(k); $(`.pp-type [data-kind="${k}"]`).focus();
});
pickKind(pickedKind);

const step = (name) => { for (const s of $$('[data-step]', authEl)) s.hidden = s.dataset.step !== name; };
const authErr = (error) => {
  const m = (error?.message || '').toLowerCase();
  if (m.includes('signups not allowed') || m.includes('user not found')) return 'There’s no partner account for that email. Partner access is by invitation, ask your Encirco contact.';
  if (m.includes('token') && (m.includes('expired') || m.includes('invalid'))) return 'That code is wrong or has expired. Check it, or send a new one.';
  return friendly(error);
};
const offline = (el) => { if (configured) return false; say(el, 'Partner sign-in isn’t switched on here yet. Email hello@encir.co and we’ll help.'); return true; };
function busy(btn, on, label) { btn.disabled = on; if (label) btn.textContent = label; }

function showAuth() {
  appEl.hidden = true; appEl.innerHTML = '';
  bootEl.hidden = true;
  authEl.hidden = false;
  step('password');
  document.title = 'Partners, Encirco';
}

const pwForm = $('[data-form="password"]');
// Partners sign in with an emailed code only (no password).
pwForm.addEventListener('submit', (e) => { e.preventDefault(); $('[data-send-code]').click(); });
async function sendCode() {
  return sb.auth.signInWithOtp({ email, options: { shouldCreateUser: false, emailRedirectTo: location.origin + BASE } });
}
let timer;
function countdown(sec = 60) {
  const btn = $('[data-resend]');
  clearInterval(timer);
  btn.disabled = true;
  const tick = () => {
    if (sec <= 0) { clearInterval(timer); btn.disabled = false; btn.textContent = 'Send a new code'; return; }
    btn.textContent = `Resend in 0:${String(sec).padStart(2, '0')}`;
    sec -= 1;
  };
  tick();
  timer = setInterval(tick, 1000);
}
$('[data-send-code]').addEventListener('click', async (e) => {
  e.preventDefault();
  const m = $('.pp-msg', pwForm);
  if (offline(m)) return;
  const em = pwForm.elements.email;
  if (!em.value.trim() || !em.checkValidity()) { em.focus(); return say(m, 'Enter your email first, then we’ll send a code.'); }
  email = em.value.trim().toLowerCase();
  const btn = e.currentTarget;
  busy(btn, true, 'Sending code…');
  const { error } = await sendCode();
  busy(btn, false, 'Email me a sign-in code');
  if (error) return say(m, authErr(error));
  say(m, '', 'info');
  $('[data-sent-to]').textContent = email;
  const cf = $('[data-form="code"]');
  cf.elements.code.value = '';
  say($('.pp-msg', cf), '', 'info');
  step('code');
  countdown();
  cf.elements.code.focus();
});
$('[data-back-pw]').addEventListener('click', () => { clearInterval(timer); step('password'); pwForm.elements.email.focus(); });
$('[data-resend]').addEventListener('click', async (e) => {
  const btn = e.currentTarget;
  const m = $('.pp-msg', $('[data-form="code"]'));
  btn.disabled = true;
  const { error } = await sendCode();
  if (error) { btn.disabled = false; return say(m, authErr(error)); }
  say(m, `New code sent to ${email}.`, 'ok');
  countdown();
});
const codeForm = $('[data-form="code"]');
codeForm.elements.code.addEventListener('input', (e) => {
  e.target.value = e.target.value.replace(/\D/g, '').slice(0, OTP_LEN);
  if (e.target.value.length === OTP_LEN) codeForm.requestSubmit();
});
codeForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const m = $('.pp-msg', codeForm);
  const token = codeForm.elements.code.value.trim();
  if (token.length !== OTP_LEN) return say(m, `Enter the ${OTP_LEN}-digit code from the email.`);
  const btn = $('button[type=submit]', codeForm);
  if (btn.disabled) return;
  busy(btn, true, 'Checking…');
  const { data, error } = await sb.auth.verifyOtp({ email, token, type: 'email' });
  busy(btn, false, 'Verify');
  if (error) return say(m, authErr(error));
  clearInterval(timer);
  start(data.session);
});

// ======================================================================
// Workspace (membership) and routing
// ======================================================================
const KINDS = {
  bank: {
    label: 'Bank', home: 'requests',
    // Bankers also register businesses for their customers (with the account included) and earn on referrals, like marketers.
    nav: [['requests', 'Requests', 'list'], ['opened', 'Accounts opened', 'check-circle'], ['kyc', 'KYC packs', 'shield'], null, ['filings', 'Filings', 'list'], ['new', 'New filing', 'plus'], ['commissions', 'Referrals', 'wallet'], null, ['webhooks', 'Webhooks & logs', 'link'], ['reports', 'Reports', 'book'], ['team', 'Team', 'users-blue'], ['settings', 'Settings', 'settings']],
  },
  reseller: {
    label: 'Reseller', home: 'dashboard',
    // Marketers get the API, MCP, webhooks and wallet too, the same as developers.
    nav: [['dashboard', 'Dashboard', 'home'], ['filings', 'Filings', 'list'], ['new', 'New filing', 'plus'], ['commissions', 'Commissions', 'wallet'], ['branding', 'Branding', 'sparkle'], null, ['keys', 'API keys', 'lock'], ['mcp', 'MCP server', 'bot'], ['webhooks', 'Webhooks & logs', 'link'], ['wallet', 'Wallet', 'wallet'], ['docs', 'Docs', 'book'], null, ['team', 'Team', 'users-blue'], ['settings', 'Settings', 'settings']],
  },
  developer: {
    label: 'Developer', home: 'overview',
    nav: [['overview', 'Overview', 'home'], ['keys', 'API keys', 'lock'], ['mcp', 'MCP server', 'bot'], ['webhooks', 'Webhooks & logs', 'link'], ['wallet', 'Wallet', 'wallet'], ['docs', 'Docs', 'book'], null, ['team', 'Team', 'users-blue'], ['settings', 'Settings', 'settings']],
  },
};
// A marketer assigned to a bank also handles that bank's business account requests.
const BANK_NAV = [['requests', 'Requests', 'list'], ['opened', 'Accounts opened', 'check-circle'], ['kyc', 'KYC packs', 'shield'], null];
const navFor = (p) => (p?.kind === 'reseller' && (p.banks || []).length ? [...BANK_NAV, ...KINDS.reseller.nav] : KINDS[p.kind].nav);
const envName = () => (S.env === 'live' ? 'live' : 'sandbox');
const S = { session: null, user: null, members: [], m: null, p: null, cache: {}, env: 'live', starting: false, staff: false };
const roleLabel = (m) => (m?.role === 'staff' ? `Encirco ${m.staffRole || 'staff'}` : m?.role === 'owner' ? 'Owner' : 'Member');
const actor = () => S.m?.name || S.user?.email || 'Partner';

async function start(session) {
  if (!session || S.starting) return;
  if (S.session?.user?.id === session.user.id && S.p) { route(); return; }
  S.starting = true;
  S.session = session; S.user = session.user; S.cache = {};
  authEl.hidden = true; bootEl.hidden = false; bootEl.textContent = 'Loading your workspace…';
  const { data, error } = await sb.from('enc_partner_members')
    .select('partner_id, name, role, enc_partners(id, kind, name, slug, logo_url, status, contact_email, commission_pct, sla_hours, banks, kyc_checked_at)')
    .eq('user_id', session.user.id);
  let rows = (data || []).filter((r) => r.enc_partners && KINDS[r.enc_partners.kind]);
  S.staff = false;
  // Encirco staff viewing one partner's portal, read-only (opened from the admin console).
  if (VIEW_AS?.kind === 'partner') {
    const { data: isStaff } = await sb.rpc('enc_is_staff');
    const { data: p } = isStaff === true ? await sb.from('enc_partners').select('id, kind, name, slug, logo_url, status, contact_email, commission_pct, sla_hours, banks, kyc_checked_at').eq('id', VIEW_AS.id).maybeSingle() : { data: null };
    if (!p || !KINDS[p.kind]) { exitViewAs(); S.starting = false; return location.replace('/partners/'); }
    // Their filing screens open the app inside the portal: show it as the partner's owner sees it.
    const { data: mem } = await sb.from('enc_partner_members').select('user_id, role').eq('partner_id', p.id).order('role', { ascending: false });
    const ownerId = (mem || []).find((x) => x.role === 'owner')?.user_id || mem?.[0]?.user_id;
    if (ownerId) setViewAs('customer', { id: ownerId });
    S.staff = true; S.viewOnly = true; S.starting = false;
    S.members = [{ partner_id: p.id, name: null, role: 'staff', staffRole: 'viewer', enc_partners: p }];
    viewAsBar(p.name, KINDS[p.kind]?.label || p.kind);
    logViewAs(`Viewed the partner portal as ${p.name}`, p.id);
    return useWorkspace(S.members[0], false);
  }
  if (!error && !rows.length) {
    // Encirco staff aren't partner members, but admins see everything: open any partner's workspace.
    // The database decides what they can read and change, not this screen.
    const { data: isStaff } = await sb.rpc('enc_is_staff');
    if (isStaff === true) {
      const [ps, me] = await Promise.all([
        sb.from('enc_partners').select('id, kind, name, slug, logo_url, status, contact_email, commission_pct, sla_hours, banks, kyc_checked_at').order('name'),
        sb.from('enc_staff').select('name, role').eq('user_id', session.user.id).maybeSingle(),
      ]);
      rows = (ps.data || []).filter((p) => KINDS[p.kind]).map((p) => ({ partner_id: p.id, name: me.data?.name || null, role: 'staff', staffRole: me.data?.role, enc_partners: p }));
      S.staff = true;
      if (!rows.length) { S.starting = false; return notLinked(null, 'You’re Encirco staff, but there are no partners yet. Add one in the admin console under Partners & API.'); }
    }
  }
  S.starting = false;
  if (error || !rows.length) return notLinked(error);
  S.members = rows.sort((a, b) => a.enc_partners.name.localeCompare(b.enc_partners.name));
  const saved = store.get(WS_KEY);
  const pick = rows.find((r) => r.partner_id === saved) || rows.find((r) => r.enc_partners.kind === pickedKind) || rows[0];
  useWorkspace(pick, false);
}

function notLinked(error, staffNote) {
  bootEl.hidden = true; authEl.hidden = true; appEl.hidden = false;
  appEl.innerHTML = `<main class="pp-center"><div class="box">
    <div class="pp-brand lg"><img class="pp-logo" src="/assets/icons/logo.svg" alt="Encirco" width="98" height="22"><span class="pp-tag">Partners</span></div>
    <h1>No partner workspace yet</h1>
    <p>${staffNote ? esc(staffNote) : 'Partners use their normal Encirco account. Apply from your menu in the Encirco app; once we approve you, the Partner portal appears there.'}</p>
    <p class="pp-c3" style="font-size:13px">Signed in as ${esc(S.user?.email || '')}${error ? ' · We couldn’t check your access just now.' : ''}</p>
    <div class="row"><a class="pp-btn pp-btn-line" href="/dashboard/">Back to the Encirco app</a>${staffNote ? '<a class="pp-btn pp-btn-acc" href="/dashboard/ops/partners/">Open Partners &amp; API</a>' : '<a class="pp-btn pp-btn-acc" href="/dashboard/partner/">Become a partner</a>'}</div>
  </div></main>`;
}

function useWorkspace(member, nav = true) {
  S.m = member; S.p = member.enc_partners; S.cache = {};
  store.set(WS_KEY, member.partner_id);
  // Opening a filing straight away: keep the first loader up until its screens are ready (one loader, not two).
  const framed = location.pathname === `${BASE}new/` && new URLSearchParams(location.search).has('open');
  if (!framed) { hideBoot(); appEl.hidden = false; }
  shell();
  if (nav) go(BASE + KINDS[S.p.kind].home + '/'); else route();
}

function parse() {
  const rest = location.pathname.startsWith(BASE) ? location.pathname.slice(BASE.length) : '';
  return rest.split('/').filter(Boolean).map(decodeURIComponent);
}
function go(path, replace = false) {
  if (location.pathname + location.search !== path) history[replace ? 'replaceState' : 'pushState']({}, '', path);
  route();
}
addEventListener('popstate', () => { if (S.p) route(); });
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="/partners/"]');
  if (!a || !S.p || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target === '_blank') return;
  e.preventDefault();
  closeMenus();
  appEl.removeAttribute('data-nav-open');
  go(a.getAttribute('href'));
});
document.addEventListener('click', (e) => { if (S.p && e.target.closest('[data-reload]')) { S.cache = {}; route(); } });
document.addEventListener('click', async (e) => {
  if (e.target.closest('[data-signout]')) {
    e.preventDefault();
    await sb?.auth.signOut();
    S.session = S.user = S.p = S.m = null; S.members = []; S.cache = {};
    history.replaceState({}, '', BASE);
    showAuth();
  }
});

// ---------- shell ----------
function orgLogo(p) {
  const u = safeUrl(p.logo_url);
  return `<span class="pp-org-logo">${u ? `<img src="${esc(u)}" alt="">` : esc(initials(p.name))}</span>`;
}
function shell() {
  const multi = S.members.length > 1;
  appEl.innerHTML = `
  <aside class="pp-side" aria-label="Partner navigation">
    <div class="pp-brand sm"><a href="/" aria-label="Encirco home"><img class="pp-logo" src="/assets/icons/logo.svg" alt="Encirco" width="76" height="17"></a><span class="pp-tag">Partners</span></div>
    <div class="pp-org">
      <button class="pp-org-btn" type="button" data-org aria-haspopup="menu" aria-expanded="false">
        ${orgLogo(S.p)}<span class="pp-org-t"><b>${esc(S.p.name)}</b><span>${KINDS[S.p.kind].label} partner</span></span>${ic('chevron-down', 14)}
      </button>
      <div class="pp-menu" role="menu" data-org-menu hidden>
        <p class="pp-menu-h">Switch to</p>
        <a role="menuitem" href="/dashboard/"><span class="pp-sw-ic">${ic('home', 14)}</span><span class="pp-org-t"><b>Encirco app</b><span>Your businesses and filings</span></span></a>
        ${S.members.length > 1 ? '<p class="pp-menu-h">Partner workspaces</p>' : ''}
        ${S.members.map((r) => `<button type="button" role="menuitem" data-ws="${esc(r.partner_id)}">${orgLogo(r.enc_partners)}<span class="pp-org-t"><b>${esc(r.enc_partners.name)}</b><span>${KINDS[r.enc_partners.kind].label}</span></span>${r.partner_id === S.p.id ? ic('check', 14) : ''}</button>`).join('')}
        ${S.staff ? `<a role="menuitem" href="/dashboard/ops/"><span class="pp-sw-ic">${ic('shield', 14)}</span><span class="pp-org-t"><b>Admin console</b><span>God mode</span></span></a>` : ''}
        <p class="pp-menu-ft">Signed in as ${esc(S.user?.email || '')} · <button type="button" data-signout>Sign out</button></p>
      </div>
    </div>
    <nav class="pp-nav" data-nav></nav>
    <div class="pp-spacer"></div>
    <div class="pp-help">
      <b>Need Encirco?</b>
      <p>Questions about a request, a payout or the API go to the Encirco team.</p>
      <a href="${mailto(`${S.p.name} · partner question`)}">Message partner desk →</a>
    </div>
  </aside>
  <div class="pp-scrim" data-scrim></div>
  <div class="pp-main">
    <header class="pp-top">
      <button class="pp-burger" type="button" aria-label="Open menu" data-burger><span></span></button>
      <div class="pp-crumb" data-crumb></div>
      <div class="pp-me">
        <button class="pp-av" type="button" aria-label="Account menu" aria-haspopup="menu" aria-expanded="false" data-me>${esc(initials(S.m.name || S.user.email))}</button>
        <div class="pp-menu" role="menu" data-me-menu hidden>
          <div style="padding:7px 8px"><div class="pp-strong" style="font-size:13px;overflow-wrap:anywhere">${esc(S.m.name || S.user.email)}</div><div class="sub" style="overflow-wrap:anywhere">${esc(S.user.email)} · ${esc(roleLabel(S.m))}</div></div>
          <hr><a role="menuitem" href="${BASE}settings/">${ic('settings', 14)}Settings</a>
          <button type="button" role="menuitem" data-signout>${ic('arrow-right', 14)}Sign out</button>
        </div>
      </div>
    </header>
    <main class="pp-content" id="pp-view" data-view tabindex="-1"></main>
  </div>`;
  navHtml();
  $('[data-burger]', appEl).addEventListener('click', () => appEl.toggleAttribute('data-nav-open'));
  $('[data-scrim]', appEl).addEventListener('click', () => appEl.removeAttribute('data-nav-open'));
  $('[data-org]', appEl).addEventListener('click', (e) => { e.stopPropagation(); toggleMenu('[data-org-menu]', e.currentTarget); });
  $('[data-me]', appEl).addEventListener('click', (e) => { e.stopPropagation(); toggleMenu('[data-me-menu]', e.currentTarget); });
  $$('[data-ws]', appEl).forEach((b) => b.addEventListener('click', () => { const r = S.members.find((x) => x.partner_id === b.dataset.ws); closeMenus(); if (r && r.partner_id !== S.p.id) useWorkspace(r); }));
}
function toggleMenu(sel, btn) {
  const menu = $(sel, appEl);
  const open = menu.hidden;
  closeMenus();
  menu.hidden = !open;
  btn.setAttribute('aria-expanded', String(open));
}
function closeMenus() { $$('.pp-menu', appEl).forEach((m) => { m.hidden = true; }); $$('[aria-expanded]', appEl).forEach((b) => b.setAttribute('aria-expanded', 'false')); }
document.addEventListener('click', (e) => { if (!e.target.closest('.pp-menu')) closeMenus(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { closeMenus(); appEl.removeAttribute('data-nav-open'); } });

function navHtml(active) {
  const el = $('[data-nav]', appEl);
  if (!el) return;
  const k = S.p.kind;
  const newCount = (S.cache.handoffs || []).filter((h) => h.status === 'sent').length;
  el.innerHTML = navFor(S.p).map((n) => {
    if (!n) return '<div style="height:10px"></div>';
    const [slug, label, icon] = n;
    if (slug === 'docs') return `<a href="/docs/" target="_blank" rel="noopener">${ic(icon)}${label}<span class="ext">${ic('external', 13)}</span></a>`;
    const badge = slug === 'requests' && newCount ? `<span class="n">${newCount}</span>` : '';
    return `<a href="${BASE}${slug}/"${slug === active ? ' aria-current="page"' : ''}>${ic(icon)}${label}${badge}</a>`;
  }).join('');
}
function crumb(parts) {
  $('[data-crumb]', appEl).innerHTML = parts.map(([t, href]) => (href ? `<a href="${href}">${esc(t)}</a>` : `<span>${esc(t)}</span>`)).join('<span class="sep">/</span>');
  document.title = `${parts[parts.length - 1][0]}, Encirco Partners`;
}
const view = () => $('[data-view]', appEl);
const head = (title, sub, actions = '') => `<div class="pp-head"><div class="t"><h1>${esc(title)}</h1>${sub ? `<p>${sub}</p>` : ''}</div>${actions ? `<div class="a">${actions}</div>` : ''}</div>`;
const kpi = (l, v, s = '', cls = '') => `<div class="pp-kpi"><span class="l">${esc(l)}</span><span class="v">${v}</span>${s ? `<span class="s ${cls}">${s}</span>` : ''}</div>`;
const empty = (icon, title, text) => `<div class="pp-empty">${ic(icon, 20)}<b>${esc(title)}</b><span>${text}</span></div>`;
const failed = (error) => `<div class="pp-empty">${ic('alert', 20)}<b>We couldn’t load this</b><span>${esc(friendly(error))}</span><button class="pp-sbtn line" type="button" data-reload>Try again</button></div>`;
// Loading without the flash: a new page only shows the loader if data takes a moment; a refresh of the page
// you're on keeps it on screen and blends the new content in, instead of blanking to "Loading…".
const reducedMo = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const ppObs = new MutationObserver(() => {
  const v = view(); if (!v || v.querySelector('.pp-load')) return;
  clearTimeout(loading.t);
  if (loading.soft) { loading.soft = false; if (!reducedMo()) { v.classList.remove('mo-refresh'); void v.offsetWidth; v.classList.add('mo-refresh'); setTimeout(() => v.classList.remove('mo-refresh'), 320); } }
});
const loading = () => {
  const v = view(); if (!v) return;
  ppObs.observe(v, { childList: true });
  const same = loading.at === location.pathname && v.childElementCount && !v.querySelector('.pp-load');
  loading.at = location.pathname;
  clearTimeout(loading.t);
  if (same) { loading.soft = true; return; }
  loading.t = setTimeout(() => { v.innerHTML = '<p class="pp-c2 pp-load" role="status" style="font-size:13px;text-align:center;padding:40px 0">Loading…</p>'; }, 160);
};
// The first loader fades away instead of vanishing.
function hideBoot() {
  if (bootEl.hidden) return;
  if (reducedMo()) { bootEl.hidden = true; return; }
  bootEl.classList.add('out'); setTimeout(() => { bootEl.hidden = true; bootEl.classList.remove('out'); }, 300);
}
function pausedBanner() {
  if (S.viewOnly) return `<div class="pp-banner">You’re viewing ${esc(S.p.name)}’s portal as Encirco staff, read-only. Nothing can be changed from here.</div>`;
  if (S.staff) return `<div class="pp-banner">You’re viewing ${esc(S.p.name)}’s workspace as Encirco staff. Changes you make here are recorded as yours.</div>`;
  if (S.p.status === 'paused') return '<div class="pp-banner">This workspace is paused. You can read past records; email hello@encir.co to switch it back on.</div>';
  return '';
}

async function route() {
  if (!S.p) return;
  const k = S.p.kind;
  const [page, arg] = parse();
  const allowed = navFor(S.p).filter(Boolean).map((n) => n[0]);
  if (!page) return go(BASE + KINDS[k].home + '/', true);
  if (page === 'clients' && allowed.includes('filings')) return go(`${BASE}filings/${location.search}`, true); // old links
  if (!allowed.includes(page) || page === 'docs') {
    navHtml('');
    document.title = 'Page not found · Encirco Partners';
    $('#pp-view').innerHTML = `<div class="pp-card">${empty('search', 'Page not found', `There’s no page at this address. <a class="pp-acc-t" href="${BASE}${KINDS[k].home}/">Back to ${esc(S.p.name)}</a>`)}</div>`;
    return;
  }
  navHtml(page);
  window.scrollTo(0, 0);
  const fn = {
    requests: arg ? () => bankDetail(arg) : bankList, opened: bankOpened, kyc: bankKyc, reports: () => soon('Reports', 'Monthly reports on requests and accounts opened aren’t ready yet. Use Export CSV on Requests in the meantime.'),
    dashboard: resellerDash, filings: resellerClients, new: arg ? () => fileFor(arg) : resellerNew, commissions: resellerCommissions, branding: resellerBranding,
    overview: devOverview, keys: devKeys, mcp: devMcp, webhooks: devWebhooks, wallet: devWallet,
    team, settings,
  }[page];
  await fn();
  // The page settles in once its data is drawn, like the dashboard.
  const v = $('#pp-view');
  const moved = route.at !== location.pathname; route.at = location.pathname;
  if (v && moved && !matchMedia('(prefers-reduced-motion: reduce)').matches) { v.classList.remove('mo-enter'); void v.offsetWidth; v.classList.add('mo-enter'); clearTimeout(route.t); route.t = setTimeout(() => v.classList.remove('mo-enter'), 900); }
}

// ---------- data ----------
async function load(key, q) {
  if (S.cache[key]) return { data: S.cache[key] };
  const { data, error } = await q();
  if (!error) S.cache[key] = data || [];
  return { data: data || [], error };
}
const handoffs = () => load('handoffs', () => sb.from('enc_handoffs').select('id, ref, kind, status, summary, data, due_at, created_at, updated_at').eq('partner_id', S.p.id).order('created_at', { ascending: false }).limit(500));
const referrals = () => load('referrals', () => sb.rpc('enc_partner_referrals', { p_partner: S.p.id }));
const refLink = (f) => `${location.origin}/r/${S.p.slug}${f ? `?f=${f}` : ''}`;
const FILING = { 'business-name': 'Business name', company: 'Limited company', scuml: 'SCUML certificate' };
const FSTAT = (x) => (x.payment_status === 'paid' ? (x.status === 'approved' ? ['Registered', 'ok'] : x.status === 'rejected' ? ['Not approved', '']  : ['Paid · in progress', 'info']) : x.status === 'draft' || !x.status ? ['Started, not paid', 'warn'] : ['Awaiting payment', 'warn']);
const commissions = () => load('commissions', () => sb.from('enc_partner_commissions').select('id, description, amount_ngn, status, paid_at, created_at').eq('partner_id', S.p.id).order('created_at', { ascending: false }).limit(1000));
const apiKeys = () => load('keys', () => sb.from('enc_api_keys').select('id, name, prefix, env, scopes, last_used_at, created_at, revoked_at').eq('partner_id', S.p.id).order('created_at', { ascending: false }));
const hooks = () => load('hooks', () => sb.from('enc_webhooks').select('id, url, events, active, created_at, secret, livemode').eq('partner_id', S.p.id).order('created_at'));
async function deliveries(hookIds) {
  if (!hookIds.length) return { data: [] };
  return load('deliveries', () => sb.from('enc_webhook_deliveries').select('id, webhook_id, event, status_code, duration_ms, payload, at').in('webhook_id', hookIds).order('at', { ascending: false }).limit(200));
}

// ======================================================================
// Bank · PP2 Requests
// ======================================================================
const D = (h) => (h.data && typeof h.data === 'object' ? h.data : {});
const company = (h) => D(h).company_name || D(h).registered_name || h.summary || h.ref;
const product = (h) => D(h).account_type || D(h).product || DASH;
const ACTIVE = ['sent', 'opened', 'in_progress', 'needs_info'];
const STATUS = { sent: ['New', 'info'], opened: ['Opened', 'info'], in_progress: ['In progress', 'warn'], needs_info: ['Needs info', 'warn'], done: ['Done', 'ok'], declined: ['Declined', ''] };
const pill = (s) => { const [t, c] = STATUS[s] || [s, '']; return `<span class="pp-pill ${c}">${esc(t)}</span>`; };
const due = (h) => (h.due_at ? new Date(h.due_at) : new Date(new Date(h.created_at).getTime() + (Number(S.p.sla_hours) || 48) * 3600e3));
function sla(h) {
  if (h.status === 'done') { const t = new Date(h.updated_at) - new Date(h.created_at); return t > 0 ? `Done in ${hours(t)}` : 'Done'; }
  if (!ACTIVE.includes(h.status)) return `<span class="pp-c3">${DASH}</span>`;
  const left = due(h) - Date.now();
  if (left < 0) return `<span class="pp-bad-t">${hours(-left)} over</span>`;
  return `<span class="${left < 6 * 3600e3 ? 'pp-warn-t' : ''}">${hours(left)} left</span>`;
}
const FILTERS = [['all', 'All'], ['sent', 'New'], ['progress', 'In progress'], ['needs_info', 'Needs info'], ['done', 'Done'], ['declined', 'Declined']];
const inFilter = (h, f) => f === 'all' || (f === 'progress' ? ['opened', 'in_progress'].includes(h.status) : h.status === f);
let bankFilter = 'all';
let bankQuery = '';

async function bankList() {
  crumb([['Requests']]);
  loading();
  const { data: rows, error } = await handoffs();
  navHtml('requests');
  const target = Number(S.p.sla_hours) || 48;
  const v = view();
  const done = rows.filter((h) => h.status === 'done');
  const times = done.map((h) => new Date(h.updated_at) - new Date(h.created_at)).filter((x) => x > 0);
  const avg = times.length ? hours(times.reduce((a, b) => a + b, 0) / times.length) : DASH;
  const over = rows.filter((h) => ACTIVE.includes(h.status) && due(h) < Date.now()).length;
  const has = !error && rows.length;
  v.innerHTML = `${pausedBanner()}
    ${head('Account requests', 'Business accounts requested by Encirco customers. Mark each one done when the account is open.', `<button class="pp-sbtn line" type="button" data-export ${has ? '' : 'disabled'}>${ic('download', 14)}Export CSV</button>`)}
    <div class="pp-kpis">
      ${kpi('New', has ? rows.filter((h) => h.status === 'sent').length : DASH, has ? 'Waiting to be opened' : 'No requests yet', 'pp-acc-t')}
      ${kpi('In progress', has ? rows.filter((h) => ['opened', 'in_progress', 'needs_info'].includes(h.status)).length : DASH, has ? `${rows.filter((h) => h.status === 'needs_info').length} waiting on more info` : '')}
      ${kpi('Done this month', has ? done.filter((h) => sameMonth(h.updated_at)).length : DASH, has ? (times.length ? `Avg ${avg} to open` : `${done.length} done in total`) : '', 'pp-ok-t')}
      ${kpi(`Over SLA (${target}h)`, has ? over : DASH, has ? (over ? 'Reply needed' : 'All on time') : '', has && over ? 'pp-bad-t' : '')}
    </div>
    <div class="pp-filters" role="toolbar" aria-label="Filter requests">
      ${FILTERS.map(([k, t]) => `<button class="pp-chip" type="button" data-f="${k}" aria-pressed="${bankFilter === k}">${t}${has ? ` · ${rows.filter((h) => inFilter(h, k)).length}` : ''}</button>`).join('')}
      <label class="pp-search">${ic('search', 14)}<input type="search" placeholder="Search RC, company…" aria-label="Search requests" value="${esc(bankQuery)}" data-q></label>
    </div>
    <div class="pp-card" data-table></div>`;
  const draw = () => {
    const q = bankQuery.trim().toLowerCase();
    const list = rows.filter((h) => inFilter(h, bankFilter) && (!q || [company(h), D(h).rc_number, h.ref].some((x) => String(x || '').toLowerCase().includes(q))));
    const t = $('[data-table]', v);
    if (error) { t.innerHTML = failed(error); return; }
    if (!rows.length) { t.innerHTML = empty('list', 'No account requests yet', 'When a business Encirco sets up chooses your bank, its request and KYC pack land here.'); return; }
    if (!list.length) { t.innerHTML = empty('search', 'Nothing matches', 'Try another filter or search.'); return; }
    t.innerHTML = `<div class="pp-tbl-wrap"><table class="pp-tbl"><thead><tr><th style="width:220px">Company</th><th>RC number</th><th>Account type</th><th>Received</th><th>SLA</th><th>Status</th><th class="r"><span class="sr-only">Action</span></th></tr></thead><tbody>
      ${list.map((h) => `<tr data-href="${BASE}requests/${encodeURIComponent(h.ref)}/"><td>${esc(company(h))}<span class="sub">${esc(h.ref)}</span></td><td>${esc(D(h).rc_number || DASH)}</td><td>${esc(product(h))}</td><td title="${esc(dayTime(h.created_at))}">${esc(ago(h.created_at))}</td><td>${sla(h)}</td><td>${ACTIVE.includes(h.status) && due(h) < Date.now() ? '<span class="pp-pill bad">Over SLA</span>' : pill(h.status)}</td><td class="act"><a class="pp-sbtn ${h.status === 'sent' ? 'acc' : ACTIVE.includes(h.status) ? 'line' : 'ghost'}" href="${BASE}requests/${encodeURIComponent(h.ref)}/">${ACTIVE.includes(h.status) ? 'Open' : 'View'}</a></td></tr>`).join('')}
    </tbody></table></div><div class="pp-tbl-foot">${list.length} of ${rows.length} request${rows.length === 1 ? '' : 's'}</div>`;
    $$('tr[data-href]', t).forEach((tr) => tr.addEventListener('click', (e) => { if (!e.target.closest('a,button')) go(tr.dataset.href); }));
  };
  draw();
  $$('[data-f]', v).forEach((b) => b.addEventListener('click', () => { bankFilter = b.dataset.f; $$('[data-f]', v).forEach((x) => x.setAttribute('aria-pressed', String(x === b))); draw(); }));
  $('[data-q]', v).addEventListener('input', (e) => { bankQuery = e.target.value; draw(); });
  $('[data-export]', v).addEventListener('click', () => csv(`${S.p.slug || 'encirco'}-requests.csv`, ['Ref', 'Business', 'RC number', 'Account', 'Status', 'Sent', 'Due', 'Updated'],
    rows.map((h) => [h.ref, company(h), D(h).rc_number || '', product(h) === DASH ? '' : product(h), (STATUS[h.status] || [h.status])[0], h.created_at, due(h).toISOString(), h.updated_at])));
}

// ======================================================================
// Bank · PP3 Request detail
// ======================================================================
async function findHandoff(ref) {
  const { data: rows } = await handoffs();
  const hit = rows.find((h) => h.ref === ref || h.id === ref);
  if (hit) return { h: hit };
  const { data, error } = await sb.from('enc_handoffs').select('id, ref, kind, status, summary, data, due_at, created_at, updated_at').eq('partner_id', S.p.id).eq('ref', ref).maybeSingle();
  return { h: data, error };
}
async function bankDetail(ref) {
  crumb([['Requests', `${BASE}requests/`], [ref]]);
  loading();
  const { h, error } = await findHandoff(ref);
  const v = view();
  if (!h) { v.innerHTML = `<div class="pp-card">${error ? failed(error) : empty('search', 'Request not found', `There’s no request ${esc(ref)} in ${esc(S.p.name)}. <a class="pp-acc-t" href="${BASE}requests/">Back to requests</a>`)}</div>`; return; }
  crumb([['Requests', `${BASE}requests/`], [company(h)]]);
  const d = D(h);
  const kyc = safeUrl(d.kyc_pack_url);
  const ev = await sb.from('enc_handoff_events').select('id, actor_kind, actor_name, title, detail, at').eq('handoff_id', h.id).order('at', { ascending: false });
  const kv = [['Registered name', d.registered_name || d.company_name], ['Type', d.entity], ['Registration', d.registration], ['RC number', d.rc_number], ['Registered on', d.registered_on ? day(d.registered_on) : null], ['Registered address', d.registered_address], ['Nature of business', d.nature_of_business], ['TIN', d.tin], ['Expected turnover', d.turnover], ['Account requested', d.account_type || d.product], ['Requested by', d.requested_by], ['Phone', d.contact_phone], ['Email', d.contact_email], ['Signatory BVN', d.bank_key ? d.signatory_bvn || 'Not yet, the customer adds it later' : d.signatory_bvn], ['Proof of address', d.bank_key ? (d.proof_of_address ? 'In the documents below' : 'Not yet, the customer adds it later') : null]].filter(([, x]) => x != null && x !== '');
  const dirs = Array.isArray(d.directors) ? d.directors : [];
  const docs = Array.isArray(d.documents) ? d.documents : [];
  v.innerHTML = `${pausedBanner()}
    ${head(company(h), [d.rc_number, product(h) === DASH ? null : product(h), d.requested_by ? `requested by ${d.requested_by} via Encirco` : null, h.ref].filter(Boolean).map(esc).join(' · '),
      `<a class="pp-sbtn line" href="${mailto(`${h.ref} · ${company(h)}`)}">${ic('mail', 14)}Message Encirco</a>
       ${kyc ? `<a class="pp-sbtn acc" href="${esc(kyc)}" target="_blank" rel="noopener" data-kyc>${ic('download', 14)}Download KYC pack</a>` : `<button class="pp-sbtn acc" type="button" disabled title="Encirco hasn’t attached a KYC pack yet">${ic('download', 14)}Download KYC pack</button>`}`)}
    <div class="pp-cols">
      <div class="l">
        <section class="pp-box"><h2>Company</h2>${kv.length ? `<dl class="pp-kv">${kv.map(([k, x]) => `<div><dt>${k}</dt><dd>${esc(x)}</dd></div>`).join('')}</dl>` : '<p class="note">Encirco hasn’t attached company details to this request yet.</p>'}</section>
        ${dirs.length ? `<section class="pp-box"><h2>${dirs.length === 1 ? 'Owner' : 'Directors and owners'}</h2><p class="note">Shared with you for opening this account only. Don’t store it anywhere else.</p>${dirs.map((p, n) => { const rows = [['Role', p.role], ['NIN', p.nin], ['BVN', p.bvn || (n === 0 && d.signatory_bvn ? d.signatory_bvn : null)], ['Date of birth', p.dob ? day(p.dob) : null], ['Gender', p.gender], ['Nationality', p.nationality], ['Occupation', p.occupation], ['Phone', p.phone], ['Email', p.email], ['Home address', p.address]].filter(([, x]) => x != null && x !== ''); return `<h3 style="font-size:14px;font-weight:500;margin:${n ? '14px' : '4px'} 0 6px">${esc(p.name || DASH)}</h3><dl class="pp-kv">${rows.map(([k2, x]) => `<div><dt>${k2}</dt><dd>${esc(x)}</dd></div>`).join('')}</dl>`; }).join('')}</section>` : '<section class="pp-box"><h2>Directors &amp; signatories</h2><p class="note">No directors listed on this request.</p></section>'}
        <section class="pp-box"><h2>Documents in the KYC pack</h2>${docs.length ? `<div class="pp-docs">${docs.map((x) => { const name = typeof x === 'string' ? x : x?.name || 'Document'; const u = safeUrl(x?.url); if (!u && x?.path) return `<button type="button" class="pp-doc" data-vault="${esc(x.path)}">${ic('file', 14)}${esc(name)}</button>`; return u ? `<a class="pp-doc" href="${esc(u)}" target="_blank" rel="noopener">${ic('file', 14)}${esc(name)}</a>` : `<span class="pp-doc">${ic('file', 14)}${esc(name)}</span>`; }).join('')}</div>` : '<p class="note">No documents attached yet.</p>'}</section>
      </div>
      <div class="r">
        ${actionCard(h, ev.data || [])}
        <section class="pp-box"><h2>Activity</h2>
          ${ev.error ? `<p class="note">${esc(friendly(ev.error))}</p>` : (ev.data || []).length ? `<ul class="pp-act">${ev.data.map((x) => `<li class="${x.actor_kind === 'partner' ? 'partner' : ''}">${ic('check-circle', 14)}<div class="t"><b>${esc(x.title)}</b><span>${esc(x.actor_name || (x.actor_kind === 'staff' ? 'Encirco' : x.actor_kind === 'system' ? 'Encirco system' : 'Partner'))} · ${esc(dayTime(x.at))}</span>${x.detail ? `<p>${esc(x.detail)}</p>` : ''}</div></li>`).join('')}</ul>` : '<p class="note">Nothing logged yet.</p>'}
          <form class="pp-fields" data-note-form style="margin-top:4px"><label><span>Add a note</span><textarea class="pp-in" name="note" rows="2" placeholder="Visible to the Encirco team"></textarea></label><p class="pp-msg"></p><button class="pp-sbtn line" type="submit">Add note</button></form>
        </section>
      </div>
    </div>`;
  bindDetail(h);
}

function actionCard(h, events) {
  const d = D(h);
  if (h.status === 'done') {
    const a = d.account && typeof d.account === 'object' ? d.account : {};
    return `<section class="pp-box"><div class="hd"><h2>Account opened</h2><span class="pp-pill ok">Done</span></div>
      <dl class="pp-kv"><div><dt>Account number</dt><dd>${esc(a.number || DASH)}</dd></div><div><dt>Account name</dt><dd>${esc(a.name || DASH)}</dd></div><div><dt>Opened</dt><dd>${esc(day(a.opened_at || h.updated_at))}</dd></div></dl>
      <p class="note">Encirco has been told and will let the customer know.</p></section>`;
  }
  if (h.status === 'declined') {
    const why = events.find((x) => x.title === 'Request declined');
    return `<section class="pp-box"><div class="hd"><h2>Declined</h2><span class="pp-pill">Declined</span></div><p class="note">${esc(why?.detail || 'This request was declined.')}</p>
      <button class="pp-sbtn line" type="button" data-set="in_progress">Reopen request</button><p class="pp-msg" data-act-msg></p></section>`;
  }
  const next = h.status === 'sent' ? `<button class="pp-sbtn line" type="button" data-set="opened">Mark as opened</button>` : h.status !== 'in_progress' ? `<button class="pp-sbtn line" type="button" data-set="in_progress">Mark in progress</button>` : '';
  return `<section class="pp-box faint"><div class="hd"><h2>Account opened?</h2>${pill(h.status)}</div>
    <p class="note">Enter the details and Encirco will let the customer know.</p>
    <form class="pp-fields" data-done-form novalidate>
      <label><span>Account number</span><input class="pp-in" name="number" inputmode="numeric" maxlength="10" placeholder="10-digit NUBAN" autocomplete="off"></label>
      <label><span>Account name</span><input class="pp-in" name="name" value="${esc(d.registered_name || d.company_name || '')}" autocomplete="off"></label>
      <label><span>Note <span class="pp-c3" style="font-weight:400">(optional)</span></span><textarea class="pp-in" name="note" rows="2" placeholder="e.g. Debit card ready for pickup at the branch"></textarea></label>
      <p class="pp-msg" data-act-msg></p>
      <button class="pp-btn pp-btn-acc pp-btn-full" type="submit">Mark as done</button>
    </form>
    <div class="pp-row">${next}<button class="pp-sbtn line" type="button" data-ask="needs_info">Need more info</button><button class="pp-sbtn ghost" type="button" data-ask="declined">Decline</button></div>
    <form class="pp-fields" data-ask-form hidden novalidate>
      <label><span data-ask-label>What do you need?</span><textarea class="pp-in" name="note" rows="3"></textarea></label>
      <p class="pp-msg"></p>
      <div class="pp-row"><button class="pp-sbtn acc" type="submit" data-ask-go>Send</button><button class="pp-sbtn ghost" type="button" data-ask-cancel>Cancel</button></div>
    </form></section>`;
}

async function setStatus(h, status, title, detail, dataPatch) {
  const patch = { status, updated_at: new Date().toISOString() };
  if (dataPatch) patch.data = { ...D(h), ...dataPatch };
  const { data, error } = await sb.from('enc_handoffs').update(patch).eq('id', h.id).select('id');
  if (error) return friendly(error);
  if (!data?.length) return 'You don’t have permission to change this request. Ask your Encirco contact.';
  const ev = await sb.from('enc_handoff_events').insert({ handoff_id: h.id, actor_kind: 'partner', actor_name: actor(), title, detail: detail || null });
  delete S.cache.handoffs;
  if (ev.error) return `Status saved, but the activity note didn’t save: ${friendly(ev.error)}`;
  return null;
}

function bindDetail(h) {
  const v = view();
  const again = () => bankDetail(h.ref);
  $$('[data-vault]', v).forEach((b) => b.addEventListener('click', async () => {
    const w = window.open('', '_blank');
    const { data, error } = await sb.storage.from('enc-vault').createSignedUrl(b.dataset.vault, 600);
    if (error || !data?.signedUrl) { w?.close(); return alertMsg({ message: 'Couldn’t open that document. Try again, or message Encirco.' }); }
    if (w) w.location = data.signedUrl; else location.href = data.signedUrl;
    sb.from('enc_handoff_events').insert({ handoff_id: h.id, actor_kind: 'partner', actor_name: actor(), title: 'Document opened', detail: b.textContent.trim() }).then(() => {});
  }));
  $('[data-kyc]', v)?.addEventListener('click', () => { sb.from('enc_handoff_events').insert({ handoff_id: h.id, actor_kind: 'partner', actor_name: actor(), title: 'KYC pack downloaded' }).then(() => {}); });
  $$('[data-set]', v).forEach((b) => b.addEventListener('click', async () => {
    const m = $('[data-act-msg]', v);
    b.disabled = true;
    const to = b.dataset.set;
    const err = await setStatus(h, to, to === 'opened' ? 'Request opened' : h.status === 'declined' ? 'Request reopened' : 'Marked in progress');
    b.disabled = false;
    if (err) return say(m, err);
    again();
  }));
  const df = $('[data-done-form]', v);
  df?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const m = $('[data-act-msg]', df);
    const num = df.elements.number.value.replace(/\s/g, '');
    if (!/^\d{10}$/.test(num)) { df.elements.number.focus(); return say(m, 'Enter the 10-digit account number.'); }
    const name = df.elements.name.value.trim();
    const note = df.elements.note.value.trim();
    const btn = $('button[type=submit]', df);
    busy(btn, true, 'Saving…');
    const err = await setStatus(h, 'done', 'Account opened', [`Account ${num}${name ? ` · ${name}` : ''}`, note].filter(Boolean).join('\n'), { account: { number: num, name: name || null, opened_at: new Date().toISOString() } });
    busy(btn, false, 'Mark as done');
    if (err) return say(m, err);
    again();
  });
  const af = $('[data-ask-form]', v);
  let askTo = null;
  $$('[data-ask]', v).forEach((b) => b.addEventListener('click', () => {
    askTo = b.dataset.ask;
    af.hidden = false;
    $('[data-ask-label]', af).textContent = askTo === 'declined' ? 'Why are you declining? Encirco shares this with the customer.' : 'What do you need from the customer?';
    $('[data-ask-go]', af).textContent = askTo === 'declined' ? 'Decline request' : 'Ask for info';
    af.elements.note.focus();
  }));
  $('[data-ask-cancel]', v)?.addEventListener('click', () => { af.hidden = true; askTo = null; });
  af?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const m = $('.pp-msg', af);
    const note = af.elements.note.value.trim();
    if (!note) { af.elements.note.focus(); return say(m, askTo === 'declined' ? 'Add a reason so Encirco can tell the customer.' : 'Say what you need so Encirco can ask the customer.'); }
    if (askTo === 'declined' && !confirm(`Decline ${company(h)}’s request? Encirco will tell the customer.`)) return;
    const btn = $('[data-ask-go]', af);
    const label = btn.textContent;
    busy(btn, true, 'Saving…');
    const err = await setStatus(h, askTo, askTo === 'declined' ? 'Request declined' : 'Asked for more information', note);
    busy(btn, false, label);
    if (err) return say(m, err);
    again();
  });
  const nf = $('[data-note-form]', v);
  nf.addEventListener('submit', async (e) => {
    e.preventDefault();
    const m = $('.pp-msg', nf);
    const note = nf.elements.note.value.trim();
    if (!note) { nf.elements.note.focus(); return say(m, 'Write a note first.'); }
    const btn = $('button[type=submit]', nf);
    busy(btn, true, 'Adding…');
    const { error } = await sb.from('enc_handoff_events').insert({ handoff_id: h.id, actor_kind: 'partner', actor_name: actor(), title: 'Note', detail: note });
    busy(btn, false, 'Add note');
    if (error) return say(m, friendly(error));
    again();
  });
}

// ---------- Bank · other pages ----------
async function bankOpened() {
  crumb([['Accounts opened']]);
  loading();
  const { data: rows, error } = await handoffs();
  const done = rows.filter((h) => h.status === 'done');
  view().innerHTML = `${head('Accounts opened', 'Every request you marked as done, with the account you opened.')}
    <div class="pp-card">${error ? failed(error) : !done.length ? empty('check-circle', 'No accounts opened yet', 'Requests you mark as done show up here.') : `<div class="pp-tbl-wrap"><table class="pp-tbl"><thead><tr><th>Business</th><th>Account number</th><th>Account name</th><th>Opened</th><th>Ref</th></tr></thead><tbody>
      ${done.map((h) => { const a = D(h).account || {}; return `<tr data-href="${BASE}requests/${encodeURIComponent(h.ref)}/"><td>${esc(company(h))}</td><td>${esc(a.number || DASH)}</td><td>${esc(a.name || DASH)}</td><td>${esc(day(a.opened_at || h.updated_at))}</td><td>${esc(h.ref)}</td></tr>`; }).join('')}
    </tbody></table></div>`}</div>`;
  rowLinks();
}
async function bankKyc() {
  crumb([['KYC packs']]);
  loading();
  const { data: rows, error } = await handoffs();
  view().innerHTML = `${head('KYC packs', 'The KYC pack Encirco attached to each request. Downloads are logged on the request.')}
    <div class="pp-card">${error ? failed(error) : !rows.length ? empty('shield', 'No KYC packs yet', 'Each account request comes with a KYC pack once Encirco attaches it.') : `<div class="pp-tbl-wrap"><table class="pp-tbl"><thead><tr><th>Business</th><th>Ref</th><th>Sent</th><th>Status</th><th class="r">KYC pack</th></tr></thead><tbody>
      ${rows.map((h) => { const u = safeUrl(D(h).kyc_pack_url); return `<tr data-href="${BASE}requests/${encodeURIComponent(h.ref)}/"><td>${esc(company(h))}</td><td>${esc(h.ref)}</td><td>${esc(day(h.created_at))}</td><td>${pill(h.status)}</td><td class="act">${u ? `<a class="pp-sbtn line" href="${esc(u)}" target="_blank" rel="noopener" data-kyc-id="${esc(h.id)}">${ic('download', 14)}Download</a>` : '<span class="pp-c3">Not attached</span>'}</td></tr>`; }).join('')}
    </tbody></table></div>`}</div>`;
  $$('[data-kyc-id]', view()).forEach((a) => a.addEventListener('click', () => { sb.from('enc_handoff_events').insert({ handoff_id: a.dataset.kycId, actor_kind: 'partner', actor_name: actor(), title: 'KYC pack downloaded' }).then(() => {}); }));
  rowLinks();
}
function rowLinks() { $$('tr[data-href]', view()).forEach((tr) => tr.addEventListener('click', (e) => { if (!e.target.closest('a,button')) go(tr.dataset.href); })); }
function soon(title, text) {
  crumb([[title]]);
  view().innerHTML = `${head(title)}<div class="pp-card">${empty('clock', 'Not available yet', esc(text))}</div>`;
}

// ======================================================================
// Reseller · PP4 Dashboard
// ======================================================================
const CSTATUS = { pending: ['Pending', 'warn'], approved: ['Available', 'info'], requested: ['Payout requested', 'warn'], paid: ['Paid', 'ok'] };
const PSTATUS = { requested: ['Waiting for Encirco', 'warn'], paid: ['Paid', 'ok'], declined: ['Declined', 'bad'] };
const payoutReqs = () => load('payouts', () => sb.from('enc_payout_requests').select('id, amount_ngn, status, bank, account_number, account_name, note, created_at, decided_at').eq('partner_id', S.p.id).order('created_at', { ascending: false }).limit(200));
const cpill = (s) => { const [t, c] = CSTATUS[s] || [s, '']; return `<span class="pp-pill ${c}">${esc(t)}</span>`; };
async function resellerDash() {
  crumb([['Dashboard']]);
  loading();
  const [c, r] = await Promise.all([commissions(), referrals()]);
  const rows = c.data;
  const custs = new Set((r.data || []).map((x) => x.customer + x.created_at.slice(0, 10)));
  const has = !c.error && rows.length;
  const sum = (list) => list.reduce((a, x) => a + (Number(x.amount_ngn) || 0), 0);
  const v = view();
  v.innerHTML = `${pausedBanner()}
    ${head(`Good ${greet()}, ${(S.m.name || '').trim().split(/\s+/)[0] || 'there'}`, `Your Encirco clients and commission at a glance${S.p.commission_pct != null ? ` · You earn ${esc(Number(S.p.commission_pct))}% per filing` : ''}.`, `<a class="pp-sbtn acc" href="${APP_NEW}">${ic('plus', 14)}File for a client</a>`)}
    <div class="pp-kpis">
      ${kpi('Filings from your customers', !r.error && r.data.length ? r.data.length : DASH, !r.error && r.data.length ? `${r.data.filter((h) => sameMonth(h.created_at)).length} this month · ${r.data.filter((h) => h.payment_status === 'paid').length} paid` : 'None yet')}
      ${kpi('Earned this month', has ? ngn(sum(rows.filter((x) => sameMonth(x.created_at)))) : DASH, has ? `${rows.filter((x) => sameMonth(x.created_at)).length} filings` : '')}
      ${kpi('Waiting for payout', has ? ngn(sum(rows.filter((x) => x.status !== 'paid'))) : DASH, has ? `${rows.filter((x) => x.status === 'approved').length} approved, ${rows.filter((x) => x.status === 'pending').length} in review` : '', 'pp-acc-t')}
      ${kpi('Paid this year', has ? ngn(sum(rows.filter((x) => x.status === 'paid' && x.paid_at && sameYear(x.paid_at)))) : DASH, '', 'pp-ok-t')}
    </div>
    <div class="pp-cols">
      <div class="l"><section class="pp-box"><div class="hd"><h2>Recent commission</h2><a class="pp-sbtn ghost" href="${BASE}commissions/">See all</a></div>
        ${c.error ? failed(c.error) : !rows.length ? empty('wallet', 'No commission yet', 'Each filing Encirco completes for a client you referred earns commission. It shows up here.') : `<div class="pp-tbl-wrap"><table class="pp-tbl"><thead><tr><th>Description</th><th>Date</th><th class="r">Amount</th><th>Status</th></tr></thead><tbody>
          ${rows.slice(0, 8).map((x) => `<tr><td>${esc(x.description || 'Commission')}</td><td>${esc(day(x.created_at))}</td><td class="r">${ngn(x.amount_ngn)}</td><td>${cpill(x.status)}</td></tr>`).join('')}
        </tbody></table></div>`}
      </section></div>
      <div class="r w320">
        <section class="pp-box"><h2>Your referral link</h2><p class="note">Customers who sign up through this link are yours, with every filing they start. Share it on WhatsApp, in emails or on your flyers.</p>
          <div class="pp-linkbox"><span class="pp-mono">${esc(refLink().replace(/^https?:\/\//, ''))}</span><button class="pp-copy" type="button" data-copy="${esc(refLink())}" aria-label="Copy link" title="Copy link">${ic('copy', 16)}</button></div>
          <p class="note" style="margin-top:10px">Straight to one registration:</p>
          ${Object.entries(FILING).map(([f, t]) => `<div class="pp-linkbox" style="margin-top:6px"><span>${t}</span><button class="pp-copy" type="button" data-copy="${esc(refLink(f))}" aria-label="Copy ${t} link" title="Copy ${t} link">${ic('copy', 16)}</button></div>`).join('')}
          <a class="pp-sbtn line" href="${APP_NEW}" style="margin-top:12px">${ic('plus', 14)}Register a business for a customer</a></section>
        <section class="pp-box"><div class="hd"><h2>White-label portal</h2><button class="pp-toggle" type="button" role="switch" aria-checked="false" aria-label="Use my branding on client emails" disabled></button></div><p class="note">Your logo on client emails and the client portal. Not available yet, ask your Encirco contact.</p></section>
      </div>
    </div>`;
  $$('[data-copy]', v).forEach((b) => b.addEventListener('click', () => copy(b.dataset.copy, b)));
}
async function resellerClients() {
  crumb([['Filings']]);
  loading();
  const r = await referrals();
  const st = (x) => (x.status === 'query' ? ['Needs you', 'bad'] : x.payment_status !== 'paid' && x.status !== 'draft' ? ['Waiting for payment', 'warn'] : FSTAT(x));
  const q0 = new URLSearchParams(location.search), tab = q0.get('t') || 'all', q = (q0.get('q') || '').toLowerCase();
  const TABS = [['all', 'All', () => true], ['draft', 'Drafts', (x) => x.status === 'draft'], ['open', 'In progress', (x) => !['draft', 'approved', 'rejected'].includes(x.status)], ['done', 'Completed', (x) => x.status === 'approved'], ['referred', 'Referred', (x) => !x.mine]];
  const all = r.data || [];
  const rows = all.filter((TABS.find((t) => t[0] === tab) || TABS[0])[2]).filter((x) => !q || `${x.customer} ${x.business} ${x.filing}`.toLowerCase().includes(q));
  view().innerHTML = `${head('Filings', 'Your filing history: everything you filed for customers, filings made with your API key, and customers who signed up through your link.', `<a class="pp-sbtn acc" href="${APP_NEW}">${ic('plus', 14)}New filing</a>`)}
    ${all.length ? `<div class="pp-row" style="justify-content:space-between;flex-wrap:wrap;gap:12px;margin-bottom:12px"><nav class="pp-env" aria-label="Filter filings">${TABS.map(([k, t, fn]) => `<a href="${BASE}filings/${k === 'all' ? '' : `?t=${k}`}" role="radio" aria-checked="${k === tab}" style="text-decoration:none">${t} <span class="pp-c3">${all.filter(fn).length}</span></a>`).join('')}</nav>
      <form data-fsearch role="search"><input class="pp-in" name="q" value="${esc(q)}" placeholder="Search customer or business" aria-label="Search filings" style="min-width:240px"></form></div>` : ''}
    <div class="pp-card">${r.error ? failed(r.error) : !all.length ? empty('list', 'No filings yet', 'Register a business or get a SCUML certificate for a customer, or share your referral link. Every filing shows up here.') : !rows.length ? empty('search', 'Nothing matches', 'Try another tab or search.') : `<div class="pp-tbl-wrap"><table class="pp-tbl"><thead><tr><th>Customer</th><th>Business</th><th>Registration</th><th>Status</th><th>Started</th><th class="r">Price</th><th aria-label="Actions"></th></tr></thead><tbody>
      ${rows.map((x) => { const [t, c] = st(x); const nm = esc(x.business || DASH); const href = x.mine ? `${BASE}new/?open=${encodeURIComponent(`/dashboard/${/scuml/i.test(x.filing) ? 'scuml' : 'registrations'}/${x.filing_id}/`)}` : ''; return `<tr${href ? ` data-href="${esc(href)}" style="cursor:pointer"` : ''}><td>${href ? `<a href="${esc(href)}">${esc(x.customer)}</a>` : esc(x.customer)}${x.mine ? '' : '<span class="sub">Signed up through your link</span>'}</td><td>${href ? `<a href="${esc(href)}">${nm}</a>` : nm}</td><td>${esc(x.filing)}</td><td><span class="pp-pill ${c}">${esc(t)}</span></td><td>${esc(day(x.created_at))}</td><td class="r">${x.amount_ngn ? ngn(x.amount_ngn) : DASH}</td><td class="r">${x.mine && x.status === 'draft' && x.payment_status !== 'paid' ? `<button type="button" class="pp-sbtn ghost danger" data-pdel="${esc(x.filing_id)}" aria-label="Delete draft for ${esc(x.customer)}">Delete</button>` : ''}</td></tr>`; }).join('')}
    </tbody></table></div>`}</div>`;
  $$('tr[data-href]', view()).forEach((tr) => tr.addEventListener('click', (e) => { if (e.target.closest('a,button')) return; go(tr.dataset.href); }));
  $('[data-fsearch]', view())?.addEventListener('submit', (e) => { e.preventDefault(); const v = e.target.q.value.trim(); go(`${BASE}filings/?${new URLSearchParams({ ...(tab !== 'all' ? { t: tab } : {}), ...(v ? { q: v } : {}) })}`); });
  // Delete a draft: first click asks, second click deletes it and any files uploaded for it.
  $$('[data-pdel]', view()).forEach((b) => b.addEventListener('click', async () => {
    if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Delete draft?'; setTimeout(() => { if (b.isConnected && !b.disabled) { delete b.dataset.sure; b.textContent = 'Delete'; } }, 4000); return; }
    b.disabled = true; b.textContent = 'Deleting…';
    try {
      const id = b.dataset.pdel;
      const { data: docs } = await sb.from('enc_documents').select('id, path').eq('filing_id', id).eq('owner_id', S.user.id);
      if (docs?.length) { await sb.storage.from('enc-vault').remove(docs.map((x) => x.path)); await sb.from('enc_documents').delete().in('id', docs.map((x) => x.id)); }
      const { data, error } = await sb.from('enc_filings').delete().eq('id', id).eq('status', 'draft').select('id');
      if (error) throw error;
      if (!data?.length) throw new Error('Only the teammate who started this draft can delete it.');
      delete S.cache.referrals; alertMsg({ message: 'Draft deleted.' }); resellerClients();
    } catch (e) { b.disabled = false; delete b.dataset.sure; b.textContent = 'Delete'; alertMsg({ message: friendly(e) }); }
  }));
}
// ======================================================================
// Reseller · File for a customer. The marketer fills in everything (through the API, with their portal session),
// pays by card or transfer, and the customer only gets emails. Business names and limited companies.
// ======================================================================
const STATES = ['Abia', 'Abuja (FCT)', 'Adamawa', 'Akwa Ibom', 'Anambra', 'Bauchi', 'Bayelsa', 'Benue', 'Borno', 'Cross River', 'Delta', 'Ebonyi', 'Edo', 'Ekiti', 'Enugu', 'Gombe', 'Imo', 'Jigawa', 'Kaduna', 'Kano', 'Katsina', 'Kebbi', 'Kogi', 'Kwara', 'Lagos', 'Nasarawa', 'Niger', 'Ogun', 'Ondo', 'Osun', 'Oyo', 'Plateau', 'Rivers', 'Sokoto', 'Taraba', 'Yobe', 'Zamfara'];
const stateOpts = (v) => `<option value="">Choose a state</option>${STATES.map((x) => `<option${x === v ? ' selected' : ''}>${x}</option>`).join('')}`;
const PST = { draft: ['Draft', 'warn'], submitted: ['Submitted', 'info'], filed: ['Filed with CAC', 'info'], action_required: ['Query from CAC', 'warn'], registered: ['Registered', 'ok'], rejected: ['Not accepted', 'bad'] };
async function api(path, opts = {}) {
  const { data: { session } } = await sb.auth.getSession();
  const r = await fetch(`/v1${path}`, { ...opts, headers: { Authorization: `Bearer ${session?.access_token || ''}`, 'encirco-partner': S.p.id, 'Content-Type': 'application/json', ...(opts.headers || {}) }, body: opts.body ? JSON.stringify(opts.body) : undefined });
  const b = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(b?.error?.message || `Request failed (${r.status})`); e.problems = b?.error?.problems; throw e; }
  return b;
}
const fileB64 = (f) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = no; r.readAsDataURL(f); });

const APP_NEW = `${BASE}new/`;
// Marketers register customers' businesses with the very same screens customers use: the app's registration flow,
// shown inside the portal (the app hides its own sidebar and header when it's embedded here).
function resellerNew() {
  const q = new URLSearchParams(location.search);
  let open = q.get('open') || '';
  if (!open) {
    // First, what are they filing? Both open the app's own screens inside the portal.
    crumb([['Filings', `${BASE}filings/`], ['New filing']]);
    const card = (to, icon, t, sub) => `<a class="pp-pick" href="${BASE}new/?open=${encodeURIComponent(to)}">${ic(icon, 20)}<span><b>${t}</b><small>${sub}</small></span>${ic('chevron-right', 16)}</a>`;
    view().innerHTML = `${head('New filing for a customer', 'You fill it in and pay. Your customer gets an email at each step and their certificate. They don’t need to sign in.')}
      <div class="pp-picks">${card('/dashboard/registrations/new/?for=customer', 'building', 'Register a business', 'Business name or limited company, with the Corporate Affairs Commission')}
      ${card('/dashboard/scuml/new/?for=customer', 'shield', 'SCUML certificate', 'For a customer’s business that’s already registered')}</div>`;
    return;
  }
  if (!/^\/dashboard\/(registrations|scuml)\//.test(open)) open = '/dashboard/registrations/new/?for=customer';
  const ref = q.get('reference') || q.get('trxref');
  if (ref) open += `${open.includes('?') ? '&' : '?'}reference=${encodeURIComponent(ref)}`;
  if (q.toString()) history.replaceState({}, '', `${BASE}new/`);
  const what = open.startsWith('/dashboard/scuml/') ? 'SCUML certificate' : 'Register a business';
  crumb([['Filings', `${BASE}filings/`], ['New filing', `${BASE}new/`], [what]]);
  // One loader: the portal's, until the embedded app says it's ready (the app hides its own loader when embedded).
  clearTimeout(loading.t);
  // The first loader is still up when the portal opened straight onto this screen; otherwise show the small one.
  view().innerHTML = appEl.hidden ? '' : '<p class="pp-c2 pp-load" role="status" style="font-size:13px;text-align:center;padding:40px 0">Loading…</p>';
  const fr = document.createElement('iframe');
  fr.className = 'pp-appframe'; fr.title = what; fr.src = open; fr.style.cssText = 'position:absolute;opacity:0;pointer-events:none';
  view().append(fr);
  const show = () => { hideBoot(); appEl.hidden = false; if (!fr.isConnected) return; view().querySelectorAll(':scope > :not(iframe)').forEach((n) => n.remove()); fr.style.cssText = ''; removeEventListener('message', onMsg); };
  const onMsg = (e) => { if (e.origin === location.origin && e.source === fr.contentWindow && e.data?.type === 'enc-app-ready') setTimeout(show, 200); };  // give the frame a moment to paint, so no blank card flashes
  addEventListener('message', onMsg);
  setTimeout(show, 25000);
}

async function fileFor(id) {
  crumb([['Filings', `${BASE}filings/`], ['Registration']]);
  loading();
  const q = new URLSearchParams(location.search);
  if (q.get('reference')) {
    // Back from Paystack: confirm the payment, then drop the reference from the address.
    await sb.functions.invoke('paystack', { body: { action: 'verify', reference: q.get('reference') } }).catch(() => {});
    history.replaceState({}, '', `${BASE}new/${id}/`);
  }
  let inc;
  try { inc = await api(`/incorporations/${id}`); } catch (er) { view().innerHTML = `<div class="pp-card">${failed(er)}</div>`; return; }
  const co = inc.type === 'company', b = inc.business || {}, addr = b.registered_address || {};
  const [stT, stC] = PST[inc.status] || [inc.status, ''];
  const title = inc.names?.[0] || 'Registration';
  crumb([['Filings', `${BASE}filings/`], [title]]);
  const v = view();
  if (inc.status !== 'draft') {
    const pay = inc.payment || {};
    const unpaid = pay.status !== 'paid';
    v.innerHTML = `${head(title, `<span class="pp-pill ${stC}">${esc(stT)}</span> ${co ? 'Limited company' : 'Business name'} for ${esc(inc.customer?.name || 'your customer')}`)}
      <section class="pp-box" style="max-width:640px">
        ${unpaid ? `<h2>Pay to start</h2><p class="note">${ngn(pay.amount)} all in. Queen starts as soon as it’s paid, and ${esc(inc.customer?.name?.split(' ')[0] || 'your customer')} gets an email that it’s started.</p><p class="pp-msg" data-paymsg></p><div class="pp-row"><button class="pp-sbtn acc" type="button" data-pay>Pay ${ngn(pay.amount)}</button></div>`
          : `<h2>${inc.status === 'registered' ? 'Registered' : 'In progress'}</h2><p class="note">${inc.status === 'registered' ? `Registered${inc.registration?.rc_number ? `, number ${esc(inc.registration.rc_number)}` : ''}. ${esc(inc.customer?.name || 'Your customer')} has been emailed their certificate.` : `Paid ${day(pay.paid_at)}. We email ${esc(inc.customer?.email || 'your customer')} at every step.`}</p>`}
        <dl class="pp-dl"><dt>Customer</dt><dd>${esc(inc.customer?.name || '')} · ${esc(inc.customer?.email || '')}</dd><dt>Names</dt><dd>${esc((inc.names || []).join(' / '))}</dd><dt>People</dt><dd>${esc((inc.people || []).map((x) => x.full_name).filter(Boolean).join(', ') || DASH)}</dd>${inc.open_queries ? `<dt>Queries</dt><dd>${inc.open_queries} open. Queen will contact you.</dd>` : ''}</dl>
      </section>`;
    const pb = $('[data-pay]', v);
    pb?.addEventListener('click', async () => {
      pb.disabled = true; const m = $('[data-paymsg]', v); m.textContent = '';
      const { data, error } = await sb.functions.invoke('paystack', { body: { action: 'init', filing_id: inc.id, return_to: `${location.origin}${BASE}new/${inc.id}/` } });
      if (error || data?.error) { pb.disabled = false; m.className = 'pp-msg err'; m.textContent = data?.error || friendly(error); return; }
      if (data?.paid) return fileFor(id);
      location.href = data.url;
    });
    return;
  }
  const docOk = (p, k) => (p.documents || {})[k];
  const person = (p) => `<div class="pp-person" data-pid="${esc(p.id)}"><div class="hd"><b>${esc(p.full_name || 'New person')}</b><span class="pp-c3">${esc((p.roles || []).join(' and ') || '')}${p.ownership_percent ? ` · ${p.ownership_percent}%` : ''}</span><span class="pp-pill ${p.details_status === 'complete' ? 'ok' : 'warn'}">${p.details_status === 'complete' ? 'Details complete' : 'Details missing'}</span><button class="pp-sbtn ghost" type="button" data-pdel="${esc(p.id)}">Remove</button></div>
      <div class="pp-docs">${[['nin_slip', 'NIN slip'], ['signature', 'Signature'], ['passport_photo', 'Passport photo']].map(([k, t]) => `<label class="pp-doc${docOk(p, k) ? ' ok' : ''}">${ic(docOk(p, k) ? 'check' : 'upload', 14)}<span>${t}${docOk(p, k) ? ' · uploaded' : ''}</span><input type="file" accept="application/pdf,image/png,image/jpeg,image/webp" data-doc="${k}" data-person="${esc(p.id)}" hidden></label>`).join('')}</div></div>`;
  v.innerHTML = `${head(title, `<span class="pp-pill ${stC}">${esc(stT)}</span> ${co ? 'Limited company' : 'Business name'} for ${esc(inc.customer?.name || '')} · ${esc(inc.customer?.email || '')}`)}
    <div class="pp-file">
    <section class="pp-box"><h2>1. The business</h2><form class="pp-fields" data-biz novalidate>
      <label><span>Proposed names</span><input class="pp-in" name="n1" value="${esc(inc.names?.[0] || '')}" required maxlength="120"><input class="pp-in" name="n2" value="${esc(inc.names?.[1] || '')}" maxlength="120" placeholder="Second choice (optional)" style="margin-top:6px"></label>
      <label><span>What does the business do?</span><input class="pp-in" name="nature" value="${esc(b.nature_of_business || '')}" required maxlength="160" placeholder="e.g. Food processing and packaging"></label>
      <label><span>Describe it in a sentence or two</span><textarea class="pp-in" name="desc" rows="2" maxlength="500" required>${esc(b.description || '')}</textarea></label>
      <label><span>Business address</span><input class="pp-in" name="street" value="${esc((addr.street || '').split(', ')[0])}" required maxlength="160" placeholder="House number and street"></label>
      <div class="pp-two"><label><span>City</span><input class="pp-in" name="city" value="${esc(addr.city || '')}" required maxlength="60"></label><label><span>State</span><select class="pp-in" name="state" required>${stateOpts(addr.state || '')}</select></label></div>
      <div class="pp-two"><label><span>Business email <span class="pp-c3" style="font-weight:400">(optional)</span></span><input class="pp-in" name="bemail" value="${esc(b.email || inc.customer?.email || '')}" maxlength="120"></label><label><span>Business phone <span class="pp-c3" style="font-weight:400">(optional)</span></span><input class="pp-in" name="bphone" value="${esc(b.phone || inc.customer?.phone || '')}" maxlength="20"></label></div>
      ${co ? `<label><span>Share capital (₦)</span><input class="pp-in" name="capital" inputmode="numeric" value="${esc(inc.share_capital || 1000000)}"><span class="hint">₦1,000,000 is included. Each extra ₦1,000,000 adds ₦20,000.</span></label>` : ''}
      <p class="pp-msg"></p><div class="pp-row"><button class="pp-sbtn acc" type="submit">Save business details</button></div></form></section>

    <section class="pp-box"><h2>2. ${co ? 'Directors and shareholders' : 'Owner (proprietor)'}</h2>
      <div data-people>${(inc.people || []).map(person).join('') || `<p class="note">${co ? 'Add at least one director and one shareholder. One person can be both.' : 'Add the person who owns the business.'}</p>`}</div>
      <details class="pp-add"${(inc.people || []).length ? '' : ' open'}><summary class="pp-sbtn line">${ic('plus', 14)}Add a person</summary><form class="pp-fields" data-person novalidate style="margin-top:12px">
        <div class="pp-two"><label><span>First name</span><input class="pp-in" name="first" required maxlength="60"></label><label><span>Last name</span><input class="pp-in" name="last" required maxlength="60"></label></div>
        <div class="pp-two"><label><span>Other names <span class="pp-c3" style="font-weight:400">(optional)</span></span><input class="pp-in" name="other" maxlength="60"></label><label><span>Date of birth</span><input class="pp-in" name="dob" type="date" required></label></div>
        <div class="pp-two"><label><span>Gender</span><select class="pp-in" name="gender" required><option value="">Choose</option><option value="female">Female</option><option value="male">Male</option></select></label><label><span>NIN</span><input class="pp-in" name="nin" inputmode="numeric" pattern="[0-9]{11}" maxlength="11" required placeholder="11 digits"></label></div>
        <div class="pp-two"><label><span>Phone</span><input class="pp-in" name="phone" type="tel" required maxlength="20"></label><label><span>Email <span class="pp-c3" style="font-weight:400">(optional)</span></span><input class="pp-in" name="email" type="email" maxlength="120"></label></div>
        <div class="pp-two"><label><span>Occupation</span><input class="pp-in" name="occupation" required maxlength="60"></label><label><span>State of origin</span><select class="pp-in" name="origin" required>${stateOpts('')}</select></label></div>
        <div class="pp-two"><label><span>House number</span><input class="pp-in" name="house" required maxlength="20"></label><label><span>Street</span><input class="pp-in" name="street" required maxlength="120"></label></div>
        <div class="pp-two"><label><span>City</span><input class="pp-in" name="city" required maxlength="60"></label><label><span>State</span><select class="pp-in" name="rstate" required>${stateOpts('')}</select></label></div>
        ${co ? `<div class="pp-two"><label style="flex-direction:row;gap:14px;align-items:center"><span style="display:flex;gap:6px;align-items:center;font-weight:400"><input type="checkbox" name="dir" checked>Director</span><span style="display:flex;gap:6px;align-items:center;font-weight:400"><input type="checkbox" name="sh" checked>Shareholder</span></label><label><span>Ownership %</span><input class="pp-in" name="pct" inputmode="decimal" placeholder="e.g. 100"></label></div>` : ''}
        <p class="pp-msg"></p><div class="pp-row"><button class="pp-sbtn acc" type="submit">Add person</button></div></form></details>
    </section>

    <section class="pp-box"><h2>3. Check and pay</h2><div data-ready><p class="note">Checking…</p></div></section>
    </div>`;
  const reload = () => fileFor(id);
  const save = async (form, body) => {
    const m = $('.pp-msg', form), btn = $('button[type=submit]', form); m.className = 'pp-msg'; m.textContent = ''; btn.disabled = true;
    try { await api(`/incorporations/${id}`, { method: 'PATCH', body }); await reload(); } catch (er) { btn.disabled = false; m.className = 'pp-msg err'; m.textContent = er.message; }
  };
  $('[data-biz]', v).addEventListener('submit', (e) => {
    e.preventDefault(); const f = e.currentTarget; if (!f.reportValidity()) return;
    let names = [f.n1.value.trim(), f.n2.value.trim()].filter(Boolean);
    if (co) names = names.map((n) => (/\b(limited|ltd\.?)\s*$/i.test(n) ? n : `${n} Limited`));
    const body = { names, business: { nature_of_business: f.nature.value.trim(), description: f.desc.value.trim(), email: f.bemail.value.trim(), phone: f.bphone.value.trim(), registered_address: { street: f.street.value.trim(), city: f.city.value.trim(), state: f.state.value } } };
    if (co) body.share_capital = Math.round(Number(String(f.capital.value).replace(/[^\d]/g, '')) || 1000000);
    save(f, body);
  });
  $('[data-person]', v).addEventListener('submit', async (e) => {
    e.preventDefault(); const f = e.currentTarget; if (!f.reportValidity()) return;
    const m = $('.pp-msg', f), btn = $('button[type=submit]', f); m.className = 'pp-msg'; m.textContent = ''; btn.disabled = true;
    const roles = co ? [f.dir.checked ? 'director' : null, f.sh.checked ? 'shareholder' : null].filter(Boolean) : ['proprietor'];
    if (!roles.length) { btn.disabled = false; m.className = 'pp-msg err'; m.textContent = 'Tick director, shareholder or both.'; return; }
    const body = { roles, first_name: f.first.value.trim(), last_name: f.last.value.trim(), other_names: f.other.value.trim(), date_of_birth: f.dob.value, gender: f.gender.value, nin: f.nin.value.trim(), phone: f.phone.value.trim(), email: f.email.value.trim(), occupation: f.occupation.value.trim(), state_of_origin: f.origin.value, address: { house_number: f.house.value.trim(), street: f.street.value.trim(), city: f.city.value.trim(), state: f.rstate.value, country: 'Nigeria' } };
    if (co && f.sh.checked) body.ownership_percent = Number(String(f.pct.value).replace(/[^\d.]/g, '')) || 0;
    try { await api(`/incorporations/${id}/people`, { method: 'POST', body }); await reload(); } catch (er) { btn.disabled = false; m.className = 'pp-msg err'; m.textContent = er.message; }
  });
  $$('[data-pdel]', v).forEach((b2) => b2.addEventListener('click', async () => {
    if (b2.dataset.sure !== '1') { b2.dataset.sure = '1'; b2.textContent = 'Remove?'; return; }
    b2.disabled = true; try { await api(`/incorporations/${id}/people/${b2.dataset.pdel}`, { method: 'DELETE' }); await reload(); } catch (er) { b2.disabled = false; alertMsg(er); }
  }));
  $$('[data-doc]', v).forEach((inp) => inp.addEventListener('change', async () => {
    const file = inp.files?.[0]; if (!file) return;
    const lab = inp.closest('.pp-doc'); const t = $('span', lab); const was = t.textContent;
    if (file.size > 10 * 1024 * 1024) { t.textContent = 'Too large (max 10 MB)'; return; }
    t.textContent = 'Uploading…';
    try { await api(`/incorporations/${id}/documents`, { method: 'POST', body: { type: inp.dataset.doc, person_id: inp.dataset.person, filename: file.name, content_type: file.type || 'application/pdf', data: await fileB64(file) } }); await reload(); }
    catch (er) { t.textContent = was; alertMsg(er); }
  }));
  // Readiness and submit
  const box = $('[data-ready]', v);
  try {
    const r = await api(`/incorporations/${id}/readiness`);
    const missingDocs = (inc.people || []).filter((p) => !(p.documents?.nin_slip && p.documents?.signature && p.documents?.passport_photo)).map((p) => p.full_name || 'A person');
    const probs = [...(r.problems || []).map((x) => x.message), ...missingDocs.map((n) => `Upload ${n}’s NIN slip, signature and passport photo.`)];
    box.innerHTML = probs.length ? `<p class="note">Before you can submit:</p><ul class="pp-list">${probs.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`
      : `<p class="note">Everything’s in. Submit, then pay ${ngn(inc.payment?.amount)} all in. ${esc(inc.customer?.name?.split(' ')[0] || 'Your customer')} gets an email once it’s paid and started.</p><p class="pp-msg" data-submsg></p><div class="pp-row"><button class="pp-sbtn acc" type="button" data-submit>Submit and pay ${ngn(inc.payment?.amount)}</button><button class="pp-sbtn ghost" type="button" data-del>Delete draft</button></div>`;
    if (probs.length) box.insertAdjacentHTML('beforeend', '<div class="pp-row"><button class="pp-sbtn ghost" type="button" data-del>Delete draft</button></div>');
  } catch (er) { box.innerHTML = failed(er); }
  $('[data-submit]', v)?.addEventListener('click', async (e) => {
    const b2 = e.currentTarget, m = $('[data-submsg]', v); b2.disabled = true; m.textContent = '';
    try {
      await api(`/incorporations/${id}/submit`, { method: 'POST' });
      const { data, error } = await sb.functions.invoke('paystack', { body: { action: 'init', filing_id: id, return_to: `${location.origin}${BASE}new/${id}/` } });
      if (error || data?.error) throw new Error(data?.error || friendly(error));
      if (data?.paid) return reload();
      location.href = data.url;
    } catch (er) { b2.disabled = false; m.className = 'pp-msg err'; m.textContent = `${er.message} You can pay from this page.`; }
  });
  $('[data-del]', v)?.addEventListener('click', async (e) => {
    const b2 = e.currentTarget; if (b2.dataset.sure !== '1') { b2.dataset.sure = '1'; b2.textContent = 'Delete this draft?'; return; }
    b2.disabled = true; try { await api(`/incorporations/${id}`, { method: 'DELETE' }); go(`${BASE}filings/`); } catch (er) { b2.disabled = false; alertMsg(er); }
  });
}
function alertMsg(er) { const t = document.createElement('div'); t.className = 'pp-toast'; t.textContent = er.message || String(er); document.body.append(t); setTimeout(() => t.remove(), 4000); }
function resellerBranding() {
  crumb([['Branding']]);
  view().innerHTML = `${head('Branding', 'Put your firm’s name and logo on what your clients see.')}
    <section class="pp-box"><div class="hd"><h2>Use my branding</h2><button class="pp-toggle" type="button" role="switch" aria-checked="false" aria-label="Use my branding" disabled></button></div>
    <p class="note">Not available yet. Email ${DESK} if you’d like it switched on for ${esc(S.p.name)} when it’s ready.</p></section>`;
}

// ======================================================================
// Reseller · PP5 Commissions
// ======================================================================
async function resellerCommissions() {
  crumb([['Commissions']]);
  loading();
  const { data: rows, error } = await commissions();
  const has = !error && rows.length;
  const sum = (list) => list.reduce((a, x) => a + (Number(x.amount_ngn) || 0), 0);
  const year = new Date().getFullYear();
  const months = Array.from({ length: 12 }, (_, i) => sum(rows.filter((x) => { const d = new Date(x.created_at); return d.getFullYear() === year && d.getMonth() === i; })));
  const max = Math.max(...months);
  const paidYear = rows.filter((x) => x.status === 'paid' && x.paid_at && sameYear(x.paid_at));
  const payouts = new Set(paidYear.map((x) => x.paid_at.slice(0, 10))).size;
  const pr = await payoutReqs();
  const reqs = pr.data || [], open = reqs.find((x) => x.status === 'requested');
  const avail = sum(rows.filter((x) => x.status === 'approved'));
  const canAsk = !S.staff && avail > 0 && !open;
  const v = view();
  v.innerHTML = `${head('Commissions & payouts', 'What you’ve earned from clients you referred, and when it was paid.', `<button class="pp-sbtn line" type="button" data-export ${has ? '' : 'disabled'}>${ic('download', 14)}Download statement</button>${S.staff ? '' : `<button class="pp-sbtn acc" type="button" data-askpay ${canAsk ? '' : 'disabled'} title="${open ? 'Your last request is still waiting' : avail > 0 ? '' : 'Nothing available yet'}">Request payout${avail > 0 && !open ? ` of ${ngn(avail)}` : ''}</button>`}`)}
    ${open ? `<div class="pp-banner">You asked for ${ngn(open.amount_ngn)} on ${esc(day(open.created_at))}. Encirco pays it to ${esc(open.account_name || '')}, ${esc(open.bank || '')} ••••${esc(String(open.account_number || '').slice(-4))} and emails you when it’s sent.</div>` : ''}
    <div class="pp-kpis">
      ${kpi('Available', has ? ngn(avail) : DASH, has ? 'Ready to request' : '', 'pp-acc-t')}
      ${kpi('Pending', has ? ngn(sum(rows.filter((x) => x.status === 'pending' || x.status === 'requested'))) : DASH, has ? 'Until filings complete or a payout is sent' : '')}
      ${kpi('Paid this year', has ? ngn(sum(paidYear)) : DASH, has ? `${payouts} payout${payouts === 1 ? '' : 's'}` : '', 'pp-ok-t')}
      ${kpi('Commission rate', S.p.commission_pct != null ? `${esc(Number(S.p.commission_pct))}%` : DASH, S.p.commission_pct != null ? 'Of each filing fee' : 'Not set yet')}
    </div>
    <section class="pp-box"><div class="hd"><h2>Commission by month</h2><span class="pp-c2" style="font-size:13px">${year}</span></div>
      ${has && max > 0 ? `<div class="pp-bars" role="img" aria-label="Commission by month in ${year}">${months.map((m, i) => `<i class="${m ? '' : 'z'}" style="height:${m ? Math.max(4, Math.round((m / max) * 100)) : 2}%" title="${new Date(year, i, 1).toLocaleString('en-GB', { month: 'short' })}: ${ngn(m)}"></i>`).join('')}</div>
      <div class="pp-bars-x">${months.map((_, i) => `<span>${new Date(year, i, 1).toLocaleString('en-GB', { month: 'narrow' })}</span>`).join('')}</div>` : `<p class="note">Nothing earned in ${year} yet. Each month’s total shows here as commission comes in.</p>`}
    </section>
    <section class="pp-box"><div class="hd"><h2>All commission</h2></div>
      ${error ? failed(error) : !rows.length ? empty('wallet', 'No commission yet', 'Each filing Encirco completes for a client you referred earns commission.') : `<div class="pp-tbl-wrap"><table class="pp-tbl"><thead><tr><th>Date</th><th>Description</th><th class="r">Amount</th><th>Status</th><th>Paid on</th></tr></thead><tbody>
        ${rows.map((x) => `<tr><td>${esc(day(x.created_at))}</td><td>${esc(x.description || 'Commission')}</td><td class="r">${ngn(x.amount_ngn)}</td><td>${cpill(x.status)}</td><td>${esc(x.paid_at ? day(x.paid_at) : DASH)}</td></tr>`).join('')}
      </tbody></table></div>`}
    </section>
    ${reqs.length ? `<section class="pp-box"><div class="hd"><h2>Payout requests</h2></div><div class="pp-tbl-wrap"><table class="pp-tbl"><thead><tr><th>Asked on</th><th class="r">Amount</th><th>Paid to</th><th>Status</th><th>Decided</th></tr></thead><tbody>
      ${reqs.map((x) => { const [t, c] = PSTATUS[x.status] || [x.status, '']; return `<tr><td>${esc(day(x.created_at))}</td><td class="r">${ngn(x.amount_ngn)}</td><td>${esc(x.bank || '')} ••••${esc(String(x.account_number || '').slice(-4))}</td><td><span class="pp-pill ${c}">${esc(t)}</span>${x.note ? `<span class="sub">${esc(x.note)}</span>` : ''}</td><td>${esc(x.decided_at ? day(x.decided_at) : DASH)}</td></tr>`; }).join('')}
    </tbody></table></div></section>` : ''}`;
  $('[data-askpay]', v)?.addEventListener('click', async (e) => {
    const b = e.currentTarget; b.disabled = true; b.textContent = 'Sending request…';
    const { error: er } = await sb.rpc('enc_request_payout', { p_partner: S.p.id });
    if (er) { alertMsg({ message: friendly(er) }); b.disabled = false; b.textContent = 'Request payout'; return; }
    delete S.cache.commissions; delete S.cache.payouts; alertMsg({ message: 'Payout requested. We’ll email you when it’s sent.' }); resellerCommissions();
  });
  payoutBox(v);
  $('[data-export]', v).addEventListener('click', () => csv(`${S.p.slug || 'encirco'}-commission-statement.csv`, ['Date', 'Description', 'Amount (NGN)', 'Status', 'Paid on'],
    rows.map((x) => [x.created_at.slice(0, 10), x.description || 'Commission', Number(x.amount_ngn) || 0, (CSTATUS[x.status] || [x.status])[0], x.paid_at ? x.paid_at.slice(0, 10) : ''])));
}

// Where commission is paid: the marketer's own bank account (enc_partner_payouts, saved through enc_marketer_payout).
async function payoutBox(v) {
  const box = document.createElement('section'); box.className = 'pp-box'; box.style.maxWidth = '620px';
  v.append(box);
  const { data: po } = await sb.from('enc_partner_payouts').select('bank, account_number, account_name, updated_at').eq('partner_id', S.p.id).maybeSingle();
  const can = !S.staff;
  box.innerHTML = `<div class="hd"><h2>Payout account</h2></div>
    <p class="note">${po ? `Commission is paid to ${esc(po.account_name)}, ${esc(po.bank)} ••••${esc(po.account_number.slice(-4))}.` : 'Add the bank account we should pay your commission into.'}</p>
    ${can ? `<form class="pp-fields" data-payout novalidate style="margin-top:8px">
      <label><span>Bank</span><input class="pp-in" name="bank" required minlength="2" maxlength="80" value="${esc(po?.bank || '')}" placeholder="e.g. PremiumTrust Bank"></label>
      <label><span>Account number</span><input class="pp-in" name="number" inputmode="numeric" required pattern="[0-9]{10}" maxlength="10" autocomplete="off" value="${esc(po?.account_number || '')}" placeholder="10 digits"></label>
      <label><span>Account name</span><input class="pp-in" name="acct" required minlength="2" maxlength="120" autocomplete="off" value="${esc(po?.account_name || S.m?.name || '')}"></label>
      <p class="pp-msg"></p><div class="pp-row"><button class="pp-sbtn acc" type="submit">${po ? 'Update account' : 'Save account'}</button></div></form>` : ''}`;
  const f = $('[data-payout]', box); if (!f) return;
  f.addEventListener('submit', async (e) => {
    e.preventDefault(); const m = $('.pp-msg', f); m.className = 'pp-msg'; m.textContent = '';
    if (!f.reportValidity()) return;
    const b = $('button[type=submit]', f); b.disabled = true;
    const { error } = await sb.rpc('enc_marketer_payout', { p_partner: S.p.id, p_bank: f.bank.value.trim(), p_number: f.number.value.trim(), p_name: f.acct.value.trim() });
    b.disabled = false;
    if (error) { m.className = 'pp-msg err'; m.textContent = friendly(error); return; }
    m.textContent = 'Saved. We’ll pay your commission into this account.';
    $('.note', box).textContent = `Commission is paid to ${f.acct.value.trim()}, ${f.bank.value.trim()} ••••${f.number.value.trim().slice(-4)}.`;
  });
}

// ======================================================================
// Developer · PP6 Overview, keys, MCP
// ======================================================================
const B62 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
function randomKey(env) {
  let out = '';
  while (out.length < 32) { for (const b of crypto.getRandomValues(new Uint8Array(48))) { if (b < 248 && out.length < 32) out += B62[b % 62]; } }
  return `enc_${env}_${out}`;
}
async function sha256(text) { const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)); return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join(''); }
async function createKey({ name, env, scopes }) {
  const key = randomKey(env);
  const prefix = key.slice(0, `enc_${env}_`.length + 4);
  const { data, error } = await sb.from('enc_api_keys').insert({ partner_id: S.p.id, name, prefix, key_hash: await sha256(key), env, scopes }).select('id').single();
  if (error) return { error };
  delete S.cache.keys;
  return { key, id: data.id };
}
const MCP_URL = 'https://encir.co/mcp/';
const QUICK = `curl https://encir.co/v1/names/check/ \\
  -H "Authorization: Bearer $ENCIRCO_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{ "type": "company", "names": ["Lagos Bakehouse Limited"] }'

{ "object": "list",
  "data": [{ "name": "Lagos Bakehouse Limited", "result": "likely_available", "reasons": [] }] }`;
let shownKey = null; // the full key is shown once, right after it's made, then forgotten

function envToggle() {
  return `<div class="pp-env" role="radiogroup" aria-label="Environment">${[['test', 'Sandbox'], ['live', 'Live']].map(([k, t]) => `<button type="button" role="radio" data-env="${k}" aria-checked="${S.env === k}">${t}</button>`).join('')}</div>`;
}
function bindEnv(again) { $$('[data-env]', view()).forEach((b) => b.addEventListener('click', () => { if (S.env !== b.dataset.env) { S.env = b.dataset.env; shownKey = null; again(); } })); }

function keysCard(rows, error) {
  const list = rows.filter((k) => !k.revoked_at && k.env === S.env);
  return `<section class="pp-box pp-keys" style="padding:4px 16px">
    <div class="hd"><h2>API keys · ${S.env === 'live' ? 'Live' : 'Sandbox'}</h2><button class="pp-sbtn line" type="button" data-newkey>${ic('plus', 14)}Create key</button></div>
    ${shownKey ? `<div class="pp-newkey" role="status"><b style="font-size:13px;font-weight:500">Copy your new key now, you won’t see it again.</b><code>${esc(shownKey)}</code><div class="pp-row"><button class="pp-sbtn acc" type="button" data-copy-new>${ic('copy', 14)}Copy key</button><button class="pp-sbtn ghost" type="button" data-hide-new>I’ve saved it</button></div></div>` : ''}
    <form class="pp-form-inline pp-fields" data-key-form hidden novalidate>
      <label><span>Key name</span><input class="pp-in" name="name" maxlength="60" placeholder="e.g. Production server"></label>
      <label><span>Access</span><select class="pp-in" name="scope"><option value="full">Full access</option><option value="read">Read only</option></select></label>
      <p class="pp-msg"></p>
      <div class="pp-row"><button class="pp-sbtn acc" type="submit">Create ${envName()} key</button><button class="pp-sbtn ghost" type="button" data-key-cancel>Cancel</button></div>
    </form>
    ${error ? failed(error) : !list.length ? `<div style="border-top:1px solid var(--pp-border-s)">${empty('lock', `No ${envName()} keys yet`, `Create a key to call the Encirco API${S.env === 'test' ? ' without touching real filings' : ''}.`)}</div>` : list.map((k) => `<div class="pp-key" data-key="${esc(k.id)}">
      <div class="t"><b>${esc(k.name)}</b><span>${(k.scopes || []).includes('read') && !(k.scopes || []).includes('full') ? 'Read only' : 'Full access'} · Created ${esc(day(k.created_at))} · ${k.last_used_at ? `Last used ${esc(ago(k.last_used_at))}` : 'Never used'}</span></div>
      <span class="pp-kchip" title="Only the start of the key is kept"><span>${esc(k.prefix)}…</span></span>
      <button class="pp-sbtn ghost" type="button" data-roll style="color:var(--pp-acc-t);font-weight:500">Roll</button>
      <button class="pp-sbtn ghost danger" type="button" data-revoke>Revoke</button>
    </div>`).join('')}
    <p class="pp-msg" data-keys-msg style="padding-bottom:12px"></p>
  </section>`;
}
function bindKeys(rows, again) {
  const v = view();
  const kf = $('[data-key-form]', v);
  const m = $('[data-keys-msg]', v);
  $('[data-newkey]', v)?.addEventListener('click', () => { kf.hidden = false; kf.elements.name.focus(); });
  $('[data-key-cancel]', v)?.addEventListener('click', () => { kf.hidden = true; });
  $('[data-copy-new]', v)?.addEventListener('click', async (e) => { if (await copy(shownKey)) e.currentTarget.textContent = 'Copied'; });
  $('[data-hide-new]', v)?.addEventListener('click', () => { shownKey = null; again(); });
  kf?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const km = $('.pp-msg', kf);
    const name = kf.elements.name.value.trim();
    if (!name) { kf.elements.name.focus(); return say(km, 'Give the key a name so you know where it’s used.'); }
    const btn = $('button[type=submit]', kf);
    const label = btn.textContent;
    busy(btn, true, 'Creating…');
    const r = await createKey({ name, env: S.env, scopes: [kf.elements.scope.value] });
    busy(btn, false, label);
    if (r.error) return say(km, friendly(r.error));
    shownKey = r.key;
    again();
  });
  $$('[data-key]', v).forEach((row) => {
    const k = rows.find((x) => x.id === row.dataset.key);
    $('[data-roll]', row).addEventListener('click', async (e) => {
      if (!confirm(`Roll “${k.name}”? You get a new key and this one stops working straight away.`)) return;
      e.currentTarget.disabled = true;
      const r = await createKey({ name: k.name, env: k.env, scopes: k.scopes || [] });
      if (r.error) { e.currentTarget.disabled = false; return say(m, friendly(r.error)); }
      const { error } = await sb.from('enc_api_keys').update({ revoked_at: new Date().toISOString() }).eq('id', k.id);
      delete S.cache.keys;
      shownKey = r.key;
      await again();
      if (error) say($('[data-keys-msg]', view()), `New key created, but the old one is still active: ${friendly(error)}. Revoke it below.`);
    });
    $('[data-revoke]', row).addEventListener('click', async (e) => {
      if (!confirm(`Revoke “${k.name}”? Anything using it stops working straight away.`)) return;
      e.currentTarget.disabled = true;
      const { error } = await sb.from('enc_api_keys').update({ revoked_at: new Date().toISOString() }).eq('id', k.id);
      if (error) { e.currentTarget.disabled = false; return say(m, friendly(error)); }
      delete S.cache.keys;
      again();
    });
  });
}
const mcpCard = () => `<section class="pp-box"><div class="hd">${ic('bot', 15)}<h2>MCP server</h2><span class="pp-pill info">Remote</span></div>
  <p class="note">Let an AI agent check names and file with Encirco. Add this server to your MCP client and sign in with an API key.</p>
  <div class="pp-linkbox"><span class="pp-mono">${MCP_URL}</span><button class="pp-copy" type="button" aria-label="Copy MCP server address" title="Copy" data-copy="${MCP_URL}">${ic('copy', 14)}</button></div>
  <a class="pp-linkbtn" style="font-size:13px" href="/docs/" target="_blank" rel="noopener">Read the docs →</a></section>`;
const quickCard = () => `<section class="pp-box"><div class="hd"><h2>Check a company name</h2><button class="pp-copy" type="button" aria-label="Copy example" title="Copy" data-copy-quick>${ic('copy', 14)}</button></div><pre class="pp-pre">${esc(QUICK)}</pre></section>`;
function bindCopies() {
  $$('[data-copy]', view()).forEach((b) => b.addEventListener('click', () => copy(b.dataset.copy, b)));
  $$('[data-copy-quick]', view()).forEach((b) => b.addEventListener('click', () => copy(QUICK.split('\n\n')[0], b)));
}

async function devOverview() {
  crumb([['Overview']]);
  loading();
  const [k, w, bal] = await Promise.all([apiKeys(), hooks(), walletBalance()]);
  const d = await deliveries((w.data || []).map((x) => x.id));
  const since = Date.now() - 30 * 86400e3;
  const recent = (d.data || []).filter((x) => new Date(x.at) > since);
  const ok = recent.filter((x) => x.status_code >= 200 && x.status_code < 300).length;
  const active = k.data.filter((x) => !x.revoked_at && x.env === S.env);
  view().innerHTML = `${pausedBanner()}
    ${head('Build on Encirco', 'Check names and file with Encirco from your own app with the REST API, or let AI agents do it over MCP.', envToggle())}
    <div class="pp-kpis">
      ${kpi('Wallet balance', bal.error ? DASH : ngn(bal.balance), bal.error ? '' : `<a class="pp-acc-t" href="${BASE}wallet/">Top up</a>`, bal.balance < 50000 && !bal.error ? 'pp-warn-t' : '')}
      ${kpi('Error rate', DASH, 'Not reported yet')}
      ${kpi(`Active ${envName()} keys`, k.error ? DASH : active.length, k.error ? '' : active.length ? `Newest ${esc(day(active[0].created_at))}` : 'Create one below')}
      ${kpi('Webhook success · 30 days', recent.length ? `${Math.round((ok / recent.length) * 100)}%` : DASH, recent.length ? `${recent.length} deliveries` : 'No deliveries yet', recent.length && ok < recent.length ? 'pp-warn-t' : 'pp-ok-t')}
    </div>
    <div class="pp-cols">
      <div class="l">${keysCard(k.data, k.error)}
        <section class="pp-box"><div class="hd"><h2>Requests per day</h2><span class="pp-c2" style="font-size:13px">Last 30 days</span></div><p class="note">Usage reporting isn’t available in the portal yet. Email ${DESK} for a usage statement.</p></section>
      </div>
      <div class="r w380">${mcpCard()}${quickCard()}</div>
    </div>`;
  bindEnv(devOverview); bindKeys(k.data, devOverview); bindCopies();
}
async function devKeys() {
  crumb([['API keys']]);
  loading();
  const k = await apiKeys();
  view().innerHTML = `${head('API keys', 'Keys start with enc_live_ or enc_test_. We keep only the first characters and a fingerprint, so copy a new key when it’s shown.', envToggle())}${keysCard(k.data, k.error)}`;
  bindEnv(devKeys); bindKeys(k.data, devKeys);
}
function devMcp() {
  crumb([['MCP server']]);
  view().innerHTML = `${head('MCP server', 'Connect Claude, ChatGPT or your own agent to Encirco.')}<div class="pp-cols"><div class="l">${mcpCard()}</div><div class="r w380">${quickCard()}</div></div>`;
  bindCopies();
}

// ======================================================================
// Developer · Wallet: prepaid balance that live API / MCP registrations are paid from
// ======================================================================
const WKIND = { topup: ['Top-up', 'ok'], charge: ['Registration', 'info'], refund: ['Refund', 'ok'], adjustment: ['Adjustment', ''] };
async function walletBalance() {
  const { data, error } = await sb.rpc('enc_wallet_balance', { p_partner: S.p.id });
  return { balance: Number(data) || 0, error };
}
const ledger = () => load('ledger', () => sb.from('enc_wallet_ledger').select('id, livemode, amount_ngn, kind, filing_id, reference, note, created_at').eq('partner_id', S.p.id).order('created_at', { ascending: false }).limit(1000));
const TOPUPS = [50000, 100000, 250000, 500000];
let topupAmt = 100000;
async function devWallet() {
  crumb([['Wallet']]);
  loading();
  // Back from Paystack: confirm the payment before showing the balance.
  const qs = new URLSearchParams(location.search);
  const ref = qs.get('reference') || qs.get('trxref');
  let back = '';
  if (ref) {
    history.replaceState(null, '', location.pathname);
    const { data, error } = await sb.functions.invoke('paystack', { body: { action: 'verify', reference: ref } });
    back = !error && data?.status === 'paid' ? 'ok' : 'wait';
    S.cache.ledger = null;
  }
  const [{ data: rows, error }, bal, pm] = await Promise.all([ledger(), walletBalance(), sb.from('enc_payment_config').select('mode').maybeSingle()]);
  const testPay = pm?.data?.mode === 'test';
  const live = rows.filter((r) => r.livemode);
  const test = rows.filter((r) => !r.livemode);
  const month = live.filter((r) => r.kind === 'charge' && sameMonth(r.created_at));
  const spent = -month.reduce((a, r) => a + Number(r.amount_ngn), 0);
  const lastTop = live.find((r) => r.kind === 'topup' || (r.kind === 'adjustment' && r.amount_ngn > 0));
  // Running balance, newest first.
  let run = bal.balance;
  const withBal = live.map((r) => { const after = run; run -= Number(r.amount_ngn); return { ...r, after }; });
  const v = view();
  v.innerHTML = `${pausedBanner()}
    ${head('Wallet', 'Live registrations through the API and MCP are paid from this balance, at the same all-in price as the app. Test keys never charge it.', `<button class="pp-sbtn line" type="button" data-export ${live.length ? '' : 'disabled'}>Download statement</button>`)}
    ${back === 'ok' ? '<div class="pp-note ok" role="status">Payment received. Your balance is updated.</div>' : back === 'wait' ? '<div class="pp-note" role="status">We’re still waiting for Paystack to confirm that payment. It shows here as soon as it does; refresh in a minute.</div>' : ''}
    <div class="pp-kpis">
      ${kpi('Balance', bal.error ? DASH : ngn(bal.balance), bal.error ? '' : bal.balance < 50000 ? 'Top up to keep filing' : 'Available to spend', bal.error ? '' : bal.balance < 50000 ? 'pp-warn-t' : 'pp-ok-t')}
      ${kpi('Spent this month', error ? DASH : ngn(spent), error ? '' : `${month.length} registration${month.length === 1 ? '' : 's'}`)}
      ${kpi('Last top-up', lastTop ? ngn(lastTop.amount_ngn) : DASH, lastTop ? esc(day(lastTop.created_at)) : 'None yet')}
      ${kpi('Registrations paid', error ? DASH : String(live.filter((r) => r.kind === 'charge').length), 'All time, through the API and MCP')}
    </div>
    <div class="pp-cols">
      <div class="l">
        <section class="pp-box"><div class="hd"><h2>History</h2></div>
          ${error ? failed(error) : !live.length ? empty('wallet', 'No transactions yet', 'Top-ups, registrations and refunds show here.') : `<div class="pp-tbl-wrap"><table class="pp-tbl"><thead><tr><th>Date</th><th>Description</th><th>Type</th><th class="r">Amount</th><th class="r">Balance</th></tr></thead><tbody>
            ${withBal.map((r) => { const [t, c] = WKIND[r.kind] || [r.kind, '']; return `<tr><td>${esc(dayTime(r.created_at))}</td><td>${esc(r.note || t)}</td><td><span class="pp-pill ${c}">${esc(t)}</span></td><td class="r ${r.amount_ngn > 0 ? 'pp-ok-t' : ''}">${r.amount_ngn > 0 ? '+' : '−'}${ngn(Math.abs(r.amount_ngn))}</td><td class="r">${ngn(r.after)}</td></tr>`; }).join('')}
          </tbody></table></div>`}
        </section>
        ${test.length ? `<section class="pp-box"><div class="hd"><h2>Test top-ups</h2></div><p class="note">Card payments were in Paystack test mode for these, so they aren’t real money and don’t count towards your balance: ${test.slice(0, 5).map((r) => `${ngn(r.amount_ngn)} on ${esc(day(r.created_at))}`).join(', ')}${test.length > 5 ? '…' : ''}.</p></section>` : ''}
      </div>
      <div class="r w380">
        <section class="pp-box pp-topup"><div class="hd"><h2>Top up</h2></div>
          <form class="pp-fields" data-topup novalidate>
            <div class="pp-amts" role="radiogroup" aria-label="Amount">${TOPUPS.map((a) => `<button type="button" role="radio" aria-checked="${topupAmt === a}" data-amt="${a}">${ngn(a)}</button>`).join('')}</div>
            <label><span>Or enter an amount</span><input class="pp-in" name="amount" inputmode="numeric" placeholder="₦10,000 or more" value="${TOPUPS.includes(topupAmt) ? '' : esc(String(topupAmt))}"></label>
            <p class="pp-msg"></p>
            <button class="pp-btn pp-btn-acc" type="submit" style="width:100%">Pay ${ngn(topupAmt)}</button>
            ${testPay ? '<div class="pp-note" style="margin:0">Payments are in test mode right now. Use a Paystack test card; test top-ups don’t add to your real balance.</div>' : ''}
            <p class="note" style="margin:0">Card, bank transfer or USSD, secured by Paystack. A company registration costs from ₦50,000 all in. Prefer to pay by bank transfer? Email <a class="pp-acc-t" href="${mailto(`Wallet top-up for ${S.p.name}`)}">${DESK}</a> and we’ll add it once it arrives.</p>
          </form>
        </section>
        ${S.staff ? `<section class="pp-box"><div class="hd"><h2>Add or remove funds</h2></div>
          <form class="pp-fields" data-adjust novalidate>
            <p class="note" style="margin:0">Encirco finance only. Record a bank transfer received, or correct the balance. Use a minus sign to remove funds.</p>
            <label><span>Amount (₦)</span><input class="pp-in" name="amount" inputmode="numeric" placeholder="e.g. 250000 or -70000"></label>
            <label><span>Note</span><input class="pp-in" name="note" maxlength="300" placeholder="e.g. Bank transfer, ref 0123456789"></label>
            <p class="pp-msg"></p>
            <button class="pp-sbtn acc" type="submit">Save</button>
          </form></section>` : ''}
      </div>
    </div>`;
  const form = $('[data-topup]', v);
  const btn = $('button[type=submit]', form);
  const amtIn = form.elements.amount;
  const parseAmt = (x) => Math.round(Number(String(x).replace(/[₦,\s]/g, '')));
  const sync = () => { btn.textContent = `Pay ${ngn(topupAmt)}`; $$('[data-amt]', form).forEach((b) => b.setAttribute('aria-checked', String(Number(b.dataset.amt) === topupAmt && !amtIn.value))); };
  $$('[data-amt]', form).forEach((b) => b.addEventListener('click', () => { amtIn.value = ''; topupAmt = Number(b.dataset.amt); sync(); }));
  amtIn.addEventListener('input', () => { const n = parseAmt(amtIn.value); if (n > 0) topupAmt = n; sync(); });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const msg = $('.pp-msg', form);
    if (!(topupAmt >= 10000)) return say(msg, 'Top up at least ₦10,000.');
    if (topupAmt > 50000000) return say(msg, 'Top up at most ₦50,000,000 at a time.');
    btn.disabled = true; btn.textContent = 'Opening Paystack…';
    const { data, error: er } = await sb.functions.invoke('paystack', { body: { action: 'wallet_init', partner_id: S.p.id, amount: topupAmt, return_to: location.origin + BASE + 'wallet/' } });
    const url = safeUrl(data?.url);
    if (er || !url) { btn.disabled = false; sync(); return say(msg, data?.error || 'We couldn’t open Paystack. Try again, or email hello@encir.co.'); }
    location.href = url;
  });
  const adj = $('[data-adjust]', v);
  if (adj) adj.addEventListener('submit', async (e) => {
    e.preventDefault();
    const msg = $('.pp-msg', adj);
    const amount = parseAmt(adj.elements.amount.value);
    const note = adj.elements.note.value.trim();
    if (!amount) return say(msg, 'Enter an amount.');
    if (note.length < 3) return say(msg, 'Add a note, e.g. the bank transfer reference.');
    const b = $('button[type=submit]', adj); b.disabled = true;
    const { error: er } = await sb.rpc('enc_wallet_adjust', { p_partner: S.p.id, p_amount: amount, p_note: note });
    b.disabled = false;
    if (er) return say(msg, friendly(er));
    S.cache.ledger = null; devWallet();
  });
  $('[data-export]', v).addEventListener('click', () => csv(`${S.p.slug || 'encirco'}-wallet-statement.csv`, ['Date', 'Description', 'Type', 'Amount (NGN)', 'Balance (NGN)', 'Reference'],
    withBal.map((r) => [r.created_at.slice(0, 19).replace('T', ' '), r.note || '', (WKIND[r.kind] || [r.kind])[0], Number(r.amount_ngn), r.after, r.reference || r.filing_id || ''])));
}

// ======================================================================
// Developer · PP7 Webhooks & logs
// ======================================================================
const API_EVENTS = ['incorporation.submitted', 'incorporation.paid', 'incorporation.filed', 'incorporation.action_required', 'incorporation.registered', 'incorporation.rejected', 'query.created', 'query.answered', 'query.resolved', 'person.submitted'];
const BANK_EVENTS = ['account_request.created', 'account_request.updated'];
const eventsFor = () => (S.p?.kind === 'bank' ? BANK_EVENTS : API_EVENTS);
let logQuery = '';
let openDelivery = null;
async function devWebhooks() {
  crumb([['Webhooks & logs']]);
  loading();
  const w = await hooks();
  const d = await deliveries((w.data || []).map((x) => x.id));
  const rows = w.data;
  const logs = d.data || [];
  const since = Date.now() - 30 * 86400e3;
  const health = (h) => {
    const r = logs.filter((x) => x.webhook_id === h.id && new Date(x.at) > since);
    if (!r.length) return '<span class="pp-pill">No deliveries</span>';
    const pct = Math.round((r.filter((x) => x.status_code >= 200 && x.status_code < 300).length / r.length) * 100);
    return `<span class="pp-pill ${pct >= 99 ? 'ok' : pct >= 90 ? 'warn' : 'bad'}">${pct}% delivered</span>`;
  };
  const host = (id) => { const h = rows.find((x) => x.id === id); try { return h ? new URL(h.url).host + new URL(h.url).pathname : DASH; } catch { return h?.url || DASH; } };
  const code = (c) => `<span class="pp-pill ${c >= 200 && c < 300 ? 'ok' : c ? 'bad' : ''}">${c || 'No reply'}</span>`;
  const v = view();
  v.innerHTML = `${pausedBanner()}
    ${head('Webhooks & logs', 'The endpoints Encirco calls when something changes, and every delivery we made.', `<button class="pp-sbtn line" type="button" data-add-hook>${ic('plus', 14)}Add endpoint</button><button class="pp-sbtn acc" type="button" disabled title="Test events aren’t available yet">Send test event</button>`)}
    <section class="pp-box"><div class="hd"><h2>Endpoints</h2></div>
      <form class="pp-form-inline pp-fields" data-hook-form hidden novalidate style="border-top:0;padding-top:0">
        <label><span>Endpoint URL</span><input class="pp-in pp-mono" name="url" type="url" placeholder="https://example.com/encirco/webhooks" autocomplete="off"></label>
        <fieldset style="border:0;margin:0;padding:0" class="pp-fields"><legend class="pp-strong" style="font-size:13px;margin-bottom:6px">Events</legend><div class="pp-checks">${eventsFor().map((e) => `<label><input type="checkbox" name="ev" value="${e}" checked><span class="pp-mono">${e}</span></label>`).join('')}</div></fieldset>
        <p class="pp-msg"></p>
        <div class="pp-row"><button class="pp-sbtn acc" type="submit">Add endpoint</button><button class="pp-sbtn ghost" type="button" data-hook-cancel>Cancel</button></div>
      </form>
      ${w.error ? failed(w.error) : !rows.length ? empty('link', 'No endpoints yet', S.p.kind === 'bank' ? 'Add an HTTPS endpoint and Encirco will POST each new business account request to it, and every update (BVN added, registration approved, documents ready).' : 'Add an HTTPS endpoint and Encirco will POST to it when a registration is submitted, filed, needs something or is registered.') : rows.map((h) => `<div class="pp-hook" data-hook="${esc(h.id)}">${ic('link', 15)}<div class="t"><span class="u">${esc(h.url)}</span><span class="e">${h.livemode === false ? 'Test · ' : ''}${(h.events || []).map(esc).join(' · ') || 'No events'}</span><details class="pp-sec"><summary>Signing secret</summary><code class="pp-mono">${esc(h.secret || '')}</code></details><span class="e" hidden></span></div>${health(h)}<button class="pp-toggle" type="button" role="switch" aria-checked="${!!h.active}" aria-label="${h.active ? 'Pause' : 'Turn on'} ${esc(h.url)}" data-active></button><button class="pp-sbtn ghost danger" type="button" data-remove>Remove</button></div>`).join('')}
      <p class="pp-msg" data-hooks-msg></p>
    </section>
    <div class="pp-filters"><h2 style="font-weight:400;font-size:16px;line-height:24px;letter-spacing:-0.5px;flex:1">Delivery log</h2><label class="pp-search">${ic('search', 14)}<input type="search" placeholder="Search event, status or ID" aria-label="Search deliveries" value="${esc(logQuery)}" data-q></label></div>
    <div class="pp-card" data-log></div>
    <div data-payload></div>`;

  const drawLog = () => {
    const q = logQuery.trim().toLowerCase();
    const list = logs.filter((x) => !q || [x.event, x.status_code, x.id, host(x.webhook_id)].some((y) => String(y ?? '').toLowerCase().includes(q)));
    const t = $('[data-log]', v);
    if (d.error) { t.innerHTML = failed(d.error); return; }
    if (!logs.length) { t.innerHTML = empty('list', 'No deliveries yet', 'Every call Encirco makes to your endpoints is logged here with its response.'); return; }
    if (!list.length) { t.innerHTML = empty('search', 'Nothing matches', 'Try another search.'); return; }
    t.innerHTML = `<div class="pp-tbl-wrap"><table class="pp-tbl"><thead><tr><th>Time</th><th>Event</th><th>Endpoint</th><th>Status</th><th class="r">Latency</th><th>Delivery</th></tr></thead><tbody>
      ${list.map((x) => `<tr data-del="${esc(x.id)}" aria-selected="${String(openDelivery === x.id)}" tabindex="0"><td title="${esc(dayTime(x.at))}">${esc(clock(x.at))}<span class="sub">${esc(day(x.at))}</span></td><td class="pp-mono">${esc(x.event)}</td><td class="pp-mono">${esc(host(x.webhook_id))}</td><td>${code(x.status_code)}</td><td class="r">${x.duration_ms != null ? `${esc(x.duration_ms)} ms` : DASH}</td><td class="pp-mono">#${esc(x.id)}</td></tr>`).join('')}
    </tbody></table></div>`;
    $$('tr[data-del]', t).forEach((tr) => {
      const openIt = () => { openDelivery = Number(tr.dataset.del); drawLog(); drawPayload(); };
      tr.addEventListener('click', openIt);
      tr.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openIt(); } });
    });
  };
  const drawPayload = () => {
    const x = logs.find((y) => y.id === openDelivery);
    const el = $('[data-payload]', v);
    if (!x) { el.innerHTML = ''; return; }
    const okc = x.status_code >= 200 && x.status_code < 300;
    el.innerHTML = `<section class="pp-box"><div class="hd">${code(x.status_code)}<h2>${esc(x.event)} · #${esc(x.id)}</h2><button class="pp-sbtn ghost" type="button" data-close-payload>Close</button></div>
      <p class="note">${okc ? 'Delivered' : 'Your endpoint didn’t accept this delivery'} · ${esc(dayTime(x.at))}${x.duration_ms != null ? ` · ${esc(x.duration_ms)} ms` : ''} · ${esc(host(x.webhook_id))}</p>
      <pre class="pp-pre wrap">${esc(x.payload == null ? 'No payload stored.' : JSON.stringify(x.payload, null, 2))}</pre></section>`;
    $('[data-close-payload]', el).addEventListener('click', () => { openDelivery = null; drawLog(); drawPayload(); });
  };
  drawLog(); drawPayload();
  $('[data-q]', v).addEventListener('input', (e) => { logQuery = e.target.value; drawLog(); });

  const hf = $('[data-hook-form]', v);
  $('[data-add-hook]', v).addEventListener('click', () => { hf.hidden = false; hf.elements.url.focus(); });
  $('[data-hook-cancel]', v).addEventListener('click', () => { hf.hidden = true; });
  hf.addEventListener('submit', async (e) => {
    e.preventDefault();
    const m = $('.pp-msg', hf);
    const url = hf.elements.url.value.trim();
    let ok = false;
    try { const u = new URL(url); ok = u.protocol === 'https:' && !!u.hostname; } catch { /* invalid */ }
    if (!ok) { hf.elements.url.focus(); return say(m, 'Enter a full https:// address.'); }
    const events = $$('input[name=ev]:checked', hf).map((x) => x.value);
    if (!events.length) return say(m, 'Pick at least one event.');
    const btn = $('button[type=submit]', hf);
    busy(btn, true, 'Adding…');
    const { error } = await sb.from('enc_webhooks').insert({ partner_id: S.p.id, url, events, active: true, livemode: S.env !== 'test' });
    busy(btn, false, 'Add endpoint');
    if (error) return say(m, friendly(error));
    delete S.cache.hooks; delete S.cache.deliveries;
    devWebhooks();
  });
  $$('[data-hook]', v).forEach((row) => {
    const h = rows.find((x) => x.id === row.dataset.hook);
    const m = $('[data-hooks-msg]', v);
    $('[data-active]', row).addEventListener('click', async (e) => {
      const b = e.currentTarget;
      b.disabled = true;
      const { error } = await sb.from('enc_webhooks').update({ active: !h.active }).eq('id', h.id);
      b.disabled = false;
      if (error) return say(m, friendly(error));
      h.active = !h.active;
      b.setAttribute('aria-checked', String(h.active));
      b.setAttribute('aria-label', `${h.active ? 'Pause' : 'Turn on'} ${h.url}`);
      say(m, h.active ? 'Endpoint switched on.' : 'Endpoint paused. Encirco won’t call it until you switch it back on.', 'ok');
    });
    $('[data-remove]', row).addEventListener('click', async (e) => {
      if (!confirm(`Remove ${h.url}? Encirco stops calling it and its delivery log is deleted.`)) return;
      e.currentTarget.disabled = true;
      const { error } = await sb.from('enc_webhooks').delete().eq('id', h.id);
      if (error) { e.currentTarget.disabled = false; return say(m, friendly(error)); }
      delete S.cache.hooks; delete S.cache.deliveries;
      devWebhooks();
    });
  });
}

// ======================================================================
// Shared · Team and Settings
// ======================================================================
async function team() {
  crumb([['Team']]);
  loading();
  const { data, error } = await sb.from('enc_partner_members').select('user_id, name, email, role, created_at').eq('partner_id', S.p.id).order('created_at');
  const rows = error ? [] : data || [];
  const you = (r) => r.user_id === S.user.id;
  view().innerHTML = `${pausedBanner()}${head('Team', `People who can sign in to ${esc(S.p.name)}.`, `<a class="pp-sbtn line" href="${mailto(`${S.p.name} · team change`)}">${ic('mail', 14)}Ask to add someone</a>`)}
    <div class="pp-card"><div class="pp-tbl-wrap"><table class="pp-tbl"><thead><tr><th>Name</th><th>Email</th><th>Role</th></tr></thead><tbody>
      ${rows.length ? rows.map((r) => `<tr><td>${esc(r.name || DASH)}${you(r) ? ' <span class="pp-c3" style="font-weight:400">(you)</span>' : ''}</td><td>${esc(r.email || (you(r) ? S.user.email : DASH))}</td><td>${r.role === 'owner' ? 'Owner' : 'Member'}</td></tr>`).join('') : `<tr><td colspan="3" class="pp-c3">${error ? 'We couldn’t load the team just now.' : S.staff ? 'No one from this partner can sign in yet.' : DASH}</td></tr>`}
    </tbody></table></div><div class="pp-tbl-foot">Encirco creates logins and changes roles. To add or remove someone, email ${DESK}.</div></div>`;
}
function settings() {
  crumb([['Settings']]);
  const p = S.p;
  const rows = [['Workspace', p.name], ['Type', `${KINDS[p.kind].label} partner`], ['Status', { invited: 'Invited', active: 'Active', paused: 'Paused' }[p.status] || p.status], ['Contact email', p.contact_email]];
  if ((p.banks || []).length) rows.push(['Bank requests', (p.banks || []).map((b) => ({ gtbank: 'GTBank', moniepoint: 'Moniepoint', sterling: 'Sterling', uba: 'UBA', premiumtrust: 'PremiumTrust' }[b] || b)).join(', ')]);
  if (p.kind === 'bank') rows.push(['Time to open target', `${Number(p.sla_hours) || 48} hours`]);
  if (p.kind === 'reseller' || (p.kind === 'bank' && p.commission_pct != null)) rows.push(['Commission rate', p.commission_pct != null ? `${Number(p.commission_pct)}%` : null]);
  view().innerHTML = `${head('Settings')}
    <div class="pp-cols"><div class="l">
      <section class="pp-box"><h2>Workspace</h2><dl class="pp-kv">${rows.map(([k, x]) => `<div><dt>${k}</dt><dd>${esc(x || DASH)}</dd></div>`).join('')}</dl><p class="note">To change any of these, email ${DESK}.</p></section>
      <section class="pp-box"><h2>Your account</h2><dl class="pp-kv"><div><dt>Name</dt><dd>${esc(S.m.name || DASH)}</dd></div><div><dt>Email</dt><dd>${esc(S.user.email)}</dd></div><div><dt>Role</dt><dd>${esc(roleLabel(S.m))}</dd></div></dl>
        <p class="pp-sub" style="margin:0 0 10px">You sign in with a code we email you, so there’s no password to manage.</p><div class="pp-row"><button class="pp-sbtn ghost" type="button" data-signout>Sign out</button></div></section>
    </div><div class="r w320">
    </div></div>`;
}

// ---------- boot ----------
async function boot() {
  if (!configured) { showAuth(); return; }
  const { data } = await sb.auth.getSession();
  if (data.session) start(data.session); else showAuth();
  sb.auth.onAuthStateChange((event, session) => {
    // A sign-in link opened from email lands here with the session in the URL.
    if (event === 'SIGNED_IN' && session && !S.p && !S.starting) start(session);
    if (event === 'SIGNED_OUT' && S.p) { S.session = S.user = S.p = S.m = null; S.members = []; S.cache = {}; showAuth(); }
  });
}
boot();
