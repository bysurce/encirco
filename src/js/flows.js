// Desktop shell (Figma "Web App — Encirco 2027": sidebar + top bar) and the filing wizards (Figma Flow 02 · Company incorporation …).
// Everything here works on real data: drafts are enc_filings rows, name checks go to the Encirco name desk,
// uploads go to the private enc-vault bucket. Payment is recorded as a request until a payment provider is connected.
import { sb, friendly, esc, leave, themeMini } from './sb.js';

let C; // app context, set by mountFlows
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

// ---------- Icons (24 grid, 1.6 stroke like the Figma glyphs) ----------
const I = {
  home: '<path d="M4 10.5 12 4l8 6.5V20H4Z"/><path d="M9.5 20v-5.5h5V20"/>',
  tasks: '<path d="M9 6.5h11M9 12h11M9 17.5h11"/><circle cx="4.75" cy="6.5" r=".9" fill="currentColor"/><circle cx="4.75" cy="12" r=".9" fill="currentColor"/><circle cx="4.75" cy="17.5" r=".9" fill="currentColor"/>',
  ask: '<rect x="4" y="4" width="16" height="16" rx="2.5"/><path d="M9.8 9.6a2.3 2.3 0 1 1 3.1 2.2c-.6.2-.9.7-.9 1.3v.4M12 16.3h.01"/>',
  autopilot: '<circle cx="12" cy="12" r="8"/><path d="M12 7.5V12l3 2"/>',
  filings: '<rect x="5.5" y="4" width="13" height="16.5" rx="2"/><path d="M9 4v2.5h6V4M9 11h6M9 14.5h6M9 18h3"/>',
  invoices: '<rect x="4" y="4" width="16" height="16" rx="2.5"/><path d="M12 7v10M14.6 9.2c-.4-.7-1.4-1.2-2.6-1.2-1.5 0-2.6.8-2.6 1.9 0 2.6 5.3 1.5 5.3 4.2 0 1.1-1.2 1.9-2.7 1.9-1.3 0-2.3-.5-2.7-1.3"/>',
  wallet: '<path d="M4.5 7.5V17a2 2 0 0 0 2 2h12a1.5 1.5 0 0 0 1.5-1.5V10a1.5 1.5 0 0 0-1.5-1.5H6A1.5 1.5 0 0 1 4.5 7a1.5 1.5 0 0 1 1.5-1.5h10.5V8.5"/><circle cx="16" cy="13.75" r=".9" fill="currentColor"/>',
  vault: '<path d="M12 7c-1.6-1.4-4.2-2-7.5-2v13c3.3 0 5.9.6 7.5 2 1.6-1.4 4.2-2 7.5-2V5c-3.3 0-5.9.6-7.5 2Z"/><path d="M12 7v13"/>',
  search: '<circle cx="11" cy="11" r="6"/><path d="m15.5 15.5 4 4"/>',
  sidebar: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><path d="M9.5 4.5v15"/>',
  panel: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><path d="M14.5 4.5v15"/>',
  down: '<path d="m7 10 5 5 5-5"/>',
  updown: '<path d="m8.5 9.5 3.5-3.5 3.5 3.5M8.5 14.5l3.5 3.5 3.5-3.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  more: '<circle cx="5.5" cy="12" r="1.1" fill="currentColor"/><circle cx="12" cy="12" r="1.1" fill="currentColor"/><circle cx="18.5" cy="12" r="1.1" fill="currentColor"/>',
  upcircle: '<circle cx="12" cy="12" r="8.5"/><path d="M12 16V8.5M8.8 11.5 12 8.3l3.2 3.2"/>',
  gear: '<circle cx="12" cy="12" r="2.8"/><path d="M19.2 13.6a7.4 7.4 0 0 0 0-3.2l1.8-1.4-1.8-3.1-2.2.8a7.3 7.3 0 0 0-2.7-1.6L14 2.9h-3.6L10 5.1a7.3 7.3 0 0 0-2.7 1.6L5 5.9 3.2 9l1.8 1.4a7.4 7.4 0 0 0 0 3.2L3.2 15 5 18.1l2.2-.8a7.3 7.3 0 0 0 2.7 1.6l.4 2.2H14l.4-2.2a7.3 7.3 0 0 0 2.7-1.6l2.2.8 1.8-3.1Z"/>',
  download: '<path d="M12 4.5v10M8 10.5l4 4 4-4M5 19.5h14"/>',
  help: '<circle cx="12" cy="12" r="8.5"/><path d="M9.8 9.6a2.3 2.3 0 1 1 3.1 2.2c-.6.2-.9.7-.9 1.3v.4M12 16.3h.01"/>',
  spark: '<path d="M12 3.5c.5 4 2.5 6 6.5 6.5-4 .5-6 2.5-6.5 6.5-.5-4-2.5-6-6.5-6.5 4-.5 6-2.5 6.5-6.5Z"/>',
  file: '<path d="M6.5 3.5h7.5l4 4v13h-11.5Z"/><path d="M13.5 3.5v4.5h4.5"/>',
  checkc: '<circle cx="12" cy="12" r="8.5"/><path d="m8.3 12.2 2.5 2.5 4.9-5"/>',
  check: '<path d="m5.5 12.5 4.2 4.2 8.8-9"/>',
  spinner: '<path d="M12 3.5a8.5 8.5 0 1 0 8.5 8.5"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  building: '<rect x="5" y="3.5" width="14" height="17" rx="1.5"/><path d="M9 7.5h1.5M13.5 7.5H15M9 11h1.5M13.5 11H15M9 14.5h1.5M13.5 14.5H15M10.5 20.5V17h3v3.5"/>',
  globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.3 2.4 3.4 5.2 3.4 8.5s-1.1 6.1-3.4 8.5c-2.3-2.4-3.4-5.2-3.4-8.5S9.7 5.9 12 3.5Z"/>',
  calendar: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 9.5h16M8.5 3v4M15.5 3v4"/>',
  close: '<path d="m6.5 6.5 11 11M17.5 6.5l-11 11"/>',
  closec: '<circle cx="12" cy="12" r="8.5"/><path d="m9.2 9.2 5.6 5.6M14.8 9.2l-5.6 5.6"/>',
  trash: '<path d="M5 7h14M10 7V5h4v2M7 7l.8 12.5h8.4L17 7M10.5 10.5v6M13.5 10.5v6"/>',
  upload: '<path d="M12 15V4.5M8 8.5l4-4 4 4M5 19.5h14"/>',
  lock: '<rect x="5.5" y="10.5" width="13" height="9.5" rx="2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>',
  card: '<rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="M3 10h18M6.5 15h3.5"/>',
  shield: '<path d="M12 3.5 5 6.2v5.3c0 4.2 3 7.6 7 9 4-1.4 7-4.8 7-9V6.2Z"/><path d="m9.2 12 2 2 3.7-3.8"/>',
  message: '<path d="M5 5h14a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 19 17H9.5L5 20.5V6.5A1.5 1.5 0 0 1 5 5Z"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8h.01"/>',
  arrowne: '<path d="M7.5 16.5 16.5 7.5M9 7.5h7.5V15"/>',
  chevron: '<path d="m9.5 6 6 6-6 6"/>',
  back: '<path d="m14.5 6-6 6 6 6"/>', arrowl: '<path d="M19 12H5"/><path d="m12 19-7-7 7-7"/>', refresh: '<path d="M19.5 12a7.5 7.5 0 0 1-12.8 5.3L4.5 15M4.5 12a7.5 7.5 0 0 1 12.8-5.3l2.2 2.3M19.5 4.5V9H15M4.5 19.5V15H9"/>',
  edit: '<path d="M14.5 5.5 18.5 9.5 9 19H5v-4Z"/><path d="m12.5 7.5 4 4"/>',
  external: '<path d="M13.5 5H19v5.5M19 5l-8 8M17 13.5V19H5V7h5.5"/>',
  alert: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.8v5M12 16.2h.01"/>',
  bulb: '<path d="M9 17.5h6M10 20.5h4M12 3.5a5.5 5.5 0 0 0-3.3 9.9c.5.4.8 1 .8 1.6v.5h5v-.5c0-.6.3-1.2.8-1.6A5.5 5.5 0 0 0 12 3.5Z"/>',
  list: '<path d="M9 6.5h11M9 12h11M9 17.5h11M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01"/>',
  users: '<circle cx="9" cy="8.5" r="3"/><path d="M3.5 19.5c.6-3 2.8-4.8 5.5-4.8s4.9 1.8 5.5 4.8"/><path d="M15.5 5.7a3 3 0 0 1 0 5.6M17 14.9c1.8.6 3 2.2 3.5 4.6"/>',
  copy: '<rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 8.5v-2a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  mic: '<rect x="9" y="3.5" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v2.5"/>',
  arrowup: '<path d="M12 19V5M6.5 10.5 12 5l5.5 5.5"/>',
  thumbup: '<path d="M7.5 10.5V20h-3v-9.5ZM7.5 10.5l3.5-7c1.4 0 2.5 1.1 2.5 2.5v3h5a2 2 0 0 1 2 2.3l-1.2 6.8a2 2 0 0 1-2 1.7H7.5"/>',
  thumbdown: '<path d="M16.5 13.5V4h3v9.5ZM16.5 13.5l-3.5 7c-1.4 0-2.5-1.1-2.5-2.5v-3h-5a2 2 0 0 1-2-2.3l1.2-6.8a2 2 0 0 1 2-1.7h9.8"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="2.8"/>',
  maximize: '<path d="M14 4.5h5.5V10M10 19.5H4.5V14M19.5 4.5 13.5 10.5M4.5 19.5l6-6"/>',
  briefcase: '<rect x="3.5" y="7" width="17" height="12.5" rx="2"/><path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7M3.5 12.5h17"/>',
  user: '<circle cx="12" cy="8.5" r="3.5"/><path d="M5 20c.8-3.6 3.5-5.5 7-5.5s6.2 1.9 7 5.5"/>',
  folder: '<path d="M3.5 7a2 2 0 0 1 2-2h4l2 2.5h7a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2Z"/>',
};
export const di = (n, s = 16, cls = '') => `<svg class="dk-i${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[n] || I.file}</svg>`;
const spin = (s = 16) => `<span class="inf" style="--s:${s}px" aria-hidden="true"></span>`;

// Tracker rail icon (Figma component "Check circle" + spinner): done, now, todo, bad
const tlIcon = (s) => (s === 'now' ? spin(18) : s === 'done' ? `<span class="tl-dot done">${di('check', 11)}</span>` : s === 'bad' ? di('alert', 18) : '<span class="tl-dot"></span>');

