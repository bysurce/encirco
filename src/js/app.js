import './ext.js';
// Encirco app (Figma "Mobile app" M08–M18; the same screens sit in a centred column with a sidebar on desktop).
// Real data where a backend exists (profile, businesses, filings, plan/trial); honest empty states elsewhere.
import { sb, configured, friendly, esc, compass, aiHtml, leave, themeMini, themeSeg } from './sb.js';
import { helpers } from './content.js';
import { mountFlows, onRender, FLOW_ROUTES, FLOWS, top, fHref, deskHome, deskModes } from './flows.js';

const { naira } = helpers;
const $ = (s, el = document) => el.querySelector(s);
const view = $('[data-view]');
const BASE = '/dashboard/';

// ---------- Icons (24px, stroke = currentColor) ----------
const P = {
  home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20h5v-6h4v6h5V9.5"/>',
  filings: '<rect x="5" y="3.5" width="14" height="18" rx="2"/><path d="M9 3.5h6v3H9zM9 11h6M9 15h4"/>',
  spark: '<path d="M12 3c.6 4.2 2.6 6.3 6.8 6.9-4.2.6-6.2 2.7-6.8 6.9-.6-4.2-2.6-6.3-6.8-6.9C9.4 9.3 11.4 7.2 12 3Z"/><path d="M18.5 15.5c.2 1.4.9 2.1 2.3 2.3-1.4.2-2.1.9-2.3 2.3-.2-1.4-.9-2.1-2.3-2.3 1.4-.2 2.1-.9 2.3-2.3Z"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2.5h8a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"/>',
  bell: '<path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15Z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
  back: '<path d="m15 5-7 7 7 7"/>',
  chevron: '<path d="m9 6 6 6-6 6"/>',
  down: '<path d="m7 10 5 5 5-5"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  dots: '<circle cx="5.5" cy="12" r="1.2" fill="currentColor"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/><circle cx="18.5" cy="12" r="1.2" fill="currentColor"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 9.5h17M8 3v4M16 3v4"/>',
  shield: '<path d="M12 3 4.5 6v5.5c0 4.5 3.2 8 7.5 9.5 4.3-1.5 7.5-5 7.5-9.5V6Z"/><path d="m9 12 2.2 2.2L15.5 10"/>',
  building: '<rect x="5" y="3" width="14" height="18" rx="1.5"/><path d="M9 7h1.5M13.5 7H15M9 11h1.5M13.5 11H15M9 15h1.5M13.5 15H15M10.5 21v-3h3v3"/>',
  file: '<path d="M6 3h8l4 4v14H6Z"/><path d="M14 3v4h4"/>',
  users: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c.7-3.2 3-5 6-5s5.3 1.8 6 5"/><path d="M16 5a3.2 3.2 0 0 1 0 6.2M17.5 15c1.8.6 3 2.2 3.5 5"/>',
  card: '<rect x="2.5" y="5.5" width="19" height="13" rx="2"/><path d="M2.5 10h19M6 15h4"/>',
  invoice: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2Z"/><path d="M12 7.5v8M14.2 9.2c-.4-.8-1.2-1.2-2.2-1.2-1.3 0-2.2.7-2.2 1.7s.9 1.4 2.2 1.7 2.2.8 2.2 1.8-1 1.7-2.2 1.7c-1.1 0-1.9-.5-2.3-1.3"/>',
  wallet: '<path d="M4 7.5a2 2 0 0 1 2-2h11v4"/><rect x="4" y="9.5" width="16.5" height="10" rx="2"/><path d="M16.5 14.5h.01"/>',
  rocket: '<path d="M14 4c3-1 6-1 6-1s0 3-1 6c-1 3-5 7-8 8.5L7.5 14C9 11 11 7 14 4Z"/><circle cx="15" cy="9" r="1.5"/><path d="M7.5 14 5 13c-1 .3-2 1.3-2 3l3 .5M10 16.5l1 2.5c1.7 0 2.7-1 3-2"/>',
  message: '<path d="M5 5h14a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 19 17H9l-4.5 3.5V6.5A1.5 1.5 0 0 1 5 5Z"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V8a4 4 0 1 1 8 0v2.5"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 0 0-.1-1.2l2-1.5-2-3.4-2.3.9a7 7 0 0 0-2.1-1.2L14 3h-4l-.5 2.6a7 7 0 0 0-2.1 1.2L5.1 6l-2 3.4 2 1.5A7 7 0 0 0 5 12c0 .4 0 .8.1 1.2l-2 1.5 2 3.4 2.3-.9a7 7 0 0 0 2.1 1.2L10 21h4l.5-2.6a7 7 0 0 0 2.1-1.2l2.3.9 2-3.4-2-1.5c.1-.4.1-.8.1-1.2Z"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6M12 17h.01"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  checkc: '<circle cx="12" cy="12" r="9"/><path d="m8 12.3 2.8 2.8L16 9.8"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5V12l3 2"/>',
  minus: '<circle cx="12" cy="12" r="9"/><path d="M8.5 12h7"/>',
  dash: '<path d="M7 12h10"/>',
  download: '<path d="M12 4v11M7.5 11 12 15.5 16.5 11M4.5 19.5h15"/>',
  upload: '<path d="M12 15.5V4M7.5 8.5 12 4l4.5 4.5M4.5 19.5h15"/>',
  arrowup: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  arrowdown: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  arrowne: '<path d="M7 17 17 7M9 7h8v8"/>',
  copy: '<rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 8.5V6.5a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  arrowr: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  arrowupc: '<circle cx="12" cy="12" r="9"/><path d="M12 16V8M8.5 11.5 12 8l3.5 3.5"/>',
  mic: '<rect x="9" y="3.5" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>',
  send: '<path d="M12 19V5M6.5 10.5 12 5l5.5 5.5"/>',
  history: '<path d="M3.5 12a8.5 8.5 0 1 0 2.5-6"/><path d="M3.5 4.5V8H7M12 8v4.5l3 1.8"/>',
  bot: '<rect x="5" y="8" width="14" height="11" rx="3"/><path d="M12 4.5V8M9.5 13h.01M14.5 13h.01M9.5 16h5"/>',
  logout: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 16l4-4-4-4M14 12H4"/>',
  alert: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5M12 16h.01"/>',
};
const ic = (n, s = 20) => `<svg class="aic" viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || P.file}</svg>`;

// ---------- Small helpers ----------
const date = (d) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
function ago(d) {
  const days = Math.floor((Date.now() - new Date(d)) / 864e5);
  return days <= 0 ? 'Today' : days === 1 ? 'Yesterday' : days < 7 ? `${days}d ago` : date(d);
}
const greeting = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };
const initials = (s) => (s || '').split(/\s+/).filter(Boolean).map((w) => w[0]).join('').slice(0, 2).toUpperCase() || 'E';
const STATUS = {
  submitted: ['With Encirco', 'blue', 1], in_review: ['Filed', 'blue', 3], query: ['Needs you', 'need', 2],
  approved: ['Approved', 'green', 4], rejected: ['Rejected', 'red', 4],
};
const pill = (s) => { const [t, c] = STATUS[s] || (s === 'draft' ? ['Draft', 'grey'] : [s, 'grey']); return `<span class="ap-pill ${c}">${esc(t)}</span>`; };
const FILING_ICON = { company: 'building', 'business-name': 'file', 'annual-returns': 'calendar', scuml: 'shield', trademark: 'spark', 'change-of-directors': 'users' };
const fIcon = (slug) => FILING_ICON[slug] || (/bank/.test(slug) ? 'card' : 'file');
const ref = (f) => `ENC-${f.id.slice(0, 8).toUpperCase()}`;
function toast(text) {
  const t = $('[data-toast]');
  t.classList.remove('mo-leaving');
  // Re-trigger the entrance when a second toast replaces the first.
  if (!t.hidden) { t.hidden = true; void t.offsetWidth; }
  t.textContent = text; t.hidden = false;
  clearTimeout(toast.t); toast.t = setTimeout(() => leave(t, () => { t.hidden = true; }), 3200);
}

