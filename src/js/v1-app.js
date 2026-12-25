// Encirco V1 web app: Kit / Sidebar + Kit / App header shell and the V1 · 02 Home page (Figma 412:265):
// Home (with plan banners from V1 · 01 10a–10c), Start something new, Notifications, Search (⌘K) and the business switcher.
// Everything shown comes from the account: profile, businesses, filings and filing events.
import { invitePage } from './v1-people.js';
import { sb, configured, friendly, esc, compass, aiHtml, setTheme, getTheme, VIEW_AS, viewAsBar, logViewAs, exitViewAs } from './sb.js';
import { ic } from './v1-icons.js';
import { install as installFlows } from './v1-flows.js';
import { install as installSvc } from './v1-svc.js';
import { install as installAcct } from './v1-acct.js';
import { install as installMail } from './v1-mail.js';
import { install as installVault } from './v1-vault.js';
import { install as installInv } from './v1-inv.js';
import { install as installBook } from './v1-book.js';
import { install as installKyb } from './v1-kyb.js';
import { install as installChat } from './v1-chat.js';
// Inside the Partner portal (a marketer registering a customer's business): same screens, without the app's own
// sidebar, header and chat. Payment opens in the whole window and comes back to the portal.
let EMBED = false;
try { EMBED = window.top !== window.self && window.top.location.pathname.startsWith('/partners/'); } catch { /* other origin */ }
if (EMBED) document.documentElement.dataset.embed = 'partner';

const ROUTES = {};

const BASE = '/dashboard/';
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const app = $('[data-app]'), side = $('[data-side]'), head = $('[data-head]'), view = $('[data-view]'), layer = $('[data-layer]'), toastEl = $('[data-toast]');
const naira = (n) => '₦' + Math.round(n).toLocaleString('en-NG');
const first = (s) => String(s || '').trim().split(/\s+/)[0] || '';
const initials = (s) => String(s || '?').trim().split(/\s+/).filter((w) => /[a-z0-9]/i.test(w) && !/^(ltd|limited|plc|and|&)$/i.test(w)).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || '?';
const store = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } } };
const toast = (t) => { toastEl.textContent = t; toastEl.classList.remove('out'); toastEl.hidden = false; clearTimeout(toast.t); clearTimeout(toast.h); toast.t = setTimeout(() => { toastEl.classList.add('out'); toast.h = setTimeout(() => { toastEl.hidden = true; toastEl.classList.remove('out'); }, 220); }, 4200); };

// Staff can read every row, so while viewing as someone, keep lists to that person's own rows.
const own = (q) => (VIEW_AS?.kind === 'customer' ? q.eq('owner_id', VIEW_AS.id) : q);
const D = { user: null, profile: null, biz: [], filings: [], events: [], prices: {}, invites: [] };
const SERVICE = { company: 'Company registration', 'business-name': 'Business name', scuml: 'SCUML certificate', trademark: 'Trademark', 'annual-returns': 'Annual returns', 'change-of-directors': 'Change of directors', 'change-of-address': 'Change of registered address', 'share-capital': 'Increase share capital', 'bank-account': 'Business bank account' };
const REG = ['company', 'business-name'];
const OPEN = (f) => !['approved', 'rejected', 'draft'].includes(f.status);

// ---------- Plan ----------
function plan() {
  const p = D.profile || {};
  const onTrial = p.trial_ends_at && new Date(p.trial_ends_at) > new Date();
  if (!p.plan || p.plan === 'starter' || (p.trial_ends_at && !onTrial && p.plan !== 'starter' && p.trial_used && !p.paid)) return { slug: 'starter', name: 'Free', trial: false };
  return { slug: p.plan, name: { growth: 'Growth', firms: 'Scale', enterprise: 'Enterprise' }[p.plan] || 'Growth', trial: Boolean(onTrial), ends: p.trial_ends_at ? new Date(p.trial_ends_at) : null };
}
// A business is verified when it was registered through Encirco (approved registration) or brought in and approved
// by Queen (KYB). The Vault, Invoices and Business email are only for verified businesses.
const verified = (b) => Boolean(b) && (b.status === 'registered' || b.kyb_status === 'approved' || D.filings.some((f) => f.business_id === b.id && REG.includes(f.filing_slug) && f.status === 'approved'));
const GATED = { vault: ['Vault', 'Vault', 'Your certificates, CTCs and IDs, in one place'], invoices: ['Invoices', 'Invoice', 'Invoices your customers can open, with reminders'], 'business-email': ['Business email', 'Mail', 'Gmail on your own domain'] };
// Someone who already paid for business email keeps access to it.
const gateOpen = (a) => verified(curBiz()) || (a === 'business-email' && D.filings.some((f) => f.filing_slug === 'business-email' && f.status !== 'draft'));
function locked(a) {
  const [name, icon, what] = GATED[a], b = curBiz();
  const reg = b && D.filings.filter((f) => f.business_id === b.id && REG.includes(f.filing_slug) && f.status !== 'draft').sort((x, y) => new Date(y.created_at) - new Date(x.created_at))[0];
  const other = D.biz.find((x) => x.id !== b?.id && verified(x));
  let title, sub, acts;
  if (b?.kyb_status === 'submitted') { title = `${name} opens once ${b.name} is verified`; sub = 'Queen is checking its CAC documents, usually within 1 working day. We’ll email you as soon as it’s done.'; acts = `${D.staff ? btn('brand', 'Review it in Ops', `${BASE}ops/kyb/${b.id}/`) : ''}${btn(D.staff ? 'secondary' : 'brand', 'See verification status', `${BASE}add-business/${b.id}/`)}`; if (D.staff) sub += ' You’re on the Encirco team, so you can review and approve it yourself in Ops.'; }
  else if (b?.kyb_status) { title = `Finish verifying ${b.name}`; sub = b.kyb_status === 'needs_info' ? `Queen needs one more thing: ${b.kyb_note || 'see the details'}` : b.kyb_status === 'rejected' ? `We couldn’t verify it yet. ${b.kyb_note || ''}` : `Add its RC or BN number, directors and CAC documents, then send it for verification. ${name} opens once it’s verified.`; acts = btn('brand', b.kyb_status === 'draft' ? 'Continue' : 'Fix and resend', `${BASE}add-business/${b.id}/`); }
  else if (reg) { title = `${name} opens once ${b.name} is registered`; sub = `${status(reg)[2]}. We’ll email you at every step.`; acts = btn('brand', 'See the registration', fHref(reg)); }
  else { title = `Register ${b ? b.name : 'your business'} to use ${name}`; sub = `${name} is for registered businesses. Register it with the Corporate Affairs Commission through Encirco, or if it’s already registered, add its CAC documents and Queen will verify it.`; acts = `${btn('brand', 'Register it', `${BASE}registrations/new/`)}${btn('secondary', 'Already registered? Add it', `${BASE}add-business/${b ? `?biz=${b.id}` : ''}`)}`; }
  return `<div class="ct1"><div class="lk1"><span class="bg">${ic(icon, 28)}</span><span class="lk">${ic('Lock', 14)}For verified businesses</span><h1>${esc(title)}</h1><p>${esc(sub)}</p><small>${esc(what)}.</small><div class="row">${acts}</div>${other ? `<button type="button" class="k-btn ghost md" data-pickbiz="${other.id}">Switch to ${esc(other.name)}</button>` : ''}</div></div>`;
}
const curBiz = () => D.biz.find((b) => b.id === store.get('enc-biz')) || D.biz[0] || null;
const bizName = (b = curBiz()) => b?.name || 'your business';

// ---------- Dates ----------
const time = (d) => d.toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true }).replace(' ', ' ').toLowerCase();
function when(iso, { short = false } = {}) {
  const d = new Date(iso), now = new Date();
  const day = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((day(now) - day(d)) / 864e5);
  if (short) return diff === 0 ? time(d) : diff < 7 ? d.toLocaleDateString('en-GB', { weekday: 'short' }) : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  if (diff === 0) return `Today, ${time(d)}`;
  if (diff === 1) return `Yesterday, ${time(d)}`;
  if (diff < 7) return `${d.toLocaleDateString('en-GB', { weekday: 'short' })}, ${time(d)}`;
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}
const greet = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };

// ---------- Status language ----------
function status(f) {
  const s = f.filing_slug;
  if (f.status === 'query') return ['red', 'Needs you', 'A quick question about your filing'];
  if (f.status === 'approved') return ['green', 'Approved', s === 'bank-account' ? 'Active' : 'Certificate ready'];
  if (f.status === 'rejected') return ['red', 'Not accepted', 'Not accepted'];
  if (f.status === 'draft') return ['grey', 'Draft', 'Draft, not sent yet'];
  if (f.payment_status !== 'paid' && f.status === 'submitted') return ['orange', 'Payment needed', 'Waiting for payment, we start once it lands'];
  if (s === 'scuml') return ['blue', 'In review', 'In review, usually 3 to 5 days'];
  if (s === 'trademark') return ['grey', 'Waiting', 'Registry review, 3–6 months'];
  if (s === 'bank-account') return ['blue', 'With the bank', 'Usually 1–2 days'];
  if (f.status === 'in_review' || f.registry_ref) return ['purple', 'With CAC', 'In review with CAC'];
  return ['blue', 'In review', 'With Encirco, we check it before it goes to the Corporate Affairs Commission'];
}
const pill = (f) => { const [t, l] = status(f); return `<span class="k-pill ${t}">${l}</span>`; };
const fTitle = (f) => `${f.filing_slug === 'trademark' && f.data?.mark ? `Trademark “${esc(f.data.mark)}”` : esc(f.title || SERVICE[f.filing_slug] || 'Filing')}${D.biz.find((b) => b.id === f.business_id) && f.filing_slug !== 'trademark' ? `, ${esc(D.biz.find((b) => b.id === f.business_id).name)}` : ''}`;
const sectionOf = (slug) => (REG.includes(slug) || slug?.startsWith('change') || slug === 'annual-returns' || slug === 'share-capital' ? 'registrations' : slug === 'scuml' ? 'scuml' : slug === 'trademark' ? 'trademarks' : slug === 'bank-account' ? 'bank-accounts' : 'registrations');
const fHref = (f) => `${BASE}${sectionOf(f.filing_slug)}/${f.id}/`;