const money = (n) => '₦' + Number(n || 0).toLocaleString('en-NG');
const clock = (d) => new Date(d).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const dmy = (d) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const dlong = (d) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
const uid = () => Math.random().toString(36).slice(2, 9);
const title = (s) => String(s || '').toLowerCase().replace(/(^|[\s(“"'-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());

// ---------- Desktop shell ----------
const NAV = [
  ['home', 'Dashboard', '', 'home'], ['tasks', 'Tasks', 'tasks/', 'tasks'], ['ask', 'Ask', 'ask/', 'ask'], ['autopilot', 'Autopilot', 'autopilot/', 'autopilot'],
  ['filings', 'Filings', 'filings/', 'filings'], ['invoices', 'Invoices', 'invoices/', 'invoices'], ['wallet', 'Wallet', 'wallet/', 'wallet'], ['vault', 'Vault', 'vault/', 'vault'],
];
export function recentLine(f) {
  const nc = f.name_check;
  if (f.status === 'draft') {
    if (nc && ['queued', 'checking'].includes(nc.status)) return ['Checking name', 'b'];
    if (nc?.status === 'queried') return ['Waiting for you', 'a', true];
    if (f.payment_status === 'awaiting') return ['Payment pending', ''];
    return ['Draft', ''];
  }
  if (f.status === 'query') return ['Waiting for you', 'a', true];
  if (f.status === 'approved') return ['Certificate ready', 'g'];
  if (f.status === 'rejected') return ['Not accepted', 'a'];
  // Sent to Encirco: say what is really happening until the filing is paid and with the agent.
  if (f.status === 'submitted' && f.payment_status === 'awaiting') return ['Payment pending', ''];
  if (f.status === 'submitted' && (!f.payment_status || f.payment_status === 'unpaid')) return ['Request received', ''];
  return ['Working', ''];
}
// Full name of a filing, e.g. "Company incorporation (up to ₦1M shares) for Pushbase".
export const fFull = (f) => f.title || `${f.filing_prices?.service || f.filing_slug}${f.businesses?.name ? ' for ' + f.businesses.name : ''}`;
// Short name for lists, the way Figma writes them: "Register Pushbase Ltd", "SCUML for Ada Foods".
export const fTitle = (f) => {
  if (f.title) return f.title;
  const biz = f.businesses?.name ? String(f.businesses.name).trim() : '';
  if (f.filing_slug === 'company') return biz ? `Register ${biz.replace(/\s+(ltd\.?|limited)$/i, '')} Ltd` : 'Company incorporation';
  if (f.filing_slug === 'business-name') return biz ? `Register ${biz}` : 'Business name';
  const svc = String(f.filing_prices?.service || f.filing_slug).replace(/\s*\([^)]*\)\s*$/, '');
  return biz ? `${svc} for ${biz}` : svc;
};
export const fHref = (f) => `${C.BASE}${f.mode === 'ai' ? 't' : 'f'}/${f.id}/`;

function drawSide(active) {
  const el = $('[data-dside]');
  if (!el) return;
  const { D } = C;
  const p = D.profile;
  const name = D.biz?.name || p.workspace_name || 'Your workspace';
  const av = p.logo_url ? `<img src="${esc(p.logo_url)}" alt="">` : esc((name[0] || 'E').toUpperCase());
  const here = location.pathname;
  const recent = D.filings.slice(0, 6).map((f) => {
    const [t, c, dot] = recentLine(f);
    const href = fHref(f);
    return `<a href="${href}" data-link title="${esc(fFull(f))} · ${esc(t)}"${here.startsWith(href) ? ' aria-current="page"' : ''}><span class="t"><b>${esc(fTitle(f))}</b><small class="${c}">${esc(t)}</small></span>${dot ? '<i class="dot" aria-label="Needs you"></i>' : ''}</a>`;
  }).join('');
  const pl = C.plan();
  el.innerHTML = `<div class="dk-side-top">
    <div class="dk-ws"><button class="dk-ws-btn" type="button" data-act="switch" aria-haspopup="dialog"><span class="dk-ws-av">${av}</span><span class="dk-ws-n">${esc(name)}</span>${di('down', 14)}</button>
      <button class="dk-icb" type="button" data-act="dk-search" aria-label="Search filings">${di('search', 18)}</button><button class="dk-icb" type="button" data-w="collapse" aria-label="Collapse sidebar">${di('sidebar', 18)}</button></div>
    <nav class="dk-nav" aria-label="Product">${NAV.map(([k, t, href, icon]) => `<a href="${C.BASE}${href}" data-link${k === active ? ' aria-current="page"' : ''}>${di(icon, 16)}<span>${t}</span></a>`).join('')}</nav>
    <div class="dk-label"><span>Recent</span><button class="dk-icb" type="button" data-act="dk-search" aria-label="Search">${di('search', 15)}</button><a class="dk-icb" href="${C.BASE}new/" data-link aria-label="New filing">${di('plus', 15)}</a><a class="dk-icb" href="${C.BASE}filings/" data-link aria-label="All filings">${di('more', 15)}</a></div>
    <div class="dk-recent">${recent || '<p class="dk-recent-empty">Filings you start show up here.</p>'}</div>
  </div>
  <div class="dk-side-foot">${pl.slug === 'starter' || pl.trial ? `<button class="up" type="button" data-act="locked"${pl.trial ? ` title="${esc(pl.name)} trial · ${pl.days} days left"` : ''}>${di('upcircle', 18)}<span>Upgrade</span></button>` : `<a class="up" href="${C.BASE}more/" data-link>${di('upcircle', 18)}<span>${esc(pl.name)}</span></a>`}
    ${themeMini()}<a class="dk-icb" href="${C.BASE}more/" data-link aria-label="Settings">${di('gear', 18)}</a><a class="dk-icb" href="${C.BASE}vault/" data-link aria-label="Downloads">${di('download', 18)}</a><a class="dk-icb" href="/contact/" aria-label="Help">${di('help', 18)}</a></div>`;
}

// Top bar for every desktop view. crumbs: [[text, href?], ...]
export function top(crumbs, right = '') {
  const c = crumbs.map(([t, href], i) => (i ? '<i>/</i>' : '') + (href ? `<a href="${href}" data-link>${esc(t)}</a>` : i ? `<span>${esc(t)}</span>` : `<b>${esc(t)}</b>`)).join('');
  return `<header class="dk-top"><div class="dk-crumb">${c}</div><span class="sp"></span>${right}</header>`;
}
// Phone header for flow pages
const ph = (t, back) => `<header class="dk-ph"><a class="ap-icbtn" href="${back}" data-link aria-label="Back">${di('back', 22)}</a><h1>${esc(t)}</h1></header>`;

// ---------- Prices ----------
function priceOf(slug) { return C.D.prices.find((p) => p.slug === slug) || {}; }

// ---------- Flow definitions ----------
const ACTIVITIES = [
  ['Bakery and confectionery production', '1071', 'food', 'Manufacture of bakery products'],
  ['Food processing and packaging', '1079', 'food', 'Manufacture of other food products'],
  ['Restaurant, café and catering', '5610', 'food', 'Restaurants and mobile food service'],
  ['Retail trade (shop or online store)', '4791', 'retail', 'Retail sale via mail order or internet'],
  ['Wholesale and distribution', '4690', 'retail', 'Non-specialised wholesale trade'],
  ['Fashion, textiles and clothing', '1410', 'fashion', 'Manufacture of wearing apparel'],
  ['Beauty, salon and cosmetics', '9602', 'services', 'Hairdressing and other beauty treatment'],
  ['Software and IT services', '6201', 'tech', 'Computer programming activities'],
  ['Fintech and payments technology', '6619', 'tech', 'Activities auxiliary to financial services'],
  ['Digital marketing and media', '7310', 'services', 'Advertising'],
  ['Consulting and professional services', '7020', 'services', 'Management consultancy activities'],
  ['Logistics, haulage and delivery', '4923', 'logistics', 'Freight transport by road'],
  ['Real estate and property management', '6820', 'property', 'Real estate activities on a fee or contract basis'],
  ['Construction and building', '4100', 'property', 'Construction of buildings'],
  ['Agriculture and agro-processing', '0150', 'agro', 'Mixed farming'],
  ['Education and training', '8549', 'services', 'Other education'],
  ['Healthcare and pharmacy', '8620', 'health', 'Medical and dental practice activities'],
  ['Events and entertainment', '9329', 'services', 'Other amusement and recreation activities'],
  ['Import and export trading', '4610', 'retail', 'Wholesale on a fee or contract basis'],
  ['Manufacturing (general)', '3290', 'manufacturing', 'Other manufacturing'],
  ['Oil, gas and energy services', '0910', 'energy', 'Support activities for petroleum and gas extraction'],
  ['Travel and tourism', '7911', 'services', 'Travel agency activities'],
  ['Non-profit or community work', '9499', 'services', 'Activities of other membership organisations'],
];
const OBJECTS = {
  food: ['To carry on the business of bakers, confectioners, caterers and manufacturers of bread, cakes, pastries and other food products.', 'To own and operate bakeries, cafés, restaurants, kitchens and food outlets.'],
  retail: ['To carry on the business of general merchants, retailers, wholesalers, distributors and importers of goods of all kinds.', 'To operate shops, warehouses and online stores for the sale of goods.'],
  fashion: ['To carry on the business of designers, manufacturers and sellers of clothing, textiles, footwear and accessories.', 'To operate studios, workshops and stores for fashion goods.'],
  tech: ['To carry on the business of software development, information technology services and digital products.', 'To design, build, license and support software, platforms and data services.'],
  services: ['To carry on the business of providing professional, consulting, training and related services.', 'To engage in marketing, advisory and management services for individuals and organisations.'],
  logistics: ['To carry on the business of haulage, logistics, freight, courier and delivery services.', 'To own, lease and operate vehicles, warehouses and depots.'],
  property: ['To carry on the business of real estate development, construction, letting and property management.', 'To acquire, develop, lease and sell land and buildings.'],
  agro: ['To carry on the business of farming, agro-processing and the sale of agricultural produce.', 'To own and operate farms, processing plants and storage facilities.'],
  health: ['To carry on the business of providing healthcare, pharmacy and wellness services, subject to the required licences.', 'To own and operate clinics, pharmacies and health facilities.'],
  manufacturing: ['To carry on the business of manufacturers, processors and assemblers of goods.', 'To own and operate factories, plants and workshops.'],
  energy: ['To carry on the business of providing services to the oil, gas and energy sectors, subject to the required permits.', 'To supply equipment, personnel and technical services.'],
};
const OBJECTS_COMMON = ['To buy, sell, import, export and deal in goods and services connected with the business of the company.', 'To enter into contracts, partnerships and joint ventures with any person or company.', 'To borrow and raise money, open bank accounts and do all things incidental to the attainment of the above objects.', 'To employ staff and engage agents and contractors for the purposes of the company.'];
const objectsFor = (cat) => [...(OBJECTS[cat] || OBJECTS.services), ...OBJECTS_COMMON];

const STATES = ['Abia', 'Abuja (FCT)', 'Adamawa', 'Akwa Ibom', 'Anambra', 'Bauchi', 'Bayelsa', 'Benue', 'Borno', 'Cross River', 'Delta', 'Ebonyi', 'Edo', 'Ekiti', 'Enugu', 'Gombe', 'Imo', 'Jigawa', 'Kaduna', 'Kano', 'Katsina', 'Kebbi', 'Kogi', 'Kwara', 'Lagos', 'Nasarawa', 'Niger', 'Ogun', 'Ondo', 'Osun', 'Oyo', 'Plateau', 'Rivers', 'Sokoto', 'Taraba', 'Yobe', 'Zamfara'];
const LAGOS_LGAS = ['Agege', 'Ajeromi-Ifelodun', 'Alimosho', 'Amuwo-Odofin', 'Apapa', 'Badagry', 'Epe', 'Eti-Osa', 'Ibeju-Lekki', 'Ifako-Ijaiye', 'Ikeja', 'Ikorodu', 'Kosofe', 'Lagos Island', 'Lagos Mainland', 'Mushin', 'Ojo', 'Oshodi-Isolo', 'Shomolu', 'Surulere'];

// CAC: words that need a regulator's consent, and place names that are often queried.
const CONSENT = ['federal', 'national', 'government', 'nigeria', 'nigerian', 'republic', 'presidential', 'state', 'central', 'bank', 'banking', 'microfinance', 'mortgage', 'insurance', 'assurance', 'pension', 'stock', 'securities', 'exchange', 'trust', 'fund', 'cooperative', 'chamber', 'commission', 'authority', 'agency', 'bureau', 'ministry', 'council', 'university', 'polytechnic', 'police', 'army', 'navy', 'royal', 'foundation', 'institute'];
const PLACES = ['lagos', 'abuja', 'kano', 'ibadan', 'port harcourt', 'enugu', 'benin', 'africa', 'african', 'west africa', ...STATES.map((s) => s.toLowerCase())];
function precheck(name) {
  const n = name.trim().replace(/\s+/g, ' ');
  const low = ` ${n.toLowerCase()} `;
  const words = n.split(' ');
  const consent = CONSENT.filter((w) => low.includes(` ${w} `));
  const place = PLACES.find((w) => low.includes(` ${w} `));
  return {
    format: n.length >= 3 && n.length <= 120 && /^[\p{L}\p{N}&'.,()\- ]+$/u.test(n) && !/\b(limited|ltd|plc|llc|inc)\b\.?$/i.test(n) && words.length <= 12,
    consent, place,
    single: words.length === 1,
  };
}
function suggest(name, cat) {
  const clean = name.replace(new RegExp(`\\b(${CONSENT.join('|')})\\b`, 'gi'), '').replace(/\s+/g, ' ').trim() || name;
  const first = (C.D.profile.full_name || '').split(/\s+/)[0] || '';
  const noun = { food: 'Kitchen', retail: 'Stores', fashion: 'Studio', tech: 'Labs', services: 'Partners', logistics: 'Logistics', property: 'Properties', agro: 'Farms', health: 'Health', manufacturing: 'Works', energy: 'Energy' }[cat] || 'Ventures';
  const base = clean.replace(new RegExp(`\\b(${PLACES.join('|')})\\b`, 'gi'), '').replace(/\s+/g, ' ').trim() || clean;
  return [...new Set([clean, `Eko ${base}`, `${base} ${noun}`, first && `${base} by ${first}`].filter(Boolean).map(title))].filter((s) => s.toLowerCase() !== name.toLowerCase()).slice(0, 4);
}

const BANKS = [
  ['moniepoint', 'Moniepoint', 'Business account · fully online', ['No branch visit', 'POS terminal on request'], true, 'Fully online · ready in ~1 day'],
  ['gtbank', 'GTBank', 'Corporate current account', ['Video KYC', 'Corporate debit card'], false, 'Video KYC · corporate card'],
  ['sterling', 'Sterling Bank', 'Business current account', ['No branch visit', 'SME loans'], false, 'Fully online'],
  ['uba', 'UBA', 'Corporate current account', ['Video KYC', 'USD account option'], false, 'Video KYC · USD account option'],
  ['premiumtrust', 'PremiumTrust Bank', 'Business current account', ['Relationship manager', 'Video KYC'], false, 'Relationship manager'],
];
export { BANKS };
const COLORS = ['var(--bl)', 'var(--gr)', 'var(--amb)', 'var(--pu)', '#ec4899', '#14b8a6'];

// The company flow (Figma C1–C14, NR0–NR3, BK1–BK5)
const COMPANY = {
  slug: 'company', name: 'Company incorporation', crumb: 'New company', suffix: 'LIMITED',
  steps: [['name', 'Company name'], ['details', 'Business details'], ['address', 'Registered address'], ['directors', 'Directors'], ['secretary', 'Secretary'], ['shareholders', 'Shareholders'], ['witness', 'Witness'], ['bank', 'Bank account'], ['review', 'Review'], ['payment', 'Payment']],
};
export const FLOWS = { company: COMPANY };
const flowOf = (f) => FLOWS[f?.filing_slug] || COMPANY;

// ---------- Wizard state ----------
const W = { cache: new Map() };
async function loadFiling(id, force) {
  if (!force && W.cache.has(id)) return W.cache.get(id);
  const [f, nc, docs, ev] = await Promise.all([
    sb.from('enc_filings').select('*, filing_prices:enc_filing_prices(service,total_ngn,gov_fee_ngn,encirco_fee_ngn,vat_ngn,typical_time,lines), businesses:enc_businesses(name)').eq('id', id).maybeSingle(),
    sb.from('enc_name_checks').select('*').eq('filing_id', id).order('created_at', { ascending: false }).limit(1),
    sb.from('enc_documents').select('id, name, kind, person, size_bytes, mime, path, verified, folder, created_at').eq('filing_id', id).order('created_at'),
    sb.from('enc_filing_events').select('*').eq('filing_id', id).order('created_at'),
  ]);
  const err = [f, nc, docs, ev].find((r) => r.error)?.error;
  if (err) throw err;
  if (!f.data) return null;
  const st = { f: f.data, d: structuredClone(f.data.data || {}), nc: nc.data[0] || null, docs: docs.data, ev: ev.data };
  W.cache.set(id, st);
  const row = C.D.filings.find((x) => x.id === id);
  if (row) Object.assign(row, { status: f.data.status, payment_status: f.data.payment_status, step: f.data.step, title: f.data.title, mode: f.data.mode, name_check: st.nc });
  return st;
}
async function saveDraft(st, patch = {}) {
  Object.assign(st.d, patch);
  st.d.extras_ngn = extras(st.d);
  const upd = { data: st.d };
  if (st.step) upd.step = st.step;
  if (st.d.names?.[0]) upd.title = `Register ${shortName(st)}`;
  const { data, error } = await sb.from('enc_filings').update(upd).eq('id', st.f.id).select('updated_at, title').single();
  if (error) throw error;
  st.f.updated_at = data.updated_at; st.f.title = data.title;
  const row = C.D.filings.find((x) => x.id === st.f.id);
  if (row) row.title = data.title;
}

// ---------- Routes ----------
export const FLOW_ROUTES = [
  [/^\/dashboard\/new\/?$/, newPicker, 'filings'],
  [/^\/dashboard\/new\/([a-z-]+)\/?$/, newFlow, 'filings'],
  [/^\/dashboard\/f\/([0-9a-f-]{36})(?:\/([a-z]+))?\/?$/, flowView, 'filings'],
];

function newPicker() {
  const opts = Object.values(FLOWS);
  return `${top([['Filings', C.BASE + 'filings/'], ['New filing']])}${ph('New filing', C.BASE + 'filings/')}
  <div class="trk"><h1>What do you want to file?</h1><div class="dk-card tight" style="width:100%">${opts.map((fl) => {
    const p = priceOf(fl.slug);
    return `<a class="nx" href="${C.BASE}new/${fl.slug}/" data-link>${di('building', 18)}<span class="t"><b>${esc(fl.name)}</b><small>${p.total_ngn != null ? money(p.total_ngn) + ' · ' : ''}${esc(p.typical_time || '')}</small></span>${di('chevron', 16)}</a>`;
  }).join('')}</div></div>`;
}

// /dashboard/new/company/ — the draft is created on the first "Check availability"
function newFlow(slug) {
  const fl = FLOWS[slug];
  if (!fl) return newPicker();
  const st = { f: { id: null, filing_slug: slug, status: 'draft', payment_status: 'unpaid', data: {} }, d: {}, nc: null, docs: [], ev: [], step: 'name', isNew: true };
  W.cur = st;
  return wizard(st);
}

function flowView(id, step) {
  queueMicrotask(async () => {
    try {
      const st = await loadFiling(id);
      if (!st) { C.view.innerHTML = `${top([['Filings', C.BASE + 'filings/'], ['Not found']])}<div class="trk"><h1>Filing not found</h1><p>It may have been removed, or it belongs to another account.</p></div>`; return; }
      W.cur = st;
      paint(step);
      if (st.nc && ['queued', 'checking', 'awaiting_payment'].includes(st.nc.status)) poll(st);
    } catch (err) { C.view.innerHTML = `${top([['Filings', C.BASE + 'filings/']])}<div class="trk"><h1>We couldn’t load this filing</h1><p>${esc(friendly(err))}</p></div>`; }
  });
  return `${top([['Filings', C.BASE + 'filings/'], ['Loading…']])}<div class="mo-sk" role="status" aria-label="Loading"><i class="l1"></i><i class="l2"></i><div class="row"><i></i><i></i><i></i><i></i></div><i class="blk"></i></div>`;
}
function paint(step) {
  const st = W.cur;
  const fl = flowOf(st.f);
  if (st.f.status !== 'draft') { C.view.innerHTML = after(st); afterPaint(st); return; }
  const ids = fl.steps.map(([k]) => k);
  st.step = ids.includes(step) ? step : ids.includes(st.f.step) ? st.f.step : 'name';
  C.view.innerHTML = wizard(st);
  afterPaint(st);
}
function afterPaint(st) {
  tick(st);
  C.drawSide?.();
  const first = $('.wz-form [autofocus]');
  if (first) first.focus({ preventScroll: true });
}
function stepHref(st, k) { return `${C.BASE}f/${st.f.id}/${k}/`; }

// ---------- Wizard frame ----------
function stepState(st, k) {
  const d = st.d;
  const own = flowOf(st.f).state?.(st, k); if (own !== undefined) return own;
  switch (k) {
    case 'name': return d.reserved_name ? 'done' : st.nc?.status === 'queried' ? 'warn' : '';
    case 'details': return d.activity && d.share_capital ? 'done' : '';
    case 'address': return d.address?.street ? 'done' : '';
    case 'directors': return d.directors?.length ? 'done' : '';
    case 'secretary': return d.secretary?.mode ? 'done' : '';
    case 'shareholders': return d.shareholders?.length && allocated(d) === shares(d) ? 'done' : '';
    case 'witness': return d.witness?.name ? 'done' : '';
    case 'bank': return d.bank?.bank ? 'done' : '';
    case 'review': return d.signed ? 'done' : '';
    case 'payment': return st.f.payment_status !== 'unpaid' ? 'done' : '';
    default: return '';
  }
}
function wizard(st) {
  const fl = flowOf(st.f);
  const steps = fl.steps.filter(([k]) => k !== 'bank' || !st.d.bank_hidden);
  const rail = steps.map(([k, t]) => {
    const s = stepState(st, k);
    const cur = k === st.step;
    const can = !st.isNew;
    return `<${can ? `a href="${stepHref(st, k)}" data-link` : 'button type="button" disabled'} class="wz-step ${cur ? '' : s}"${cur ? ' aria-current="step"' : ''}><span class="dot">${!cur && s === 'done' ? di('check', 11) : !cur && s === 'warn' ? '!' : ''}</span>${esc(t)}</${can ? 'a' : 'button'}>`;
  }).join('');
  const fv = flowOf(st.f).views || {};
  const body = (fv[st.step] || VIEWS[st.step] || VIEWS.name)(st);
  return `${top([['Filings', C.BASE + 'filings/'], [typeof fl.crumb === 'function' ? fl.crumb(st) : fl.crumb]], `<a class="dk-ask" href="${C.BASE}ask/" data-link>${di('spark', 15)}Ask Encirco</a><button class="b b-line" type="button" data-w="save"${st.isNew ? ' disabled' : ''}>Save draft</button>`)}
  ${ph(typeof fl.crumb === 'function' ? fl.crumb(st) : fl.crumb, C.BASE + 'filings/')}
  <div class="wz" data-wz>
    <nav class="wz-steps" aria-label="Steps"><h2>${esc(fl.name)}</h2>${rail}</nav>
    <form class="wz-form${body.g16 ? ' g16' : ''}" data-wform="${st.step}" novalidate>${body.html}</form>
    <aside class="wz-sum" aria-label="Order summary">${summary(st)}</aside>
  </div>`;
}
function summary(st) {
  const fl = flowOf(st.f);
  const p = st.f.filing_prices || priceOf(fl.slug);
  const lines = (p.lines?.length ? p.lines : [['Encirco fee', p.encirco_fee_ngn], ['Government fee', p.gov_fee_ngn], ['VAT (7.5%)', p.vat_ngn]]).map(([t, n]) => [t, typeof n === 'string' ? n : n === 0 ? 'Free' : money(n)]);
  if (st.d.secretary?.mode === 'encirco') lines.push(['Company secretary (1 year)', money(60000)]);
  if (st.d.bank?.bank && st.d.bank.bank !== 'skip') lines.push(['Business bank account', 'Free']);
  const total = (p.total_ngn || 0) + extras(st.d);
  const ps = st.f.payment_status;
  const due = ps !== 'unpaid' && st.f.amount_ngn != null && total > st.f.amount_ngn ? total - st.f.amount_ngn : 0;
  // Figma C1/C11/C12/NR1: grey "Pay" on early steps, blue "Continue to payment" on Review, blue "Pay" on Payment, green "Paid ✓" once paid
  const btn = (due ? `<div class="dk-kv"><span>Balance due</span><span class="dk-amber">${money(due)}</span></div>` : '') + (fl.sumBtn?.(st, total) ?? (ps === 'paid' ? `<button class="b b-paid b-full" type="button" disabled>Paid ${money(st.f.amount_ngn ?? total)} ✓</button>`
    : ps === 'awaiting' ? `<button class="b b-soft b-full" type="button" disabled>Payment requested</button>`
      : st.step === 'review' ? `<button class="b b-blue b-full" type="button" data-w="paynow">Continue to payment</button>`
        : st.step === 'payment' ? `<button class="b b-blue b-full" type="button" data-w="paynow"${st.d.signed ? '' : ' disabled'}>Pay ${money(total)}</button>`
          : `<button class="b ${st.step === 'name' && st.d.prechecked ? 'b-blue' : 'b-soft b-quiet'} b-full" type="button" data-w="paynow"${st.isNew ? ' disabled' : ''}>Pay ${money(total)}</button>`));
  // BK1–BK3: the bank steps show the totals only, with the bank-fees note in place of "Need a hand?"
  const bank = st.step === 'bank';
  return `<div class="wz-order"><h2 class="dk-h2">Order summary</h2>
    ${lines.map(([t, v]) => `<div class="dk-kv"><span>${esc(t)}</span><span>${esc(v)}</span></div>`).join('')}
    <div class="dk-div"></div><div class="dk-kv tot"><span>Total</span><span>${money(total)}</span></div>
    ${bank ? '' : `${btn}<p class="wal">${di('wallet', 14)}${ps === 'awaiting' ? 'Encirco confirms payment, then we start' : 'Wallet balance ₦0'}</p>`}</div>
  ${bank ? `<p class="wz-note">${di('shield', 16)}<span>Opening the account through Encirco is free. The bank sets its own charges, minimum balance and card fees.</span></p>`
    : `<a class="dk-co grey" href="/contact/">${di('message', 16)}<span class="t"><b>Need a hand?</b><p>${esc(fl.help || 'A company secretary replies in ~5 min')}</p></span></a>`}`;
}
const extras = (d) => (d.secretary?.mode === 'encirco' ? 60000 : 0);
const shares = (d) => Number(String(d.shares || '').replace(/\D/g, '')) || 0;
const allocated = (d) => (d.shareholders || []).reduce((s, x) => s + (Number(x.shares) || 0), 0);
const foot = (st, next = 'Continue', opts = {}) => `<div class="wz-foot">${opts.noBack ? '' : `<a class="b b-line" href="${stepHref(st, prevStep(st))}" data-link>${di('arrowl', 16)}Back</a>`}<span class="sp"></span><span class="msg" data-wmsg role="alert"></span><button class="b ${opts.blue ? 'b-blue' : 'b-dark'}" type="submit"${opts.disabled ? ' disabled' : ''}>${esc(next)}</button></div>`;
function prevStep(st) { const ids = flowOf(st.f).steps.map(([k]) => k); return ids[Math.max(0, ids.indexOf(st.step) - 1)]; }
function nextStep(st) { const ids = flowOf(st.f).steps.map(([k]) => k); return ids[Math.min(ids.length - 1, ids.indexOf(st.step) + 1)]; }
const field = (label, input, hint = '', cls = '') => `<div class="dk-field ${cls}"><label>${label}</label>${input}${hint}</div>`;
const inp = (name, val, attrs = '', extra = '') => `<div class="dk-in">${extra.startsWith('<span class="pre"') ? extra : ''}<input name="${name}" value="${esc(val ?? '')}" ${attrs}>${extra.startsWith('<span class="pre"') ? '' : extra}</div>`;
const sel = (name, val, opts, ph_ = 'Select') => `<div class="dk-in"><select name="${name}" required><option value="" disabled${val ? '' : ' selected'}>${esc(ph_)}</option>${opts.map((o) => { const [v, t] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}"${String(v) === String(val) ? ' selected' : ''}>${esc(t)}</option>`; }).join('')}</select>${di('updown', 14)}</div>`;

// ---------- Step views ----------
const VIEWS = {};

// C1–C4 + NR0–NR3: the name
VIEWS.name = (st) => {
  const d = st.d;
  const nc = st.nc;
  const locked = nc && ['queued', 'checking', 'reserved', 'awaiting_payment'].includes(nc.status);
  const n1 = d.names?.[0] || '', n2 = d.names?.[1] || '';
  const bad = d.precheck_err;
  const form = `<div class="wz-head"><h1>Choose your company name</h1><p>Give us two options in order of preference. We’ll check both against the CAC register.</p></div>
  <div class="dk-card">
    ${field('Proposed name 1', `<div class="dk-in${bad?.[0] ? ' bad' : ''}"><input name="n1" value="${esc(n1)}" placeholder="e.g. Lagos Bakehouse" maxlength="120" autocomplete="off" required${locked ? ' readonly' : ' autofocus'} aria-describedby="n1e"><span class="sfx">LIMITED</span></div>`, bad?.[0] ? `<p class="dk-err" id="n1e">${esc(bad[0])}</p>` : '')}
    ${field('Proposed name 2', `<div class="dk-in${bad?.[1] ? ' bad' : ''}"><input name="n2" value="${esc(n2)}" placeholder="A backup in case name 1 is taken" maxlength="120" autocomplete="off"${locked ? ' readonly' : ''}><span class="sfx">LIMITED</span></div>`, bad?.[1] ? `<p class="dk-err">${esc(bad[1])}</p>` : '')}
    ${field('Nature of business', sel('nature', d.activity, ACTIVITIES.map(([t]) => t), 'Select industry'))}
  </div>`;
  let below = '';
  let btn = '';
  if (!d.prechecked && !nc) {
    below = bad ? suggestionsCard(d) : `<div class="dk-co">${di('spark', 16)}<span class="t"><b>Tip from Encirco</b><p>Names that describe what you do (e.g. “Bakehouse”) are approved faster than invented words.</p></span></div>`;
    btn = `<div class="wz-foot"><span class="sp"></span><span class="msg" data-wmsg role="alert"></span><button class="b b-dark" type="submit" data-w-sub="check"${n1.trim() ? '' : ' disabled'}>${bad ? 'Check again' : 'Check availability'}</button></div>`;
  } else if (!nc || nc.status === 'awaiting_payment' && st.f.payment_status === 'unpaid') {
    below = checksCard(d) + payFirst(st);
  } else if (nc.status === 'awaiting_payment' || ['queued', 'checking'].includes(nc.status)) {
    below = timerBox(st);
    btn = `<div class="wz-foot"><span class="sp"></span><a class="b b-blue" href="${stepHref(st, 'details')}" data-link>Continue while we check</a></div>`;
  } else if (nc.status === 'reserved') {
    below = `<div class="nc-box ok"><div class="nc-top">${ring(1, `<b>${di('check', 26)}</b>`)}<div class="t"><b>Name reserved — ${esc(nc.reserved_name)}</b><p>Confirmed in ${dur(nc.timer_started_at, nc.decided_at)}${nc.reservation_no ? ` · reservation ${esc(nc.reservation_no)}` : ''} · held for 60 days</p></div></div>
      <div class="nc-act"><span>We saved the reservation to this filing${st.docs.some((x) => x.kind === 'name_slip') ? ' and to Vault' : ''}.</span><a class="b b-blue b-sm" href="${stepHref(st, 'details')}" data-link>Continue</a></div></div>`;
  } else if (nc.status === 'queried') {
    below = `<div class="nc-box bad"><div class="nc-top">${ring(stopped(nc), `<b>${di('close', 26)}</b>`)}<div class="t"><b>Name not available — timer stopped at ${dur(nc.timer_started_at, nc.decided_at)}</b><p>Checked by an Encirco agent. You’ve already paid — retries are free. Pick a suggestion or try a new name and the 5-minute check restarts.</p></div></div>
      ${nc.reason ? `<div class="nc-q"><small>${di('message', 14)}Reason from ${esc(nc.agent_name || 'Encirco')} · Encirco name desk</small><p>${esc(nc.reason)}</p></div>` : ''}
      ${nc.suggestions?.length ? `<div class="nc-chips">${nc.suggestions.map((s) => `<button class="nc-chip ai" type="button" data-w="usename" data-n="${esc(s)}">${di('spark', 14)}${esc(s)}</button>`).join('')}</div>` : ''}
      <div class="nc-act f"><span>Suggestions were pre-checked — usually confirmed in under a minute.</span><button class="b b-blue b-sm" type="submit" data-w-sub="retry">Try another name</button></div></div>`;
  }
  return { html: form + below + btn };
};
function suggestionsCard(d) {
  const sug = suggest(d.names?.[0] || '', d.category);
  return `<div class="dk-card muted" style="gap:12px"><h2 class="dk-h2" style="display:flex;gap:8px;align-items:center">${di('spark', 16, 'dk-blue')}Encirco suggests</h2>
    <div class="nc-chips">${sug.map((s) => `<button class="nc-chip" type="button" data-w="usename" data-n="${esc(s)}">${esc(s)}${di('checkc', 14)}</button>`).join('')}</div></div>`;
}
function checksCard(d) {
  const rows = d.prechecked || [];
  return `<div class="dk-card" style="gap:4px"><div class="nc-rows">${rows.map(([t, r, ok]) => `<div class="nc-row">${di(ok ? 'checkc' : 'alert', 18, ok ? 'ok' : 'bad')}<span>${esc(t)}</span><small>${esc(r)}</small></div>`).join('')}
    <div class="nc-row">${di('clock', 18, 'wait')}<span>CAC register search</span><small>By the Encirco name desk after payment</small></div></div></div>`;
}
function payFirst(st) {
  const p = st.f.filing_prices || priceOf(flowOf(st.f).slug);
  const total = (p.total_ngn || 0) + extras(st.d);
  return `<div class="nc-box pay"><div class="nc-top ic"><span class="nc-lock">${di('lock', 20)}</span><div class="t"><b>Pay to start your name check</b><p>Your 5-minute check starts the moment payment clears. If the name isn’t available, retries are free.</p></div></div>
    ${payMethods(st)}
    <div class="pay-lines"><div><span>Name reservation (CAC)</span><span>included</span></div><div><span>${esc(flowOf(st.f).name)}</span><span>${money(total)}</span></div><div class="t"><span>Due now</span><span>${money(total)}</span></div></div>
    <div class="pay-ft">${di('shield', 14)}<span>Full refund if you cancel before we file with CAC.</span><button class="b b-blue b-sm" type="submit" data-w-sub="pay">Pay ${money(total)} & start check</button></div></div>`;
}
function payMethods(st, big) {
  const m = st.d.pay_method || 'transfer';
  const opts = [['wallet', 'Wallet', 'wallet', '₦0 · fund it first', true], ['card', 'Card', 'card', 'We send a secure link', false], ['transfer', 'Transfer', 'building', 'To Encirco’s account', false]];
  if (big) {
    const desc = { wallet: 'Balance ₦0 · fund your wallet first', card: 'Visa, Mastercard, Verve · we send a secure payment link', transfer: 'Pay to Encirco’s account · details by email' };
    return `<div class="pm-list" role="radiogroup" aria-label="Pay with">${opts.map(([k, t, icon, , off]) => `<label class="pm"><span class="dk-tile">${di(icon, 18)}</span><span class="t"><b>${k === 'wallet' ? 'Encirco wallet' : k === 'transfer' ? 'Bank transfer' : t}</b><small>${desc[k]}</small></span><input class="dk-radio" type="radio" name="pay" value="${k}"${m === k ? ' checked' : ''}${off ? ' disabled' : ''}></label>`).join('')}</div>`;
  }
  return `<div class="pay-methods" role="radiogroup" aria-label="Pay with">${opts.map(([k, t, icon, s, off]) => `<label class="pay-m"><input type="radio" name="pay" value="${k}"${m === k ? ' checked' : ''}${off ? ' disabled' : ''}><span>${di(icon, 14)}${t}</span><small>${s}</small></label>`).join('')}</div>`;
}
const ring = (frac, center) => `<div class="nc-ring"><svg viewBox="0 0 72 72" width="72" height="72"><circle class="bg" cx="36" cy="36" r="33"/><circle class="fg" cx="36" cy="36" r="33" stroke-dasharray="207.3" stroke-dashoffset="${(207.3 * (1 - frac)).toFixed(1)}" data-ringfg/></svg><div class="c">${center}</div></div>`;
const stopped = (nc) => (nc.timer_started_at && nc.decided_at ? Math.min(1, Math.max(0.05, (new Date(nc.decided_at) - new Date(nc.timer_started_at)) / 300000)) : 1);
function dur(a, b) { if (!a || !b) return '—'; const s = Math.max(0, Math.round((new Date(b) - new Date(a)) / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
function timerBox(st) {
  const nc = st.nc;
  const waiting = nc.status === 'awaiting_payment';
  const names = nc.names.map((n, i) => `<div>${waiting ? di('clock', 14, 'dk-faint') : nc.status === 'checking' && i === 0 ? spin(14) : nc.status === 'checking' ? di('checkc', 14, 'dk-green') : spin(14)}<span>${i + 1} · ${esc(n)} ${esc(nc.suffix)}</span><small>${waiting ? 'Waiting for payment' : nc.status === 'checking' ? (i === 0 ? 'Agent reviewing' : 'Auto-check passed') : 'Queued for the name desk'}</small></div>`).join('');
  const paidAt = st.f.paid_at || nc.timer_started_at;
  return `<div class="nc-box" data-timer="${esc(nc.timer_started_at || '')}"><div class="nc-top">${ring(waiting ? 1 : 1, waiting ? `${di('clock', 22)}` : '<b data-tleft>5:00</b><small>left</small>')}<div class="t"><b>${waiting ? 'Payment requested — we’ll start when it clears' : 'Payment received — checking your names'}</b><p>${waiting ? `We recorded your ${esc(st.f.payment_method || '')} payment request. Encirco confirms it by email, then the 5-minute check starts. You can keep filling the next steps.` : 'We’ll confirm in under 5 minutes. You can keep filling the next steps — we’ll notify you.'}</p></div></div>
    <div class="nc-bars"><div class="${waiting ? 'half' : 'on'}"><i></i>${waiting ? 'Payment requested' : `Paid · ${clock(paidAt)}`}</div><div class="${waiting ? 'off' : 'on'}"><i></i>Auto-check</div><div class="${nc.status === 'checking' ? 'half' : 'off'}"><i></i>Agent review</div><div class="off"><i></i>Result</div></div>
    <div class="nc-names">${names}</div></div>`;
}
// countdown for NR1
function tick(st) {
  clearInterval(W.tk);
  const box = $('[data-timer]');
  if (!box || !box.dataset.timer) return;
  const start = new Date(box.dataset.timer).getTime();
  const upd = () => {
    const left = Math.max(0, 300 - (Date.now() - start) / 1000);
    const el = $('[data-tleft]', box); if (!el) return clearInterval(W.tk);
    el.textContent = left > 0 ? `${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}` : 'Soon';
    $('[data-ringfg]', box)?.setAttribute('stroke-dashoffset', (207.3 * (1 - left / 300)).toFixed(1));
  };
  upd(); W.tk = setInterval(upd, 1000);
}
// poll the name desk while a check is running
function poll(st) {
  clearTimeout(W.pl);
  W.pl = setTimeout(async () => {
    if (W.cur !== st || !location.pathname.includes(st.f.id)) return;
    const { data } = await sb.from('enc_name_checks').select('*').eq('id', st.nc.id).maybeSingle();
    const { data: f } = await sb.from('enc_filings').select('payment_status, paid_at, data').eq('id', st.f.id).maybeSingle();
    if (data && (data.status !== st.nc.status || f?.payment_status !== st.f.payment_status)) {
      st.nc = data; Object.assign(st.f, { payment_status: f.payment_status, paid_at: f.paid_at });
      const row = C.D.filings.find((x) => x.id === st.f.id); if (row) Object.assign(row, { name_check: data, payment_status: f.payment_status });
      if (f.data?.reserved_name) st.d.reserved_name = f.data.reserved_name;
      if (data.status === 'reserved') C.toast(`${data.reserved_name} is reserved.`);
      if (data.status === 'queried') C.toast('Your name needs another try — retries are free.');
      const step = st.step; paint(step);
    }
    if (st.nc && ['queued', 'checking', 'awaiting_payment'].includes(st.nc.status)) poll(st);
  }, 8000);
}

// C5
VIEWS.details = (st) => {
  const d = st.d;
  const act = ACTIVITIES.find(([t]) => t === d.activity);
  return { html: `<div class="wz-head"><h1>Tell us about the business</h1><p>This goes into your Memorandum and Articles of Association (MEMART).</p></div>
  <div class="dk-card">
    ${field('Principal activity', sel('activity', d.activity, ACTIVITIES.map(([t]) => t)), `<p class="dk-hint" data-isic>${act ? `ISIC ${act[1]} · ${esc(act[3])}` : 'Pick the closest match. CAC uses the ISIC classification.'}</p>`)}
    ${field('Describe what the company does', `<div class="dk-in"><textarea name="description" rows="3" maxlength="600" placeholder="What you sell, to whom and where" required>${esc(d.description || '')}</textarea></div>`)}
    <div class="dk-row2">
      ${field('Share capital', `<div class="dk-in"><span class="pre">₦</span><input name="share_capital" inputmode="numeric" value="${esc(fmtNum(d.share_capital || 1000000))}" required data-num></div>`, '<p class="dk-hint">Minimum ₦100,000</p>')}
      ${field('Number of shares', `<div class="dk-in"><input name="shares" inputmode="numeric" value="${esc(fmtNum(d.shares || d.share_capital || 1000000))}" required data-num></div>`, `<p class="dk-hint" data-pershare>${perShare(d.share_capital || 1000000, d.shares || d.share_capital || 1000000)}</p>`)}
    </div>
    ${field('Company email', inp('email', d.email || '', 'type="email" maxlength="120" placeholder="hello@yourcompany.ng" required autocomplete="email"'))}
  </div>
  <div class="dk-co">${di('file', 16)}<span class="t"><b>Objects clause drafted for you</b><p>Encirco drafts ${objectsFor(act?.[2]).length} standard objects for ${act ? esc(act[0].toLowerCase()) : 'your business'}. You can read them in Review.</p></span></div>
  ${foot(st)}` };
};
const fmtNum = (n) => Number(String(n).replace(/\D/g, '') || 0).toLocaleString('en-NG');
const perShare = (cap, n) => { const c = Number(String(cap).replace(/\D/g, '')), s = Number(String(n).replace(/\D/g, '')); return c && s ? `₦${(c / s).toLocaleString('en-NG', { maximumFractionDigits: 2, minimumFractionDigits: 2 })} per share` : ''; };

// C6
VIEWS.address = (st) => {
  const a = st.d.address || {};
  const virt = a.mode === 'virtual';
  return { html: `<div class="wz-head"><h1>Registered office address</h1><p>This is where CAC and the courts will send official letters. It must be in Nigeria.</p></div>
  <div class="dk-seg" role="tablist"><button type="button" role="tab" aria-selected="${!virt}" data-w="addrmode" data-m="own">My own address</button><button type="button" role="tab" aria-selected="${virt}" data-w="addrmode" data-m="virtual">Encirco virtual office</button></div>
  ${virt ? `<div class="dk-co">${di('building', 16)}<span class="t"><b>Encirco virtual office</b><p>Use our Lagos office as your registered address. We receive and scan your official letters into Vault. ₦60,000 a year, billed after incorporation. Our team confirms the address with you before filing.</p></span></div><input type="hidden" name="mode" value="virtual">` : `<div class="dk-card">
    ${field('Street address', inp('street', a.street, 'maxlength="160" required autocomplete="address-line1" placeholder="e.g. 14 Admiralty Way" autofocus'))}
    <div class="dk-row2">${field('City / town', inp('city', a.city, 'maxlength="80" required autocomplete="address-level2"'))}${field('LGA', (a.state || 'Lagos') === 'Lagos' ? sel('lga', a.lga, LAGOS_LGAS, 'Select LGA') : inp('lga', a.lga, 'maxlength="80" required'))}</div>
    <div class="dk-row2">${field('State', sel('state', a.state || 'Lagos', STATES))}${field('Postcode', inp('postcode', a.postcode, 'inputmode="numeric" maxlength="6" pattern="[0-9]{6}" placeholder="6 digits"'))}</div>
    <label class="dk-check"><input type="checkbox" name="head_office"${a.head_office !== false ? ' checked' : ''}>Use this as the head office address too</label>
  </div>`}
  ${foot(st)}` };
};

// C7 (+ C8 sheet)
VIEWS.directors = (st) => {
  const ds = ensureDirectors(st);
  const waiting = ds.find((x) => !x.me && docState(st, x).missing.length);
  return { html: `<div class="wz-head"><h1>Directors</h1><p>A private company needs at least one director aged 18+. Each director signs the statement of compliance.</p></div>
  ${ds.map((x) => personCard(st, x)).join('')}
  <button class="pp-add" type="button" data-w="adddir">${di('plus', 16)}Add another director</button>
  ${waiting ? `<div class="dk-co amber">${di('clock', 16)}<span class="t"><b>${esc(x1(waiting))} hasn’t uploaded ${waiting.gender === 'Male' ? 'his' : waiting.gender === 'Female' ? 'her' : 'their'} ID yet</b><p>${waiting.email ? `Send ${esc(waiting.first)} the invite link — email sending is paused, so copy it and send it to them yourself.` : 'Upload it for them from the card above.'} You can continue — we’ll hold submission until it’s in.</p></span>${waiting.email ? `<button class="b b-line b-sm" type="button" data-w="copyinvite" data-id="${waiting.id}">Copy link</button>` : ''}</div>` : ''}
  ${foot(st)}` };
};
const x1 = (p) => `${p.first || ''} ${p.last || ''}`.trim() || p.email || 'This director';
function ensureDirectors(st) {
  if (!st.d.directors) {
    const p = C.D.profile;
    const [first, ...rest] = (p.full_name || '').split(/\s+/);
    st.d.directors = [{ id: uid(), me: true, first: first || '', last: rest.join(' '), role: 'Managing director', email: C.D.user.email, phone: p.phone || '' }];
  }
  return st.d.directors;
}
const DOCS = [['nin', 'NIN'], ['signature', 'Signature'], ['photo', 'Passport photo']];
function docState(st, p) {
  const have = DOCS.map(([k]) => st.docs.find((x) => x.person === p.id && x.kind === k));
  return { have, missing: DOCS.filter((_, i) => !have[i]).map(([k]) => k), verified: have.every((x) => x?.verified) };
}
function personCard(st, p) {
  const s = docState(st, p);
  const pill = s.verified ? `<span class="pl g">${di('checkc', 14)}Verified</span>` : s.missing.length ? `<span class="pl">${di('clock', 14)}${p.invited ? 'Waiting for ID' : 'Documents needed'}</span>` : `<span class="pl b">${di('clock', 14)}In review</span>`;
  return `<div class="pp-card"><div class="pp-h"><span class="dk-av g">${esc((p.first || p.email || '?')[0].toUpperCase())}</span><span class="t"><b>${esc(x1(p))}</b><small>${esc(p.role || 'Director')}${p.me ? ' · You' : p.invited ? ' · Invited' : ''}</small></span>${pill}<button class="dk-icb" type="button" data-w="editdir" data-id="${p.id}" aria-label="Edit ${esc(x1(p))}">${di('more', 18)}</button></div>
    <div class="pp-docs">${DOCS.map(([k, t], i) => `<span class="pp-doc${s.have[i] ? ' ok' : ''}">${di(s.have[i] ? 'check' : 'clock', 14)}${t}</span>`).join('')}</div></div>`;
}
function dirSheet(st, p) {
  const isNew = !p;
  p = p || { id: uid(), first: '', last: '', role: 'Director' };
  const tab = W.dirTab || 'self';
  const s = docState(st, p);
  const up = (k, t) => {
    const doc = s.have[DOCS.findIndex(([x]) => x === k)];
    return doc ? `<div class="up-row"><span class="dk-tile">${di('file', 18)}</span><span class="t"><b>${esc(doc.name)}</b><small>${kb(doc.size_bytes)} · ${doc.verified ? 'Verified by Encirco' : 'Uploaded · Encirco checks it'}</small></span>${di('checkc', 18, 'dk-green')}<button class="dk-icb" type="button" data-w="deldoc" data-doc="${doc.id}" aria-label="Remove ${esc(t)}">${di('trash', 18)}</button></div>`
      : `<label class="up-row drop"><span class="dk-tile">${di('upload', 18)}</span><span class="t"><b>${esc(t)}</b><small>PDF, JPG or PNG · up to 10 MB</small></span><span class="b b-line b-sm">Browse</span><input type="file" accept="application/pdf,image/png,image/jpeg,image/webp" data-up="${k}" data-person="${p.id}"></label>`;
  };
  return `<form class="dk-sheet" data-dirform="${p.id}" data-new="${isNew ? 1 : ''}" novalidate>
    <div class="h"><h2 id="dk-sheet-h">${isNew ? 'Add director' : esc(x1(p))}</h2><button class="dk-icb" type="button" data-w="closesheet" aria-label="Close">${di('close', 20)}</button></div>
    ${p.me ? '' : `<div class="dk-seg" role="tablist"><button type="button" role="tab" aria-selected="${tab === 'self'}" data-w="dirtab" data-t="self">Fill it myself</button><button type="button" role="tab" aria-selected="${tab === 'invite'}" data-w="dirtab" data-t="invite">Invite by email</button></div>`}
    ${tab === 'invite' && !p.me ? `<div class="dk-row2">${field('First name', inp('first', p.first, 'required maxlength="60"'))}${field('Surname', inp('last', p.last, 'maxlength="60"'))}</div>
      ${field('Email', inp('email', p.email, 'type="email" required maxlength="120"'))}
      <div class="dk-co">${di('link', 16)}<span class="t"><b>They fill in their own details</b><p>We create a secure link for ${p.first ? esc(p.first) : 'them'} to add their NIN, photo and signature. Email sending is paused, so copy the link and send it yourself.</p></span></div>`
    : `<div class="dk-row2">${field('First name', inp('first', p.first, 'required maxlength="60" autocomplete="given-name"'))}${field('Surname', inp('last', p.last, 'required maxlength="60" autocomplete="family-name"'))}</div>
      <div class="dk-row2">${field('Date of birth', `<div class="dk-in">${di('calendar', 16)}<input name="dob" type="date" value="${esc(p.dob || '')}" required max="${new Date(Date.now() - 18 * 365.25 * 864e5).toISOString().slice(0, 10)}"></div>`)}${field('Gender', sel('gender', p.gender, ['Female', 'Male']))}</div>
      ${field('NIN', `<div class="dk-in mono"><input name="nin" value="${esc(p.nin || '')}" inputmode="numeric" maxlength="11" pattern="[0-9]{11}" placeholder="11 digits" required autocomplete="off"></div>`, '<p class="dk-hint">Encirco checks it with NIMC before filing.</p>')}
      ${field('Residential address', inp('address', p.address, 'required maxlength="200" autocomplete="street-address"'))}
      ${field('Phone', inp('phone', p.phone, 'type="tel" maxlength="20" autocomplete="tel" placeholder="+234…"'))}
      <span class="lb">Documents</span>${DOCS.map(([k]) => up(k, { nin: 'NIN slip or passport', signature: 'Signature (photo of it on white paper)', photo: 'Passport photo' }[k])).join('')}`}
    <p class="dk-err" data-smsg role="alert"></p>
    <div class="ft">${!isNew && !p.me ? `<button class="b b-ghost" type="button" data-w="removedir" data-id="${p.id}" style="margin-right:auto">Remove</button>` : ''}<button class="b b-line" type="button" data-w="closesheet">Cancel</button><button class="b b-dark" type="submit">${isNew ? (tab === 'invite' ? 'Create invite' : 'Add director') : 'Save'}</button></div>
  </form>`;
}
const kb = (n) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round((n || 0) / 1024))} KB`);

