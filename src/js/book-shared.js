// Bookings, shared by the app (v1-book.js) and the public booking page (book-public.js).
// Built to Figma "V1 · 11 Bookings" (694:499).
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const TZ = 'Africa/Lagos';
export const ngn = (n) => `₦${Number(n || 0).toLocaleString('en-NG', { maximumFractionDigits: 2 })}`;
export const priceTxt = (n) => (Number(n) > 0 ? ngn(n) : 'Free');

// The address people book at: <slug>.encir.co once *.encir.co points at Encirco (SUBDOMAINS), encir.co/b/<slug> until then.
// Both keep working: encir.co/b/<slug> is always served.
export const SUBDOMAINS = false;
export const PAGE_HOST = SUBDOMAINS ? '.encir.co' : 'encir.co/b/';
export const pageAddr = (slug) => (!slug ? '' : SUBDOMAINS ? `${slug}.encir.co` : `encir.co/b/${slug}`);
export const pageUrl = (slug, ev = '') => (slug ? `https://${pageAddr(slug)}${ev ? `/${ev}` : ''}` : '');
export const len = (m) => { m = Number(m) || 0; if (m < 60) return `${m} min`; const h = m / 60; return Number.isInteger(h) ? `${h} hour${h === 1 ? '' : 's'}` : `${Math.floor(h)}h ${m % 60}m`; };
export const lenLong = (m) => { m = Number(m) || 0; if (m < 60) return `${m} minutes`; const h = m / 60; return Number.isInteger(h) ? `${h} hour${h === 1 ? '' : 's'}` : `${Math.floor(h)} hours ${m % 60} minutes`; };

// Times in the business's time zone (Africa/Lagos has no daylight saving).
const parts = (d, o) => Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: TZ, ...o }).formatToParts(new Date(d)).map((p) => [p.type, p.value]));
export const dayKey = (d) => { const p = parts(d, { year: 'numeric', month: '2-digit', day: '2-digit' }); return `${p.year}-${p.month}-${p.day}`; };
export const todayKey = () => dayKey(Date.now());
export const hm12 = (hhmm) => { const [h, m] = String(hhmm).split(':').map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')}${h < 12 ? 'am' : 'pm'}`; };
export const tm = (d) => { const p = parts(d, { hour: '2-digit', minute: '2-digit', hour12: false }); return hm12(`${p.hour}:${p.minute}`); };
export const tm24 = (d) => { const p = parts(d, { hour: '2-digit', minute: '2-digit', hour12: false }); return `${p.hour}:${p.minute}`; };
const D = (k) => new Date(`${k}T12:00:00Z`);
export const dShort = (k) => D(k).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).replace(',', '');
export const dYear = (k) => D(k).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).replace(',', '');
export const dLong = (k) => D(k).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).replace(',', '');
export const addDays = (k, n) => new Date(D(k).getTime() + n * 864e5).toISOString().slice(0, 10);
// "2027-01-07" + "11:30" → the instant, in Africa/Lagos (UTC+1).
export const at = (k, hhmm) => new Date(`${k}T${hhmm}:00+01:00`).toISOString();

// Where a booking happens.
export const PLACES = {
  meet: { name: 'Google Meet', sub: 'Your Meet link is added to every booking', logo: '/assets/book/meet.png' },
  zoom: { name: 'Zoom', sub: 'Your Zoom link is added to every booking', logo: '/assets/book/zoom.png', round: true },
  whatsapp: { name: 'WhatsApp call', sub: 'You call them on the number they give', icon: 'WhatsApp' },
  phone: { name: 'Phone call', sub: 'You call them on the number they give', icon: 'Phone' },
  in_person: { name: 'In person', sub: 'Add the address people come to', icon: 'Location' },
};
export const placeName = (l) => { const p = PLACES[l?.kind]; if (!p) return ''; return l.kind === 'in_person' && l.label ? `In person, ${l.label.split(',').slice(-1)[0].trim()}` : p.name; };
// The small logo or icon in front of a place name. `ic` is the app's icon helper.
export const placeMark = (l, ic, size = 14) => {
  const p = PLACES[l?.kind]; if (!p) return '';
  if (p.logo) return `<img class="bk-logo${p.round ? ' r' : ''}" src="${p.logo}" alt="" width="${size}" height="${p.round ? size : Math.round(size * 0.82)}">`;
  return ic(p.icon, size);
};

