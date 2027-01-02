import './ext.js';
// Encirco app (Figma "Mobile app" M08–M18; the same screens sit in a centred column with a sidebar on desktop).
// Real data where a backend exists (profile, businesses, filings, plan/trial); honest empty states elsewhere.
import { sb, configured, friendly, esc, compass, aiHtml, leave, themeMini, themeSeg } from './sb.js';
import { helpers } from './content.js';
import { mountFlows, onRender, FLOW_ROUTES, FLOWS, top, fHref, deskHome, deskModes, di } from './flows.js';

const { naira } = helpers;
const $ = (s, el = document) => el.querySelector(s);
const view = $('[data-view]');
const BASE = '/dashboard/';

// ---------- Icons (24px, stroke = currentColor) ----------
const P = {
  home: '<path d="M17 21H7C4.79 21 3 19.20 3 17V10.70C3 9.30 3.73 8.01 4.92 7.28L9.92 4.25C11.20 3.48 12.79 3.48 14.07 4.25L19.07 7.28C20.26 8.01 21 9.30 21 10.70V17C21 19.20 19.20 21 17 21Z"/><path d="M9 17H15"/>',
  filings: '<path d="M6 6L14 6"/><path d="M6 10H18"/><path d="M13 14L18 14"/><path d="M13 18L18 18"/><path d="M2 21.4V2.6C2 2.26 2.26 2 2.6 2H18.25C18.41 2 18.56 2.06 18.67 2.17L21.82 5.32C21.93 5.43 22 5.58 22 5.74V21.4C22 21.73 21.73 22 21.4 22H2.6C2.26 22 2 21.73 2 21.4Z"/><path d="M6 18V14H9V18H6Z"/><path d="M18 2V5.4C18 5.73 18.26 6 18.6 6H22"/>',
  spark: '<path d="M8 10L12 10L16 10"/><path d="M8 14L10 14L12 14"/><path d="M12 22C17.52 22 22 17.52 22 12C22 6.47 17.52 2 12 2C6.47 2 2 6.47 2 12C2 13.82 2.48 15.52 3.33 17L2.5 21.5L7 20.66C8.47 21.51 10.17 22 12 22Z"/>',
  folder: '<path d="M2 11V4.6C2 4.26 2.26 4 2.6 4H8.77C8.92 4 9.05 4.05 9.16 4.14L12.33 6.85C12.44 6.94 12.57 7 12.72 7H21.4C21.73 7 22 7.26 22 7.6V11M2 11V19.4C2 19.73 2.26 20 2.6 20H21.4C21.73 20 22 19.73 22 19.4V11M2 11H22"/>',
  menu: '<path d="M3 5H21"/><path d="M3 12H21"/><path d="M3 19H21"/>',
  sun: '<path d="M12 18C15.31 18 18 15.31 18 12C18 8.68 15.31 6 12 6C8.68 6 6 8.68 6 12C6 15.31 8.68 18 12 18Z"/><path d="M22 12L23 12"/><path d="M12 2V1"/><path d="M12 23V22"/><path d="M20 20L19 19"/><path d="M20 4L19 5"/><path d="M4 20L5 19"/><path d="M4 4L5 5"/><path d="M1 12L2 12"/>',
  bell: '<path d="M18 8.4C18 6.70 17.36 5.07 16.24 3.87C15.11 2.67 13.59 2 12 2C10.40 2 8.88 2.67 7.75 3.87C6.63 5.07 6 6.70 6 8.4C6 15.86 3 18 3 18H21C21 18 18 15.86 18 8.4Z"/><path d="M13.73 21C13.55 21.30 13.30 21.55 12.99 21.72C12.69 21.90 12.35 21.99 12 21.99C11.64 21.99 11.30 21.90 11.00 21.72C10.69 21.55 10.44 21.30 10.27 21"/>',
  back: '<path d="M15 6L9 12L15 18"/>',
  chevron: '<path d="M9 6L15 12L9 18"/>',
  down: '<path d="M6 9L12 15L18 9"/>',
  search: '<path d="M17 17L21 21"/><path d="M3 11C3 15.41 6.58 19 11 19C13.21 19 15.21 18.10 16.66 16.64C18.10 15.20 19 13.20 19 11C19 6.58 15.41 3 11 3C6.58 3 3 6.58 3 11Z"/>',
  plus: '<path d="M6 12H12M18 12H12M12 12V6M12 12V18"/>',
  dots: '<path d="M20 12.5C20.27 12.5 20.5 12.27 20.5 12C20.5 11.72 20.27 11.5 20 11.5C19.72 11.5 19.5 11.72 19.5 12C19.5 12.27 19.72 12.5 20 12.5Z" fill="currentColor"/><path d="M12 12.5C12.27 12.5 12.5 12.27 12.5 12C12.5 11.72 12.27 11.5 12 11.5C11.72 11.5 11.5 11.72 11.5 12C11.5 12.27 11.72 12.5 12 12.5Z" fill="currentColor"/><path d="M4 12.5C4.27 12.5 4.5 12.27 4.5 12C4.5 11.72 4.27 11.5 4 11.5C3.72 11.5 3.5 11.72 3.5 12C3.5 12.27 3.72 12.5 4 12.5Z" fill="currentColor"/>',
  calendar: '<path d="M15 4V2M15 4V6M15 4H10.5M3 10V19C3 20.10 3.89 21 5 21H19C20.10 21 21 20.10 21 19V10H3Z"/><path d="M3 10V6C3 4.89 3.89 4 5 4H7"/><path d="M7 2V6"/><path d="M21 10V6C21 4.89 20.10 4 19 4H18.5"/>',
  shield: '<path d="M8.5 11.5L11.5 14.5L16.5 9.5"/><path d="M5 18L3.13 4.91C3.05 4.39 3.39 3.91 3.90 3.79L11.56 2.09C11.85 2.03 12.14 2.03 12.43 2.09L20.09 3.79C20.60 3.91 20.94 4.39 20.86 4.91L19 18C18.92 18.49 18.5 21.5 12 21.5C5.5 21.5 5.07 18.49 5 18Z"/>',
  building: '<path d="M10 9.01L10.01 8.99"/><path d="M14 9.01L14.01 8.99"/><path d="M10 13.01L10.01 12.99"/><path d="M14 13.01L14.01 12.99"/><path d="M10 17.01L10.01 16.99"/><path d="M14 17.01L14.01 16.99"/><path d="M6 20.4V5.6C6 5.26 6.26 5 6.6 5H12V3.6C12 3.26 12.26 3 12.6 3H17.4C17.73 3 18 3.26 18 3.6V20.4C18 20.73 17.73 21 17.4 21H6.6C6.26 21 6 20.73 6 20.4Z"/>',
  file: '<path d="M4 21.4V2.6C4 2.26 4.26 2 4.6 2H16.25C16.41 2 16.56 2.06 16.67 2.17L19.82 5.32C19.93 5.43 20 5.58 20 5.74V21.4C20 21.73 19.73 22 19.4 22H4.6C4.26 22 4 21.73 4 21.4Z"/><path d="M16 2V5.4C16 5.73 16.26 6 16.6 6H20"/>',
  users: '<path d="M1 20V19C1 15.13 4.13 12 8 12V12C11.86 12 15 15.13 15 19V20"/><path d="M13 14V14C13 11.23 15.23 9 18 9V9C20.76 9 23 11.23 23 14V14.5"/><path d="M8 12C10.20 12 12 10.20 12 8C12 5.79 10.20 4 8 4C5.79 4 4 5.79 4 8C4 10.20 5.79 12 8 12Z"/><path d="M18 9C19.65 9 21 7.65 21 6C21 4.34 19.65 3 18 3C16.34 3 15 4.34 15 6C15 7.65 16.34 9 18 9Z"/>',
  card: '<path d="M22 9V17C22 18.10 21.10 19 20 19H4C2.89 19 2 18.10 2 17V7C2 5.89 2.89 5 4 5H20C21.10 5 22 5.89 22 7V9ZM22 9H6"/>',
  invoice: '<path d="M4 21.4V2.6C4 2.26 4.26 2 4.6 2H16.25C16.41 2 16.56 2.06 16.67 2.17L19.82 5.32C19.93 5.43 20 5.58 20 5.74V21.4C20 21.73 19.73 22 19.4 22H4.6C4.26 22 4 21.73 4 21.4Z"/><path d="M8 10L16 10"/><path d="M8 18L16 18"/><path d="M8 14L12 14"/><path d="M16 2V5.4C16 5.73 16.26 6 16.6 6H20"/>',
  wallet: '<path d="M19 20H5C3.89 20 3 19.10 3 18V9C3 7.89 3.89 7 5 7H19C20.10 7 21 7.89 21 9V18C21 19.10 20.10 20 19 20Z" /><path d="M16.5 14C16.22 14 16 13.77 16 13.5C16 13.22 16.22 13 16.5 13C16.77 13 17 13.22 17 13.5C17 13.77 16.77 14 16.5 14Z" fill="currentColor"/><path d="M18 7V5.60C18 4.28 16.75 3.33 15.48 3.67L4.48 6.60C3.60 6.83 3 7.63 3 8.53V9" />',
  rocket: '<path d="M12 16V8M12 8L15.5 11.5M12 8L8.5 11.5"/><path d="M12 22C17.52 22 22 17.52 22 12C22 6.47 17.52 2 12 2C6.47 2 2 6.47 2 12C2 17.52 6.47 22 12 22Z"/>',
  message: '<path d="M17 12.5C17.27 12.5 17.5 12.27 17.5 12C17.5 11.72 17.27 11.5 17 11.5C16.72 11.5 16.5 11.72 16.5 12C16.5 12.27 16.72 12.5 17 12.5Z" fill="currentColor"/><path d="M12 12.5C12.27 12.5 12.5 12.27 12.5 12C12.5 11.72 12.27 11.5 12 11.5C11.72 11.5 11.5 11.72 11.5 12C11.5 12.27 11.72 12.5 12 12.5Z" fill="currentColor"/><path d="M7 12.5C7.27 12.5 7.5 12.27 7.5 12C7.5 11.72 7.27 11.5 7 11.5C6.72 11.5 6.5 11.72 6.5 12C6.5 12.27 6.72 12.5 7 12.5Z" fill="currentColor"/><path d="M12 22C17.52 22 22 17.52 22 12C22 6.47 17.52 2 12 2C6.47 2 2 6.47 2 12C2 13.82 2.48 15.52 3.33 17L2.5 21.5L7 20.66C8.47 21.51 10.17 22 12 22Z"/>',
  lock: '<path d="M16 12H17.4C17.73 12 18 12.26 18 12.6V19.4C18 19.73 17.73 20 17.4 20H6.6C6.26 20 6 19.73 6 19.4V12.6C6 12.26 6.26 12 6.6 12H8M16 12V8C16 6.66 15.2 4 12 4C8.8 4 8 6.66 8 8V12M16 12H8"/>',
  gear: '<path d="M12 15C13.65 15 15 13.65 15 12C15 10.34 13.65 9 12 9C10.34 9 9 10.34 9 12C9 13.65 10.34 15 12 15Z"/><path d="M19.62 10.39L18.52 7.74L20 6L18 4L16.26 5.48L13.55 4.36L12.93 2H10.98L10.34 4.40L7.70 5.51L6 4L4 6L5.45 7.78L4.37 10.44L2 11V13L4.40 13.65L5.51 16.29L4 18L6 20L7.79 18.54L10.39 19.61L11 22H13L13.60 19.61L16.25 18.51C16.69 18.83 18 20 18 20L20 18L18.51 16.24L19.61 13.59L21.99 12.97L22 11L19.62 10.39Z"/>',
  help: '<path d="M12 22C17.52 22 22 17.52 22 12C22 6.47 17.52 2 12 2C6.47 2 2 6.47 2 12C2 17.52 6.47 22 12 22Z"/><path d="M9 9C9 5.49 14.5 5.5 14.5 9C14.5 11.5 12 10.99 12 13.99"/><path d="M12 18.01L12.01 17.99"/>',
  check: '<path d="M5 13L9 17L19 7"/>',
  checkc: '<path d="M7 12.5L10 15.5L17 8.5"/><path d="M12 22C17.52 22 22 17.52 22 12C22 6.47 17.52 2 12 2C6.47 2 2 6.47 2 12C2 17.52 6.47 22 12 22Z"/>',
  clock: '<path d="M12 6L12 12L18 12"/><path d="M12 22C17.52 22 22 17.52 22 12C22 6.47 17.52 2 12 2C6.47 2 2 6.47 2 12C2 17.52 6.47 22 12 22Z"/>',
  minus: '<path d="M6 12H18"/>',
  dash: '<path d="M6 12H18"/>',
  download: '<path d="M6 20L18 20"/><path d="M12 4V16M12 16L15.5 12.5M12 16L8.5 12.5"/>',
  upload: '<path d="M6 20L18 20"/><path d="M12 16V4M12 4L15.5 7.5M12 4L8.5 7.5"/>',
  arrowup: '<path d="M12 21L12 3M12 3L20.5 11.5M12 3L3.5 11.5"/>',
  arrowdown: '<path d="M12 3L12 21M12 21L20.5 12.5M12 21L3.5 12.5"/>',
  arrowne: '<path d="M6.00 19L19 5.99M19 5.99V18.48M19 5.99H6.52"/>',
  copy: '<path d="M19.4 20H9.6C9.26 20 9 19.73 9 19.4V9.6C9 9.26 9.26 9 9.6 9H19.4C19.73 9 20 9.26 20 9.6V19.4C20 19.73 19.73 20 19.4 20Z"/><path d="M15 9V4.6C15 4.26 14.73 4 14.4 4H4.6C4.26 4 4 4.26 4 4.6V14.4C4 14.73 4.26 15 4.6 15H9"/>',
  close: '<path d="M6.75 17.24L12.00 12M17.24 6.75L12.00 12M12.00 12L6.75 6.75M12.00 12L17.24 17.24"/>',
  globe: '<path d="M12 22C17.52 22 22 17.52 22 12C22 6.47 17.52 2 12 2C6.47 2 2 6.47 2 12C2 17.52 6.47 22 12 22Z"/><path d="M2.5 12.5L8 14.5L7 18L8 21"/><path d="M17 20.5L16.5 18L14 17V13.5L17 12.5L21.5 13"/><path d="M19 5.5L18.5 7L15 7.5V10.5L17.5 9.5H19.5L21.5 10.5"/><path d="M2.5 10.5L5 8.5L7.5 8L9.5 5L8.5 3"/>',
  arrowr: '<path d="M3 12L21 12M21 12L12.5 3.5M21 12L12.5 20.5"/>',
  arrowupc: '<path d="M12 16V8M12 8L15.5 11.5M12 8L8.5 11.5"/><path d="M12 22C17.52 22 22 17.52 22 12C22 6.47 17.52 2 12 2C6.47 2 2 6.47 2 12C2 17.52 6.47 22 12 22Z"/>',
  mic: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10V11C5 14.86 8.13 18 12 18V18V18C15.86 18 19 14.86 19 11V10"/><path d="M12 18V22M12 22H9M12 22H15"/>',
  send: '<path d="M22.15 3.55L11.17 21.00L9.50 12.40L2.00 7.89L22.15 3.55Z"/><path d="M9.45 12.44L22.15 3.55"/>',
  history: '<path d="M12 6L12 12L18 12"/><path d="M21.88 10.5C21.16 5.68 17.01 2 12 2C6.47 2 2 6.47 2 12C2 17.52 6.47 22 12 22C16.10 22 19.62 19.53 21.16 16"/><path d="M17 16H21.4C21.73 16 22 16.26 22 16.6V21"/>',
  bot: '<path d="M7 14C5.34 14 4 15.34 4 17C4 18.65 5.34 20 7 20C7.35 20 7.68 19.93 8 19.82"/><path d="M4.26 15.60C2.92 14.95 2.00 13.58 2.00 12C2.00 10.78 2.53 9.70 3.38 8.96"/><path d="M3.42 8.88C3.15 8.49 3 8.01 3 7.5C3 6.11 4.11 5 5.5 5C6.06 5 6.58 5.18 7.00 5.5"/><path d="M7.23 5.56C7.08 5.24 7 4.88 7 4.5C7 3.11 8.11 2 9.5 2C10.88 2 12 3.11 12 4.5V20"/><path d="M8 20C8 21.10 8.89 22 10 22C11.10 22 12 21.10 12 20"/><path d="M12 7C12 8.65 13.34 10 15 10"/><path d="M17 14C18.65 14 20 15.34 20 17C20 18.65 18.65 20 17 20C16.64 20 16.31 19.93 16 19.82"/><path d="M19.73 15.60C21.07 14.95 22 13.58 22 12C22 10.78 21.46 9.70 20.61 8.96"/><path d="M20.57 8.88C20.84 8.49 21 8.01 21 7.5C21 6.11 19.88 5 18.5 5C17.93 5 17.41 5.18 16.99 5.5"/><path d="M12 4.5C12 3.11 13.11 2 14.5 2C15.88 2 17 3.11 17 4.5C17 4.88 16.91 5.24 16.76 5.56"/><path d="M16 20C16 21.10 15.10 22 14 22C12.89 22 12 21.10 12 20"/>',
  logout: '<path d="M12 12H19M19 12L16 15M19 12L16 9"/><path d="M19 6V5C19 3.89 18.10 3 17 3H7C5.89 3 5 3.89 5 5V19C5 20.10 5.89 21 7 21H17C18.10 21 19 20.10 19 19V18"/>',
  alert: '<path d="M12 7L12 13"/><path d="M12 17.01L12.01 16.99"/><path d="M12 22C17.52 22 22 17.52 22 12C22 6.47 17.52 2 12 2C6.47 2 2 6.47 2 12C2 17.52 6.47 22 12 22Z"/>',
};
const ic = (n, s = 20) => `<svg class="aic" viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || P.file}</svg>`;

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