// C9
VIEWS.secretary = (st) => {
  const s = st.d.secretary || { mode: 'encirco' };
  const opt = (k, icon, t, p, pr) => `<label class="opt"><input type="radio" name="mode" value="${k}"${s.mode === k ? ' checked' : ''}><span class="top"><span class="dk-tile" style="width:32px;height:32px">${di(icon, 16)}</span><span class="ck">${di('check', 11)}</span></span><b>${t}</b><p>${p}</p><span class="pr">${pr}</span></label>`;
  return { html: `<div class="wz-head"><h1>Company secretary</h1><p>Optional for small private companies under CAMA 2020, but recommended. They keep your statutory books and file returns.</p></div>
  <div class="opt-list" role="radiogroup" aria-label="Company secretary">
    ${opt('encirco', 'briefcase', 'Use an Encirco company secretary', 'A licensed secretary handles minutes, registers and annual filings for your first year.', '₦60,000 / year')}
    ${opt('own', 'user', 'Appoint my own secretary', 'Add an individual or firm. They’ll receive a link to accept the appointment.', 'Free')}
    ${opt('skip', 'clock', 'Skip for now', 'You can appoint a secretary later from your company page.', '—')}
  </div>
  <div data-ownsec${s.mode === 'own' ? '' : ' hidden'} class="dk-card">${field('Secretary’s full name or firm', inp('sname', s.name, 'maxlength="120"'))}${field('Email', inp('semail', s.email, 'type="email" maxlength="120"'))}</div>
  ${foot(st)}` };
};