// ---------- Data ----------
const D = { user: null, profile: null, businesses: [], filings: [], prices: [], biz: null };
const firstName = () => (D.profile.full_name || '').split(/\s+/)[0] || 'there';
function plan() {
  const p = D.profile;
  const onTrial = p.trial_ends_at && new Date(p.trial_ends_at) > new Date();
  if (p.plan === 'starter' || (p.trial_ends_at && !onTrial)) return { slug: 'starter', name: 'Starter', trial: false };
  const days = onTrial ? Math.max(1, Math.ceil((new Date(p.trial_ends_at) - Date.now()) / 864e5)) : 0;
  return { slug: p.plan, name: { firms: 'Firms', enterprise: 'Enterprise' }[p.plan] || 'Growth', trial: Boolean(onTrial), days };
}
async function load() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return location.replace('/login/?next=' + encodeURIComponent(location.pathname));
  D.user = session.user;
  const [pr, bz, fl, pc] = await Promise.all([
    sb.from('enc_profiles').select('full_name, phone, role, plan, trial_ends_at, trial_used, workspace_name, workspace_slug, logo_url, onboarding, onboarded_at').eq('id', D.user.id).maybeSingle(),
    sb.from('enc_businesses').select('id, name, kind, status, rc_number, industry, state, created_at').order('created_at'),
    sb.from('enc_filings').select('id, business_id, filing_slug, status, notes, title, mode, step, payment_status, created_at, updated_at, filing_prices:enc_filing_prices(service,total_ngn,gov_fee_ngn,encirco_fee_ngn,vat_ngn,typical_time), businesses:enc_businesses(name)').order('updated_at', { ascending: false }),
    sb.from('enc_filing_prices').select('slug, service, total_ngn, gov_fee_ngn, encirco_fee_ngn, vat_ngn, typical_time, lines').order('sort'),
  ]);
  const err = [pr, bz, fl, pc].find((r) => r.error)?.error;
  if (err) throw err;
  const drafts = fl.data.filter((f) => f.status === 'draft').map((f) => f.id);
  if (drafts.length) {
    const { data: ncs } = await sb.from('enc_name_checks').select('filing_id, status, created_at').in('filing_id', drafts).order('created_at', { ascending: false });
    for (const f of fl.data) f.name_check = (ncs || []).find((n) => n.filing_id === f.id) || null;
  }
  if (!pr.data?.onboarded_at) return location.replace('/signup/');
  D.profile = pr.data; D.businesses = bz.data; D.filings = fl.data; D.prices = pc.data;
  let saved = null; try { saved = localStorage.getItem('enc-biz'); } catch {}
  D.biz = D.businesses.find((b) => b.id === saved) || null;
  return true;
}
const scoped = () => (D.biz ? D.filings.filter((f) => f.business_id === D.biz.id) : D.filings);
const svc = (f) => f.filing_prices?.service || f.filing_slug;

// ---------- Shell: tabs, header, router ----------
const TABS = [['home', 'Home', BASE], ['filings', 'Filings', BASE + 'filings/'], ['ask', 'Ask', BASE + 'ask/'], ['vault', 'Vault', BASE + 'vault/'], ['more', 'More', BASE + 'more/']];
const TAB_ICON = { home: 'home', filings: 'filings', ask: 'spark', vault: 'folder', more: 'menu' };
function drawTabs(active) {
  $('[data-tabs]').innerHTML = TABS.map(([k, label, href]) => `<a href="${href}" data-link class="ap-tab${k === 'ask' ? ' ask' : ''}"${k === active ? ' aria-current="page"' : ''}><span class="ap-tab-i">${ic(TAB_ICON[k], k === 'ask' ? 22 : 22)}</span><span>${label}</span></a>`).join('');
}
function wsHead(right) {
  const p = D.profile;
  const mark = p.logo_url ? `<img src="${esc(p.logo_url)}" alt="">` : esc(initials(D.biz?.name || p.workspace_name));
  return `<header class="ap-head"><button class="ap-ws" type="button" data-act="switch" aria-haspopup="dialog"><span class="ap-mark">${mark}</span><span class="ap-ws-n">${esc(D.biz?.name || p.workspace_name || 'Your workspace')}</span>${ic('down', 16)}</button><span class="ap-sp"></span>${right}</header>`;
}
const pageHead = (title, right = '') => `<header class="ap-head ap-head-page"><h1>${esc(title)}</h1><span class="ap-sp"></span>${right}</header>`;
const backHead = (title, right = '', to = BASE) => `<header class="ap-head ap-head-back"><a class="ap-icbtn" href="${to}" data-link aria-label="Back">${ic('back', 22)}</a>${title ? `<h1 class="ap-h1-sm">${esc(title)}</h1>` : ''}<span class="ap-sp"></span>${right}</header>`;
const modeSwitch = (ai) => `<div class="ap-mode" role="tablist" aria-label="View"><a role="tab" href="${BASE}" data-link aria-selected="${!ai}">${ic('home', 16)}Dashboard</a><a role="tab" href="${BASE}ask/" data-link aria-selected="${ai}">${ic('spark', 16)}AI mode</a></div>`;
const row = ({ href, icon, title, sub, right, act }) => `<${href ? `a href="${href}" data-link` : act ? `button type="button" data-act="${act}"` : 'div'} class="ap-row"><span class="ap-ri">${ic(icon)}</span><span class="ap-rt"><b>${esc(title)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span>${right || ''}</${href ? 'a' : act ? 'button' : 'div'}>`;
const empty = (icon, title, text, cta = '') => `<div class="ap-empty"><span class="ap-ri">${ic(icon)}</span><b>${esc(title)}</b><p>${esc(text)}</p>${cta}</div>`;

const ROUTES = [
  ...FLOW_ROUTES,
  [/^\/dashboard\/?$/, home, 'home'],
  [/^\/dashboard\/ask\/?$/, ask, 'ask'],
  [/^\/dashboard\/filings\/?$/, filings, 'filings'],
  [/^\/dashboard\/filings\/([0-9a-f-]{36})\/?$/, filingDetail, 'filings'],
  [/^\/dashboard\/thread\/([0-9a-f-]{36})\/?$/, thread, 'filings'],
  [/^\/dashboard\/vault\/?$/, vault, 'vault'],
  [/^\/dashboard\/more\/?$/, more, 'more'],
  [/^\/dashboard\/invoices\/?$/, invoices, 'more'],
  [/^\/dashboard\/wallet\/?$/, wallet, 'more'],
  [/^\/dashboard\/banks\/?$/, banks, 'more'],
];
function render({ focus = false } = {}) {
  const path = location.pathname;
  $('[data-apintro]')?.remove();
  const [, fn, tab] = ROUTES.find(([re]) => re.test(path)) || ROUTES[0];
  const m = path.match((ROUTES.find(([re]) => re.test(path)) || ROUTES[0])[0]);
  drawTabs(tab);
  onRender(tab);
  document.body.dataset.view = fn.name;
  let html = fn(m?.[1], m?.[2]);
  if (!html.includes('class="dk-top"')) html = top(DESK_CRUMB[fn.name]?.(m?.[1]) || [[TAB_LABEL[tab] || 'Dashboard']]) + html;
  view.innerHTML = html;
  // The new page settles in only when the address changed, so re-renders after a save don't flicker.
  if (render.last !== path) { view.classList.remove('mo-enter'); void view.offsetWidth; view.classList.add('mo-enter'); clearTimeout(render.t); render.t = setTimeout(() => view.classList.remove('mo-enter'), 900); }
  render.last = path;
  after[fn.name]?.(m?.[1]);
  if (focus) { view.focus({ preventScroll: true }); window.scrollTo(0, 0); }
}
const after = {};
// Pages that load their data after the first paint swap a skeleton for content; when they do, the page plays its entrance then.
new MutationObserver(() => {
  const has = !!view.querySelector('.mo-sk');
  if (render.sk && !has && !matchMedia('(prefers-reduced-motion: reduce)').matches) { view.classList.remove('mo-enter'); void view.offsetWidth; view.classList.add('mo-enter'); clearTimeout(render.t); render.t = setTimeout(() => view.classList.remove('mo-enter'), 900); }
  render.sk = has;
}).observe(view, { childList: true });
const TAB_LABEL = { home: 'Dashboard', filings: 'Filings', ask: 'Ask', vault: 'Vault', more: 'Settings' };
const DESK_CRUMB = {
  filingDetail: (id) => [['Filings', BASE + 'filings/'], [svc(D.filings.find((x) => x.id === id) || {}) || 'Filing']],
  thread: (id) => [['Filings', BASE + 'filings/'], [svc(D.filings.find((x) => x.id === id) || {}) || 'Thread']],
  invoices: () => [['Invoices']], wallet: () => [['Wallet']], banks: () => [['Bank accounts']], more: () => [['Settings']],
};
function go(href) { history.pushState(null, '', href); render({ focus: true }); }
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[data-link]');
  if (a && !e.metaKey && !e.ctrlKey && !e.shiftKey && a.origin === location.origin) { e.preventDefault(); closeSheet(); go(a.pathname); }
});
addEventListener('popstate', () => render({ focus: true }));