// ---------- Notifications (derived from filings and their events) ----------
function notes() {
  const readAt = new Date(D.profile?.onboarding?.notif_read_at || 0);
  const biz = (f) => D.biz.find((b) => b.id === f.business_id)?.name || '';
  const need = D.filings.filter((f) => f.status === 'query').map((f) => ({ id: 'q' + f.id, at: f.updated_at || f.created_at, need: true, icon: 'Alert', tone: 'warn', title: `A quick question about your filing for ${biz(f) || 'your filing'}`, sub: f.query_text ? String(f.query_text).slice(0, 120) : 'Reply so your filing keeps its place', btn: ['brand', 'Respond', fHref(f)] }))
    .concat(D.filings.filter((f) => f.payment_status === 'awaiting').map((f) => ({ id: 'p' + f.id, at: f.updated_at || f.created_at, need: true, icon: 'Credit card', tone: 'warn', title: `Payment needed for ${SERVICE[f.filing_slug] || 'your filing'}`, sub: biz(f) ? `${biz(f)} · we start once it is paid` : 'We start once it is paid', btn: ['secondary', 'Pay', fHref(f)] })));
  const upd = D.events.map((e) => {
    const f = D.filings.find((x) => x.id === e.filing_id) || {};
    const ok = ['approved', 'certificate'].includes(e.kind);
    return { id: 'e' + e.id, at: e.created_at, need: false, icon: ok ? 'Check circle' : f.filing_slug === 'bank-account' ? 'Bank' : f.filing_slug === 'scuml' ? 'Shield' : f.filing_slug === 'trademark' ? 'Trademark' : 'File text', tone: ok ? 'ok' : '', title: e.title, sub: [biz(f), e.detail].filter(Boolean).join(' · '), actor: e.actor, btn: ok ? ['secondary', 'View', fHref(f)] : null };
  });
  // Once a form is submitted, Queen takes it (Figma V1 · 02 Notifications).
  const SVC = { company: 'company registration', 'business-name': 'business name registration', scuml: 'SCUML filing', trademark: 'trademark filing', 'bank-account': 'bank account opening', 'business-email': 'business email setup', 'annual-returns': 'annual returns' };
  const taken = D.filings.filter((f) => f.status !== 'draft' && f.submitted_at).map((f) => ({ id: 'h' + f.id, at: f.submitted_at, need: false, queen: true, icon: 'User', tone: '', title: `Queen from Encirco is now handling your ${SVC[f.filing_slug] || 'filing'}`, sub: [biz(f), 'She will email you at every step'].filter(Boolean).join(' · '), actor: 'Queen', btn: ['secondary', 'View', fHref(f)] }));
  return need.concat(upd, taken).sort((a, b) => new Date(b.at) - new Date(a.at)).map((n) => ({ ...n, unread: new Date(n.at) > readAt }));
}

// ---------- Shell ----------
const NAV = [
  ['', 'Home', 'Home'], ['compass/', 'Compass', 'Sparkle', 'new'], ['notifications/', 'Notifications', 'Bell', 'count'],
  null,
  ['registrations/', 'Registrations', 'Building'], ['scuml/', 'SCUML', 'Shield'], ['trademarks/', 'Trademarks', 'Trademark'], ['bank-accounts/', 'Bank accounts', 'Bank'], ['business-email/', 'Business email', 'Mail'], ['invoices/', 'Invoices', 'Invoice'], ['bookings/', 'Bookings', 'Calendar'], ['vault/', 'Vault', 'Vault'],
];
function drawSide(path) {
  const b = curBiz(), n = notes().filter((x) => x.unread).length, p = plan();
  const item = ([h, t, i, badge]) => `<a class="nv1" href="${BASE}${h}" data-link${(h === '' ? path === '' : path.startsWith(h)) ? ' aria-current="page"' : ''}>${ic(i, 18)}${t}${GATED[h.replace('/', '')] && !gateOpen(h.replace('/', '')) ? `<span class="bd lk" title="For verified businesses">${ic('Lock', 12)}</span>` : ''}${badge === 'new' ? '<span class="bd new">New</span>' : badge === 'count' && n ? `<span class="bd">${n}</span>` : ''}</a>`;
  side.innerHTML = `<div class="sb1-ws"><button type="button" data-switch aria-haspopup="menu" aria-expanded="false"><span class="sb1-lg">${b?.logo_url ? `<img src="${esc(b.logo_url)}" alt="">` : esc(initials(b?.name || D.profile?.workspace_name || D.profile?.full_name))}</span><b>${esc(b?.name || D.profile?.workspace_name || 'Your workspace')}</b>${ic('Chevron down', 14)}</button><button class="col" type="button" data-closeside aria-label="Close menu">${ic('Sidebar', 18)}</button></div>
    <button class="sb1-search" type="button" data-search>${ic('Search', 16)}Search<kbd>⌘K</kbd></button>
    <div class="gap10"></div>
    ${NAV.slice(0, 3).map(item).join('')}
    <div class="gap18"></div>
    <p class="sb1-grp">Your business</p>
    ${NAV.slice(4).map(item).join('')}
    <div class="push"></div>
    ${p.slug === 'starter' ? `<a class="nv1 up" href="${BASE}upgrade/" data-link>${ic('Arrow up circle', 18)}Upgrade</a>` : ''}
    ${item(['settings/', 'Settings', 'Settings'])}${item(['support/', 'Support', 'Help'])}`;
}
function drawHead(crumbs) {
  const name = D.profile?.full_name || D.user?.email;
  // Phones (Figma App / Mobile / Header and Page header): workspace switcher on top-level pages, back arrow on inner pages.
  const cb = curBiz(), home = path === '' || ['new/', 'notifications/', 'compass/'].includes(path);
  const back = crumbs.length > 1 ? crumbs[crumbs.length - 2][1] || BASE : BASE;
  const mob = !home ? `<a class="ah1-mb" href="${back}" data-link aria-label="Back">${ic('Arrow left', 20)}</a><span class="ah1-mt">${crumbs.map(([t, h], i) => `${i ? '<span class="sl">/</span>' : ''}${h ? `<a href="${h}" data-link>${esc(t)}</a>` : `<span>${esc(t)}</span>`}`).join('')}</span><button class="ib1 ah1-more" type="button" data-search aria-label="More">${ic('More', 18)}</button>`
    : `<button class="ah1-mw" type="button" data-mswitch aria-label="Switch business" aria-expanded="false"><span class="sb1-lg">${cb?.logo_url ? `<img src="${esc(cb.logo_url)}" alt="">` : esc(initials(cb?.name || D.profile?.workspace_name || D.profile?.full_name))}</span><b>${esc(cb?.name || D.profile?.workspace_name || 'Your workspace')}</b>${ic('Chevron down', 14)}</button>`;
  head.classList.toggle('inner', !home);
  // Plan nudge, like Bonsai's top bar: a button by the icons and a strip under the header.
  const pl = plan(), pf = D.profile || {}, left = pl.trial && pl.ends ? Math.max(1, Math.ceil((pl.ends - Date.now()) / 864e5)) : 0;
  const ended = pl.slug === 'starter' && pf.trial_used;
  const cta = VIEW_AS ? '' : pl.slug === 'starter'
    ? `<a class="k-btn brand sm ah1-tr" href="${BASE}upgrade/" data-link>${ic(ended ? 'Arrow up circle' : 'Sparkle', 16)}${ended ? 'Upgrade' : 'Start free trial'}</a>`
    : pl.trial ? `<a class="ah1-tl" href="${BASE}settings/billing/" data-link>${esc(pl.name)} trial · ${left} day${left === 1 ? '' : 's'} left</a>` : '';
  const key = `enc-hide-plbar-${pl.slug}-${pl.trial ? 'trial' : ended ? 'ended' : 'none'}`;
  const until = Number(store.get(key) || 0);
  const msg = VIEW_AS || until > Date.now() ? ''
    : pl.slug === 'starter' && !ended ? `You don’t have an active plan. <a href="${BASE}upgrade/" data-link>Start your 14-day free trial now</a>`
    : ended ? `Your free trial has ended, so you’re on Free and pay for each filing. <a href="${BASE}upgrade/" data-link>Choose a plan</a>`
    : pl.trial && left <= 3 ? `Your ${esc(pl.name)} trial ends in ${left} day${left === 1 ? '' : 's'}. <a href="${BASE}upgrade/" data-link>Keep ${esc(pl.name)}</a>` : '';
  let bar = document.querySelector('[data-plbar]');
  if (msg) {
    if (!bar) { bar = document.createElement('div'); bar.className = 'pb1'; bar.dataset.plbar = ''; bar.setAttribute('role', 'note'); head.after(bar); }
    bar.innerHTML = `<p>${msg}</p><button type="button" class="pb1-x" aria-label="Hide for a week">${ic('Close', 16)}</button>`;
    bar.querySelector('.pb1-x').onclick = () => { store.set(key, String(Date.now() + 7 * 864e5)); bar.remove(); };
  } else bar?.remove();
  head.innerHTML = `<div class="ah1-m">${mob}</div><div class="ah1-bc"><button class="ib1 menu" type="button" data-openside aria-label="Open menu">${ic('Menu', 18)}</button>${crumbs.map(([t, h], i) => `${i ? '<span class="sl" aria-hidden="true">/</span>' : ''}${h ? `<a href="${h}" data-link>${esc(t)}</a>` : `<span>${esc(t)}</span>`}`).join('')}</div>
    <div class="ah1-r">${cta}<button class="ib1 ms" type="button" data-search aria-label="Search">${ic('Search', 18)}</button><a class="ib1 hp" href="${BASE}support/" data-link aria-label="Help">${ic('Help', 18)}</a><a class="ib1" href="${BASE}new/" data-link aria-label="Start something new">${ic('Plus', 18)}</a><span style="position:relative"><button class="av1" type="button" data-me aria-haspopup="menu" aria-expanded="false" aria-label="Account">${esc(initials(name))}</button><div class="k-menu" role="menu" hidden data-memenu><a role="menuitem" href="${BASE}settings/" data-link>${ic('User', 16)}Account settings</a><button type="button" role="menuitem" data-signout>${ic('Log out', 16)}Log out</button></div></span></div>`;
}

// Phones: bottom tab bar (Figma App / Mobile / Tab bar): Home, Compass, Alerts, Email, Menu.
function drawTabs(p) {
  let bar = document.querySelector('[data-tabs]');
  if (!bar) { bar = document.createElement('nav'); bar.className = 'mtb1'; bar.dataset.tabs = ''; bar.setAttribute('aria-label', 'Main'); app.appendChild(bar); }
  const n = notes().filter((x) => x.unread).length;
  const t = (h, label, icon, extra = '') => `<a href="${BASE}${h}" data-link${(h === '' ? p === '' : p.startsWith(h)) ? ' aria-current="page"' : ''}><span class="pl">${ic(icon, 20)}${extra}</span>${label}</a>`;
  bar.innerHTML = t('', 'Home', 'Home') + t('compass/', 'Compass', 'Sparkle') + t('notifications/', 'Alerts', 'Bell', n ? `<i>${n > 9 ? '9+' : n}</i>` : '') + t('business-email/', 'Email', 'Mail') + `<button type="button" data-openside data-menutab><span class="pl">${ic('Menu', 20)}</span>Menu</button>`;
}