// C10
VIEWS.shareholders = (st) => {
  const d = st.d;
  const total = shares(d) || 1000000;
  if (!d.shareholders?.length) {
    const ds = ensureDirectors(st);
    const each = Math.floor(total / ds.length);
    d.shareholders = ds.map((x, i) => ({ id: uid(), dir: x.id, name: x1(x), kind: 'person', shares: i === 0 ? total - each * (ds.length - 1) : each }));
  }
  const al = allocated(d);
  const rows = d.shareholders.map((s, i) => `<tr><td><span class="n"><i style="background:${COLORS[i % COLORS.length]}"></i>${esc(s.name)}${s.kind === 'company' ? ' <small class="dk-muted">(company)</small>' : ''}</span></td><td>Ordinary</td><td><label class="sr" for="sh-${s.id}">Shares for ${esc(s.name)}</label><input id="sh-${s.id}" inputmode="numeric" value="${fmtNum(s.shares)}" data-sh="${s.id}"></td><td data-pct="${s.id}">${pct(s.shares, total)}</td><td><button class="dk-icb" type="button" data-w="delsh" data-id="${s.id}" aria-label="Remove ${esc(s.name)}">${di('close', 16)}</button></td></tr>`).join('');
  return { html: `<div class="wz-head"><h1>Shareholders</h1><p>Split the ${total.toLocaleString('en-NG')} ordinary shares. Shareholders can be your directors, other people or companies.</p></div>
  <div class="dk-card" style="gap:14px"><div class="sh-split" data-split>${splitBar(d, total)}</div>
    <div class="sh-table"><table><thead><tr><th>Shareholder</th><th>Class</th><th>Shares</th><th>%</th><th><span class="sr">Remove</span></th></tr></thead><tbody>${rows}</tbody></table></div>
    <div class="dk-kv"><span>Allocated</span><span data-alloc style="font-weight:500;color:${al === total ? 'var(--gr)' : 'var(--am)'}">${al.toLocaleString('en-NG')} of ${total.toLocaleString('en-NG')}</span></div></div>
  <button class="pp-add h44" type="button" data-w="addsh">${di('plus', 16)}Add shareholder or corporate shareholder</button>
  ${foot(st)}` };
};
const pct = (n, t) => `${Math.round((n / t) * 1000) / 10}%`;
const splitBar = (d, t) => d.shareholders.map((s, i) => `<i style="width:${(s.shares / t) * 100}%;background:${COLORS[i % COLORS.length]}"></i>`).join('');