// ---------- Home (M08) ----------
function home() {
  const fs = scoped();
  const need = fs.filter((f) => f.status === 'query');
  const n = D.businesses.length;
  const line = `${n} business${n === 1 ? '' : 'es'} · ${need.length ? `${need.length === 1 ? 'one thing needs' : `${need.length} things need`} you` : fs.length ? 'everything on track' : 'nothing filed yet'}`;
  let dismissed = []; try { dismissed = JSON.parse(sessionStorage.getItem('enc-later') || '[]'); } catch {}
  const alert = need.find((f) => !dismissed.includes(f.id));
  const p = plan();
  const banner = p.slug === 'starter'
    ? `<div class="ap-banner"><span>${ic('rocket', 18)}</span><p>You’re on Starter (Free). Autopilot, Compass and multiple bank accounts come with Growth.</p><button type="button" data-act="locked">Upgrade</button></div>` : '';
  const desk = `${top([['Dashboard']], deskModes(false))}<div class="dk-only">${deskHome()}</div>`;
  return desk + `<div class="ph-only">${wsHead(`${themeMini({ down: true })}<a class="ap-icbtn" href="${BASE}more/" data-link aria-label="Notifications">${ic('bell', 22)}</a>`)}
  ${modeSwitch(false)}
  <section class="ap-hello"><h1>${greeting()}, ${esc(firstName())}</h1><p>${esc(line)}</p></section>
  ${banner}
  ${alert ? `<div class="ap-alert"><p>${ic('spark', 18)}<span>${esc(svc(alert))}${alert.businesses?.name ? ` for ${esc(alert.businesses.name)}` : ''} needs your attention. Your filing agent has a question.</span></p><div class="ap-alert-b"><a class="ap-btn ap-btn-acc" href="${BASE}thread/${alert.id}/" data-link>Review</a><button class="ap-btn" type="button" data-act="later" data-id="${alert.id}">Later</button></div></div>` : ''}
  <div class="ap-stats">
    <a class="ap-stat" href="${BASE}wallet/" data-link><small>${ic('wallet', 16)}Wallet</small><b>—</b><span>Not open yet</span></a>
    <a class="ap-stat" href="${BASE}filings/" data-link><small>${ic('calendar', 16)}Open filings</small><b>${fs.filter((f) => !['approved', 'rejected'].includes(f.status)).length}</b><span>${need.length ? `${need.length} need${need.length === 1 ? 's' : ''} you` : 'None need you'}</span></a>
  </div>
  <section class="ap-sec"><div class="ap-sec-h"><h2>Active applications</h2>${fs.length ? `<a href="${BASE}filings/" data-link>View all</a>` : ''}</div>
  ${fs.length ? `<div class="ap-list">${fs.slice(0, 3).map(fRow).join('')}</div>` : empty('filings', 'No filings yet', 'Start a registration, annual return or any other filing and track it here.', `<button class="ap-btn ap-btn-acc" type="button" data-act="start">Start a filing</button>`)}</section></div>`;
}
const fRow = (f) => row({ href: f.status === 'draft' || FLOWS[f.filing_slug] ? fHref(f) : `${BASE}filings/${f.id}/`, icon: fIcon(f.filing_slug), title: svc(f), sub: `${f.businesses?.name || 'No business'} · ${ago(f.updated_at)}`, right: pill(f.status) });