// Backgrounds for the public booking page (Figma 699:839).
export const PHOTOS = [
  ['savanna', 'Savanna'], ['autumn-hills', 'Autumn hills'], ['green-hills', 'Green hills'], ['shoreline', 'Shoreline'],
  ['dunes', 'Dunes'], ['misty-forest', 'Misty forest'], ['hibiscus', 'Hibiscus'], ['plain', 'Plain'],
];
export const GRADIENTS = {
  peach: ['Peach', 'linear-gradient(135deg,#ffdbc2 0%,#fab8a8 50%,#edd4ed 100%)'],
  sage: ['Sage', 'linear-gradient(127deg,#dbe8d6 0%,#b8d1ba 60%,#f2edd9 100%)'],
  dusk: ['Dusk', 'linear-gradient(143deg,#1f1a29 0%,#542e45 60%,#c7735c 100%)'],
};
export const photoUrl = (k) => `/assets/book/${k}.jpg`;
// CSS for the page behind the card.
export function bgCss(bg) {
  const b = bg || {}, dim = Math.max(0, Math.min(80, Number(b.dim ?? 20))) / 100;
  const shade = dim ? `linear-gradient(rgba(0,0,0,${dim}),rgba(0,0,0,${dim})),` : '';
  if (b.kind === 'photo' && b.value && b.value !== 'plain') return `background:${shade}url("${photoUrl(b.value)}") center/cover no-repeat #f4f4f5`;
  if (b.kind === 'upload' && /^https:\/\//.test(b.value || '')) return `background:${shade}url("${String(b.value).replace(/"/g, '')}") center/cover no-repeat #f4f4f5`;
  if (b.kind === 'gradient' && GRADIENTS[b.value]) return `background:${GRADIENTS[b.value][1]}`;
  if (b.kind === 'colour' && /^#[0-9a-f]{6}$/i.test(b.value || '')) return `background:${b.value}`;
  return 'background:#f4f4f5';
}
export const bgIsPlain = (bg) => !bg || bg.kind === 'plain' || (bg.kind === 'photo' && bg.value === 'plain') || (!bg.value && bg.kind !== 'colour');

// A month calendar (Figma "Calendar"): ‹ › buttons, weekday row, day cells.
// cell(k) → { cls, label, attrs } for each day of the month.
export function calHTML(month, cell, { prev = true, next = true } = {}) {
  const [y, m] = month.split('-').map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1)), days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const lead = first.getUTCDay();
  const name = first.toLocaleDateString('en-GB', { month: 'long', timeZone: 'UTC' });
  const cells = [];
  for (let i = 0; i < lead; i++) cells.push('<span class="bk-d e" aria-hidden="true"></span>');
  for (let d = 1; d <= days; d++) {
    const k = `${month}-${String(d).padStart(2, '0')}`, c = cell(k) || {};
    const tag = c.attrs ? 'button' : 'span';
    cells.push(`<${tag} class="bk-d ${c.cls || ''}" ${c.attrs ? `type="button" ${c.attrs}` : ''}><b>${d}</b>${c.dot ? '<i></i>' : ''}</${tag}>`);
  }
  const rows = [];
  for (let i = 0; i < cells.length; i += 7) rows.push(`<div class="bk-wk">${cells.slice(i, i + 7).join('')}</div>`);
  return `<div class="bk-cal"><div class="bk-mo"><span><b>${name}</b> ${y}</span><span class="sp"></span>
    <button type="button" class="bk-ar" data-mo="-1" aria-label="Previous month"${prev ? '' : ' disabled'}>‹</button><button type="button" class="bk-ar" data-mo="1" aria-label="Next month"${next ? '' : ' disabled'}>›</button></div>
    <div class="bk-wd">${['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'].map((w) => `<span>${w}</span>`).join('')}</div>${rows.join('')}</div>`;
}
export const monthOf = (k) => k.slice(0, 7);
export const shiftMonth = (mo, n) => { const [y, m] = mo.split('-').map(Number); const d = new Date(Date.UTC(y, m - 1 + n, 1)); return d.toISOString().slice(0, 7); };

// An .ics file for "Add to calendar".
export function ics(b) {
  const f = (s) => new Date(s).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const t = (s) => String(s || '').replace(/[\\,;]/g, (m) => `\\${m}`).replace(/\n/g, '\\n');
  const where = b.location?.link || b.location?.detail || placeName(b.location) || '';
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Encirco//Bookings//EN', 'BEGIN:VEVENT', `UID:${b.id || b.token}@encir.co`, `DTSTAMP:${f(new Date().toISOString())}`,
    `DTSTART:${f(b.start_at)}`, `DTEND:${f(b.end_at)}`, `SUMMARY:${t(`${b.title} with ${b.page?.title || ''}`)}`, `LOCATION:${t(where)}`,
    `DESCRIPTION:${t(`Manage your booking: https://encir.co/b/booking/?t=${b.token}`)}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
}
export const initials = (n) => String(n || '?').trim().split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?';