// Witness (CAC 1.1 needs a witness to the subscribers' signatures; no Figma frame, built from the same parts)
VIEWS.witness = (st) => {
  const w = st.d.witness || {};
  return { html: `<div class="wz-head"><h1>Witness</h1><p>Someone who isn’t a director or shareholder watches the signatures on the MEMART and signs too. A colleague, friend or neighbour is fine.</p></div>
  <div class="dk-card">
    <div class="dk-row2">${field('Full name', inp('name', w.name, 'required maxlength="120" autofocus'))}${field('Occupation', inp('occupation', w.occupation, 'required maxlength="80"'))}</div>
    ${field('Address', inp('address', w.address, 'required maxlength="200"'))}
    ${field('Phone', inp('phone', w.phone, 'type="tel" maxlength="20" placeholder="+234…"'))}
  </div>
  <div class="dk-co">${di('info', 16)}<span class="t"><b>When do they sign?</b><p>Right after the directors sign in Review. We send them a signing link — no printing.</p></span></div>
  ${foot(st)}` };
};

// BK1–BK3: the bank account (optional)
VIEWS.bank = (st) => {
  const b = st.d.bank || {};
  const sub = W.bankSub || (b.bank && b.bank !== 'skip' ? (b.consent ? 'kyc' : b.mandate ? 'kyc' : 'setup') : 'pick');
  if (sub === 'pick' || !b.bank || b.bank === 'skip') {
    const sel_ = b.bank || 'moniepoint';
    return { g16: true, html: `<div class="wz-head w s14"><h1>Open a business bank account</h1><p>Optional. Pick a bank now and we’ll send your documents the moment ${esc(coName(st))} is registered. Most accounts are ready within 2 working days of the certificate.</p></div>
    <div class="opt-list" style="gap:8px" role="radiogroup" aria-label="Bank">${BANKS.map(([k, n, s, tags, pop]) => `<label class="bank"><img src="/assets/img/bank-${k}.png" alt="" width="40" height="40"><span class="t"><span class="h">${esc(n)}${pop ? `<span class="pl b">${di('spark', 14)}Popular</span>` : ''}</span><small>${esc(s)}</small><span class="tags">${tags.map((t) => `<span>${esc(t)}</span>`).join('')}</span></span><input class="dk-radio" type="radio" name="bank" value="${k}"${sel_ === k ? ' checked' : ''}></label>`).join('')}
    <label class="bank skip"><span>I already have a bank, or I’ll do this later</span><input class="dk-radio" type="radio" name="bank" value="skip"${b.bank === 'skip' ? ' checked' : ''}></label></div>
    <div class="wz-foot"><a class="b b-ghost" href="${stepHref(st, prevStep(st))}" data-link>Back</a><span class="sp"></span><span class="msg" data-wmsg role="alert"></span><button class="b b-blue" type="submit" data-bankbtn>${sel_ === 'skip' ? 'Skip for now' : `Continue with ${esc(BANKS.find(([k]) => k === sel_)?.[1] || '')}`}</button></div>` };
  }
  const bk = BANKS.find(([k]) => k === b.bank);
  const ds = ensureDirectors(st);
  if (sub === 'setup') {
    return { g16: true, html: `<div class="wz-head w s14"><h1>Set up your ${esc(bk[1])} account</h1><p>We’ve filled this in from your incorporation. The bank uses it to open the account.</p></div>
    <div class="sig-row" style="background:var(--mu2);border:0"><img src="/assets/img/bank-${bk[0]}.png" alt="" width="28" height="28" style="border-radius:7px"><span class="t"><b>${esc(bk[1])} · ${esc(bk[2].split(' · ')[0])}</b></span><button class="b b-ghost b-sm" type="button" data-w="banksub" data-s="pick">Change bank</button></div>
    ${field('Account name', `<div class="dk-in lock"><input value="${esc(title(coName(st)))}" readonly aria-readonly="true">${di('lock', 16)}</div>`, '<p class="dk-hint">Must match your CAC registered name exactly</p>')}
    <div class="dk-field"><span class="lb">Signatories</span>${ds.map((x) => `<div class="sig-row"><span class="tl-dot done">${di('check', 11)}</span><span class="t"><b>${esc(x1(x))}</b><small>${esc(x.role || 'Director')}${shareOf(st, x) ? ` · ${shareOf(st, x)}` : ''}</small></span><small class="dk-muted">Debit card</small><input class="dk-toggle" type="checkbox" name="card_${x.id}" aria-label="Debit card for ${esc(x1(x))}"${b.cards?.[x.id] ?? x.me ? ' checked' : ''}></div>`).join('')}</div>
    ${field('Who must sign to move money?', sel('mandate', b.mandate || (ds.length > 1 ? 'any_both' : 'one'), [['one', 'Any one signatory'], ['any_both', 'Any one up to ₦1,000,000; both above'], ['all', 'All signatories together']]), '<p class="dk-hint">This becomes your account mandate</p>')}
    <div class="dk-row2">${field('Expected monthly turnover', sel('turnover', b.turnover || '1-5', [['0-1', 'Under ₦1M'], ['1-5', '₦1M – ₦5M'], ['5-20', '₦5M – ₦20M'], ['20+', 'Above ₦20M']]))}${field('Main use', sel('use', b.use || 'sales', [['sales', 'Sales and suppliers'], ['payroll', 'Payroll'], ['savings', 'Savings'], ['import', 'Imports and FX']]))}</div>
    <div class="wz-foot"><button class="b b-ghost" type="button" data-w="banksub" data-s="pick">Back</button><span class="sp"></span><span class="msg" data-wmsg role="alert"></span><button class="b b-blue" type="submit">Continue</button></div>` };
  }
  // kyc
  return { g16: true, html: `<div class="wz-head w s14"><h1>Verify signatories</h1><p>Banks need each signatory’s BVN. Everything else comes from your incorporation, so nobody fills a bank form twice.</p></div>
  ${ds.map((x) => { const v = b.bvn?.[x.id]; return `<div class="kyc-card"><div class="h"><span>${esc(x1(x))}</span>${v ? `<span class="pl g">${di('checkc', 14)}BVN added</span>` : `<span class="pl p">${di('alert', 14)}BVN needed</span>`}</div>
    ${v ? `<div class="r">${di('check', 14)}BVN ${esc(v.slice(0, 3))}•••••${esc(v.slice(-2))} · the bank matches it with NIBSS</div>` : ''}
    <div class="dk-in mono" style="${v ? '' : 'border-color:var(--bl)'}"><input name="bvn_${x.id}" inputmode="numeric" maxlength="11" pattern="[0-9]{11}" placeholder="${v ? 'Replace BVN' : 'Enter 11-digit BVN'}" autocomplete="off" aria-label="BVN for ${esc(x1(x))}"></div>
    ${x.me ? '' : `<p class="dk-hint">Or ask ${esc(x.first || 'them')} to add it from their invite link.</p>`}</div>`; }).join('')}
  <div class="doc-list"><b>Sent to ${esc(bk[1])} for you</b>
    <div>${di('file', 14)}<span>Certificate of incorporation</span><small>When CAC issues it</small></div><div>${di('file', 14)}<span>MEMART and CAC status report</span><small>When CAC issues it</small></div>
    <div>${di('file', 14)}<span>Board resolution to open an account</span><small>Drafted · ${ds.length > 1 ? 'all directors sign' : 'you sign'}</small></div><div>${di('file', 14)}<span>Directors’ IDs and passport photos</span><small>From incorporation</small></div><div>${di('file', 14)}<span>Proof of address</span><small>We’ll ask if Vault doesn’t have one</small></div></div>
  <label class="dk-check"><input type="checkbox" name="consent" required${b.consent ? ' checked' : ''}>I agree that Encirco can share these documents and signatories’ BVNs with ${esc(bk[1])} to open this account.</label>
  <div class="wz-foot"><button class="b b-ghost" type="button" data-w="banksub" data-s="setup">Back</button><span class="sp"></span><span class="msg" data-wmsg role="alert"></span><button class="b b-blue" type="submit">Continue to review</button></div>` };
};
const shortName = (st) => (st.d.reserved_name ? title(st.d.reserved_name).replace(/ Limited$/i, ' Ltd') : `${title(st.d.names?.[0] || '')}${flowOf(st.f).slug === 'company' ? ' Ltd' : ''}`);
const coName = (st) => `${st.d.reserved_name || (st.d.names?.[0] ? st.d.names[0].toUpperCase() + ' LIMITED' : 'your company')}`;
function shareOf(st, x) { const s = (st.d.shareholders || []).find((y) => y.dir === x.id); const t = shares(st.d); return s && t ? pct(s.shares, t) : ''; }

// C11
VIEWS.review = (st) => {
  const d = st.d;
  const a = d.address || {};
  const ds = d.directors || [];
  const t = shares(d) || 1;
  const sec = { encirco: 'Encirco Company Secretarial Services', own: d.secretary?.name || 'Your own secretary', skip: 'None for now' }[d.secretary?.mode] || '—';
  const missing = [];
  if (!d.reserved_name && !(st.nc && st.nc.status !== 'queried')) missing.push(['name', 'Company name']);
  if (!d.activity) missing.push(['details', 'Business details']);
  if (!a.street && a.mode !== 'virtual') missing.push(['address', 'Registered address']);
  if (!ds.length) missing.push(['directors', 'Directors']);
  if (allocated(d) !== shares(d)) missing.push(['shareholders', 'Shareholders']);
  if (!d.witness?.name) missing.push(['witness', 'Witness']);
  const card = (h, step, rows) => `<div class="rv-card"><div class="h"><span>${h}</span><a href="${stepHref(st, step)}" data-link>Edit</a></div>${rows.map(([k, v]) => `<div class="dk-kv"><span>${k}</span><span>${esc(v || '—')}</span></div>`).join('')}</div>`;
  return { html: `<div class="wz-head"><h1>Review your application</h1><p>Check everything before we prepare your documents for signing.</p></div>
  ${missing.length ? `<div class="dk-co amber">${di('alert', 16)}<span class="t"><b>A few things are missing</b><p>${missing.map(([k, n]) => `<a href="${stepHref(st, k)}" data-link>${n}</a>`).join(' · ')}</p></span></div>` : ''}
  ${card('Company', 'name', [['Name', coName(st) + (d.reserved_name ? '' : ' (being checked)')], ['Type', 'Private company limited by shares'], ['Activity', d.activity]])}
  ${card('Registered address', 'address', [['Address', a.mode === 'virtual' ? 'Encirco virtual office, Lagos' : [a.street, a.city, a.lga, a.state].filter(Boolean).join(', ')]])}
  ${card('People', 'directors', [['Directors', ds.map(x1).join(', ')], ['Secretary', sec], ['Shareholders', (d.shareholders || []).map((s) => `${s.name} ${pct(s.shares, t)}`).join(' · ')], ['Witness', d.witness?.name]])}
  ${d.bank?.bank && d.bank.bank !== 'skip' ? card('Business bank account', 'bank', [['Bank', BANKS.find(([k]) => k === d.bank.bank)?.[1]], ['Opens', 'When CAC issues the certificate']]) : ''}
  <div class="doc-card"><div class="h">${di('file', 16)}<b>MEMART.pdf</b><span>${esc(title(coName(st)))}</span><button type="button" data-w="memart">Preview${di('arrowne', 14)}</button></div>
    <div class="pv">${memart(st).slice(0, 3).map((l) => `<p>${esc(l)}</p>`).join('')}</div>
    <div class="ft">${d.signed ? `<span class="signed">${di('checkc', 16)}Signed by ${esc(d.signed.name)} · ${dmy(d.signed.at)}</span>` : `<button class="b b-line b-sm" type="button" data-w="sign"${missing.length ? ' disabled' : ''}>Sign document</button>`}<span class="sp"></span><a href="${C.BASE}vault/" data-link>View in Vault</a></div></div>
  ${foot(st, d.signed ? 'Continue' : 'Sign & continue', { blue: true, disabled: missing.length > 0 })}` };
};
function memart(st) {
  const d = st.d;
  const act = ACTIVITIES.find(([t]) => t === d.activity);
  const name = coName(st);
  const a = d.address || {};
  const total = shares(d) || 1000000, cap = Number(String(d.share_capital || 1000000).replace(/\D/g, ''));
  return [
    `1. The name of the company is ${name}.`,
    `2. The registered office will be situated in ${a.mode === 'virtual' ? 'Lagos' : a.state || 'Lagos'} State, Nigeria.`,
    `3. The objects for which the company is established are to carry on the business of ${(act?.[0] || 'trade').toLowerCase()}, and:`,
    ...objectsFor(act?.[2]).map((o, i) => `   (${String.fromCharCode(97 + i)}) ${o}`),
    '4. The liability of the members is limited by shares.',
    `5. The share capital of the company is ₦${cap.toLocaleString('en-NG')} divided into ${total.toLocaleString('en-NG')} ordinary shares of ₦${(cap / total).toFixed(2)} each.`,
    '6. We, the subscribers, wish to form a company under this memorandum and agree to take the shares set out against our names:',
    ...(d.shareholders || []).map((s) => `   ${s.name} — ${Number(s.shares).toLocaleString('en-NG')} ordinary shares`),
    `Witness: ${d.witness?.name || '—'}${d.witness?.occupation ? ', ' + d.witness.occupation : ''}`,
    '',
    'ARTICLES OF ASSOCIATION',
    'The regulations in Table A of the Companies Regulations 2021 apply to the company, except where changed below.',
    `Directors: the first directors are ${(d.directors || []).map(x1).join(', ') || '—'}.`,
  ];
}