// ---------- AI mode (M09) ----------
const SUGGEST = [['building', 'Register a new company', 'start'], ['calendar', 'What’s due this month?', 'due'], ['invoice', 'Draft an invoice', 'invoice'], ['card', 'Open a second bank account', 'bank']];
// Desktop AI mode (Figma "17 Dashboard — AI mode", light and dark)
const MARK = '<svg viewBox="0 0 38 19" width="38" height="19" aria-hidden="true"><path fill="currentColor" d="M10.2619 18.0626C11.3514 17.9286 12.7455 17.4724 13.6833 16.9447C14.8207 16.3042 15.8654 15.3394 17.4285 13.4863C18.2227 12.5447 18.9223 11.7743 18.9833 11.7743C19.0434 11.7743 19.6636 12.454 20.3611 13.2849C22.2123 15.4915 23.1094 16.3011 24.538 17.0555C27.7802 18.7675 31.7921 18.398 34.6474 16.1239C35.7125 15.2759 36.5271 14.2507 37.135 12.9928C37.911 11.3895 38.0077 10.9414 37.9996 9.00475C37.9934 7.46689 37.971 7.27955 37.7073 6.487C37.0393 4.47883 36.0007 2.99739 34.4427 1.82815C32.7819 0.582364 31.0163 -0.00275739 28.9441 0.00630651C27.49 0.0133562 26.4625 0.239954 25.1724 0.838172C23.3711 1.67205 22.3426 2.56937 20.1381 5.22811C19.4946 6.00355 18.4172 7.27252 17.7441 8.048C17.0701 8.82343 15.9418 10.1377 15.2361 10.9686C13.2913 13.2597 12.4695 13.9314 10.9716 14.4551C9.99407 14.7975 8.34757 14.7825 7.38328 14.4229C6.38026 14.0483 5.6298 13.5659 4.97913 12.878C4.2643 12.1217 3.89772 11.46 3.63806 10.456C3.28981 9.11047 3.40998 8.048 4.06167 6.7045C5.01375 4.7437 6.93521 3.56438 9.17539 3.56741C10.2425 3.56942 10.9431 3.72753 11.8677 4.17871C12.5428 4.50703 13.7149 5.51513 14.1405 6.13348C14.2739 6.32683 14.4592 6.48598 14.5529 6.48598C14.7799 6.487 16.8501 5.44967 17.2258 5.14754L17.5232 4.90785L16.9713 4.11225C15.5589 2.07489 13.5754 0.718325 11.2262 0.181543C10.1743 -0.058146 8.25689 -0.0611696 7.27227 0.176506C2.41104 1.34978 -0.796493 6.15764 0.172901 10.8175C1.01705 14.8691 4.18691 17.703 8.32412 18.1029C9.06035 18.1734 9.42183 18.1663 10.2619 18.0626ZM27.6885 14.5911C26.8647 14.4139 25.7497 13.867 24.9851 13.2657C24.4382 12.8357 21.4048 9.52739 21.2847 9.23133C21.2389 9.11751 22.4027 7.67634 23.7418 6.18685C25.3679 4.37913 26.9941 3.5664 28.9868 3.5664C30.6283 3.5664 31.8258 4.05182 32.9652 5.17776C33.8114 6.01364 34.234 6.73173 34.5069 7.79924C35.5221 11.7712 31.8044 15.4743 27.6885 14.5911Z"/></svg>';
const gone = (k) => { try { return localStorage.getItem('enc-x-' + k) === '1'; } catch { return false; } };
const asked = () => { try { return localStorage.getItem('enc-asked') === '1'; } catch { return false; } };
// "Get started" items are ticked from real records only; nothing is marked done that isn't.
function gsItems(ids) {
  const fs = D.filings || [];
  const reserved = fs.some((f) => f.name_check?.status === 'reserved' || f.data?.reserved_name) || (D.businesses || []).some((b) => b.status === 'registered');
  const co = fs.find((f) => ['company', 'business-name'].includes(f.filing_slug));
  const dirs = Math.max(1, (co?.data?.directors || []).length);
  return [
    ['Verify your identity', ids > 0, `${BASE}vault/upload/`],
    ['Reserve your business name', reserved, `${BASE}new/business-name/`],
    ['Start your first registration', fs.some((f) => f.status !== 'draft' || f.mode === 'ai'), `${BASE}new/company/`],
    ['Upload your director IDs', ids >= dirs && !!co, `${BASE}vault/upload/`],
    ['Fund your wallet', false, `${BASE}wallet/`],
    ['Ask Encirco about compliance', asked(), 'q:What filings are due for my business this year?'],
  ];
}
function gsHtml(ids) {
  const it = gsItems(ids), n = it.filter((x) => x[1]).length;
  return `<div class="dk-gs-h"><h2>Get started with Encirco</h2><span>${n} of ${it.length}</span><i><b style="width:${(n / it.length) * 100}%"></b></i><button type="button" data-act="gone" data-k="gs" aria-label="Hide">${ic('close', 15)}</button></div>
  <div class="dk-gs-c">${it.map(([t, done, h]) => `${h.startsWith('q:') ? `<button type="button" class="dk-gs-i${done ? ' on' : ''}" data-act="askq" data-q="${esc(h.slice(2))}">` : `<a class="dk-gs-i${done ? ' on' : ''}" href="${h}" data-link>`}<span class="ck">${done ? ic('check', 11) : ''}</span>${esc(t)}${h.startsWith('q:') ? '</button>' : '</a>'}`).join('')}
  <details class="dk-gs-more"><summary>${ic('down', 14)}Show advanced tips</summary><ul><li>Start a filing by typing it, for example “Register Lagos Bakehouse as an LTD. Amaka Eze and I are directors, 60/40.”</li><li>Ask about your own records: directors, share capital, RC number, or what expires soon.</li><li>Switch to Ask only in the mode menu when you only want answers, not a new filing.</li></ul></details></div>`;
}
// Mode menu under the composer (Figma "05 Home — agent modes"). Agent starts filings, Ask only answers.
// Expert review and Fast mode have no service behind them yet, so they show as arriving soon (no fee is quoted).
const MODES = [['agent', 'Agent', 'Handles the whole filing end to end'], ['expert', 'Expert review', 'A licensed company secretary checks every document', true], ['fast', 'Fast mode', 'Same-day submission for a priority fee', true], ['ask', 'Ask only', 'Answers questions, never files anything']];
const modeItems = (cur) => MODES.map(([k, t, d, soon]) => `<button type="button" class="dk-mode-i" role="menuitemradio" aria-checked="${k === cur}"${soon ? ' aria-disabled="true"' : ''} data-act="dk-modepick" data-m="${k}"><span class="tile">${ic('bot', 18)}</span><span class="t"><b>${esc(t)}${soon ? '<em>Arriving soon</em>' : ''}</b><small>${esc(d)}</small></span></button>`).join('');
const modeMenu = (cur = 'agent') => `<div class="dk-mode" data-dkmode><input type="hidden" name="mode" value="${cur}"><button type="button" class="dk-comp-mode" data-act="dk-mode" aria-haspopup="menu" aria-expanded="false">${ic('bot', 15)}<span data-dkmode-l>${esc(MODES.find((m) => m[0] === cur)[1])}</span>${ic('down', 14)}</button><div class="dk-mode-menu" role="menu" aria-label="Mode" hidden>${modeItems(cur)}</div></div>`;
function closeModes(except) { document.querySelectorAll('[data-dkmode]').forEach((w) => { if (w === except) return; const m = w.querySelector('.dk-mode-menu'); if (m && !m.hidden) { m.hidden = true; w.querySelector('[data-act="dk-mode"]').setAttribute('aria-expanded', 'false'); } }); }
document.addEventListener('click', (e) => { if (!e.target.closest('[data-dkmode]')) closeModes(); });
document.addEventListener('keydown', (e) => {
  const w = e.target.closest?.('[data-dkmode]'); if (!w) return;
  const menu = w.querySelector('.dk-mode-menu');
  if (e.key === 'Escape' && !menu.hidden) { closeModes(); w.querySelector('[data-act="dk-mode"]').focus(); return; }
  if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !menu.hidden) {
    e.preventDefault();
    const items = [...menu.querySelectorAll('.dk-mode-i')]; const i = items.indexOf(document.activeElement);
    items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length].focus();
  }
});
function deskAsk() {
  const bz = D.businesses || [], b = D.biz || bz[0], p = plan();
  return `<div class="dk-ai" data-dkai>
  <div class="dk-ai-hero"><span class="dk-ai-mark">${MARK}</span><h1>What are you starting today, ${esc(firstName())}?</h1></div>
  <div class="ap-chat dk-ai-chat" data-chat aria-live="polite"></div>
  <form class="dk-comp" data-compose>
    <div class="dk-comp-card"><label class="sr" for="dk-q">Ask Encirco anything</label><textarea id="dk-q" name="q" rows="3" placeholder="Ask Encirco to register a business, file returns, or draft an invoice" maxlength="2000"></textarea>
    <div class="dk-comp-bar">${modeMenu()}<button type="button" class="dk-comp-ic" data-act="start" aria-label="Start a filing">${ic('plus', 18)}</button><button type="button" class="dk-comp-ic" data-act="soon" data-what="More options" aria-label="More">${ic('dots', 18)}</button><span class="ap-sp"></span><button type="button" class="dk-comp-ic" data-act="soon" data-what="Voice" aria-label="Voice">${ic('mic', 17)}</button><button class="dk-comp-send" type="submit" aria-label="Send">${ic('arrowup', 16)}</button></div></div>
  </form>
  <div class="dk-ai-ctx">${bz.length ? `<button type="button" data-act="switch">${ic('folder', 16)}<b>${bz.length > 1 ? `${bz.length} businesses` : esc(b?.name || '1 business')}</b></button>` : `<button type="button" data-act="start">${ic('folder', 16)}<b>Add a business</b></button>`}${b?.state ? `<span>${ic('globe', 16)}<b>${esc(b.state)}</b></span>` : ''}${p.slug === 'firms' ? '' : `<a href="${BASE}settings/billing/" data-link class="up">${ic('arrowupc', 15)}Upgrade plan<i>·</i>Express filing${ic('arrowr', 14)}</a>`}</div>
  <p class="dk-ai-hint">You’re in AI mode — ask, file and approve by chatting. Switch back to Dashboard anytime.</p>
  ${gone('gs') ? '' : `<section class="dk-gs" data-gs>${gsHtml(0)}</section>`}
  </div>`;
}
function ask() {
  return `${top([['Ask']], deskModes(true))}<div class="dk-only">${deskAsk()}</div><div class="ph-only ph-ask">${wsHead(`<a class="ap-icbtn" href="${BASE}filings/" data-link aria-label="History">${ic('history', 22)}</a>`)}
  ${modeSwitch(true)}
  <section class="ap-ai"><h1>What are you starting today, ${esc(firstName())}?</h1><p>Ask, file and approve by chatting. Compass answers from your filings, documents and deadlines.</p>
  <div class="ap-sugg">${SUGGEST.map(([i, t, a]) => `<button type="button" data-act="sugg" data-s="${a}"><span>${ic(i, 18)}</span>${esc(t)}${ic('arrowne', 16)}</button>`).join('')}</div>
  <div class="ap-chat" data-chat aria-live="polite"></div></section>
  <form class="ap-composer" data-compose><label class="sr" for="ap-q">Ask Encirco anything</label><textarea id="ap-q" name="q" rows="1" placeholder="Ask Encirco anything…" maxlength="2000"></textarea>
  <div class="ap-composer-b"><span class="ap-agent">${ic('bot', 16)}Agent</span><button type="button" class="ap-icbtn" data-act="start" aria-label="Start a filing">${ic('plus', 20)}</button><span class="ap-sp"></span><button type="button" class="ap-icbtn" data-act="soon" data-what="Voice" aria-label="Voice">${ic('mic', 20)}</button><button class="ap-send" type="submit" aria-label="Send">${ic('send', 18)}</button></div></form></div>`;
}
let chatHist = [];
after.ask = () => {
  chatHist = [];
  if (plan().slug === 'starter') openLocked();
  const gs = $('[data-gs]');
  if (gs && sb) sb.from('enc_documents').select('id', { count: 'exact', head: true }).in('kind', ['nin', 'id']).then(({ count }) => { if (gs.isConnected) gs.innerHTML = gsHtml(count || 0); });
};