// ---------- Pieces ----------
const btn = (style, label, href, attrs = '') => (href ? `<a class="k-btn ${style} md" href="${href}" data-link ${attrs}>${label}</a>` : `<button class="k-btn ${style} md" type="button" ${attrs}>${label}</button>`);
const stat = (label, n, detail, href) => `<a class="k-stat" href="${href}" data-link><span>${label}</span><b>${n}</b><small>${detail}</small></a>`;
const check = ({ icon, title, sub, done, href }) => `<a class="k-check${done ? ' done' : ''}" href="${href}" data-link><span class="k-ibox">${ic(icon, 20)}</span><span class="t"><b>${esc(title)}</b><small>${esc(sub)}</small></span>${done ? ic('Check circle solid', 22, 'ok') : '<span class="go">Start</span>'}</a>`;
const perk = (icon, title, sub, right = '') => `<div><div class="row"><span class="bg">${ic(icon, 16)}</span>${right}</div><b>${title}</b><small>${sub}</small></div>`;
const bkey = (cls, title, key) => key || (['ok', 'promo'].includes(cls) ? 'b' + [...String(title)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7).toString(36) : null);
const banner = (cls, icon, title, sub, btns, key0) => ((key) => (key && store.get('enc-hide-' + key)) ? '' : `<div class="bn1 ${cls}"${key ? ` data-bnkey="${key}"` : ''}><span class="bdg">${ic(icon, 20)}</span><div class="c"><b>${title}</b><small>${sub}</small></div>${btns}${key ? `<button type="button" class="bn-x" data-bnx aria-label="Dismiss">${ic('Close', 18)}</button>` : ''}</div>`)(bkey(cls, title, key0));
// Dismissed promo cards stay hidden on this device.
document.addEventListener('click', (e) => { const x = e.target.closest?.('[data-bnx]'); if (!x) return; const b = x.closest('[data-bnkey]'); if (!b) return; store.set('enc-hide-' + b.dataset.bnkey, '1'); b.remove(); });

// ---------- Home panels (Bonsai-style: one clear chart per panel, illustrated empty states) ----------
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const vizEmpty = (art, title, sub, cta) => `<div class="hv-empty">${art}<b>${title}</b><small>${sub}</small>${cta || ''}</div>`;
const sbtn = (label, href, attrs = '') => (href ? `<a class="k-btn secondary sm" href="${href}" data-link ${attrs}>${label}</a>` : `<button class="k-btn secondary sm" type="button" ${attrs}>${label}</button>`);
const G = 'var(--bg-muted)', A = 'var(--bg-accent)';
const svg = (w, h, inner) => `<svg class="hv-art" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true">${inner}</svg>`;
const ART_CAL = svg(210, 92, `${[[0, 34], [36, 50], [72, 14], [108, 30], [144, 44], [180, 44]].map(([x, y]) => `<rect x="${x}" y="${y}" width="28" height="${88 - y}" rx="3" fill="${G}"/>`).join('')}<path d="M14 36 L50 22 L86 44 L122 18 L158 32 L194 32" fill="none" stroke="${A}" stroke-width="1.5" stroke-dasharray="3 4"/><circle cx="14" cy="36" r="3.5" fill="${A}"/><circle cx="194" cy="32" r="3.5" fill="${A}"/><line x1="0" y1="89" x2="210" y2="89" stroke="var(--border-default)"/>`);
const ART_FIL = svg(210, 92, `${[0, 1, 2, 3].map((i) => `<rect x="${i * 54}" y="40" width="48" height="6" rx="3" fill="${i < 2 ? A : G}"/><rect x="${i * 54}" y="56" width="${[30, 38, 26, 40][i]}" height="5" rx="2.5" fill="${G}"/>`).join('')}<rect x="0" y="8" width="96" height="7" rx="3.5" fill="${G}"/><rect x="0" y="21" width="62" height="5" rx="2.5" fill="${G}"/><rect x="160" y="8" width="50" height="16" rx="8" fill="var(--bg-accent-subtle)"/>`);
const ART_DOC = svg(210, 92, `${[0, 1].map((i) => `<rect x="${30 + i * 2}" y="${10 + i * 40}" width="20" height="26" rx="4" fill="${i ? G : 'var(--bg-accent-subtle)'}"/>${i ? '' : `<path d="M36 25 l3 3 l6 -7" fill="none" stroke="${A}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>`}<rect x="62" y="${15 + i * 40}" width="${i ? 80 : 108}" height="6" rx="3" fill="${G}"/><rect x="62" y="${27 + i * 40}" width="${i ? 52 : 64}" height="5" rx="2.5" fill="${G}"/><rect x="${i ? 158 : 178}" y="${18 + i * 40}" width="${i ? 22 : 22}" height="5" rx="2.5" fill="${G}"/>`).join('')}`);
const ART_ACT = svg(210, 92, `<line x1="44" y1="22" x2="44" y2="66" stroke="var(--border-default)"/>${[0, 1].map((i) => `<circle cx="44" cy="${18 + i * 52}" r="4.5" fill="var(--bg-surface)" stroke="${i ? 'var(--border-strong)' : A}" stroke-width="1.5"/><rect x="60" y="${12 + i * 52}" width="${i ? 96 : 120}" height="6" rx="3" fill="${G}"/><rect x="60" y="${24 + i * 52}" width="${i ? 60 : 76}" height="5" rx="2.5" fill="${G}"/>`).join('')}`);
const ART_ASK = svg(210, 92, `<rect x="30" y="8" width="120" height="30" rx="10" fill="${G}"/><rect x="60" y="48" width="120" height="34" rx="10" fill="var(--bg-accent-subtle)"/><rect x="74" y="58" width="80" height="5" rx="2.5" fill="${A}" opacity=".55"/><rect x="74" y="69" width="52" height="5" rx="2.5" fill="${A}" opacity=".35"/><rect x="44" y="20" width="70" height="5" rx="2.5" fill="var(--border-strong)" opacity=".5"/>`);
const ART_NXT = svg(210, 92, `${[0, 1].map((i) => `<rect x="30" y="${8 + i * 44}" width="150" height="34" rx="8" fill="var(--bg-surface)" stroke="var(--border-default)"/><circle cx="48" cy="${25 + i * 44}" r="7" fill="${i ? G : A}"/>${i ? '' : `<path d="M44.5 25 l2.5 2.5 l4.5 -5" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>`}<rect x="64" y="${20 + i * 44}" width="${i ? 70 : 88}" height="5" rx="2.5" fill="${G}"/><rect x="64" y="${29 + i * 44}" width="${i ? 46 : 56}" height="4" rx="2" fill="${G}"/>`).join('')}`);
const panel = (title, right, body, cls = '') => `<section class="cd1 hv${cls}"><div class="hd"><b>${title}</b>${right || ''}</div>${body}</section>`;
const chip = (t) => `<span class="hv-chip">${t}${ic('Chevron down', 14)}</span>`;
// Deadlines from registered businesses: business names by 30 June each year; companies 18 months after incorporation, then yearly.
function deadlines(fs) {
  const now = new Date(), out = [];
  for (const f of fs.filter((x) => x.status === 'approved' && ['company', 'business-name'].includes(x.filing_slug))) {
    const reg = new Date(f.updated_at || f.created_at), nm = (D.biz.find((b) => b.id === f.business_id)?.name) || fTitle(f);
    let due;
    if (f.filing_slug === 'business-name') { due = new Date(Math.max(reg.getFullYear() + 1, now.getFullYear()), 5, 30); if (due < now) due = new Date(due.getFullYear() + 1, 5, 30); }
    else { due = new Date(reg); due.setMonth(due.getMonth() + 18); while (due < now) due.setFullYear(due.getFullYear() + 1); }
    out.push({ due, title: `Annual return, ${nm}`, href: `${BASE}registrations/${f.id}/` });
  }
  return out.sort((a, b) => a.due - b.due);
}
function calPanel(fs) {
  const dl = deadlines(fs), now = new Date();
  const span = dl.length ? Math.min(12, Math.max(6, (dl[0].due.getFullYear() - now.getFullYear()) * 12 + dl[0].due.getMonth() - now.getMonth() + 1)) : 6;
  const months = Array.from({ length: span }, (_, i) => new Date(now.getFullYear(), now.getMonth() + i, 1));
  if (!dl.length) return panel('Compliance calendar', chip('Next 6 months'), vizEmpty(ART_CAL, 'Never miss a CAC deadline', 'Annual returns and renewals show here once your business is registered.', sbtn('Register your business', `${BASE}new/`)));
  const inWin = (d, m) => d.due.getFullYear() === m.getFullYear() && d.due.getMonth() === m.getMonth();
  const counts = months.map((m) => dl.filter((d) => inWin(d, m)).length), max = Math.max(1, ...counts);
  const bars = months.map((m, i) => `<div class="hv-bar${counts[i] ? ' on' : ''}"><span style="height:${counts[i] ? 20 + 70 * counts[i] / max : 6}%">${counts[i] ? `<i>${counts[i]}</i>` : ''}</span><small>${MON[m.getMonth()]}</small></div>`).join('');
  const next = dl.slice(0, 2).map((d) => `<a class="hv-row" href="${d.href}" data-link><span class="hv-date"><b>${d.due.getDate()}</b><small>${MON[d.due.getMonth()]}</small></span><span class="t"><b>${esc(d.title)}</b><small>${Math.max(0, Math.round((d.due - now) / 864e5))} days left · we remind you before</small></span>${ic('Chevron right', 16)}</a>`).join('');
  return panel('Compliance calendar', chip(`Next ${span} months`), `<div class="hv-chart">${bars}</div>${next}`);
}
const STEPS = ['Paid', 'Checked', 'Filed', 'Approved'];
function stepOf(f) {
  if (f.status === 'approved') return 4;
  if (f.status === 'in_review' || f.registry_ref) return 3;
  if (f.data?.docs_checked) return 2;
  if (f.payment_status === 'paid') return 1;
  return 0;
}
function filPanel(fs) {
  const open = fs.filter(OPEN).slice(0, 3);
  const all = `<a href="${BASE}registrations/" data-link>See all</a>`;
  if (!open.length) return panel('Your filings', '', vizEmpty(ART_FIL, 'Track every filing to the certificate', 'Payment, checks, filing with the CAC and approval, in one place.', sbtn('Start a filing', `${BASE}new/`)));
  return panel('Your filings', all, `<div class="hv-list">${open.map((f) => { const n = stepOf(f); return `<a class="hv-fil" href="${fHref(f)}" data-link><div class="r"><span class="t"><b>${fTitle(f)}</b><small>${status(f)[2]}</small></span>${pill(f)}</div><div class="hv-prog" role="img" aria-label="${n} of 4 steps done">${STEPS.map((s2, i) => `<span class="${i < n ? 'on' : ''}${i === n ? ' now' : ''}"><i></i><small>${s2}</small></span>`).join('')}</div></a>`; }).join('')}</div>`);
}
function nextPanel(items) {
  const done = items.filter((i) => i.done).length, todo = items.filter((i) => !i.done).slice(0, 4);
  const right = `<span class="hv-meta">${done} of ${items.length} done</span>`;
  if (!todo.length) return panel('Next steps', right, vizEmpty(ART_NXT, 'You are all set up', 'Everything your business needs is done or on its way.', sbtn('Start something new', `${BASE}new/`)));
  return panel('Next steps', right, `<div class="hv-bar1" role="img" aria-label="${done} of ${items.length} done"><i style="width:${Math.round(100 * done / items.length)}%"></i></div><div class="hv-list">${todo.map((i) => `<a class="hv-row" href="${i.href}" data-link><span class="hv-ic">${ic(i.icon, 18)}</span><span class="t"><b>${esc(i.title)}</b><small>${esc(i.sub)}</small></span><span class="k-btn secondary sm">Start</span></a>`).join('')}</div>`);
}
function docsPanel() {
  return panel('Documents', `<a href="${BASE}vault/" data-link>Open vault</a>`, `<div class="hv-slot" data-hmdocs>${vizEmpty(ART_DOC, 'Every document in one place', 'Certificates, CTCs and IDs land in your vault as soon as they are ready.', sbtn('Open vault', `${BASE}vault/`))}</div>`);
}
function actPanel(ev) {
  const all = `<a href="${BASE}notifications/updates/" data-link>See all</a>`;
  if (!ev.length) return panel('Recent activity', '', vizEmpty(ART_ACT, 'Nothing here yet', 'Updates on your filings and bank accounts show up here as they happen.'));
  return panel('Recent activity', all, `<div class="hv-tl">${ev.map((e) => `<div class="hv-ev"><span class="dot"></span><div><p>${esc(e.title)}</p><small>${when(e.created_at)}</small></div></div>`).join('')}</div>`);
}
function askPanel() {
  return panel('Ask Queen', '', vizEmpty(ART_ASK, 'Questions about your business?', 'Tax, CAC rules, deadlines or what to file next. Queen answers in seconds.', sbtn('Ask a question', `${BASE}compass/`)));
}
async function fillDocs() {
  const slot = document.querySelector('[data-hmdocs]'); if (!slot || !sb) return;
  const b = curBiz();
  const q = own(sb.from('enc_documents').select('id, name, folder, created_at, business_id').not('path', 'is', null).order('created_at', { ascending: false }).limit(12));
  const { data } = await q.then((r) => r, () => ({ data: null }));
  const list = (data || []).filter((d) => !b || !d.business_id || d.business_id === b.id).slice(0, 4);
  if (!list.length || !slot.isConnected) return;
  slot.innerHTML = `<div class="hv-list">${list.map((d) => `<a class="hv-row" href="${BASE}vault/" data-link><span class="hv-ic">${ic('File text', 18)}</span><span class="t"><b>${esc(d.name)}</b><small>${esc(d.folder || 'Vault')} · ${when(d.created_at, { short: true })}</small></span></a>`).join('')}</div>`;
}