// C12 / BK4
VIEWS.payment = (st) => {
  const ps = st.f.payment_status;
  const p = st.f.filing_prices || priceOf(flowOf(st.f).slug);
  const total = (p.total_ngn || 0) + extras(st.d);
  const ready = st.d.signed;
  return { html: `<div class="wz-head"><h1>Payment</h1><p>Pay the CAC fees and Encirco service fee in one go. We file within 1 hour of payment.</p></div>
  ${ps === 'unpaid' ? payMethods(st, true) : `<div class="pm-list"><div class="pm"><span class="dk-tile">${di(ps === 'paid' ? 'checkc' : 'clock', 18)}</span><span class="t"><b>${ps === 'paid' ? `Paid ${money(st.f.amount_ngn || total)}` : `Payment requested · ${money(st.f.amount_ngn || total)}`}</b><small>${ps === 'paid' ? `Confirmed ${st.f.paid_at ? dmy(st.f.paid_at) : ''}` : `By ${esc(st.f.payment_method || 'transfer')} · Encirco confirms it by email`}</small></span></div></div>`}
  ${!ready ? `<div class="dk-co amber">${di('alert', 16)}<span class="t"><b>Sign the documents first</b><p><a href="${stepHref(st, 'review')}" data-link>Go to Review</a> and sign the MEMART. Then you can submit.</p></span></div>` : ''}
  <div class="dk-co">${di('info', 16)}<span class="t"><b>What happens next</b><p>We submit to CAC, track approval and drop the certificate, MEMART and CAC status report into your Vault.${ps === 'unpaid' ? ' Card and transfer payments aren’t automatic yet: we send you a secure link or account details and confirm when it lands.' : ''}</p></span></div>
  ${foot(st, ps === 'unpaid' ? `Pay ${money(total)}` : 'Submit to Encirco', { blue: true, disabled: !ready })}` };
};

// ---------- After submission: C13 tracking, C14 certificate, queries ----------
function after(st) { if (flowOf(st.f).after) return flowOf(st.f).after(st);
  const f = st.f;
  const name = title(st.d.reserved_name || coName(st));
  const crumbs = top([['Filings', C.BASE + 'filings/'], [name]], `<a class="dk-ask" href="${C.BASE}ask/" data-link>${di('spark', 15)}Ask Encirco</a>`);
  if (f.status === 'approved') return crumbs + ph(name, C.BASE + 'filings/') + certificate(st, name);
  const ev = (k) => st.ev.filter((e) => e.kind === k).pop();
  const paid = f.payment_status === 'paid';
  const atCAC = ['in_review', 'query'].includes(f.status) || f.registry_ref;
  const rows = [
    [paid ? 'done' : 'now', 'Payment received', paid ? `${money(f.amount_ngn)} · ${f.payment_method || ''}${f.paid_at ? ' · ' + clock(f.paid_at) : ''}` : `Waiting for your ${f.payment_method || ''} payment to land`],
    [st.d.signed ? 'done' : 'todo', 'Documents signed', st.d.signed ? `By ${st.d.signed.name} · ${clock(st.d.signed.at)}` : 'Waiting for signatures'],
    [atCAC ? 'done' : paid ? 'now' : 'todo', 'Submitted to CAC', f.registry_ref ? `Reference ${f.registry_ref}` : paid ? 'We file within 1 hour of payment' : 'After payment'],
    [f.status === 'query' ? 'bad' : f.status === 'in_review' ? 'now' : 'todo', f.status === 'query' ? 'CAC raised a query' : 'CAC review', f.status === 'query' ? 'Needs your answer below' : f.status === 'in_review' ? 'An examiner is checking your MEMART' : 'Usually 24–48 hours'],
    ['todo', 'Certificate issued', 'Usually within 48 hours'],
    ['todo', 'TIN generated', 'FIRS issues it automatically after incorporation'],
  ];
  const pill = f.status === 'query' ? `<span class="pl a">${di('alert', 14)}Needs you</span>` : atCAC ? `<span class="pl b">${di('checkc', 14)}With CAC</span>` : `<span class="pl b">${di('clock', 14)}With Encirco</span>`;
  const phone = C.D.profile.phone;
  return `${crumbs}${ph(name, C.BASE + 'filings/')}<div class="trk">${pill}<h1>${f.status === 'query' ? 'CAC has a question' : atCAC ? `Your company is with CAC` : 'Your application is with Encirco'}</h1>
    <p>Submitted ${f.submitted_at ? `${dmy(f.submitted_at)}, ${clock(f.submitted_at)}` : ''}${f.registry_ref ? ` · Reference ${esc(f.registry_ref)}` : ` · Ref ENC-${f.id.slice(0, 8).toUpperCase()}`} · usually approved in 24–48 hours</p>
    <div class="dk-card">${rows.map(([s, t, sub]) => `<div class="tl-r ${s}">${tlIcon(s)}<span class="t"><b>${esc(t)}</b><small>${esc(sub)}</small></span></div>`).join('')}</div>
    ${f.status === 'query' ? `<form class="dk-card" data-answer style="gap:12px;padding:16px 20px"><b class="dk-h2">${di('message', 16)} ${esc(f.query_text || 'CAC asked for a change')}</b><div class="dk-in"><textarea name="answer" rows="3" maxlength="2000" required placeholder="Your answer or the corrected wording"></textarea></div><div class="wz-foot" style="padding:0"><span class="sp"></span><span class="msg" data-wmsg role="alert"></span><button class="b b-dark" type="submit">Resubmit to CAC</button></div></form>` : ''}
    <div class="dk-co green">${di('message', 16)}<span class="t"><b>We’ll update this page the moment CAC approves</b><p>${phone ? esc(phone) + ' · ' : ''}You can close this page.</p></span></div></div>`;
}
function certificate(st, name) {
  const f = st.f;
  const docs = st.docs.filter((x) => x.folder === 'Certificates' || /cert|memart|status/i.test(x.kind || x.name));
  const when = st.ev.filter((e) => e.kind === 'approved').pop()?.created_at || f.updated_at;
  return `<div class="cert-wrap"><div class="cert-l"><span class="pl g">${di('checkc', 14)}Incorporated</span><h1>${esc(name)} is official</h1><p>${f.rc_number ? `RC ${esc(f.rc_number)} · ` : ''}Incorporated ${dlong(when)}</p>
    <div class="dk-card">${docs.length ? docs.map((x) => `<button class="cert-file" type="button" data-w="opendoc" data-path="${esc(x.path || '')}">${di('file', 18)}<span>${esc(x.name)}</span>${di('download', 18)}</button>`).join('') : `<p class="dk-sub" style="padding:8px">Your certificate, MEMART and status report appear here as soon as we upload them.</p>`}</div>
    <h2>Recommended next</h2>
    <a class="nx" href="${C.BASE}new/scuml/" data-link>${di('shield', 18)}<span class="t"><b>Register for SCUML</b><small>If your sector needs it · 5–10 days</small></span>${di('chevron', 16)}</a>
    <a class="nx" href="${C.BASE}new/trademark/" data-link>${di('spark', 18)}<span class="t"><b>Protect your name as a trademark</b><small>${money(priceOf('trademark').total_ngn || 77938)}</small></span>${di('chevron', 16)}</a>
    <a class="nx" href="${C.BASE}banks/" data-link>${di('wallet', 18)}<span class="t"><b>Open a corporate bank account</b><small>Partner banks · 1 day</small></span>${di('chevron', 16)}</a></div>
  <div class="cert" aria-label="Certificate summary"><span class="a">FEDERAL REPUBLIC OF NIGERIA</span><span class="b">Companies and Allied Matters Act 2020</span><span class="c">Certificate of Incorporation</span><p class="d">of a Private Company Limited by Shares</p><span class="gap"></span><p class="d">I hereby certify that</p><span class="e">${esc(st.d.reserved_name || coName(st))}</span><p class="f">is this day incorporated under the Companies and Allied Matters Act 2020 and that the company is limited by shares.</p><span class="gap2"></span>${f.rc_number ? `<span class="g">RC ${esc(f.rc_number)}</span>` : ''}<p class="h">Given at Abuja, ${dlong(when)}</p></div></div>`;
}

// ---------- Sheets ----------
function openSheet(html) {
  const ov = $('[data-dsheet]');
  W.ret = document.activeElement;
  W.shTok = (W.shTok || 0) + 1; ov.classList.remove('mo-leaving');
  ov.innerHTML = html; ov.hidden = false;
  document.body.classList.add('ap-locked');
  ($('input:not([type=hidden]):not([readonly]), button', ov))?.focus();
}
function closeSheet() {
  const ov = $('[data-dsheet]');
  if (!ov || ov.hidden || ov.classList.contains('mo-leaving')) return;
  const tok = W.shTok = (W.shTok || 0) + 1;
  document.body.classList.remove('ap-locked');
  leave(ov, () => { if (W.shTok === tok) { ov.hidden = true; ov.innerHTML = ''; } });
  W.ret?.focus?.();
}

// ---------- Collect + validate each step ----------
function msg(t, form) { const m = $('[data-wmsg]', form) || $('[data-smsg]', form); if (m) m.textContent = t || ''; return false; }
const num = (v) => Number(String(v || '').replace(/\D/g, '')) || 0;
const COLLECT = {
  name(st, fd) {
    const n1 = fd.get('n1')?.trim(), n2 = fd.get('n2')?.trim(), nature = fd.get('nature');
    if (!n1) return msg('Enter at least one name.');
    if (!nature) return msg('Pick the nature of business.');
    const act = ACTIVITIES.find(([t]) => t === nature);
    Object.assign(st.d, { names: [n1, n2].filter(Boolean), activity: nature, category: act?.[2] });
    return true;
  },
  details(st, fd) {
    const cap = num(fd.get('share_capital')), n = num(fd.get('shares'));
    if (!fd.get('activity')) return msg('Pick the principal activity.');
    if ((fd.get('description') || '').trim().length < 10) return msg('Describe what the company does in a sentence.');
    if (cap < 100000) return msg('Share capital must be at least ₦100,000.');
    if (!n || n > cap * 100) return msg('Enter the number of shares.');
    if (!/^\S+@\S+\.\S+$/.test(fd.get('email') || '')) return msg('Enter the company email.');
    const act = ACTIVITIES.find(([t]) => t === fd.get('activity'));
    const changed = n !== shares(st.d);
    Object.assign(st.d, { activity: fd.get('activity'), category: act?.[2], description: fd.get('description').trim(), share_capital: cap, shares: n, email: fd.get('email').trim() });
    if (changed && st.d.shareholders?.length) { const ds = st.d.shareholders; const each = Math.floor(n / ds.length); ds.forEach((s, i) => { s.shares = i === 0 ? n - each * (ds.length - 1) : each; }); }
    return true;
  },
  address(st, fd) {
    if (fd.get('mode') === 'virtual') { st.d.address = { mode: 'virtual' }; return true; }
    const a = { mode: 'own', street: fd.get('street')?.trim(), city: fd.get('city')?.trim(), lga: fd.get('lga'), state: fd.get('state'), postcode: fd.get('postcode')?.trim(), head_office: fd.get('head_office') === 'on' };
    if (!a.street || !a.city || !a.lga || !a.state) return msg('Fill in the street, city, LGA and state.');
    if (a.postcode && !/^\d{6}$/.test(a.postcode)) return msg('Postcodes in Nigeria have 6 digits.');
    st.d.address = a; return true;
  },
  directors(st) {
    if (!ensureDirectors(st).length) return msg('Add at least one director.');
    const me = st.d.directors.find((x) => x.me);
    if (me && (!me.dob || !me.nin)) { msg(''); openSheet(dirSheet(st, me)); return false; }
    return true;
  },
  secretary(st, fd) {
    const mode = fd.get('mode');
    if (!mode) return msg('Choose an option.');
    st.d.secretary = { mode, name: fd.get('sname')?.trim() || '', email: fd.get('semail')?.trim() || '' };
    if (mode === 'own' && !st.d.secretary.name) return msg('Enter your secretary’s name.');
    return true;
  },
  shareholders(st) {
    if (allocated(st.d) !== shares(st.d)) return msg(`Allocate all ${shares(st.d).toLocaleString('en-NG')} shares.`);
    return true;
  },
  witness(st, fd) {
    const w = { name: fd.get('name')?.trim(), occupation: fd.get('occupation')?.trim(), address: fd.get('address')?.trim(), phone: fd.get('phone')?.trim() };
    if (!w.name || !w.occupation || !w.address) return msg('Fill in the witness’s name, occupation and address.');
    const n = w.name.toLowerCase();
    if ((st.d.directors || []).some((x) => x1(x).toLowerCase() === n) || (st.d.shareholders || []).some((s) => s.name.toLowerCase() === n)) return msg('The witness can’t be a director or shareholder.');
    st.d.witness = w; return true;
  },
  bank(st, fd) {
    const b = st.d.bank = st.d.bank || {};
    const sub = W.bankSub || (b.bank && b.bank !== 'skip' ? (b.mandate ? 'kyc' : 'setup') : 'pick');
    if (sub === 'pick' || !b.bank || b.bank === 'skip') {
      b.bank = fd.get('bank'); if (!b.bank) return msg('Pick a bank or skip.');
      if (b.bank === 'skip') return true;
      W.bankSub = 'setup'; return 'stay';
    }
    if (sub === 'setup') {
      b.cards = {}; (st.d.directors || []).forEach((x) => { b.cards[x.id] = fd.get('card_' + x.id) === 'on'; });
      Object.assign(b, { mandate: fd.get('mandate'), turnover: fd.get('turnover'), use: fd.get('use') });
      W.bankSub = 'kyc'; return 'stay';
    }
    b.bvn = b.bvn || {};
    for (const x of st.d.directors || []) { const v = (fd.get('bvn_' + x.id) || '').trim(); if (v) { if (!/^\d{11}$/.test(v)) return msg('A BVN has 11 digits.'); b.bvn[x.id] = v; } }
    if (fd.get('consent') !== 'on') return msg('Tick the box so we can share your documents with the bank.');
    b.consent = true; W.bankSub = null; return true;
  },
  review(st) {
    if (!st.d.signed) { openSignSheet(st); return false; }
    return true;
  },
};