// ---------- Filings (M11) ----------
const FILTERS = [['all', 'All', () => true], ['need', 'Needs you', (f) => f.status === 'query'], ['progress', 'In progress', (f) => ['submitted', 'in_review'].includes(f.status)], ['done', 'Done', (f) => ['approved', 'rejected'].includes(f.status)]];
let filter = 'all';
function filings() {
  const fs = scoped();
  const [, , test] = FILTERS.find(([k]) => k === filter);
  const list = fs.filter(test);
  return `${pageHead('Filings', `<button class="ap-icbtn" type="button" data-act="search" aria-label="Search">${ic('search', 22)}</button><button class="ap-icbtn" type="button" data-act="start" aria-label="Start a filing">${ic('plus', 22)}</button>`)}
  <div class="ap-chips" role="tablist" aria-label="Filter">${FILTERS.map(([k, t, fn]) => `<button type="button" role="tab" data-act="filter" data-f="${k}" aria-selected="${k === filter}">${t} <span>${fs.filter(fn).length}</span></button>`).join('')}</div>
  <div class="ap-searchbox" data-searchbox hidden><input type="search" placeholder="Search filings" aria-label="Search filings" data-q></div>
  ${list.length ? `<div class="ap-list" data-flist>${list.map(fRow).join('')}</div>` : empty('filings', fs.length ? 'Nothing here' : 'No filings yet', fs.length ? 'No filings match this filter.' : 'Start a registration, annual return or any other filing and track it here.', `<button class="ap-btn ap-btn-acc" type="button" data-act="start">Start a filing</button>`)}`;
}

// Autopilot intro over Filings on desktop, shown once (Figma "14 Filings — Autopilot intro")
const apIntro = () => `<div class="apx-intro-ov" data-apintro><div class="apx-intro" role="dialog" aria-modal="true" aria-labelledby="apx-intro-h">
  <div class="hero"><small>Introducing</small><p class="wm"><span>Encirco</span><b>Autopilot</b></p></div>
  <div class="body"><h2 id="apx-intro-h">Encirco Autopilot</h2><p>Compliance that files itself — annual returns, VAT and renewals, on time.</p>
  <ol><li><i>1</i>Never miss a CAC or NRS deadline</li><li><i>2</i>Approve every filing and payment before it goes</li><li><i>3</i>Receipts saved straight to your Vault</li></ol>
  <div class="ft"><button type="button" class="skip" data-act="apintro" data-go="">Skip</button><span class="ap-sp"></span><button type="button" class="b b-dark" data-act="apintro" data-go="1">Next</button></div></div></div></div>`;
after.filings = () => {
  if (gone('apintro') || $('[data-apintro]') || !matchMedia('(min-width: 900px)').matches) return;
  document.body.insertAdjacentHTML('beforeend', apIntro());
  $('[data-apintro] [data-go="1"]').focus();
};
const closeIntro = (next) => { try { localStorage.setItem('enc-x-apintro', '1'); } catch {} const ov = $('[data-apintro]'); if (next) { ov?.remove(); go(BASE + 'autopilot/'); } else leave(ov, () => ov?.remove()); };
document.addEventListener('keydown', (e) => {
  const ov = $('[data-apintro]'); if (!ov) return;
  if (e.key === 'Escape') return closeIntro(false);
  if (e.key === 'Tab') { const f = [...ov.querySelectorAll('button')]; const i = f.indexOf(document.activeElement); if (e.shiftKey ? i <= 0 : i === f.length - 1) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); } }
});

// ---------- Filing detail (M12) ----------
const STEPS = ['Submitted to Encirco', 'Documents verified', 'Under review at the registry', 'Certificate issued'];
function filingDetail(id) {
  const f = D.filings.find((x) => x.id === id);
  if (!f) return `${backHead('', '', BASE + 'filings/')}${empty('filings', 'Filing not found', 'It may have been removed, or it belongs to another account.')}`;
  const at = (STATUS[f.status] || [])[2] || 1;
  const done = f.status === 'approved';
  const tl = STEPS.map((t, i) => {
    const n = i + 1;
    const state = done || n < at ? 'done' : n === at ? (f.status === 'rejected' ? 'bad' : 'now') : 'todo';
    const sub = n === 1 ? `${date(f.created_at)} · by you` : state === 'now' ? (f.status === 'query' ? 'Your filing agent needs something from you' : `Since ${date(f.updated_at)} · usually ${f.filing_prices?.typical_time || 'a few days'}`) : state === 'done' && n === at ? date(f.updated_at) : n === 4 ? 'We’ll save it to Vault' : '';
    return `<li class="${state}"><i class="dot">${ic(state === 'done' ? 'check' : state === 'now' ? 'clock' : state === 'bad' ? 'alert' : 'dash', 13)}</i><span><b>${n === 4 && f.status === 'rejected' ? 'Not accepted by the registry' : esc(t)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span></li>`;
  }).join('');
  return `${backHead('', `<button class="ap-icbtn" type="button" data-act="copyref" data-ref="${ref(f)}" aria-label="Copy reference">${ic('copy', 20)}</button>`, BASE + 'filings/')}
  <section class="ap-fd">${pill(f.status)}<h1>${esc(svc(f))}</h1><p>${esc(f.businesses?.name || 'No business')} · Ref ${ref(f)}</p>
  <div class="ap-card ap-steps"><div><span>Step ${done ? 4 : at} of 4</span><span>${esc(f.filing_prices?.typical_time || '')}</span></div><div class="ap-seg">${[1, 2, 3, 4].map((n) => `<i class="${done || n <= at ? 'on' : ''}"></i>`).join('')}</div></div>
  <h2>Timeline</h2><ol class="ap-tl">${tl}</ol>
  <div class="ap-sec-h"><h2>Documents</h2><a href="${BASE}vault/" data-link>Vault</a></div>
  ${empty('file', 'No documents yet', 'Certificates and receipts appear here and in Vault once they’re issued.')}</section>
  <div class="ap-foot"><a class="ap-btn ap-btn-line" href="${BASE}thread/${f.id}/" data-link>Ask Encirco about this filing</a></div>`;
}