function checklist() {
  const b = curBiz(), mine = D.filings.filter((f) => !b || !f.business_id || f.business_id === b.id);
  const has = (slugs) => mine.filter((f) => slugs.includes(f.filing_slug) && f.status !== 'draft').sort((x, y) => new Date(y.created_at) - new Date(x.created_at))[0];
  const order = D.profile?.onboarding?.needs?.length ? [...D.profile.onboarding.needs, ...['register', 'email', 'trademark', 'scuml', 'bank'].filter((k) => !D.profile.onboarding.needs.includes(k))] : ['register', 'email', 'trademark', 'scuml', 'bank'];
  const regF = has(REG), regDone = regF?.status === 'approved' || b?.kyb_status === 'approved' || b?.status === 'registered';
  // Done means finished (approved). A filing that's submitted but not approved yet shows as in progress.
  const items = {
    register: () => {
      const f = has(REG);
      // Registered before Encirco: bring its CAC documents in and get it verified (v1-kyb.js).
      if (!f && b?.registered && !(b.status === 'registered' && !b.kyb_status)) {
        const KS = { submitted: 'Queen is verifying it, usually within 1 working day', needs_info: 'Queen needs one more thing from you', rejected: 'Not verified yet, see what to fix', approved: 'Verified on Encirco' };
        return { icon: 'Badge check', title: b.kyb_status === 'approved' ? `${bizName(b)} is verified` : `Verify ${bizName(b)}`, sub: KS[b.kyb_status] || 'Add its RC or BN number, directors and CAC documents', done: b.kyb_status === 'approved', href: b.kyb_status ? `${BASE}add-business/${b.id}/` : `${BASE}add-business/?biz=${b.id}` };
      }
      return { icon: 'Building', title: `Register ${bizName(b)}`, sub: f ? status(f)[2] : 'Business name or limited company with CAC', done: Boolean(regDone), prog: Boolean(f) && !regDone, href: f ? fHref(f) : `${BASE}registrations/new/` };
    },
    email: () => ({ icon: 'Mail', title: 'Set up your business email', sub: 'Email on your own domain, read right here', done: false, href: `${BASE}business-email/` }),
    trademark: () => { const f = has(['trademark']); return { icon: 'Trademark', title: f ? 'Register your trademark' : 'Register a trademark', sub: f ? (f.status === 'approved' ? 'Registered' : 'Filed, waiting on the registry') : 'Protect your business name and logo', done: f?.status === 'approved', prog: Boolean(f) && f.status !== 'approved', href: f ? fHref(f) : `${BASE}trademarks/new/` }; },
    scuml: () => { const f = has(['scuml']); return { icon: 'Shield', title: 'Get your SCUML certificate', sub: f ? status(f)[2] : 'Needed by your bank for some businesses', done: f?.status === 'approved', prog: Boolean(f) && f.status !== 'approved', href: f ? fHref(f) : `${BASE}scuml/new/` }; },
    bank: () => { const f = has(['bank-account']); return { icon: 'Bank', title: 'Open a business bank account', sub: f ? status(f)[2] : 'Free, with Moniepoint, GTBank and 3 more', done: f?.status === 'approved', prog: Boolean(f) && f.status !== 'approved', href: f ? fHref(f) : `${BASE}bank-accounts/new/` }; },
  };
  return order.map((k) => items[k]?.()).filter(Boolean);
}

// ---------- Views ----------
function home() {
  const p = plan(), pr = D.profile || {}, b = curBiz();
  const fs = D.filings.filter((f) => !b || !f.business_id || f.business_id === b.id);
  const dn = new Date(), today = `${dn.toLocaleDateString('en-GB', { weekday: 'long' })}, ${dn.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}`;
  const q = fs.find((f) => f.status === 'query' && !store.get('enc-notnow-' + f.id));
  let top = '';
  if (!VIEW_AS && !store.get('enc-hide-claude')) top = `<div class="cc1" data-bnkey="claude"><img src="/assets/logos/ai/claude.png" alt="" width="28" height="28"><div class="c"><b>Connect Claude to Encirco</b><small>Check names, start filings and track your registrations from Claude. You approve every payment.</small></div><a class="k-btn brand cc1-b" href="/docs/mcp/#claude" target="_blank" rel="noopener">Connect Claude</a><button type="button" class="bn-x" data-bnx aria-label="Dismiss">${ic('Close', 18)}</button></div>`;
  if (q) top += banner('warn', 'Alert', `A quick question about your filing for ${esc(D.biz.find((x) => x.id === q.business_id)?.name || bizName())}`, `${esc(q.query_text || 'They asked for a change to your filing.')} Reply soon so your filing keeps its place.`, `${btn('ghost', 'Not now', '', `data-notnow="${q.id}"`)}${btn('brand', 'Respond to CAC', fHref(q))}`);
  const count = (slugs) => fs.filter((f) => slugs.includes(f.filing_slug));
  const regs = count(REG.concat(['annual-returns', 'change-of-directors', 'change-of-address', 'share-capital'])), sc = count(['scuml']), tm = count(['trademark']), bk = count(['bank-account']);
  // The same counts as the lists, for the selected business: drafts, in progress and done, named so they add up.
  const detail = (list, none) => { if (!list.length) return none; const n = (fn) => list.filter(fn).length; const dr = n((x) => x.status === 'draft'), dn = n((x) => x.status === 'approved'), ip = list.length - dr - dn - n((x) => x.status === 'rejected');
    const parts = [ip && `${ip} in progress`, dn && `${dn} done`, dr && `${dr} ${dr === 1 ? 'draft' : 'drafts'}`].filter(Boolean); return parts.join(', ') || status(list[0])[2]; };
  const items = checklist(), done = items.filter((i) => i.done).length;
  const up = fs.filter(OPEN).slice(0, 3);
  const ev = D.events.filter((e) => fs.some((f) => f.id === e.filing_id)).slice(0, 3);
  return `<div class="ct1 hm">
    <div class="hm-title"><div><p>${today}</p><h1>${greet()}, ${esc(first(pr.full_name) || 'there')}</h1></div><div class="hm-acts"><button class="k-btn ghost hm-b" type="button" data-feedback>${ic('Message', 16)}Share feedback</button><a class="k-btn brand hm-b" href="${BASE}new/" data-link>${ic('Plus', 16)}New registration</a></div></div>
    ${b && b.owner_id && b.owner_id !== D.user.id ? `<div class="pi1 dir">${ic('Building', 20)}<span><b>You’re a director of ${esc(b.name)}</b><small>You can see its filings, activity and documents. The person who set it up on Encirco handles payments and changes.</small></span></div>` : ''}
    ${(D.personInvites || []).map((x) => `<a class="pi1" href="/dashboard/director/${x.id}/">${ic('User plus', 20)}<span><b>Add your details for ${esc(x.company)}</b><small>You were invited to this registration. It takes about 5 minutes.</small></span>${ic('Chevron right', 18)}</a>`).join('')}
    ${top}
    ${b && D.biz.length > 1 ? `<p class="hm-for">Showing ${esc(bizName(b))}. Switch business from the menu to see the others.</p>` : ''}
    <div class="st1">${stat('Registrations', regs.length, detail(regs, 'None yet'), `${BASE}registrations/`)}${stat('SCUML', sc.length, sc.length ? detail(sc) : 'None yet', `${BASE}scuml/`)}${stat('Trademarks', tm.length, tm.length ? 'Filed with the registry' : 'None yet', `${BASE}trademarks/`)}${stat('Bank accounts', bk.length, bk.length ? detail(bk) : 'None yet', `${BASE}bank-accounts/`)}</div>
    <div class="hm2">
      <section class="hm2-c" aria-labelledby="gs-h"><div class="hd"><b id="gs-h">Get started</b><span>${done} of ${items.length} done</span></div>${items.map((i) => `<a class="hm2-ck${i.done ? ' done' : ''}" href="${i.href}" data-link><span class="ib">${ic(i.icon, 20)}</span><span class="t"><b>${esc(i.title)}</b><small>${esc(i.sub)}</small></span>${i.done ? ic('Check circle solid', 22, 'ok') : i.prog ? '<span class="go prog">In progress</span>' : '<span class="go">Start</span>'}</a>`).join('')}</section>
      <div class="hm2-r">
        <section class="hm2-c" aria-labelledby="cu-h"><div class="hd"><b id="cu-h">Coming up</b></div>${up.length ? up.map((f) => `<a class="hm2-cu" href="${fHref(f)}" data-link><span class="t"><b>${fTitle(f)}</b><small>${status(f)[2]}</small></span>${pill(f)}</a>`).join('') : '<p class="em1">Nothing in progress yet. Filings you start show up here.</p>'}</section>
        <section class="hm2-c ra" aria-labelledby="ra-h"><div class="hd"><b id="ra-h">Recent activity</b><a href="${BASE}notifications/updates/" data-link>See all</a></div>${ev.length ? ev.map((e) => `<div class="ra1">${e.actor ? '<img class="av1 s28" src="/assets/img/queen.png" alt="" width="28" height="28">' : `<span class="av1 s28">${esc(initials('Encirco'))}</span>`}<div><p>${esc(e.title)}</p><small>${(() => { const ff = D.filings.find((x) => x.id === e.filing_id), bn = ff && D.biz.find((x) => x.id === ff.business_id)?.name; return bn ? `${esc(bn)} · ` : ''; })()}${when(e.created_at)}</small></div></div>`).join('') : '<p class="em1">No activity yet. Updates on your filings and bank accounts appear here.</p>'}</section>
      </div>
    </div>
  </div>`;
}