function openSignSheet(st) {
  const me = (st.d.directors || []).find((x) => x.me);
  openSheet(`<form class="dk-sheet" data-signform novalidate><div class="h"><h2>Sign the MEMART and CAC 1.1</h2><button class="dk-icb" type="button" data-w="closesheet" aria-label="Close">${di('close', 20)}</button></div>
    <div class="doc-card"><div class="pv" style="max-height:340px">${memart(st).map((l) => `<p>${esc(l)}</p>`).join('')}</div></div>
    ${field('Type your full name to sign', inp('signame', me ? x1(me) : C.D.profile.full_name, 'required maxlength="120" autocomplete="name"'))}
    <label class="dk-check"><input type="checkbox" name="agree" required>I confirm the details are correct and I agree to sign electronically as a director and subscriber.</label>
    <p class="dk-hint">${(st.d.directors || []).length > 1 ? 'We’ll ask the other directors and your witness to sign from their links before we file.' : 'We’ll ask your witness to sign from their link before we file.'}</p>
    <p class="dk-err" data-smsg role="alert"></p>
    <div class="ft"><button class="b b-line" type="button" data-w="closesheet">Cancel</button><button class="b b-blue" type="submit">Sign</button></div></form>`);
}

async function submitStep(form, which) {
  const st = W.cur;
  const fd = new FormData(form);
  const btn = which || $('button[type=submit]', form);
  const sub = btn?.dataset?.wSub; const own = flowOf(st.f).submit; if (own && (await own(st, fd, form, sub)) !== false) return;
  // C1: run the pre-check (creates the draft)
  if (st.step === 'name' && (sub === 'check' || (!sub && !st.d.prechecked && !st.nc))) return runPrecheck(st, fd, form);
  if (st.step === 'name' && sub === 'pay') return payAndCheck(st, fd, form);
  if (st.step === 'name' && sub === 'retry') return retryName(st, fd, form);
  if (st.step === 'payment') return paySubmit(st, fd, form);
  const fn = (flowOf(st.f).collect || {})[st.step] || COLLECT[st.step];
  const r = fn ? fn(st, fd) : true;
  if (!r) return;
  btn && (btn.disabled = true);
  try { await saveDraft(st); } catch (err) { btn && (btn.disabled = false); return msg(friendly(err), form); }
  if (r === 'stay') return paint(st.step);
  if (st.step === 'review') return C.go(stepHref(st, 'payment'));
  C.go(stepHref(st, nextStep(st)));
}

async function ensureDraft(st) {
  if (st.f.id) return;
  const fl = flowOf(st.f);
  const { data, error } = await sb.from('enc_filings').insert({ filing_slug: fl.slug, status: 'draft', mode: 'form', step: 'name', data: st.d, business_id: C.D.biz?.id || null, title: st.d.names?.[0] ? `Register ${shortName(st)}` : null })
    .select('*, filing_prices:enc_filing_prices(service,total_ngn,gov_fee_ngn,encirco_fee_ngn,vat_ngn,typical_time,lines), businesses:enc_businesses(name)').single();
  if (error) throw error;
  st.f = data; st.isNew = false;
  W.cache.set(data.id, st);
  C.D.filings.unshift({ ...data });
  history.replaceState(null, '', stepHref(st, 'name'));
}
async function runPrecheck(st, fd, form) {
  if (!COLLECT.name(st, fd)) return;
  const btn = $('button[type=submit]', form);
  btn.disabled = true; btn.textContent = 'Checking…';
  // C2: show the checks running
  const rowsEl = document.createElement('div');
  rowsEl.className = 'dk-card muted'; rowsEl.style.gap = '4px';
  const steps = [['Format and length'], ['Restricted words'], ['Place names'], ['Your other Encirco filings']];
  rowsEl.innerHTML = `<b class="dk-h2">Checking your names…</b><div class="nc-rows">${steps.map(([t], i) => `<div class="nc-row${i ? ' todo' : ''}" data-ck="${i}">${i ? di('clock', 18, 'wait') : spin(18)}<span>${t}</span><small>${i ? 'Queued' : 'Checking…'}</small></div>`).join('')}</div>`;
  $('.dk-co', form)?.replaceWith(rowsEl); $('.dk-card.muted:not(:last-of-type)', form)?.remove();
  const results = st.d.names.map(precheck);
  const others = C.D.filings.filter((x) => x.id !== st.f.id).map((x) => (x.title || '').toLowerCase());
  const dup = st.d.names.find((n) => others.some((t) => t.includes(n.toLowerCase())));
  const out = [
    ['Format and length', results.every((r) => r.format) ? 'Looks right' : 'Check the spelling', results.every((r) => r.format)],
    ['Restricted words', results.some((r) => r.consent.length) ? `Needs consent (“${results.flatMap((r) => r.consent)[0]}”)` : 'None found', !results.some((r) => r.consent.length)],
    ['Place names', results.find((r) => r.place) ? `“${title(results.find((r) => r.place).place)}” — allowed, may be queried` : 'None', true],
    ['Your other Encirco filings', dup ? 'You’ve already filed this name' : 'No clash', !dup],
  ];
  for (let i = 0; i < out.length; i++) {
    await new Promise((r) => setTimeout(r, 380));
    const row = $(`[data-ck="${i}"]`, rowsEl); if (!row) break;
    row.className = 'nc-row'; row.innerHTML = `${di(out[i][2] ? 'checkc' : 'alert', 18, out[i][2] ? 'ok' : 'bad')}<span>${out[i][0]}</span><small>${esc(out[i][1])}</small>`;
    const nx = $(`[data-ck="${i + 1}"]`, rowsEl); if (nx) { nx.className = 'nc-row'; nx.innerHTML = `${spin(18)}<span>${steps[i + 1][0]}</span><small>Checking…</small>`; }
  }
  const errs = st.d.names.map((n, i) => {
    const r = results[i];
    if (!r.format) return 'Use letters, numbers and & . , ( ) - only, and leave out “Limited”.';
    if (r.consent.length) return `“${title(r.consent[0])}” needs consent from a regulator before CAC accepts it.`;
    if (dup && n === dup) return 'You already have a filing with this name.';
    return '';
  });
  try {
    if (errs.some(Boolean)) { st.d.precheck_err = errs; st.d.prechecked = null; }
    else { st.d.precheck_err = null; st.d.prechecked = out; }
    await ensureDraft(st); await saveDraft(st);
  } catch (err) { btn.disabled = false; btn.textContent = 'Check availability'; return msg(friendly(err), form); }
  paint('name');
}
async function payAndCheck(st, fd, form) {
  const method = fd.get('pay');
  if (!method) return msg('Choose how to pay.', form);
  const btn = $('[data-w-sub=pay]', form); btn.disabled = true; btn.textContent = 'Starting…';
  try {
    st.d.pay_method = method; await saveDraft(st);
    const { error: e1 } = await sb.rpc('enc_request_payment', { p_filing: st.f.id, p_method: method }); if (e1) throw e1;
    const { error: e2 } = await sb.rpc('enc_request_name_check', { p_filing: st.f.id, p_names: st.d.names }); if (e2) throw e2;
    await loadFiling(st.f.id, true);
  } catch (err) { btn.disabled = false; btn.textContent = 'Try again'; return msg(friendly(err), form); }
  W.cur = W.cache.get(st.f.id);
  paint('name'); poll(W.cur);
  C.toast('Payment requested. We’ll start your name check as soon as it clears.');
}
async function retryName(st, fd, form) {
  if (!COLLECT.name(st, fd)) return;
  const btn = $('[data-w-sub=retry]', form); btn.disabled = true;
  try {
    await saveDraft(st);
    const { error } = await sb.rpc('enc_request_name_check', { p_filing: st.f.id, p_names: st.d.names }); if (error) throw error;
    await loadFiling(st.f.id, true);
  } catch (err) { btn.disabled = false; return msg(friendly(err), form); }
  W.cur = W.cache.get(st.f.id); paint('name'); poll(W.cur);
}
async function paySubmit(st, fd, form) {
  const btn = $('button[type=submit]', form); btn.disabled = true;
  try {
    if (st.f.payment_status === 'unpaid') {
      const m = fd.get('pay'); if (!m) { btn.disabled = false; return msg('Choose how to pay.', form); }
      st.d.pay_method = m; await saveDraft(st);
      const { error } = await sb.rpc('enc_request_payment', { p_filing: st.f.id, p_method: m }); if (error) throw error;
    }
    const { error } = await sb.rpc('enc_submit_filing', { p_filing: st.f.id }); if (error) throw error;
    await loadFiling(st.f.id, true);
  } catch (err) { btn.disabled = false; return msg(friendly(err), form); }
  W.cur = W.cache.get(st.f.id);
  const row = C.D.filings.find((x) => x.id === st.f.id); if (row) row.status = 'submitted';
  paint(); C.drawSide?.();
  C.toast('Submitted. We’ll file with CAC as soon as payment clears.');
}

// ---------- Uploads ----------
async function upload(file, kind, person) {
  const st = W.cur;
  if (file.size > 10485760) throw new Error('That file is over 10 MB.');
  if (!/^(application\/pdf|image\/(png|jpeg|webp))$/.test(file.type)) throw new Error('Upload a PDF, JPG or PNG.');
  const ext = { 'application/pdf': 'pdf', 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }[file.type];
  const path = `${C.D.user.id}/filings/${st.f.id}/${kind}-${person}-${Date.now()}.${ext}`;
  const { error } = await sb.storage.from('enc-vault').upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw error;
  const p = (st.d.directors || []).find((x) => x.id === person);
  const { data, error: e2 } = await sb.from('enc_documents').insert({ filing_id: st.f.id, business_id: st.f.business_id, folder: 'Directors & IDs', name: file.name.slice(0, 200), path, size_bytes: file.size, mime: file.type, kind, person }).select('id, name, kind, person, size_bytes, mime, path, verified, folder, created_at').single();
  if (e2) throw e2;
  st.docs.push(data);
  return { data, p };
}

// ---------- Events ----------
function bind() {
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-w]');
    if (!b) { if (e.target.matches('[data-dsheet]')) closeSheet(); return; }
    const st = W.cur;
    const w = b.dataset.w;
    if (w === 'collapse') { document.body.classList.toggle('dk-collapsed'); try { localStorage.setItem('enc-side', document.body.classList.contains('dk-collapsed') ? '1' : ''); } catch {} return; }
    if (w === 'closesheet') return closeSheet();
    if (!st) return;
    if (w === 'save') { const form = $('[data-wform]'); try { collectLoose(st, form); await saveDraft(st); C.toast('Draft saved.'); } catch (err) { C.toast(friendly(err)); } return; }
    if (w === 'paynow') { if (st.step !== 'name' && st.step !== 'payment') return C.go(stepHref(st, 'payment')); $('[data-w-sub=pay]')?.focus(); $('[data-w-sub=pay]')?.scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
    if (w === 'usename') { const i = $('[name=n1]'); if (i) { i.removeAttribute('readonly'); i.value = b.dataset.n; i.focus(); } st.d.precheck_err = null; const c = $('[data-w-sub=check]'); if (c) c.disabled = false; return; }
    if (w === 'addrmode') { st.d.address = { ...(st.d.address || {}), mode: b.dataset.m }; return paint('address'); }
    if (w === 'adddir') { W.dirTab = 'self'; return openSheet(dirSheet(st)); }
    if (w === 'editdir') { W.dirTab = 'self'; return openSheet(dirSheet(st, st.d.directors.find((x) => x.id === b.dataset.id))); }
    if (w === 'dirtab') { W.dirTab = b.dataset.t; const f = b.closest('form'); const p = st.d.directors?.find((x) => x.id === f.dataset.dirform); return openSheet(dirSheet(st, p)); }
    if (w === 'removedir') {
      st.d.directors = st.d.directors.filter((x) => x.id !== b.dataset.id);
      st.d.shareholders = (st.d.shareholders || []).filter((s) => s.dir !== b.dataset.id);
      closeSheet(); try { await saveDraft(st); } catch (err) { C.toast(friendly(err)); } return paint('directors');
    }
    if (w === 'deldoc') {
      const doc = st.docs.find((x) => x.id === b.dataset.doc); if (!doc) return;
      const { error } = await sb.from('enc_documents').delete().eq('id', doc.id); if (error) return C.toast(friendly(error));
      if (doc.path) await sb.storage.from('enc-vault').remove([doc.path]);
      st.docs = st.docs.filter((x) => x !== doc);
      const f = b.closest('form'); return openSheet(dirSheet(st, st.d.directors.find((x) => x.id === f.dataset.dirform)));
    }
    if (w === 'copyinvite') {
      const p = st.d.directors.find((x) => x.id === b.dataset.id);
      const link = `${location.origin}/signup/?invite=${encodeURIComponent(p.email || '')}`;
      try { await navigator.clipboard.writeText(link); C.toast(`Invite link copied for ${p.first || p.email}.`); } catch { C.toast(link); } return;
    }
    if (w === 'addsh') return openSheet(shSheet(st));
    if (w === 'delsh') { st.d.shareholders = st.d.shareholders.filter((s) => s.id !== b.dataset.id); return paint('shareholders'); }
    if (w === 'banksub') { W.bankSub = b.dataset.s; return paint('bank'); }
    if (w === 'memart') return openSheet(`<div class="dk-sheet"><div class="h"><h2>MEMART · ${esc(title(coName(st)))}</h2><button class="dk-icb" type="button" data-w="closesheet" aria-label="Close">${di('close', 20)}</button></div><div class="doc-card"><div class="pv" style="max-height:none">${memart(st).map((l) => `<p>${esc(l)}</p>`).join('')}</div></div><p class="dk-hint">Drafted by Encirco from your answers. Your company secretary reviews it before filing.</p></div>`);
    if (w === 'sign') return openSignSheet(st);
    if (w === 'opendoc') { if (!b.dataset.path) return; const { data, error } = await sb.storage.from('enc-vault').createSignedUrl(b.dataset.path, 120); if (error) return C.toast(friendly(error)); window.open(data.signedUrl, '_blank', 'noopener'); }
  });
  document.addEventListener('submit', async (e) => {
    const f = e.target;
    if (f.matches('[data-wform]')) { e.preventDefault(); return submitStep(f, e.submitter); }
    if (f.matches('[data-dirform]')) { e.preventDefault(); return saveDirector(f); }
    if (f.matches('[data-shform]')) { e.preventDefault(); return saveShareholder(f); }
    if (f.matches('[data-signform]')) {
      e.preventDefault();
      const fd = new FormData(f); const st = W.cur;
      if (!fd.get('signame')?.trim()) return msg('Type your name to sign.', f);
      if (fd.get('agree') !== 'on') return msg('Tick the box to sign.', f);
      st.d.signed = { name: fd.get('signame').trim(), at: new Date().toISOString() };
      try { await saveDraft(st); } catch (err) { return msg(friendly(err), f); }
      closeSheet(); C.toast('Signed. Next: payment.'); return C.go(stepHref(st, 'payment'));
    }
    if (f.matches('[data-answer]')) {
      e.preventDefault(); const st = W.cur; const btn = $('button[type=submit]', f); btn.disabled = true;
      const { error } = await sb.rpc('enc_answer_query', { p_filing: st.f.id, p_answer: new FormData(f).get('answer') });
      if (error) { btn.disabled = false; return msg(friendly(error), f); }
      await loadFiling(st.f.id, true); W.cur = W.cache.get(st.f.id); paint(); C.toast('Sent back to CAC. We’ll update you here.');
    }
  });
  document.addEventListener('change', async (e) => {
    const t = e.target;
    if (t.matches('[data-up]')) {
      const file = t.files[0]; if (!file) return;
      const row = t.closest('.up-row'); const f = t.closest('form');
      row.innerHTML = `<span class="dk-tile">${di('file', 18)}</span><span class="t"><b>${esc(file.name)}</b><small>Uploading ${kb(file.size)}…</small></span><span class="bar"><i style="width:60%"></i></span>`;
      try {
        if (!W.cur.f.id) throw new Error('Save the filing first.');
        // a director being added for the first time must exist in the draft so the upload can point at them
        const st = W.cur; const id = f.dataset.dirform;
        if (!st.d.directors.some((x) => x.id === id)) { const fd = new FormData(f); st.d.directors.push({ id, first: fd.get('first') || '', last: fd.get('last') || '', role: 'Director' }); await saveDraft(st); }
        await upload(file, t.dataset.up, t.dataset.person);
        const keep = new FormData(f);
        const p = st.d.directors.find((x) => x.id === id); ['first', 'last', 'dob', 'gender', 'nin', 'address', 'phone'].forEach((k) => { if (keep.get(k) != null) p[k] = keep.get(k); });
        openSheet(dirSheet(st, p)); f.dataset.new = '';
      } catch (err) { row.innerHTML = `<span class="dk-tile">${di('alert', 18)}</span><span class="t"><b>${esc(file.name)}</b><small class="dk-red">${esc(friendly(err))}</small></span>`; }
      return;
    }
    if (t.closest('[data-wform=secretary]') && t.name === 'mode') { $('[data-ownsec]').hidden = t.value !== 'own'; }
    if (t.closest('[data-wform=bank]') && t.name === 'bank') { const btn = $('[data-bankbtn]'); const bk = BANKS.find(([k]) => k === t.value); btn.textContent = bk ? `Continue with ${bk[1]}` : 'Skip for now'; }
    if (t.closest('[data-wform=details]') && t.name === 'activity') { const a = ACTIVITIES.find(([x]) => x === t.value); $('[data-isic]').textContent = a ? `ISIC ${a[1]} · ${a[3]}` : ''; }
    if (t.closest('[data-wform=address]') && t.name === 'state') { const st = W.cur; collectLoose(st, t.form); paint('address'); }
  });
  document.addEventListener('input', (e) => {
    const t = e.target;
    if (t.matches('[data-num]')) { const pos = t.value.length - t.selectionStart; t.value = fmtNum(t.value); t.setSelectionRange(t.value.length - pos, t.value.length - pos); const f = t.form; const p = $('[data-pershare]', f); if (p) p.textContent = perShare(f.share_capital.value, f.shares.value); }
    if (t.matches('[data-sh]')) {
      const st = W.cur; const s = st.d.shareholders.find((x) => x.id === t.dataset.sh); s.shares = num(t.value);
      const tot = shares(st.d) || 1; const al = allocated(st.d);
      $(`[data-pct="${s.id}"]`).textContent = pct(s.shares, tot);
      $('[data-split]').innerHTML = splitBar(st.d, tot);
      const a = $('[data-alloc]'); a.textContent = `${al.toLocaleString('en-NG')} of ${tot.toLocaleString('en-NG')}`; a.style.color = al === tot ? 'var(--gr)' : 'var(--am)';
    }
    if (t.matches('[data-wform=name] [name=n1]')) { const c = $('[data-w-sub=check]', t.form); if (c) c.disabled = !t.value.trim(); }
  });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });
}
const st0 = () => W.cur;
function collectLoose(st, form) {
  if (!form) return;
  const fd = new FormData(form);
  const k = form.dataset.wform;
  if (k === 'name') { const n = [fd.get('n1'), fd.get('n2')].map((x) => x?.trim()).filter(Boolean); if (n.length) st.d.names = n; if (fd.get('nature')) st.d.activity = fd.get('nature'); }
  if (k === 'details') { ['activity', 'description', 'email'].forEach((x) => { if (fd.get(x)) st.d[x] = fd.get(x); }); if (fd.get('share_capital')) st.d.share_capital = num(fd.get('share_capital')); if (fd.get('shares')) st.d.shares = num(fd.get('shares')); }
  if (k === 'address' && fd.get('mode') !== 'virtual') st.d.address = { ...(st.d.address || {}), mode: 'own', ...Object.fromEntries(['street', 'city', 'lga', 'state', 'postcode'].map((x) => [x, fd.get(x) || ''])) };
  if (k === 'witness') st.d.witness = Object.fromEntries(['name', 'occupation', 'address', 'phone'].map((x) => [x, fd.get(x) || '']));
}

