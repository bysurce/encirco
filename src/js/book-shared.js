// Bookings, shared by the app (v1-book.js) and the public booking page (book-public.js).
// Built to Figma "V1 · 11 Bookings" (694:499).
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const TZ = 'Africa/Lagos';
export const ngn = (n) => `₦${Number(n || 0).toLocaleString('en-NG', { maximumFractionDigits: 2 })}`;
export const priceTxt = (n) => (Number(n) > 0 ? ngn(n) : 'Free');

// The address people book at: <slug>.encir.co (served by the Cloudflare Worker in cloudflare/booking-worker.js). encir.co/b/<slug> keeps working.
// Both keep working: encir.co/b/<slug> is always served.
export const SUBDOMAINS = true;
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

// "Made with Encirco" badge (Figma 711:35916), under booking and invoice pages: Encirco wordmark from Logo/Wordmark.
const WORDMARK = 'M85.5702 22.3753C86.835 22.0878 88.0044 21.1627 88.6365 19.9502L88.7946 19.6461L87.8518 19.6324L86.909 19.6187L86.5714 19.9365C86.3858 20.1114 86.0928 20.3289 85.921 20.4201C85.5378 20.6234 84.9219 20.7871 84.5417 20.7861C83.5228 20.7831 82.5268 20.1717 82.0609 19.2634C81.7122 18.5826 81.2904 18.6576 85.4714 18.6576H89.0922L89.1282 18.3692C89.2199 17.6352 89.0329 16.5925 88.6862 15.9051C88.0459 14.6353 86.984 13.7984 85.5763 13.4547C85.0491 13.326 84.0257 13.3377 83.5091 13.4781C83.0545 13.6018 82.3742 13.9089 82.0194 14.1507C81.3817 14.5851 80.748 15.3465 80.4028 16.0932C79.9106 17.1597 79.8675 18.3915 80.2842 19.5194C80.8565 21.07 82.2966 22.2303 83.9319 22.4584C84.3516 22.5167 85.1196 22.4782 85.5702 22.3753ZM105.599 22.3742C106.667 22.1319 107.744 21.4005 108.345 20.5078C108.562 20.1859 108.869 19.6086 108.869 19.5209C108.869 19.4869 108.543 19.4687 107.941 19.4687H107.015L106.85 19.6831C106.201 20.5281 104.997 20.9539 103.954 20.7081C102.447 20.3527 101.479 18.868 101.792 17.3904C101.909 16.8353 102.141 16.4125 102.558 15.9959C103.148 15.4058 103.745 15.1595 104.583 15.1605C105.11 15.1615 105.47 15.2441 105.904 15.4646C106.279 15.6547 106.782 16.0947 106.976 16.4014L107.12 16.63H108.048H108.977L108.942 16.519C108.922 16.4577 108.844 16.2696 108.768 16.1008C108.168 14.7615 106.976 13.7842 105.543 13.4563C104.975 13.3265 104.061 13.3377 103.521 13.4816C101.566 14.0017 100.131 15.7277 100.013 17.6996C99.9227 19.2117 100.572 20.5991 101.823 21.5698C102.409 22.025 103.232 22.3661 103.963 22.4574C104.426 22.5152 105.136 22.4787 105.599 22.3742ZM124.229 22.4564C124.772 22.3889 125.466 22.1593 125.933 21.8937C126.499 21.5713 127.019 21.0857 127.797 20.153C128.192 19.679 128.541 19.2913 128.571 19.2913C128.601 19.2913 128.91 19.6334 129.257 20.0516C130.178 21.1622 130.625 21.5698 131.336 21.9495C132.95 22.8112 134.947 22.6252 136.369 21.4806C136.899 21.0538 137.304 20.5377 137.607 19.9046C137.993 19.0976 138.041 18.872 138.037 17.8973C138.034 17.1232 138.023 17.0289 137.892 16.63C137.559 15.6192 137.042 14.8736 136.267 14.2851C135.44 13.658 134.561 13.3635 133.53 13.3681C132.806 13.3716 132.294 13.4857 131.652 13.7868C130.755 14.2065 130.243 14.6581 129.146 15.9964C128.825 16.3867 128.289 17.0254 127.954 17.4157C127.618 17.806 127.057 18.4675 126.706 18.8857C125.737 20.0389 125.328 20.377 124.583 20.6406C124.096 20.813 123.276 20.8054 122.796 20.6244C122.297 20.4358 121.923 20.193 121.6 19.8468C121.244 19.4661 121.061 19.1331 120.932 18.6277C120.759 17.9505 120.818 17.4157 121.143 16.7395C121.617 15.7525 122.573 15.159 123.688 15.1605C124.22 15.1615 124.568 15.2411 125.029 15.4682C125.365 15.6334 125.948 16.1408 126.16 16.4521C126.227 16.5494 126.319 16.6295 126.365 16.6295C126.478 16.63 127.509 16.1079 127.696 15.9558L127.844 15.8352L127.569 15.4347C126.866 14.4093 125.879 13.7265 124.709 13.4563C124.186 13.3356 123.231 13.3341 122.741 13.4537C120.321 14.0443 118.724 16.4642 119.207 18.8097C119.627 20.849 121.205 22.2754 123.265 22.4766C123.631 22.5121 123.811 22.5086 124.229 22.4564ZM92.2421 19.821C92.2421 17.0893 92.2593 16.8931 92.5427 16.4019C93.2417 15.1889 94.7503 14.7859 95.8543 15.5173C96.1701 15.7262 96.5599 16.1601 96.6998 16.4577C96.9366 16.9605 96.9543 17.2008 96.9553 19.8362L96.9563 22.3073H97.7947H98.6332L98.6185 19.456L98.6038 16.6047L98.4649 16.1956C98.2773 15.6415 97.884 15.0033 97.4739 14.5862C95.9613 13.0477 93.4805 13.0183 91.9005 14.5192C91.2506 15.1362 90.8745 15.7576 90.6732 16.5443C90.5784 16.9139 90.5719 17.1121 90.5693 19.5097C90.5678 20.923 90.5673 22.1304 90.5678 22.1933C90.5693 22.3068 90.5724 22.3073 91.4057 22.3073H92.2421V19.821ZM112.101 17.9099L112.113 13.5379H111.252H110.389V17.9236V22.3099L111.238 22.2957L112.087 22.282L112.101 17.9099ZM115.661 19.5929L115.686 16.9032L115.878 16.517C116.287 15.6892 116.966 15.2451 117.93 15.1752L118.348 15.1448V14.2835V13.4223L117.803 13.4512C117.128 13.4867 116.778 13.5764 116.193 13.8643C115.261 14.3236 114.599 15.049 114.211 16.0349C113.961 16.669 113.938 16.9955 113.938 19.7556V22.3099L114.787 22.2957L115.636 22.282L115.661 19.5929ZM111.622 11.8109C111.869 11.7419 112.204 11.4413 112.322 11.1808C112.445 10.9126 112.444 10.4346 112.321 10.1639C112.039 9.54144 111.238 9.30776 110.644 9.67476C109.84 10.1715 109.939 11.4114 110.813 11.7916C111.006 11.8757 111.359 11.8838 111.622 11.8109ZM81.8506 17.1318C81.8506 17.073 81.9306 16.8728 82.028 16.6868C82.5374 15.7176 83.463 15.1585 84.5524 15.161C85.1328 15.1625 85.3735 15.2168 85.8551 15.453C86.4999 15.7698 87.1548 16.5028 87.3474 17.1242L87.3824 17.2383H84.6167H81.8506V17.1318ZM132.904 20.7091C132.494 20.6199 131.939 20.3446 131.559 20.042C131.286 19.8255 129.776 18.1603 129.717 18.0113C129.694 17.954 130.273 17.2287 130.94 16.4789C131.749 15.569 132.559 15.16 133.551 15.16C134.368 15.16 134.964 15.4043 135.531 15.971C135.953 16.3918 136.163 16.7532 136.299 17.2905C136.804 19.2897 134.953 21.1536 132.904 20.7091Z';
export const madeWith = (cls = '') => `<a class="made1 ${cls}" href="https://encir.co/" target="_blank" rel="noopener" aria-label="Made with Encirco"><span>Made with</span><svg width="58" height="13" viewBox="79.8 9.4 58.3 13.2" aria-hidden="true"><path d="${WORDMARK}" fill="currentColor"/></svg></a>`;