function startNew() {
  const P = (s) => D.prices[s]?.total_ngn;
  const card = (href, icon, t, d, pr) => `<a class="nw1" href="${href}" data-link><div class="row"><span class="bg">${ic(icon, 22)}</span>${ic('Arrow right', 18)}</div><b>${t}</b><p>${d}</p><span class="pr">${pr}</span></a>`;
  return `<div class="ct1" style="gap:24px">
    <div><h1 class="h20">What do you want to start?</h1><p class="sub15">Pick one. We guide you through it on the next page and you only pay at the end.</p></div>
    <div class="nw-grid">
      ${card(`${BASE}registrations/new/?type=business-name`, 'Briefcase', 'Register a business name', `For sole traders and partnerships. Usually ${D.prices['business-name']?.typical_time || '1–3 days'}.`, P('business-name') ? `From ${naira(P('business-name'))}` : '')}
      ${card(`${BASE}registrations/new/?type=company`, 'Building', 'Register a company', `Limited company with the Corporate Affairs Commission. Usually ${D.prices.company?.typical_time || '2–5 days'}.`, P('company') ? `From ${naira(P('company'))}` : '')}
      ${card(`${BASE}add-business/`, 'Badge check', 'Add a registered business', 'Already registered with the CAC? Bring it in with its documents.', 'Free')}
      ${card(`${BASE}scuml/new/`, 'Shield', 'Get a SCUML certificate', 'Required by banks for some businesses.', P('scuml') ? `From ${naira(P('scuml'))}` : '')}
      ${card(`${BASE}trademarks/new/`, 'Trademark', 'Register a trademark', 'Protect your name or logo.', P('trademark') ? `From ${naira(P('trademark'))}` : '')}
      ${card(`${BASE}bank-accounts/new/`, 'Bank', 'Open a business bank account', 'Free, with Moniepoint, GTBank and 3 more.', 'Free')}
      ${card(`${BASE}business-email/`, 'Mail', 'Business email', 'Email at your own domain, with an inbox in Encirco. We set it all up.', 'From ₦4,500 a mailbox')}
    </div>
    <div class="bn1"><span class="bdg">${ic('Ask', 20)}</span><div class="c"><b>Not sure what you need?</b><small>Tell Compass about your business and it will suggest the right filings.</small></div>${btn('secondary', 'Compass', `${BASE}compass/`)}</div>
  </div>`;
}

function notifications(tab) {
  const all = notes(), list = tab === 'needs' ? all.filter((n) => n.need) : tab === 'updates' ? all.filter((n) => !n.need) : all;
  const unread = all.some((n) => n.unread);
  const t = (k, label, n) => `<a href="${BASE}notifications/${k ? k + '/' : ''}" data-link${(tab || '') === k ? ' aria-current="page"' : ''}>${label}${n ? ` <i>${n}</i>` : ''}</a>`;
  const day = (n) => (new Date(n.at).toDateString() === new Date().toDateString() ? 'Today' : 'Earlier');
  let last = '';
  const rows = list.map((n) => { const g = day(n) !== last ? `<p class="gp">${(last = day(n))}</p>` : ''; return `${g}<div class="it${n.unread ? ' unread' : ''}">${n.actor && !n.tone ? '<img class="av1 s36" src="/assets/img/queen.png" alt="Queen" width="36" height="36">' : `<span class="bg ${n.tone}">${ic(n.icon, 18)}</span>`}<div class="c"><b>${esc(n.title)}</b><small>${esc(n.sub)}</small></div><div class="rt">${n.btn ? btn(n.btn[0], n.btn[1], n.btn[2]) : ''}${when(n.at, { short: true })}<span class="dot"></span></div></div>`; }).join('');
  return `<div class="ct1">
    <div class="nt-head"><h1 class="h20">Notifications</h1>${unread ? btn('secondary', 'Mark all as read', '', 'data-readall') : ''}${btn('ghost', 'Settings', `${BASE}settings/notifications/`)}</div>
    <nav class="tb1" aria-label="Notifications">${t('', 'All', all.length)}${t('needs', 'Needs you', all.filter((n) => n.need).length)}${t('updates', 'Updates', all.filter((n) => !n.need).length)}</nav>
    ${list.length ? `<div class="nl1">${rows}</div>` : `<div class="ep1"><span class="bg">${ic('Check circle', 32)}</span><b>You are all caught up</b><p>We will let you know when a filing or a bank needs you.</p></div>`}
  </div>`;
}

// Sections that are rebuilt next (Figma V1 · 03–08): a Kit table of this account's filings for now.
const SECTIONS = {
  registrations: ['Registrations', 'Building', (f) => REG.includes(f.filing_slug) || ['annual-returns', 'change-of-directors', 'change-of-address', 'share-capital'].includes(f.filing_slug), 'New registration', `${BASE}new/`],
  scuml: ['SCUML', 'Shield', (f) => f.filing_slug === 'scuml', 'Get a SCUML certificate', `${BASE}scuml/new/`],
  trademarks: ['Trademarks', 'Trademark', (f) => f.filing_slug === 'trademark', 'Register a trademark', `${BASE}trademarks/new/`],
  'bank-accounts': ['Bank accounts', 'Bank', (f) => f.filing_slug === 'bank-account', 'Open an account', `${BASE}bank-accounts/new/`],
};
function section(key, rest) {
  const [title, icon, match, cta, href] = SECTIONS[key];
  const fs = D.filings.filter(match);
  const f = rest && fs.find((x) => x.id === rest);
  if (rest === 'new' || rest?.startsWith('new/')) return soon(title, `Starting a ${title === 'Registrations' ? 'registration' : title.toLowerCase().replace(/s$/, '')} here`);
  if (f) {
    const [, label, longText] = status(f);
    return `<div class="ct1"><div><h1 class="h20">${fTitle(f)}</h1><p class="sub15">${esc(longText)}</p></div><div class="k-card" style="padding:20px 24px;display:flex;flex-direction:column;gap:4px">${[['Status', label], ['Started', new Date(f.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })], ['RC or BN number', f.rc_number || '—'], ['Registry reference', f.registry_ref || '—'], ['Amount', f.amount_ngn ? naira(f.amount_ngn) : '—'], ['Payment', f.payment_status || '—']].map(([k, v]) => `<div style="display:flex;gap:16px;padding:8px 0;font-size:15px"><span style="width:200px;color:var(--text-secondary)">${k}</span><span>${esc(v)}</span></div>`).join('')}</div>${f.status === 'query' && f.query_text ? banner('warn', 'Alert', 'A quick question about your filing', esc(f.query_text), '') : ''}</div>`;
  }
  return `<div class="ct1"><div class="nt-head"><h1 class="h20">${title}</h1>${btn('brand', cta, href)}</div>
    ${fs.length ? `<div class="tbl1" role="table"><div class="tr th" role="row"><span>Name</span><span class="hm">Type</span><span class="hm">Updated</span><span>Status</span><span></span></div>${fs.map((x) => `<a class="tr" role="row" href="${fHref(x)}" data-link><span class="nm"><span class="k-ibox">${ic(icon, 18)}</span><span><b>${fTitle(x)}</b><small>${esc(SERVICE[x.filing_slug] || '')}</small></span></span><span class="hm">${esc(SERVICE[x.filing_slug] || '')}</span><span class="hm">${new Date(x.updated_at || x.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span><span>${pill(x)}</span>${ic('Chevron right', 16)}</a>`).join('')}</div>`
    : `<div class="ep1" style="padding-top:64px"><span class="bg" style="background:var(--bg-accent-subtle)">${ic(icon, 32).replace('k-i', 'k-i" style="color:var(--icon-accent)')}</span><b>Nothing here yet</b><p>When you start one it shows up here with its status.</p>${btn('brand', cta, href)}</div>`}</div>`;
}
const notFound = () => `<div class="ct1"><div class="ep1"><span class="bg" style="background:var(--bg-accent-subtle)">${ic('Search', 32).replace('k-i', 'k-i" style="color:var(--icon-accent)')}</span><b>Page not found</b><p>There’s no page at this address. The link may be old or mistyped.</p>${btn('secondary', 'Back to home', BASE)}</div></div>`;
const soon = (title, what) => `<div class="ct1"><div class="ep1"><span class="bg" style="background:var(--bg-accent-subtle)">${ic('Clock', 32).replace('k-i', 'k-i" style="color:var(--icon-accent)')}</span><b>Arriving soon</b><p>${esc(what)} is being rebuilt in the new design. Ask your filing agent and we will do it for you meanwhile.</p>${btn('secondary', 'Contact support', `${BASE}support/`)}</div></div>`;