function shSheet(st) {
  const ds = (st.d.directors || []).filter((x) => !st.d.shareholders.some((s) => s.dir === x.id));
  return `<form class="dk-sheet" data-shform novalidate><div class="h"><h2>Add shareholder</h2><button class="dk-icb" type="button" data-w="closesheet" aria-label="Close">${di('close', 20)}</button></div>
    <div class="dk-seg" role="radiogroup" aria-label="Type"><label class="dk-check"><input type="radio" name="kind" value="person" checked class="dk-radio">Person</label>&nbsp;&nbsp;<label class="dk-check"><input type="radio" name="kind" value="company" class="dk-radio">Company</label></div>
    ${ds.length ? field('A director', sel('dir', '', [['', 'Someone else'], ...ds.map((x) => [x.id, x1(x)])], 'Pick a director (optional)')) : ''}
    ${field('Full name or company name', inp('name', '', 'maxlength="160"'))}
    ${field('RC number (companies only)', inp('rc', '', 'maxlength="20"'))}
    ${field('Shares', inp('shares', '', 'inputmode="numeric" required data-num'), `<p class="dk-hint">${(shares(st.d) - allocated(st.d)).toLocaleString('en-NG')} shares left to allocate</p>`)}
    <p class="dk-err" data-smsg role="alert"></p>
    <div class="ft"><button class="b b-line" type="button" data-w="closesheet">Cancel</button><button class="b b-dark" type="submit">Add shareholder</button></div></form>`;
}
async function saveShareholder(f) {
  const st = W.cur; const fd = new FormData(f);
  const dir = fd.get('dir') && st.d.directors.find((x) => x.id === fd.get('dir'));
  const name = dir ? x1(dir) : fd.get('name')?.trim();
  const n = num(fd.get('shares'));
  if (!name) return msg('Enter a name.', f);
  if (!n) return msg('Enter the number of shares.', f);
  st.d.shareholders.push({ id: uid(), dir: dir?.id || null, name, kind: fd.get('kind'), rc: fd.get('rc')?.trim() || null, shares: n });
  closeSheet(); paint('shareholders');
}
async function saveDirector(f) {
  const st = W.cur; const fd = new FormData(f);
  const id = f.dataset.dirform;
  const tab = W.dirTab || 'self';
  let p = st.d.directors.find((x) => x.id === id);
  const fresh = !p;
  p = p || { id, role: 'Director' };
  const v = (k) => (fd.get(k) || '').trim();
  if (!v('first')) return msg('Enter their first name.', f);
  if (tab === 'invite' && !p.me) {
    if (!/^\S+@\S+\.\S+$/.test(v('email'))) return msg('Enter their email.', f);
    Object.assign(p, { first: v('first'), last: v('last'), email: v('email'), invited: true });
  } else {
    if (!v('last')) return msg('Enter their surname.', f);
    if (!v('dob')) return msg('Enter their date of birth.', f);
    const age = (Date.now() - new Date(v('dob'))) / (365.25 * 864e5);
    if (age < 18) return msg('Directors must be 18 or older.', f);
    if (!v('gender')) return msg('Choose a gender (CAC asks for it).', f);
    if (!/^\d{11}$/.test(v('nin'))) return msg('A NIN has 11 digits.', f);
    if (!v('address')) return msg('Enter their residential address.', f);
    Object.assign(p, { first: v('first'), last: v('last'), dob: v('dob'), gender: v('gender'), nin: v('nin'), address: v('address'), phone: v('phone') });
  }
  if (fresh) st.d.directors.push(p);
  const sh = (st.d.shareholders || []).find((s) => s.dir === p.id); if (sh) sh.name = x1(p);
  try { await saveDraft(st); } catch (err) { return msg(friendly(err), f); }
  closeSheet(); paint('directors');
  if (tab === 'invite' && fresh) C.toast(`Invite created for ${p.first}. Copy the link from the card.`);
}

// ---------- Desktop dashboard (Web App frame 16) ----------
const DSTAT = { draft: ['Draft', ''], submitted: ['With Encirco', 'b'], in_review: ['Filed', 'b'], query: ['Needs you', 'p'], approved: ['Approved', 'g'], rejected: ['Rejected', 'r'] };
const DICON = { company: 'building', 'business-name': 'file', 'annual-returns': 'calendar', scuml: 'shield', trademark: 'spark', 'change-of-directors': 'users' };
export function statusPill(f) {
  const [t, c] = DSTAT[f.status] || [f.status, ''];
  return `<span class="pl ${c}">${di(f.status === 'approved' ? 'checkc' : f.status === 'draft' ? 'edit' : 'clock', 14)}${t}</span>`;
}
export function deskHome() {
  const { D } = C;
  const fs = D.biz ? D.filings.filter((f) => f.business_id === D.biz.id) : D.filings;
  const need = fs.filter((f) => f.status === 'query' || f.name_check?.status === 'queried');
  const open = fs.filter((f) => !['approved', 'rejected'].includes(f.status));
  const n = D.businesses.length;
  const h = new Date().getHours();
  const hello = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  const first = (D.profile.full_name || '').split(/\s+/)[0] || 'there';
  const line = `${n} business${n === 1 ? '' : 'es'} · ${need.length ? `everything is on track except ${need.length === 1 ? 'one thing' : need.length + ' things'}` : fs.length ? 'everything is on track' : 'nothing filed yet'}`;
  const banks = fs.filter((f) => f.data?.bank?.bank && f.data.bank.bank !== 'skip');
  const nxt = need[0];
  const card = (icon, label, val, sub, extra = '') => `<div class="dh-stat"><small>${di(icon, 14)}${label}</small><b>${val}</b><span>${sub}</span>${extra}</div>`;
  return `<div class="dh">
    <div class="dh-head"><div><h1>${hello}, ${esc(first)}</h1><p>${esc(line)}</p></div>
      <div class="dh-act">${n > 1 ? `<button class="b b-line" type="button" data-act="switch">${di('building', 14)}${esc(D.biz?.name || 'All businesses')}${di('down', 14)}</button>` : ''}<a class="b b-blue b-sm" href="${C.BASE}new/" data-link>New filing</a></div></div>
    ${nxt ? `<div class="dh-alert">${di('spark', 16)}<p>${esc(fTitle(nxt))} needs you — ${nxt.status === 'query' ? 'CAC asked a question.' : 'pick another name; retries are free.'}</p><a class="b b-dark b-sm" href="${fHref(nxt)}" data-link>Review</a></div>` : ''}
    <div class="dh-stats">
      ${card('wallet', 'Wallet', '₦0.00', 'Not open yet', `<div class="dh-btns"><button class="b b-soft b-sm" type="button" data-act="soon" data-what="Funding">Fund</button><button class="b b-ghost b-sm" type="button" data-act="soon" data-what="Withdrawals">Withdraw</button></div>`)}
      <a class="dh-stat" href="${C.BASE}invoices/" data-link data-dh-inv><small>${di('invoices', 14)}Outstanding invoices</small><b>₦0</b><span>No invoices yet</span></a>
      ${card('filings', 'Open filings', open.length, need.length ? `${need.length} need${need.length === 1 ? 's' : ''} you` : 'None need you')}
      ${card('calendar', 'Next deadline', '—', 'Autopilot tracks them once you’re registered')}
    </div>
    <div class="dh-grid">
      <section class="dh-card dh-apps"><div class="dh-ch"><h2>Active applications</h2>${fs.length ? `<a href="${C.BASE}filings/" data-link>View all</a>` : ''}</div>
        ${fs.length ? `<table><thead><tr><th>Filing</th><th>Business</th><th>Status</th><th>Updated</th></tr></thead><tbody>${fs.slice(0, 6).map((f) => `<tr><td><a href="${fHref(f)}" data-link><span class="dh-ic">${di(DICON[f.filing_slug] || 'file', 14)}</span>${esc(f.title ? f.title.replace(/^Register /, '') : f.filing_prices?.service || f.filing_slug)}</a></td><td>${esc(f.businesses?.name || (f.data?.reserved_name ? title(f.data.reserved_name) : '—'))}</td><td>${statusPill(f)}</td><td>${esc(C.ago(f.updated_at))}</td></tr>`).join('')}</tbody></table>`
          : `<div class="dh-empty"><p>No filings yet. Register a company or business name and track it here.</p><a class="b b-dark" href="${C.BASE}new/company/" data-link>Register a company</a></div>`}</section>
      <div class="dh-side">
        <section class="dh-card"><div class="dh-ch"><h2>Upcoming deadlines</h2></div><p class="dh-muted">Annual returns, VAT and renewals show here once your company is registered. Autopilot reminds you before each one.</p></section>
        <section class="dh-card dh-bank">${banks.length ? banks.slice(0, 2).map((f) => { const bk = BANKS.find(([k]) => k === f.data.bank.bank); return `<div class="dh-bk"><img src="/assets/img/bank-${bk[0]}.png" alt="" width="30" height="30"><span><b>${esc(bk[1])} · Business</b><small>${esc(f.data.reserved_name ? title(f.data.reserved_name) : 'Your company')} · opens after CAC</small></span><span class="pl">${di('clock', 14)}Pending</span></div>`; }).join('') : `<div class="dh-bk"><span class="dh-ic">${di('building', 16)}</span><span><b>Business bank account</b><small>Open one when you register</small></span><a class="b b-line b-sm" href="${C.BASE}banks/" data-link>Open</a></div>`}</section>
        <section class="dh-card" data-dh-recent><div class="dh-ch"><h2>Recent invoices</h2><a href="${C.BASE}inv/new/" data-link>Create</a></div><p class="dh-muted">Invoices you send show here with their status.</p></section>
      </div>
    </div></div>`;
}
export const deskModes = (ai) => `<div class="dk-modes-wrap"><div class="dk-modes" role="tablist" aria-label="View"><a role="tab" href="${C.BASE}" data-link aria-selected="${!ai}">${di('home', 14)}Dashboard</a><a role="tab" href="${C.BASE}ask/" data-link aria-selected="${ai}">${di('spark', 14)}AI mode</a></div></div>`;

// ---------- Kit for the other flow modules (Flow 03–06 register themselves here) ----------
export const kit = { di, spin, tlIcon, money, clock, dmy, dlong, uid, title, top, ph, field, inp, sel, foot, stepHref, prevStep, nextStep, msg, num, fmtNum, priceOf, saveDraft, loadFiling, paint, openSheet, closeSheet, ensureDirectors, x1, DOCS, docState, personCard, dirSheet, payMethods, ring, timerBox, suggestionsCard, checksCard, payFirst, precheck, suggest, ACTIVITIES, STATES, LAGOS_LGAS, BANKS, VIEWS, COLLECT, W, ensureDraft, poll, tick, upload, summary, after, shortName, pct, get C() { return C; }, esc, sb, friendly };
export function registerFlow(def) { FLOWS[def.slug] = def; }

// ---------- Mount ----------
export function mountFlows(ctx) {
  C = ctx;
  C.drawSide = () => drawSide(C.tab);
  try { if (localStorage.getItem('enc-side')) document.body.classList.add('dk-collapsed'); } catch {}
  bind();
}
export function onRender(tab) {
  C.tab = tab;
  drawSide(tab);
  clearInterval(W.tk);
  if (!/\/dashboard\/f\//.test(location.pathname)) { clearTimeout(W.pl); W.bankSub = null; }
  closeSheet();
}