// ---------- Task thread (M10) ----------
function thread(id) {
  const f = D.filings.find((x) => x.id === id);
  if (!f) return `${backHead('', '', BASE + 'filings/')}${empty('filings', 'Filing not found', 'It may have been removed, or it belongs to another account.')}`;
  const pr = f.filing_prices || {};
  const at = (STATUS[f.status] || [])[2] || 1;
  const checks = [['Received your filing', 1], ['Checked your details', 2], ['Submitted to the registry', 3], ['Certificate issued', 4]].map(([t, n]) => {
    const st = f.status === 'approved' || n < at ? 'done' : n === at ? 'now' : 'todo';
    return `<li class="${st}">${ic(st === 'done' ? 'checkc' : st === 'now' ? 'clock' : 'minus', 18)}${esc(st === 'now' && f.status === 'query' ? 'Waiting for you' : t)}</li>`;
  }).join('');
  const notes = (f.notes || '').split('\n\n').filter(Boolean);
  return `${backHead(svc(f), '', `${BASE}filings/${f.id}/`)}
  <section class="ap-thread">
    ${notes.map((n) => `<p class="ap-bubble me">${esc(n)}</p>`).join('')}
    <div class="ap-bot"><b>${ic('spark', 16)}Encirco</b><p>${esc(f.status === 'query' ? 'Your filing agent has a question about this filing. Reply here and we’ll carry on.' : f.status === 'approved' ? 'This filing is approved. The certificate will be saved to your Vault.' : f.status === 'rejected' ? 'The registry didn’t accept this filing. Your filing agent will explain what to do next.' : 'We’re working on this filing and will update you here.')}</p></div>
    <ul class="ap-checks">${checks}</ul>
    ${pr.total_ngn != null ? `<div class="ap-card ap-pay"><div class="ap-pay-h"><b>Fees</b>${pill(f.status)}</div>
      <dl><div><dt>Government fee</dt><dd>${naira(pr.gov_fee_ngn ?? 0)}</dd></div><div><dt>Encirco fee</dt><dd>${naira(pr.encirco_fee_ngn ?? 0)}</dd></div><div><dt>VAT</dt><dd>${naira(pr.vat_ngn ?? 0)}</dd></div><div class="t"><dt>Total</dt><dd>${naira(pr.total_ngn)}</dd></div></dl>
      <p class="ap-note">We confirm with you before paying any government fee.</p></div>` : ''}
  </section>
  <form class="ap-composer ap-reply" data-reply="${f.id}"><label class="sr" for="ap-r">Reply to Encirco</label><textarea id="ap-r" name="q" rows="1" placeholder="Reply to Encirco…" maxlength="1500" required></textarea><button class="ap-send" type="submit" aria-label="Send">${ic('send', 18)}</button></form>`;
}

// ---------- Invoices (M13), Wallet (M14), Vault (M15) ----------
function invoices() {
  return `${backHead('Invoices', '', BASE + 'more/')}
  <div class="ap-stats"><div class="ap-stat"><small>Outstanding</small><b>${naira(0)}</b></div><div class="ap-stat"><small>Overdue</small><b>${naira(0)}</b></div></div>
  ${empty('invoice', 'No invoices yet', 'Invoices with your RC number, directors and VAT are coming to Encirco soon. We’ll let you know when you can send your first one.')}
  <button class="ap-fab" type="button" data-act="soon" data-what="Invoices">${ic('plus', 20)}New invoice</button>`;
}
function wallet() {
  return `${backHead('Wallet', '', BASE + 'more/')}
  <div class="ap-balance"><small>Available balance</small><b>${naira(0)}</b><span>Your Encirco wallet isn’t open yet</span>
  <div><button type="button" data-act="soon" data-what="Funding">${ic('plus', 16)}Fund</button><button type="button" data-act="soon" data-what="Withdrawals">${ic('arrowup', 16)}Withdraw</button><button type="button" data-act="soon" data-what="Account details">${ic('copy', 16)}Copy</button></div></div>
  <section class="ap-sec"><div class="ap-sec-h"><h2>Recent activity</h2></div>${empty('wallet', 'No activity yet', 'Payments in and out of your wallet will show here. Open a business bank account to get started.', `<a class="ap-btn ap-btn-acc" href="${BASE}banks/" data-link>Open a bank account</a>`)}</section>`;
}
const FOLDERS = [['Certificates'], ['Directors & IDs'], ['Tax & returns'], ['Contracts']];
function vault() {
  return `${pageHead('Vault', `<button class="ap-icbtn" type="button" data-act="soon" data-what="Search" aria-label="Search">${ic('search', 22)}</button><button class="ap-icbtn" type="button" data-act="soon" data-what="Uploads" aria-label="Upload">${ic('upload', 22)}</button>`)}
  <div class="ap-folders">${FOLDERS.map(([t]) => `<div class="ap-folder">${ic('folder', 22)}<b>${esc(t)}</b><small>0 files</small></div>`).join('')}</div>
  <section class="ap-sec"><div class="ap-sec-h"><h2>Recent</h2></div>${empty('file', 'No documents yet', 'Certificates, MEMARTs and returns we file for you are saved here automatically, checked against CAC.')}</section>`;
}

// ---------- Bank accounts (M16) ----------
const BANKS = [['moniepoint', 'Moniepoint', 'Opens in 1 day · free POS'], ['gtbank', 'GTBank', 'Opens in 2–3 days'], ['sterling', 'Sterling', 'Opens in 2 days'], ['uba', 'UBA', 'Opens in 3 days'], ['premiumtrust', 'PremiumTrust', 'Opens in 1–2 days']];
function banks() {
  const asked = D.profile.onboarding?.bank_requests || [];
  return `${backHead('Business bank accounts', '', BASE + 'more/')}
  <section class="ap-banks"><h1>Pick one or more banks</h1><p>${plan().slug === 'starter' ? 'Starter includes one business account. Growth lets you open several at once.' : 'Growth lets you open several accounts at once.'} We send the same KYC to each bank — free.</p>
  <form data-banks><div class="ap-banklist">${BANKS.map(([k, n, t]) => `<label class="ap-bank"><img src="/assets/img/bank-${k}.png" alt="" width="44" height="44"><span><b>${n}</b><small>${asked.includes(k) ? 'Requested' : t}</small></span><input type="checkbox" name="bank" value="${k}"${asked.includes(k) ? ' checked' : ''}><i class="ap-check" aria-hidden="true"></i></label>`).join('')}</div>
  <div class="ap-foot"><p class="ap-note" data-bank-note></p><button class="ap-btn ap-btn-acc" type="submit" data-bank-btn>Choose a bank</button></div></form></section>`;
}
after.banks = () => bankCount();
// The desktop home has invoice cards that the invoices module fills in once its data is ready.
after.home = () => dispatchEvent(new CustomEvent('enc:home'));
function bankCount() {
  const f = $('[data-banks]'); if (!f) return;
  const n = f.querySelectorAll('input:checked').length;
  $('[data-bank-btn]').textContent = n ? `Continue with ${n} bank${n === 1 ? '' : 's'}` : 'Choose a bank';
  $('[data-bank-btn]').disabled = !n;
  $('[data-bank-note]').innerHTML = n ? `${ic('spark', 14)}${n} bank${n === 1 ? '' : 's'} selected · ${esc(plan().name)}` : '';
}