function compassView() {
  return `<div class="ct1" style="max-width:820px"><div><h1 class="h20">Compass</h1><p class="sub15">Ask about CAC, SCUML, tax or your filings. Compass answers from Nigerian rules and your workspace.</p></div>
    <div data-thread style="display:flex;flex-direction:column;gap:16px"></div>
    <form class="k-field" data-ask><label class="sr" for="cq">Your question</label><textarea id="cq" name="q" rows="3" maxlength="2000" placeholder="Do I need SCUML to open a business account?" required></textarea><div style="display:flex;justify-content:flex-end"><button class="k-btn brand md" type="submit">Ask Compass</button></div></form></div>`;
}
function settingsView(sub) {
  const p = D.profile || {}, pl = plan();
  if (sub === 'billing') return `<div class="ct1" style="max-width:820px"><div><h1 class="h20">Plan and billing</h1><p class="sub15">You are on ${pl.name}${pl.trial && pl.ends ? `, free trial until ${pl.ends.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}` : ''}.</p></div>${banner('', 'Clock', 'Card and bank payments are arriving soon', 'Until then, message us to change plan and we will set it up for you.', btn('secondary', 'Compare plans', '/pricing/'))}</div>`;
  return `<div class="ct1" style="max-width:640px"><h1 class="h20">Settings</h1>
    <form class="k-card" style="padding:24px;display:flex;flex-direction:column;gap:16px" data-profile>
      <label class="k-field"><span>Full name</span><span class="k-box"><input name="full_name" value="${esc(p.full_name || '')}" maxlength="80" required></span></label>
      <label class="k-field"><span>Phone number</span><span class="k-box"><input name="phone" type="tel" value="${esc(p.phone || '')}" maxlength="20"></span></label>
      <label class="k-field"><span>Email</span><span class="k-box"><input value="${esc(D.user?.email || '')}" disabled></span></label>
      <div><button class="k-btn primary md" type="submit">Save changes</button></div>
    </form>
    <div class="k-card" style="padding:20px 24px;display:flex;flex-direction:column;gap:12px" data-apps><span><b style="font-weight:500">Connected apps</b><br><small style="color:var(--text-secondary)">Apps like Claude that you've let work on your Encirco account.</small></span><small style="color:var(--text-secondary)">Loading…</small></div>
    <div class="k-card" style="padding:20px 24px;display:flex;align-items:center;justify-content:space-between;gap:12px"><span><b style="font-weight:500">Plan</b><br><small style="color:var(--text-secondary)">${pl.name}</small></span>${btn('secondary', 'Plan and billing', `${BASE}settings/billing/`)}</div>
    <div>${btn('ghost', 'Log out', '', 'data-signout')}</div></div>`;
}
async function loadApps() {
  const box = $('[data-apps]'); if (!box) return;
  const { data, error } = await sb.rpc('enc_oauth_my_apps');
  const list = box.lastElementChild;
  if (error) { list.textContent = 'Couldn’t load your connected apps. Refresh to try again.'; return; }
  const day = (d) => d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : 'not yet';
  list.outerHTML = data?.length ? `<div style="display:flex;flex-direction:column;gap:8px">${data.map((x) => `<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding-top:8px;border-top:1px solid var(--border-subtle)"><span>${esc(x.name || 'App')}<br><small style="color:var(--text-secondary)">Connected ${day(x.connected_at)} · last used ${day(x.last_used_at)}</small></span><button class="k-btn secondary sm" type="button" data-disconnect="${esc(x.client_id)}" data-name="${esc(x.name || 'this app')}">Disconnect</button></div>`).join('')}</div>` : '<small style="color:var(--text-secondary)">No apps connected.</small>';
}
const supportView = () => `<div class="ct1" style="max-width:820px"><div><h1 class="h20">Support</h1><p class="sub15">Talk to a filing agent by phone or chat.</p></div>
  <div class="pk1">${perk('Mail', 'Email us', 'hello@encir.co', btn('secondary', 'Email', 'mailto:hello@encir.co'))}${perk('Ask', 'Ask Compass', 'Quick answers about CAC, SCUML and tax', btn('secondary', 'Open', `${BASE}compass/`))}${perk('Book', 'Help centre', 'Guides for every filing', btn('secondary', 'Read', '/docs/'))}</div></div>`;

// ---------- Overlays: feedback modal, search palette, business switcher ----------
function feedback() {
  layer.innerHTML = `<div class="k-ov" data-ov><form class="k-modal" role="dialog" aria-modal="true" aria-labelledby="fb-h" data-fb><button class="k-close" type="button" aria-label="Close" data-x>${ic('Close', 20)}</button><h2 id="fb-h">Share feedback</h2>
    <div class="k-field"><span id="fb-s">How is Encirco working for you?</span><div class="sc1" role="group" aria-labelledby="fb-s">${[1, 2, 3, 4, 5].map((n) => `<button type="button" data-score="${n}" aria-pressed="false">${n}</button>`).join('')}</div></div>
    <label class="k-field"><span>What should we know?</span><textarea name="comment" maxlength="2000" placeholder="What worked, what did not, what you wish we did"></textarea></label>
    <p class="k-err" role="alert" data-err></p><div style="display:flex;justify-content:flex-end;gap:10px">${btn('ghost', 'Cancel', '', 'data-x')}<button class="k-btn brand md" type="submit">Send feedback</button></div></form></div>`;
  const f = $('[data-fb]', layer); let score = null;
  $$('[data-score]', f).forEach((b) => b.addEventListener('click', () => { score = +b.dataset.score; $$('[data-score]', f).forEach((x) => x.setAttribute('aria-pressed', String(x === b))); }));
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const comment = f.comment.value.trim();
    if (!score && !comment) return ($('[data-err]', f).textContent = 'Pick a score or write a note.');
    const { error } = await sb.from('enc_feedback').insert({ user_id: D.user.id, business_id: curBiz()?.id || null, score, comment: comment || null, topic: 'app' });
    if (error) return ($('[data-err]', f).textContent = friendly(error));
    close(); toast('Thanks, your feedback reached the team.');
  });
  f.comment.focus();
}
function palette() {
  layer.innerHTML = `<div class="pl1-ov" data-ov><div class="pl1" role="dialog" aria-modal="true" aria-label="Search"><div class="pl1-in">${ic('Search', 20)}<input data-q placeholder="Search businesses, filings and actions" aria-label="Search" autocomplete="off"><span class="k-tag grey">esc</span></div><hr><div class="pl1-res" role="listbox" data-res></div><hr><p class="pl1-ft">↑↓ to move · Enter to open · Esc to close</p></div></div>`;
  const q = $('[data-q]', layer), res = $('[data-res]', layer);
  let sel = 0;
  const draw = () => {
    const s = q.value.trim().toLowerCase();
    const bz = D.biz.filter((b) => !s || b.name.toLowerCase().includes(s)).slice(0, 4);
    const fs = D.filings.filter((f) => !s || `${SERVICE[f.filing_slug]} ${f.title || ''} ${D.biz.find((b) => b.id === f.business_id)?.name || ''}`.toLowerCase().includes(s)).slice(0, 5);
    const row = (href, icon, t, sm, attrs = '') => `<a role="option" href="${href}" data-link ${attrs}>${ic(icon, 18)}<span class="c"><b>${t}</b>${sm ? `<small>${sm}</small>` : ''}</span><span class="en">Enter</span></a>`;
    res.innerHTML = (bz.length ? `<p class="gp">Businesses</p>${bz.map((b) => row(`${BASE}`, 'Building', esc(b.name), [b.rc_number && `RC ${esc(b.rc_number)}`, plan().name].filter(Boolean).join(' · '), `data-pickbiz="${b.id}"`)).join('')}` : '')
      + (fs.length ? `<p class="gp">Filings</p>${fs.map((f) => row(fHref(f), f.filing_slug === 'scuml' ? 'Shield' : 'File text', esc(SERVICE[f.filing_slug] || f.title || 'Filing'), `${esc(D.biz.find((b) => b.id === f.business_id)?.name || '')} · ${status(f)[1].toLowerCase()}`)).join('')}` : '')
      + `<p class="gp">Actions</p>${s ? row(`${BASE}compass/?q=${encodeURIComponent(q.value.trim())}`, 'Ask', `Ask Compass about “${esc(q.value.trim())}”`) : ''}${row(`${BASE}new/`, 'Plus', 'Start something new')}`;
    const opts = $$('[role="option"]', res); sel = Math.min(sel, opts.length - 1);
    opts.forEach((o, i) => o.setAttribute('aria-selected', String(i === sel)));
  };
  q.addEventListener('input', () => { sel = 0; draw(); });
  q.addEventListener('keydown', (e) => {
    const opts = $$('[role="option"]', res);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + opts.length) % opts.length; opts.forEach((o, i) => o.setAttribute('aria-selected', String(i === sel))); opts[sel]?.scrollIntoView({ block: 'nearest' }); }
    if (e.key === 'Enter') { e.preventDefault(); opts[sel]?.click(); }
  });
  draw(); q.focus();
}
function switcher(btnEl) {
  const open = $('.sw1', btnEl.parentElement);
  if (open) { open.remove(); $('.sw-bd')?.remove(); btnEl.setAttribute('aria-expanded', 'false'); return; }
  const p = plan(), cur = curBiz();
  btnEl.setAttribute('aria-expanded', 'true');
  const A = D.access || {};
  const KINDL = { bank: 'Bank', reseller: 'Reseller', developer: 'Developer' };
  const sw = [
    ...(A.partners || []).slice(0, 1).map((x) => `<a role="menuitem" href="/partners/"><span class="lg sw-ic blue">${ic('Link', 16)}</span><span class="c"><b>Partner portal</b><small>${esc(x.name)} · ${KINDL[x.kind] || 'Partner'}</small></span><span class="k-tag purple">Partner</span></a>`),
    ...(A.staff ? [`<a role="menuitem" href="${BASE}ops/"><span class="lg sw-ic green">${ic('Shield', 16)}</span><span class="c"><b>Admin console</b><small>God mode · everything on Encirco</small></span><span class="k-tag blue">Admin</span></a>`] : []),
  ];
  if (!sw.length) sw.push(`<a role="menuitem" href="${BASE}partner/" data-link><span class="lg sw-ic">${ic('Plus', 16)}</span><span class="c"><b>Become a partner</b><small>${A.application?.status === 'pending' ? 'Application in review' : 'For banks, accountants and developers'}</small></span>${ic('Chevron right', 16)}</a>`);
  btnEl.parentElement.insertAdjacentHTML('beforeend', `<div class="sw1" role="menu"><p class="h">Your businesses</p>${D.biz.map((b) => `<button type="button" role="menuitem" data-pickbiz="${b.id}" aria-current="${b.id === cur?.id}"><span class="lg">${esc(initials(b.name))}</span><span class="c"><b>${esc(b.name)}</b><small>${p.name}</small></span>${b.id === cur?.id ? ic('Check', 16) : ''}</button>`).join('') || '<p class="h">No businesses yet</p>'}<a role="menuitem" href="${BASE}new/" data-link><span class="lg">${ic('Plus', 16)}</span><span class="c"><b>Add a business</b></span></a><hr><p class="h">Switch to</p>${sw.join('')}<hr><div class="sw-ft"><span>Signed in as ${esc(D.user?.email || '')}</span><button type="button" data-signout>Sign out</button></div></div>`);
}
const close = () => {
  const ov = layer.querySelector('.k-ov, .pl1-ov');
  if (!ov || matchMedia('(prefers-reduced-motion: reduce)').matches) { layer.innerHTML = ''; return; }
  ov.classList.add('out'); setTimeout(() => { if (ov.isConnected) layer.innerHTML = ''; }, 170);
};