function notFound() { return `${top([['Page not found']])}${empty('search', 'Page not found', 'There’s no page at this address. The link may be old or mistyped.', `<a class="b b-line" href="${location.pathname.startsWith('/dashboard/ops') ? '/dashboard/ops/' : '/dashboard/'}" data-link>Back to home</a>`)}`; }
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
  const hit = ROUTES.find(([re]) => re.test(path)) || [/^/, notFound, 'more'];
  const [, fn, tab] = hit;
  const m = path.match(hit[0]);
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
// Desktop AI mode (Figma "17 Dashboard, AI mode", light and dark)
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
// Mode menu under the composer (Figma "05 Home, agent modes"). Agent starts filings, Ask only answers.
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
  <p class="dk-ai-hint">You’re in AI mode, ask, file and approve by chatting. Switch back to Dashboard anytime.</p>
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

// Autopilot intro over Filings on desktop, shown once (Figma "14 Filings, Autopilot intro")
const apIntro = () => `<div class="apx-intro-ov" data-apintro><div class="apx-intro" role="dialog" aria-modal="true" aria-labelledby="apx-intro-h">
  <div class="hero"><small>Introducing</small><p class="wm"><span>Encirco</span><b>Autopilot</b></p></div>
  <div class="body"><h2 id="apx-intro-h">Encirco Autopilot</h2><p>Compliance that files itself, annual returns, VAT and renewals, on time.</p>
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
  <section class="ap-banks"><h1>Pick one or more banks</h1><p>${plan().slug === 'starter' ? 'Starter includes one business account. Growth lets you open several at once.' : 'Growth lets you open several accounts at once.'} We send the same KYC to each bank, free.</p>
  <form data-banks><div class="ap-banklist">${BANKS.filter(([k]) => k === 'premiumtrust').map(([k, n, t]) => `<label class="ap-bank"><img src="/assets/img/bank-${k}.png" alt="" width="44" height="44"><span><b>${n}</b><small>${asked.includes(k) ? 'Requested' : t}</small></span><input type="checkbox" name="bank" value="${k}"${asked.includes(k) ? ' checked' : ''}><i class="ap-check" aria-hidden="true"></i></label>`).join('')}</div>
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
  <ul class="ap-ticks"><li>${ic('check', 16)}Compass, your AI business advisor</li><li>${ic('check', 16)}Multiple bank accounts at once</li><li>${ic('check', 16)}Autopilot for returns, VAT, renewals</li><li>${ic('check', 16)}Up to 5 businesses</li></ul>
  <p class="form-msg" role="status" data-sheet-msg></p>
  ${used ? '<a class="ap-btn ap-btn-acc" href="/contact/?topic=sales">Talk to us about Growth</a>' : '<button class="ap-btn ap-btn-acc" type="button" data-act="trial" autofocus>Start 14-day free trial</button>'}
  <button class="ap-btn ap-btn-quiet" type="button" data-act="close">Not now</button>`);
}
function openStart(pre) {
  const opts = D.prices.filter((p) => !/bank/.test(p.slug));
  openSheet(`<h2 id="ap-sheet-h">Start a filing</h2><form class="ap-start" data-start>
    <label class="ap-field"><span>What do you need?</span><select name="slug" required>${opts.map((p) => `<option value="${esc(p.slug)}"${p.slug === pre ? ' selected' : ''}>${esc(p.service)}, ${Number(p.total_ngn) === 0 ? 'Free' : naira(p.total_ngn)}</option>`).join('')}</select></label>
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
// Compass answer, laid out like Figma "07 Task thread": plain text, then thumbs, copy and the time.
const aiTime = (d = new Date()) => d.toLocaleString('en-US', { weekday: 'short', hour: 'numeric', minute: '2-digit', hour12: true }).replace(',', '');
function aiDone(text, t0) {
  const secs = Math.max(1, Math.round((Date.now() - t0) / 1000));
  return `<p class="ap-think done">${di('bulb', 16)}<span>Thought for ${secs}s</span></p><div class="ap-ai-a">${aiHtml(text)}</div>
  <div class="ap-acts"><button type="button" data-ai-rate="up" aria-pressed="false" aria-label="Good answer">${di('thumbup', 16)}</button><button type="button" data-ai-rate="down" aria-pressed="false" aria-label="Bad answer">${di('thumbdown', 16)}</button><button type="button" data-ai-copy aria-label="Copy answer">${di('copy', 16)}</button><span>${aiTime()}</span></div>`;
}
document.addEventListener('click', (e) => {
  const r = e.target.closest('[data-ai-rate]');
  if (r) { const on = r.getAttribute('aria-pressed') !== 'true'; r.parentElement.querySelectorAll('[data-ai-rate]').forEach((b) => b.setAttribute('aria-pressed', 'false')); r.setAttribute('aria-pressed', String(on)); return; }
  const c = e.target.closest('[data-ai-copy]');
  if (c) { const a = c.closest('.ap-bot')?.querySelector('.ap-ai-a'); navigator.clipboard?.writeText(a?.innerText || '').then(() => { c.classList.add('ok'); c.setAttribute('aria-label', 'Copied'); setTimeout(() => { c.classList.remove('ok'); c.setAttribute('aria-label', 'Copy answer'); }, 1500); }).catch(() => {}); }
});
document.addEventListener('submit', async (e) => {
  const f = e.target;
  if (f.matches('[data-compose]')) {
    e.preventDefault();
    const q = f.elements.q.value.trim(); if (!q) return;
    const chat = f.parentElement.querySelector('[data-chat]') || $('[data-chat]');
    $('.ap-sugg')?.remove(); f.closest('[data-dkai]')?.classList.add('chatting');
    try { localStorage.setItem('enc-asked', '1'); } catch {}
    chat.insertAdjacentHTML('beforeend', `<p class="ap-bubble me">${esc(q)}</p><div class="ap-bot" data-wait><p class="ap-think">${di('bulb', 16)}<span>Thinking</span><i class="ap-dots" aria-hidden="true"><span></span><span></span><span></span></i></p></div>`);
    f.elements.q.value = ''; f.elements.q.style.height = '';
    const btn = $('button[type=submit]', f); btn.disabled = true;
    const bot = chat.lastElementChild; const asked = bot.previousElementSibling; const t0 = Date.now();
    const see = () => asked.scrollIntoView({ block: 'start', behavior: 'smooth' }); see();
    try {
      const text = await compass({ mode: 'ask', q, history: chatHist, business_id: D.biz?.id });
      chatHist.push({ role: 'user', content: q }, { role: 'assistant', content: text });
      bot.innerHTML = aiDone(text, t0);
    } catch (err) {
      bot.innerHTML = `<div class="ap-ai-a"><p>${esc(err.message)}</p></div><a class="ap-btn ap-btn-line" href="/contact/">Message a filing agent</a>`;
    }
    bot.removeAttribute('data-wait'); btn.disabled = false;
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