// ---------- More (M17) ----------
function more() {
  const p = plan();
  const pf = D.profile;
  const band = p.trial
    ? `<div class="ap-plan"><span>${ic('rocket', 18)}</span><p><b>${esc(p.name)} trial · ${p.days} day${p.days === 1 ? '' : 's'} left</b><small>Compass, Autopilot and multi-bank are on</small></p><a href="/pricing/">Manage</a></div>`
    : p.slug === 'starter' ? `<div class="ap-plan"><span>${ic('rocket', 18)}</span><p><b>You’re on Starter (Free)</b><small>Upgrade for Autopilot, Compass and multi-bank</small></p><button type="button" data-act="locked">Upgrade</button></div>`
      : `<div class="ap-plan"><span>${ic('rocket', 18)}</span><p><b>${esc(p.name)}</b><small>Compass, Autopilot and multi-bank are on</small></p><a href="/pricing/">Manage</a></div>`;
  const soon = (icon, t) => `<div class="ap-row ap-row-off"><span class="ap-ri">${ic(icon)}</span><span class="ap-rt"><b>${t}</b></span><span class="ap-soon">Soon</span></div>`;
  const go_ = (icon, t, href) => row({ href, icon, title: t, right: ic('chevron', 18) });
  return `${pageHead('More')}
  <div class="ap-list"><div class="ap-row ap-me"><span class="ap-av">${esc(initials(pf.full_name))}</span><span class="ap-rt"><b>${esc(pf.full_name || 'Your account')}</b><small>${esc(D.user.email)}</small></span></div></div>
  ${band}
  <div class="ap-list"><div class="ap-row ap-thm"><span class="ap-ri">${ic('sun')}</span><span class="ap-rt"><b>Appearance</b></span>${themeSeg()}</div></div>
  <div class="ap-list">${go_('invoice', 'Invoices', BASE + 'invoices/')}${go_('wallet', 'Wallet', BASE + 'wallet/')}${go_('card', 'Bank accounts', BASE + 'banks/')}${soon('rocket', 'Autopilot')}</div>
  <div class="ap-list">${soon('users', 'Team & roles')}${soon('bell', 'Notifications')}${soon('lock', 'Security')}<a class="ap-row" href="/contact/"><span class="ap-ri">${ic('help')}</span><span class="ap-rt"><b>Help & support</b></span>${ic('chevron', 18)}</a></div>
  <div class="ap-list">${row({ act: 'logout', icon: 'logout', title: 'Log out' })}</div>`;
}

// ---------- Sheets: locked feature (M18), start a filing, switch business ----------
const sheet = $('[data-sheet]');
let sheetReturn = null;
function openSheet(html) {
  sheetReturn = document.activeElement;
  sheet.classList.remove('mo-leaving'); openSheet.tok = (openSheet.tok || 0) + 1;
  $('[data-sheet-body]').innerHTML = `<span class="ap-grab" aria-hidden="true"></span>${html}`;
  sheet.hidden = false;
  document.body.classList.add('ap-locked');
  ($('[data-sheet-body] [autofocus]') || $('[data-sheet-body] button, [data-sheet-body] a'))?.focus();
}
function closeSheet() {
  if (sheet.hidden || sheet.classList.contains('mo-leaving')) return;
  document.body.classList.remove('ap-locked');
  const tok = openSheet.tok = (openSheet.tok || 0) + 1;
  leave(sheet, () => { if (openSheet.tok === tok) sheet.hidden = true; });
  sheetReturn?.focus?.();
}
sheet.addEventListener('click', (e) => { if (e.target === sheet || e.target.closest('[data-act=close]')) closeSheet(); });
addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });
// Enter sends from the desktop composer; Shift+Enter adds a line.
document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.target.matches?.('.dk-comp textarea')) { e.preventDefault(); e.target.form.requestSubmit(); } });
function openLocked() {
  const used = D.profile.trial_used;
  openSheet(`<span class="ap-sheet-ic">${ic('message', 22)}</span><h2 id="ap-sheet-h">Compass is on Growth</h2>
  <p>Ask Compass, your AI business advisor, anything, open several bank accounts at once and let Autopilot file for you.</p>
  <ul class="ap-ticks"><li>${ic('check', 16)}Compass — your AI business advisor</li><li>${ic('check', 16)}Multiple bank accounts at once</li><li>${ic('check', 16)}Autopilot for returns, VAT, renewals</li><li>${ic('check', 16)}Up to 5 businesses</li></ul>
  <p class="form-msg" role="status" data-sheet-msg></p>
  ${used ? '<a class="ap-btn ap-btn-acc" href="/contact/?topic=sales">Talk to us about Growth</a>' : '<button class="ap-btn ap-btn-acc" type="button" data-act="trial" autofocus>Start 14-day free trial</button>'}
  <button class="ap-btn ap-btn-quiet" type="button" data-act="close">Not now</button>`);
}
function openStart(pre) {
  const opts = D.prices.filter((p) => !/bank/.test(p.slug));
  openSheet(`<h2 id="ap-sheet-h">Start a filing</h2><form class="ap-start" data-start>
    <label class="ap-field"><span>What do you need?</span><select name="slug" required>${opts.map((p) => `<option value="${esc(p.slug)}"${p.slug === pre ? ' selected' : ''}>${esc(p.service)} — ${Number(p.total_ngn) === 0 ? 'Free' : naira(p.total_ngn)}</option>`).join('')}</select></label>
    ${D.businesses.length ? `<label class="ap-field"><span>For which business?</span><select name="biz">${D.businesses.map((b) => `<option value="${b.id}"${b.id === D.biz?.id ? ' selected' : ''}>${esc(b.name)}</option>`).join('')}</select></label>` : ''}
    <label class="ap-field"><span>Anything we should know? <i>(optional)</i></span><textarea name="notes" rows="3" maxlength="1500"></textarea></label>
    <p class="form-msg" role="status" data-sheet-msg></p>
    <button class="ap-btn ap-btn-acc" type="submit">Start filing</button><p class="ap-note">Nothing is paid yet. We check your details and confirm every fee with you first.</p></form>`);
}
function openSwitch() {
  openSheet(`<h2 id="ap-sheet-h">Businesses</h2><div class="ap-list">
    <button type="button" class="ap-row" data-act="pick" data-id=""><span class="ap-ri">${ic('folder')}</span><span class="ap-rt"><b>All businesses</b></span>${!D.biz ? ic('check', 18) : ''}</button>
    ${D.businesses.map((b) => `<button type="button" class="ap-row" data-act="pick" data-id="${b.id}"><span class="ap-mark sm">${esc(initials(b.name))}</span><span class="ap-rt"><b>${esc(b.name)}</b><small>${esc(b.status === 'registered' ? `Registered${b.rc_number ? ` · ${b.rc_number}` : ''}` : 'Not registered yet')}</small></span>${D.biz?.id === b.id ? ic('check', 18) : ''}</button>`).join('')}</div>`);
}