// ---------- Router ----------
let path = '';
// Changes on the same screen (picking an option, a tab, a saved field) blend from the old state to the new one
// with the browser's view transition, instead of swapping in a single frame. New screens use the settle-in instead.
function render() {
  const at = location.pathname + location.search;
  const sameScreen = render.at && render.at.split('?')[0] === location.pathname;
  render.at = at;
  if (sameScreen && document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches && document.visibilityState === 'visible') {
    try { document.startViewTransition(paint); return; } catch (_) { /* fall through */ }
  }
  paint();
}
function paint() {
  path = location.pathname.startsWith(BASE) ? location.pathname.slice(BASE.length) : '';
  const [a = '', b = '', c = ''] = path.split('/');
  let html, crumbs;
  let after = null;
  if (GATED[a] && D.user && !gateOpen(a)) { html = locked(a); crumbs = [[GATED[a][0]]]; }
  else if (ROUTES[a]) { const r = ROUTES[a](path.split('/').filter(Boolean).slice(1)); html = r.html; crumbs = r.crumbs; after = r.bind; }
  else if (!a) { html = home(); crumbs = [['Home']]; }
  else if (a === 'new') { html = startNew(); crumbs = [['New']]; }
  else if (a === 'notifications') { html = notifications(b); crumbs = [['Notifications']]; }
  else if (SECTIONS[a]) { const f = D.filings.find((x) => x.id === b); html = section(a, b === 'new' ? (c ? 'new/' + c : 'new') : b || ''); crumbs = [[SECTIONS[a][0], f || b ? `${BASE}${a}/` : ''], ...(f ? [[D.biz.find((x) => x.id === f.business_id)?.name || SERVICE[f.filing_slug]]] : b === 'new' ? [['New']] : [])]; }
  else if (a === 'business-email' && !ROUTES[a]) { html = soon('Business email', 'Business email setup'); crumbs = [['Business email']]; }
  else if (a === 'compass') { html = compassView(); crumbs = [['Compass']]; }
  else if (a === 'settings') { html = settingsView(b); if (!b) after = loadApps; crumbs = b === 'billing' ? [['Settings', `${BASE}settings/`], ['Plan and billing']] : [['Settings']]; }
  else if (a === 'support') { html = supportView(); crumbs = [['Support']]; }
  else { html = notFound(); crumbs = [['Page not found']]; }
  drawSide(path); drawHead(crumbs); drawTabs(path);
  view.innerHTML = html;
  // Every screen has one main heading for screen readers, even when the design shows none.
  if (!view.querySelector('h1')) view.insertAdjacentHTML('afterbegin', `<h1 class="sr-only">${esc(crumbs[crumbs.length - 1][0])}</h1>`);
  // A new screen settles in softly; re-draws of the same screen (data refreshes) stay still.
  if (render.last !== path) { render.last = path; view.classList.remove('v-in'); void view.offsetWidth; view.classList.add('v-in'); }
  document.title = `Encirco | ${crumbs[crumbs.length - 1][0]}`;
  app.classList.remove('open');
  after?.();
}
function nav(href) { history.pushState(null, '', href); render(); view.focus({ preventScroll: true }); window.scrollTo(0, 0); }
window.addEventListener('popstate', render);

function bindCompass() {
  const f = $('[data-ask]'), th = $('[data-thread]'), hist = [];
  const ask = async (q) => {
    th.insertAdjacentHTML('beforeend', `<div class="k-card" style="padding:16px 20px;align-self:flex-end;max-width:80%;background:var(--bg-muted);box-shadow:none">${esc(q)}</div><div class="k-card" style="padding:16px 20px" data-a><span style="color:var(--text-secondary)">Compass is thinking…</span></div>`);
    const a = $$('[data-a]', th).pop();
    try { const r = await compass({ q, history: hist, business_id: curBiz()?.id }); a.innerHTML = aiHtml(r); hist.push({ role: 'user', content: q }, { role: 'assistant', content: r }); } catch (e) { a.textContent = e.message || 'Compass could not answer just now. Try again in a minute.'; }
  };
  f.addEventListener('submit', (e) => { e.preventDefault(); const q = f.q.value.trim(); if (!q) return; f.q.value = ''; ask(q); });
  const pre = new URLSearchParams(location.search).get('q');
  if (pre) ask(pre);
}

document.addEventListener('click', async (e) => {
  const t = e.target;
  const link = t.closest('a[data-link]');
  const pick = t.closest('[data-pickbiz]');
  if (pick) { e.preventDefault(); store.set('enc-biz', pick.dataset.pickbiz); close(); $('.sw1', side)?.remove(); $('.sw1', head)?.remove(); $('.sw-bd')?.remove(); nav(BASE); return; }
  if (link && !e.metaKey && !e.ctrlKey && link.origin === location.origin && link.pathname.startsWith(BASE)) { e.preventDefault(); close(); nav(link.pathname + link.search); return; }
  if (t.closest('[data-switch]')) return switcher(t.closest('[data-switch]'));
  if (!t.closest('.sw1')) { $('.sw1', side)?.remove(); if (!t.closest('[data-mswitch]')) { $('.sw1', head)?.remove(); $('.sw-bd')?.remove(); } }
  if (t.closest('[data-search]')) return palette();
  if (t.closest('[data-feedback]')) return feedback();
  if (t.closest('[data-x]') || (t.matches('[data-ov]'))) return close();
  if (t.closest('[data-mswitch]')) { const b = t.closest('[data-mswitch]'); if (!$('.sw1', head)) document.body.insertAdjacentHTML('beforeend', '<div class="sw-bd" data-swclose></div>'); switcher(b); return; }
  if (t.closest('[data-swclose]')) { $('.sw1', head)?.remove(); $('.sw-bd')?.remove(); return; }
  if (t.closest('[data-menutab]') && app.classList.contains('open')) return app.classList.remove('open');
  if (t.closest('[data-openside]')) return app.classList.add('open');
  if (t.closest('[data-closeside]')) return app.classList.remove('open');
  const me = t.closest('[data-me]');
  if (me) { const m = $('[data-memenu]'); m.hidden = !m.hidden; me.setAttribute('aria-expanded', String(!m.hidden)); return; }
  if (!t.closest('[data-memenu]')) { const m = $('[data-memenu]'); if (m) m.hidden = true; }
  if (t.closest('[data-signout]')) { await sb.auth.signOut().catch(() => {}); location.replace('/login/'); return; }
  const nn = t.closest('[data-notnow]'); if (nn) { store.set('enc-notnow-' + nn.dataset.notnow, '1'); render(); return; }
  const dc = t.closest('[data-disconnect]');
  if (dc) {
    dc.disabled = true;
    const { error } = await sb.rpc('enc_oauth_disconnect', { p_client: dc.dataset.disconnect });
    if (error) { dc.disabled = false; toast('Couldn’t disconnect. Try again.'); return; }
    toast(`Disconnected ${dc.dataset.name}`); loadApps(); return;
  }
  if (t.closest('[data-readall]')) {
    const onboarding = { ...(D.profile.onboarding || {}), notif_read_at: new Date().toISOString() };
    const { error } = await sb.from('enc_profiles').update({ onboarding }).eq('id', D.user.id);
    if (error) return toast(friendly(error));
    D.profile.onboarding = onboarding; render();
  }
});
document.addEventListener('submit', async (e) => {
  if (!e.target.matches('[data-profile]')) return;
  e.preventDefault();
  const f = e.target, row = { full_name: f.full_name.value.trim(), phone: f.phone.value.trim() || null };
  const { error } = await sb.from('enc_profiles').update(row).eq('id', D.user.id);
  if (error) return toast(friendly(error));
  Object.assign(D.profile, row); toast('Saved.'); render();
});
document.addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); palette(); }
  if (e.key === 'Escape') { close(); $('.sw1', side)?.remove(); app.classList.remove('open'); }
});

// ---------- Boot ----------
async function reload() {
  // Your own filings, plus the ones you filed for a customer as a marketer (those carry a partner too).
  // Filings a partner made through the API stay out of the app.
  const [{ data }, pm] = await Promise.all([
    own(sb.from('enc_filings').select('id, owner_id, business_id, filing_slug, status, title, step, data, amount_ngn, payment_status, payment_method, paid_at, submitted_at, registry_ref, rc_number, query_text, assignee, created_at, updated_at, livemode').or('partner_id.is.null,data->customer.not.is.null').order('updated_at', { ascending: false })),
    sb.from('enc_payment_config').select('mode').maybeSingle().then((r) => r, () => ({})),
  ]);
  D.filings = (data || []).filter((x) => VIEW_AS || !x.owner_id || x.owner_id === D.user.id || D.dirF?.has(x.id));
  D.payMode = pm?.data?.mode || 'live';
  if (D.filings.length) { const { data: ev } = await sb.from('enc_filing_events').select('id, filing_id, kind, title, detail, actor, created_at').in('filing_id', D.filings.map((f) => f.id)).order('created_at', { ascending: false }).limit(40); D.events = ev || []; }
}
// ---------- Paystack: pay a filing by card, bank transfer or USSD ----------
// The amount comes from the database; the filing is marked paid only after Paystack confirms the charge.
async function pay(id, returnTo) {
  const back = returnTo || location.origin + location.pathname;
  // Embedded: Paystack returns to the portal, which reopens this screen inside it.
  const ret = EMBED ? `${location.origin}/partners/new/?open=${encodeURIComponent(back.replace(location.origin, ''))}` : back;
  const { data, error } = await sb.functions.invoke('paystack', { body: { action: 'init', filing_id: id, return_to: ret } });
  if (error || data?.error) {
    let m = data?.error; try { m = m || (await error.context?.json?.())?.error; } catch (_) { /* keep */ }
    throw new Error(m || 'Payment could not start. Try again in a minute.');
  }
  if (data.paid) { await reload(); render(); return 'paid'; }
  if (EMBED) { window.top.location.href = data.url; return 'redirect'; }
  // Paystack's own checkout opens over the page. Bank transfer and USSD on phones often never send people back to
  // encir.co after paying, so we listen for Paystack's "paid" signal here and move on ourselves.
  if (data.access_code) {
    try {
      await loadPaystack();
      const next = `${ret}${ret.includes('?') ? '&' : '?'}reference=${encodeURIComponent(data.reference)}`;
      return await new Promise((res) => {
        new window.PaystackPop().resumeTransaction(data.access_code, {
          onSuccess: () => { location.href = next; res('redirect'); },
          onCancel: () => { watchPayment(id, data.reference); res('cancelled'); },
          onError: () => { location.href = data.url; res('redirect'); },
        });
      });
    } catch { /* fall back to the Paystack page */ }
  }
  location.href = data.url; return 'redirect';
}
// Came back to Encirco by hand after paying (bank transfer, USSD)? Ask Paystack about recent unpaid checkouts.
async function checkOpenPayments() {
  const open = D.filings.filter((f) => f.payment_status === 'awaiting' && f.data?.paystack?.reference && Date.now() - new Date(f.data.paystack.started_at || 0) < 864e5).slice(0, 3);
  let got = false;
  for (const f of open) { const { data } = await sb.functions.invoke('paystack', { body: { action: 'verify', reference: f.data.paystack.reference } }); if (data?.status === 'paid') got = true; }
  if (got) { toast('Payment received. Queen is on it.'); await reload(); render(); }
}
addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && D.user && !VIEW_AS) checkOpenPayments(); });
let psLoad;
const loadPaystack = () => psLoad || (psLoad = new Promise((ok, no) => { if (window.PaystackPop) return ok(); const s = document.createElement('script'); s.src = 'https://js.paystack.co/v2/inline.js'; s.onload = () => (window.PaystackPop ? ok() : no(new Error('no Paystack'))); s.onerror = () => { psLoad = null; no(new Error('Paystack did not load')); }; document.head.append(s); setTimeout(() => no(new Error('timeout')), 12000); }));
// Closed the checkout (or paid by transfer and came back by hand)? Check with Paystack when the page is seen again.
function watchPayment(id, reference) {
  const check = async () => {
    if (document.visibilityState !== 'visible') return;
    const { data } = await sb.functions.invoke('paystack', { body: { action: 'verify', reference } });
    if (data?.status === 'paid') { removeEventListener('visibilitychange', check); toast('Payment received. Queen is on it.'); await reload(); render(); }
  };
  addEventListener('visibilitychange', check);
  setTimeout(check, 4000);
}
const payBox = (f) => (f && f.payment_status === 'awaiting' && Number(f.amount_ngn) > 0
  ? `<div class="bnr info">${ic('Credit card', 20)}<span class="c"><b>Pay ${naira(f.amount_ngn)} to start</b><small>${D.payMode === 'test' ? 'Test mode: use a Paystack test card. No real money is taken.' : 'Card, bank transfer or USSD, secured by Paystack. Queen starts as soon as it is paid.'}</small></span><button class="k-btn brand md" type="button" data-pay="${f.id}">Pay ${naira(f.amount_ngn)}</button></div>` : '');
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-pay]'); if (!b) return;
  e.preventDefault(); if (b.disabled) return;
  const t = b.textContent; b.disabled = true; b.textContent = 'Opening Paystack…';
  pay(b.dataset.pay).then((r) => { if (r === 'cancelled') { b.disabled = false; b.textContent = t; toast('Payment not finished. You can pay any time from this page.'); } }).catch((x) => { toast(x.message); b.disabled = false; b.textContent = t; });
});
async function confirmPayment() {
  const q = new URLSearchParams(location.search), ref = q.get('reference') || q.get('trxref');
  if (!ref) return;
  history.replaceState(null, '', location.pathname);
  const { data } = await sb.functions.invoke('paystack', { body: { action: 'verify', reference: ref } });
  if (data?.status === 'paid') { toast('Payment received. Queen is on it.'); await reload(); render(); }
  else if (data?.status === 'mismatch') toast('We got your payment and Queen is checking the amount.');
  else toast('We haven’t seen your payment yet. If you paid, it will show here in a few minutes.');
}
const CTX = { bizVerified: verified, D, BASE, ROUTES, sb, ic, esc, naira, friendly, initials, first, curBiz, plan, toast, pill, status, SERVICE, store, compass, aiHtml, pay, payBox,
  nav: (h) => nav(h), render: () => render(), reload, agentLine: () => 'Queen replies in about 10 minutes' };
installFlows(CTX); installSvc(CTX); installAcct(CTX); installMail(CTX); installVault(CTX); installInv(CTX); installBook(CTX); installKyb(CTX);

(async function boot() {
  if (!configured) { view.innerHTML = '<div class="ct1"><p>Accounts aren’t switched on yet.</p></div>'; return; }
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return location.replace(`/login/?next=${encodeURIComponent(location.pathname)}`);
  D.user = session.user;
  // Encirco staff viewing a customer's app, read-only (opened from the admin console).
  const VA = VIEW_AS?.kind === 'customer' ? VIEW_AS.id : null;
  if (VA) {
    const { data: isStaff } = await sb.rpc('enc_is_staff');
    if (isStaff !== true) { exitViewAs(); return location.replace(BASE); }
    D.viewer = session.user; D.user = { id: VA, email: '' };
    const { data: who } = await sb.rpc('enc_admin_customers');
    const u = (who || []).find((x) => x.user_id === VA);
    D.user.email = u?.email || '';
  }
  // Someone invited to add their director details: show only that, whether or not they've set up Encirco themselves.
  const invM = location.pathname.match(/^\/dashboard\/director\/([0-9a-f-]{36})\/?$/);
  if (invM) return invitePage(CTX, invM[1]);
  const [pr, bz, fs, pc, inv, acc, pinv, dB, dF] = await Promise.all([
    sb.from('enc_profiles').select('*').eq('id', D.user.id).maybeSingle(),
    own(sb.from('enc_businesses').select('id, owner_id, name, kind, rc_number, status, industry, state, registered, tin, address, logo_path, kyb_status, kyb, kyb_note, kyb_submitted_at, kyb_reviewed_at').is('partner_id', null).order('created_at')),
    own(sb.from('enc_filings').select('id, owner_id, business_id, filing_slug, status, title, step, data, amount_ngn, payment_status, payment_method, paid_at, submitted_at, registry_ref, rc_number, query_text, assignee, created_at, updated_at, livemode').or('partner_id.is.null,data->customer.not.is.null').order('updated_at', { ascending: false })),
    sb.from('enc_filing_prices').select('slug, total_ngn, typical_time, gov_fee_ngn, encirco_fee_ngn, vat_ngn').eq('published', true),
    sb.from('enc_invites').select('id, email, role, business_ids, note, created_at').eq('owner_id', D.user.id),
    VA ? { data: {} } : sb.rpc('enc_my_access'),
    VA ? { data: [] } : sb.rpc('enc_my_person_invites'),
    VA ? { data: [] } : sb.rpc('enc_director_business_ids'),
    VA ? { data: [] } : sb.rpc('enc_director_filing_ids'),
  ]);
  // Staff accounts can read every business and filing; their own app shows only what is theirs (owned, or a director on).
  if (!VA) {
    const myB = new Set(dB?.data || []), myF = new Set(dF?.data || []); D.dirF = myF;
    if (bz.data) bz.data = bz.data.filter((x) => x.owner_id === D.user.id || myB.has(x.id));
    if (fs.data) fs.data = fs.data.filter((x) => !x.owner_id || x.owner_id === D.user.id || myF.has(x.id));
  }
  D.profile = pr.data || {};
  // Staff see a shortcut to review their own business verifications in the console.
  if (!VA) sb.rpc('enc_is_staff').then((r) => { D.staff = r.data === true; if (D.staff && document.querySelector('.lk1')) render(); }, () => {});
  D.personInvites = (Array.isArray(pinv?.data) ? pinv.data : []).filter((x) => x.status === 'invited');
  // Directors invited to someone else's company can see it even before setting up their own Encirco.
  const dirBiz = (bz.data || []).filter((x) => x.owner_id && x.owner_id !== D.user.id);
  if (!VA && !pr.error && !D.profile.onboarded_at && !dirBiz.length) { if (D.personInvites.length) return location.replace(`/dashboard/director/${D.personInvites[0].id}/`); return location.replace('/signup/'); }
  sb.from('enc_payment_config').select('mode').maybeSingle().then(({ data: m }) => { D.payMode = m?.mode || 'live'; }, () => {});
  D.biz = bz.data || []; D.filings = fs.data || []; D.invites = inv.data || []; D.access = acc.data || {};
  (pc.data || []).forEach((p) => { D.prices[p.slug] = p; });
  if (D.filings.length) {
    const { data: ev } = await sb.from('enc_filing_events').select('id, filing_id, kind, title, detail, actor, created_at').in('filing_id', D.filings.map((f) => f.id)).order('created_at', { ascending: false }).limit(40);
    D.events = ev || [];
  }
  reveal();
  if (VA) { if (!EMBED) { viewAsBar(D.profile.full_name || D.user.email, D.user.email); logViewAs(`Viewed the app as ${D.profile.full_name || D.user.email || VA}`, VA); } return; }
  confirmPayment();
  checkOpenPayments();
  if (!EMBED) installChat(CTX);
  claimReferral();
}());
// Came through a marketer's link (encir.co/r/<code>)? Tie this account to them once, then forget the link.
async function claimReferral() {
  let r = null;
  try { r = JSON.parse(localStorage.getItem('enc-ref') || 'null'); } catch { return; }
  if (!r?.code) return;
  try { localStorage.removeItem('enc-ref'); } catch { /* storage off */ }
  if (D.profile.referred_by || Date.now() - (r.at || 0) > 60 * 864e5) return;
  const { data } = await sb.rpc('enc_claim_referral', { p_code: r.code });
  if (data) D.profile.referred_by = true;
}
// First paint after loading: the logo fades away while the whole app eases in, instead of a hard cut.
function reveal() {
  // In the Partner portal the portal shows the only loader; tell it we're ready.
  if (EMBED) { try { window.parent.postMessage({ type: 'enc-app-ready' }, location.origin); } catch { /* ignore */ } }
  const sk = view.querySelector('.mo-sk');
  if (sk) document.body.appendChild(sk);
  app.classList.add('ap1-in');
  render();
  if (sk) requestAnimationFrame(() => { sk.classList.add('out'); setTimeout(() => sk.remove(), 450); });
  setTimeout(() => { view.classList.remove('v-in'); app.classList.remove('ap1-in'); }, 900);
}