// ---------- Actions ----------
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-act]');
  if (!b) return;
  const act = b.dataset.act;
  if (act === 'locked') return openLocked();
  if (act === 'start') return openStart();
  if (act === 'switch') return openSwitch();
  if (act === 'dk-search') { filter = 'all'; go(BASE + 'filings/'); const box = $('[data-searchbox]'); if (box) { box.hidden = false; $('[data-q]').focus(); } return; }
  if (act === 'soon') return toast(`${b.dataset.what || 'This'} is coming soon.`);
  if (act === 'apintro') return closeIntro(!!b.dataset.go);
  if (act === 'dk-mode') {
    const w = b.closest('[data-dkmode]'), menu = w.querySelector('.dk-mode-menu'), open = menu.hidden;
    closeModes(w); menu.hidden = !open; b.setAttribute('aria-expanded', String(open));
    if (open) menu.querySelector('[aria-checked="true"]')?.focus();
    return;
  }
  if (act === 'dk-modepick') {
    const w = b.closest('[data-dkmode]'), m = MODES.find((x) => x[0] === b.dataset.m);
    if (m[3]) return toast(`${m[1]} is coming soon.`);
    w.querySelector('input[name=mode]').value = m[0];
    w.querySelector('[data-dkmode-l]').textContent = m[1];
    w.querySelectorAll('.dk-mode-i').forEach((x) => x.setAttribute('aria-checked', String(x === b)));
    closeModes(); w.closest('form')?.elements.q?.focus();
    return;
  }
  if (act === 'gone') { try { localStorage.setItem('enc-x-' + b.dataset.k, '1'); } catch {} return b.closest(b.dataset.k === 'gs' ? '[data-gs]' : '.dk-comp-ban')?.remove(); }
  if (act === 'askq') { const fm = b.closest('[data-dkai]')?.querySelector('[data-compose]'); if (fm) { fm.elements.q.value = b.dataset.q; fm.requestSubmit(); } return; }
  if (act === 'pick') {
    D.biz = D.businesses.find((x) => x.id === b.dataset.id) || null;
    try { if (D.biz) localStorage.setItem('enc-biz', D.biz.id); else localStorage.removeItem('enc-biz'); } catch {}
    closeSheet(); return render();
  }
  if (act === 'later') {
    let l = []; try { l = JSON.parse(sessionStorage.getItem('enc-later') || '[]'); } catch {}
    try { sessionStorage.setItem('enc-later', JSON.stringify([...l, b.dataset.id])); } catch {}
    return render();
  }
  if (act === 'filter') { filter = b.dataset.f; return render(); }
  if (act === 'search') { const box = $('[data-searchbox]'); box.hidden = !box.hidden; if (!box.hidden) $('[data-q]').focus(); return; }
  if (act === 'copyref') { try { await navigator.clipboard.writeText(b.dataset.ref); toast(`Copied ${b.dataset.ref}`); } catch { toast(b.dataset.ref); } return; }
  if (act === 'sugg') {
    const s = b.dataset.s;
    if (s === 'start') return openStart('company');
    if (s === 'due') { filter = 'progress'; return go(BASE + 'filings/'); }
    if (s === 'invoice') return go(BASE + 'invoices/');
    if (s === 'bank') return go(BASE + 'banks/');
  }
  if (act === 'trial') {
    b.disabled = true; b.textContent = 'Starting…';
    const { data, error } = await sb.rpc('enc_start_trial', { p_plan: 'growth' });
    if (error) { b.disabled = false; b.textContent = 'Start 14-day free trial'; const m = $('[data-sheet-msg]'); m.className = 'form-msg err'; m.textContent = friendly(error); return; }
    Object.assign(D.profile, { plan: 'growth', trial_ends_at: data, trial_used: true });
    closeSheet(); render(); return toast('Your Growth trial has started. Nothing to pay today.');
  }
  if (act === 'logout') { await sb.auth.signOut(); location.replace('/'); }
});
document.addEventListener('input', (e) => {
  if (e.target.matches('[data-q]')) {
    const q = e.target.value.trim().toLowerCase();
    document.querySelectorAll('[data-flist] .ap-row').forEach((r) => { r.hidden = q && !r.textContent.toLowerCase().includes(q); });
  }
  if (e.target.matches('.ap-composer textarea')) { e.target.style.height = 'auto'; e.target.style.height = Math.min(e.target.scrollHeight, 140) + 'px'; }
});
document.addEventListener('change', (e) => {
  if (!e.target.matches('[data-banks] input')) return;
  const n = document.querySelectorAll('[data-banks] input:checked').length;
  if (n > 1 && plan().slug === 'starter') { e.target.checked = false; openLocked(); }
  bankCount();
});
document.addEventListener('submit', async (e) => {
  const f = e.target;
  if (f.matches('[data-compose]')) {
    e.preventDefault();
    const q = f.elements.q.value.trim(); if (!q) return;
    const chat = f.parentElement.querySelector('[data-chat]') || $('[data-chat]');
    $('.ap-sugg')?.remove(); f.closest('[data-dkai]')?.classList.add('chatting');
    try { localStorage.setItem('enc-asked', '1'); } catch {}
    chat.insertAdjacentHTML('beforeend', `<p class="ap-bubble me">${esc(q)}</p><div class="ap-bot" data-wait><b>${ic('spark', 16)}Compass</b><p class="ap-dots" aria-label="Compass is thinking"><span></span><span></span><span></span></p></div>`);
    f.elements.q.value = ''; f.elements.q.style.height = '';
    const btn = $('button[type=submit]', f); btn.disabled = true;
    const bot = chat.lastElementChild; const see = () => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'smooth' }); see();
    try {
      const text = await compass({ mode: 'ask', q, history: chatHist, business_id: D.biz?.id });
      chatHist.push({ role: 'user', content: q }, { role: 'assistant', content: text });
      bot.innerHTML = `<b>${ic('spark', 16)}Compass</b><div class="ap-ai-a">${aiHtml(text)}</div>`;
    } catch (err) {
      bot.innerHTML = `<b>${ic('spark', 16)}Compass</b><p>${esc(err.message)}</p><a class="ap-btn ap-btn-line" href="/contact/">Message a filing agent</a>`;
    }
    bot.removeAttribute('data-wait'); btn.disabled = false; see();
    return;
  }
  if (f.matches('[data-reply]')) {
    e.preventDefault();
    const id = f.dataset.reply;
    const fl = D.filings.find((x) => x.id === id);
    const q = f.elements.q.value.trim(); if (!q || !fl) return;
    const notes = [fl.notes, q].filter(Boolean).join('\n\n').slice(-4000);
    const btn = $('button[type=submit]', f); btn.disabled = true;
    const { error } = await sb.from('enc_filings').update({ notes }).eq('id', id);
    btn.disabled = false;
    if (error) return toast(friendly(error));
    fl.notes = notes; render(); toast('Sent to your filing agent.');
    return;
  }
  if (f.matches('[data-start]')) {
    e.preventDefault();
    if (FLOWS[f.elements.slug.value]) { closeSheet(); return go(`${BASE}new/${f.elements.slug.value}/`); }
    // One open request per service and business: a second tap opens the first instead of adding a copy.
    const twin = D.filings.find((x) => x.filing_slug === f.elements.slug.value && (x.business_id || null) === (f.elements.biz?.value || null) && !['approved', 'rejected'].includes(x.status));
    if (twin) { closeSheet(); go(`${BASE}filings/${twin.id}/`); return toast('You already have this filing open, so we opened it.'); }
    const btn = $('button[type=submit]', f); btn.disabled = true; btn.textContent = 'Starting…';
    const { data, error } = await sb.from('enc_filings').insert({ filing_slug: f.elements.slug.value, business_id: f.elements.biz?.value || null, notes: f.elements.notes.value.trim() || null })
      .select('id, business_id, filing_slug, status, notes, created_at, updated_at, filing_prices:enc_filing_prices(service,total_ngn,gov_fee_ngn,encirco_fee_ngn,vat_ngn,typical_time), businesses:enc_businesses(name)').single();
    if (error) { btn.disabled = false; btn.textContent = 'Start filing'; const m = $('[data-sheet-msg]'); m.className = 'form-msg err'; m.textContent = friendly(error); return; }
    D.filings.unshift(data);
    closeSheet(); go(`${BASE}filings/${data.id}/`); toast('Filing started. We’ll check your details within one working day.');
    return;
  }
  if (f.matches('[data-banks]')) {
    e.preventDefault();
    const picked = [...f.querySelectorAll('input:checked')].map((i) => i.value);
    const btn = $('[data-bank-btn]'); btn.disabled = true;
    const onboarding = { ...(D.profile.onboarding || {}), bank_requests: picked, bank_requested_at: new Date().toISOString() };
    const { error } = await sb.from('enc_profiles').update({ onboarding }).eq('id', D.user.id);
    btn.disabled = false;
    if (error) return toast(friendly(error));
    D.profile.onboarding = onboarding;
    toast('Request sent. We’ll email you to collect your KYC.');
    render();
  }
});

// ---------- Start ----------
mountFlows({ D, BASE, ago, toast, go: (h) => { closeSheet(); go(h); }, render, plan, view, get tab() { return this._tab; }, set tab(v) { this._tab = v; } });
(async () => {
  if (!configured) { view.innerHTML = empty('alert', 'Accounts aren’t switched on yet', 'Contact us and we’ll set you up.'); return; }
  try {
    if (!(await load())) return;
    const start = new URLSearchParams(location.search).get('start');
    render();
    if (start) openStart(start);
  } catch (err) {
    view.innerHTML = empty('alert', 'We couldn’t load your workspace', friendly(err), '<button class="ap-btn ap-btn-acc" type="button" onclick="location.reload()">Try again</button>');
  }
})();
