// encir.co/b/<slug>/ : a business's booking page. Built to Figma "V1 · 11 Bookings": Business page 694:16106,
// Pick a time 694:500, Your details 694:15962, Confirmed 694:16042, Mobile 696:1184 and the background variants.
// encir.co/b/<slug>/<event>/ picks a time; encir.co/b/booking/?t=… is the guest's own booking (change, cancel, pay).
// No sign-in: everything goes through the enc_booking_* RPCs. Paying is a bank transfer straight to the business.
import cfg from './config.js';
import { ic } from './v1-icons.js';
import { esc, ngn, priceTxt, len, dayKey, todayKey, tm, hm12, dYear, dLong, dShort, at, PLACES, placeName, placeMark, bgCss, bgIsPlain,
  calHTML, monthOf, shiftMonth, ics, initials, madeWith } from './book-shared.js';

const $ = (s) => document.querySelector(s);
const root = $('[data-root]'), wrap = $('[data-bg]');
const hdr = cfg.key.startsWith('sb_') ? { apikey: cfg.key } : { apikey: cfg.key, Authorization: `Bearer ${cfg.key}` };
async function rpc(fn, body) {
  const r = await fetch(`${cfg.url}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { ...hdr, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const t = await r.text(); let j = null; try { j = t ? JSON.parse(t) : null; } catch { /* not JSON */ }
  if (!r.ok) throw new Error(j?.message || 'Something went wrong. Try again.');
  return j;
}
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const say = (t) => { root.innerHTML = `<p class="bp-msg" role="status">${t}</p>`; };
// An address with no booking page: say so, and give a way out (encir.co, or make your own page).
const lost = () => { document.title = 'Booking page not found, Encirco'; let m = document.querySelector('meta[name=robots]'); if (!m) { m = document.createElement('meta'); m.name = 'robots'; document.head.append(m); } m.content = 'noindex';
  root.innerHTML = `<div class="bp-lost" role="status"><h1>There’s no booking page here</h1><p>Check the link with the business. The address may be mistyped, or the page may have moved.</p><div class="a"><a class="bp-lb pri" href="https://encir.co/bookings/">Make your own booking page</a><a class="bp-lb" href="https://encir.co/">Go to Encirco</a></div></div>`; };
const mq = matchMedia('(max-width:720px)');

// /b/<slug>/<event>/ (or <slug>.encir.co/<event> once subdomains point here)
// encir.co/b/<slug>/<event>/ always works; on <slug>.encir.co the path is just /<event>.
const onB = location.pathname.startsWith('/b/');
const segs = (onB ? location.pathname.slice(3) : location.pathname).split('/').filter(Boolean).map(decodeURIComponent);
const sub = !onB && /^[a-z0-9-]+\.encir\.co$/.test(location.hostname) && !/^(www|app)\./.test(location.hostname) ? location.hostname.split('.')[0] : null;
const [slug, evSlug] = sub ? [sub, segs[0]] : segs;
const qs = new URLSearchParams(location.search);
const P = { data: null, mo: null, day: null, slot: null, h24: false, step: 'pick', form: { name: '', email: '', phone: '', notes: '', guests: [], loc: null }, busy: false, err: '', moving: qs.get('r') || '' };

function paint(page) {
  const bg = page?.bg || {};
  wrap.setAttribute('style', bgCss(bg));
  wrap.classList.toggle('photo', !bgIsPlain(bg));
  wrap.classList.toggle('dark', bg.card === 'dark');
}
const foot = () => madeWith();
const avatar = (pg, cls = '') => pg.logo ? `<img class="bp-av ${cls}" src="${esc(pg.logo)}" alt="">` : `<span class="bp-av ${cls}" aria-hidden="true">${esc(initials(pg.title))}</span>`;

(async () => {
  try {
    if (segs[0] === 'booking' && !sub) return await bookingPage(qs.get('t') || '');
    if (!slug) return say('This booking link isn’t complete.');
    if (!evSlug) return await businessPage();
    await eventPage();
  } catch (x) { say(esc(x.message || 'This page couldn’t open. Try again.')); }
})();

// ---------- Business page (694:16106) ----------
async function businessPage() {
  const d = await rpc('enc_booking_public', { p_slug: slug });
  if (!d) return lost();
  const pg = d.page; paint(pg); document.title = `Book ${pg.title} | Encirco`;
  const chips = (e) => [`<span class="bp-chip">${ic('Clock', 12)}${len(e.duration)}</span>`, ...(e.locations || []).slice(0, 2).map((l) => `<span class="bp-chip">${PLACES[l.kind]?.logo ? placeMark(l, ic, 13) : ''}${esc(placeName(l))}</span>`)].join('');
  const rows = (d.events || []).map((e) => `<a class="bp-ev" href="${href(e.slug)}"><div><b>${esc(e.title)}</b>${e.description ? `<small>${esc(e.description)}</small>` : ''}<span>${chips(e)}</span></div><em>${priceTxt(e.price)}</em>${ic('Chevron right', 16)}</a>`).join('');
  const head = `<header class="bp-biz">${avatar(pg, 'lg')}<h1>${esc(pg.title)}</h1>${pg.about ? `<p>${esc(pg.about)}</p>` : ''}${pg.rc ? `<span class="rc">${ic('Badge check', 14)}Registered business · RC ${esc(pg.rc)}</span>` : ''}</header>`;
  const list = rows ? `<div class="bp-evs">${rows}</div>` : '<div class="bp-evs"><p class="bp-none">There’s nothing to book here yet.</p></div>';
  root.innerHTML = wrap.classList.contains('photo')
    ? `<div class="bp-bizc">${head}${list}</div>${foot('Booking by')}`
    : `${head}${list}${foot('Get your own booking page on')}`;
  root.classList.add('biz');
}
const href = (e) => (sub ? `/${encodeURIComponent(e)}` : `/b/${encodeURIComponent(slug)}/${encodeURIComponent(e)}/`);

// ---------- Pick a time (694:500, 696:1184) and Your details (694:15962) ----------
async function eventPage(month) {
  const d = await rpc('enc_booking_public_event', { p_slug: slug, p_event: evSlug, p_month: month ? `${month}-01` : null });
  if (!d) return lost();
  paint(d.page);
  if (!d.event) { root.innerHTML = `<div class="bp-card bp-done"><h1>This link has changed</h1><p>${esc(d.page.title)} doesn’t take this booking any more.</p><a class="bp-b sec" href="${sub ? '/' : `/b/${encodeURIComponent(slug)}/`}">See what you can book</a></div>${foot('Booking by')}`; return; }
  P.data = d; P.mo = d.month;
  document.title = `${d.event.title} · ${d.page.title} | Encirco`;
  if (!P.form.loc) P.form.loc = d.event.locations?.[0]?.kind || null;
  if (!P.day || monthOf(P.day) !== P.mo) { const days = Object.keys(d.days || {}).sort(); P.day = days.includes(P.day) ? P.day : days[0] || null; }
  draw();
}
function info(full) {
  const d = P.data, e = d.event, pg = d.page;
  const loc = (e.locations || []).find((l) => l.kind === P.form.loc) || e.locations?.[0];
  const row = (icon, t) => `<span class="r">${icon}<span>${t}</span></span>`;
  const when = P.slot ? [row(ic('Calendar', 16), esc(dYear(P.day))), row(ic('Clock', 16), `${fmt(P.slot)} to ${fmt(addMin(P.slot, e.duration))} · ${len(e.duration)}`)] : [row(ic('Clock', 16), len(e.duration))];
  return `<div class="bp-info">${avatar(pg)}<small class="who">${esc(pg.title)}</small><h1>${esc(e.title)}</h1>${full && e.description ? `<p>${esc(e.description)}</p>` : ''}
    ${when.join('')}${loc ? row(placeMark(loc, ic, 17) || ic('Location', 16), esc(placeName(loc))) : ''}
    ${Number(e.price) > 0 ? row(ic('Naira', 16), `${ngn(e.price)}${P.slot ? '' : pg.take_payment ? ', paid when you book' : ''}`) : ''}${row(ic('Globe', 16), esc(pg.tz))}</div>`;
}
const fmt = (hhmm) => (P.h24 ? hhmm : hm12(hhmm));
const addMin = (hhmm, m) => { const [h, mi] = hhmm.split(':').map(Number); const t = h * 60 + mi + m; return `${String(Math.floor(t / 60) % 24).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; };
function calendar() {
  const d = P.data, t = todayKey(), free = d.days || {};
  const until = d.until || '9999';
  return calHTML(P.mo, (k) => ({ cls: [k === P.day ? 'on' : free[k] ? 'has' : ''].join(' '), dot: k === t, attrs: free[k] ? `data-day="${k}" aria-label="${dLong(k)}, ${free[k].length} times"${k === P.day ? ' aria-pressed="true"' : ''}` : '' }),
    { prev: P.mo > monthOf(t), next: `${shiftMonth(P.mo, 1)}-01` <= until });
}
function slots(mobile) {
  const list = (P.data.days || {})[P.day] || [];
  if (!P.day) return `<p class="bp-none">${Object.keys(P.data.days || {}).length ? 'Pick a day.' : 'No free times this month. Try next month.'}</p>`;
  const btns = list.map((s) => `<button type="button" class="bp-slot${P.slot === s ? ' on' : ''}" data-slot="${s}"><i></i>${fmt(s)}</button>`).join('');
  if (mobile) return `<div class="bp-sh"><b>${esc(dShort(P.day))}</b><small>${esc(P.data.page.tz)}</small></div><div class="bp-grid">${btns}</div>`;
  const [w, , ] = dShort(P.day).split(' ');
  return `<div class="bp-sh"><b>${w} <span>${P.day.slice(8)}</span></b><div class="bp-seg">${['12h', '24h'].map((k) => `<button type="button" data-h24="${k === '24h'}" aria-pressed="${P.h24 === (k === '24h')}">${k}</button>`).join('')}</div></div><div class="bp-slots">${btns}</div>`;
}
function draw() {
  const mobile = mq.matches;
  root.classList.remove('biz');
  if (P.step === 'details') return drawDetails();
  const moving = P.moving ? `<p class="bp-note">${ic('Refresh', 14)}Pick a new time for your booking.</p>` : '';
  root.innerHTML = mobile
    ? `${moving}<div class="bp-card bp-m"><div class="bp-mi">${miniInfo()}</div><div class="bp-mc">${calendar()}</div><div class="bp-ms">${slots(true)}</div></div>
       ${P.slot ? `<button type="button" class="bp-go" data-next>Continue with ${fmt(P.slot)}</button>` : ''}${foot('Booking by')}`
    : `${moving}<div class="bp-card bp-pick">${info(true)}<div class="bp-calc">${calendar()}</div><div class="bp-slc">${slots(false)}</div></div>${foot('Booking by')}`;
  bindPick();
}
function miniInfo() {
  const d = P.data, e = d.event, loc = e.locations?.[0];
  return `<div class="t">${avatar(d.page, 'sm')}<small>${esc(d.page.title)}</small></div><h1>${esc(e.title)}</h1>
    <div class="r"><span>${ic('Clock', 16)}${len(e.duration)}</span>${loc ? `<span>${placeMark(loc, ic, 17) || ''}${esc(placeName(loc))}</span>` : ''}${Number(e.price) > 0 ? `<span>${ic('Naira', 16)}${ngn(e.price)}</span>` : ''}</div>`;
}
function bindPick() {
  root.querySelectorAll('[data-day]').forEach((b) => b.addEventListener('click', () => { P.day = b.dataset.day; P.slot = null; draw(); }));
  root.querySelectorAll('[data-mo]').forEach((b) => b.addEventListener('click', async () => { const mo = shiftMonth(P.mo, Number(b.dataset.mo)); P.day = null; P.slot = null; root.querySelector('.bp-card')?.setAttribute('aria-busy', 'true'); await eventPage(mo); }));
  root.querySelectorAll('[data-h24]').forEach((b) => b.addEventListener('click', () => { P.h24 = b.dataset.h24 === 'true'; draw(); }));
  root.querySelectorAll('[data-slot]').forEach((b) => b.addEventListener('click', () => {
    P.slot = b.dataset.slot;
    if (P.moving) return moveTo();
    if (mq.matches) { draw(); root.querySelector('[data-next]')?.focus(); } else { P.step = 'details'; draw(); }
  }));
  root.querySelector('[data-next]')?.addEventListener('click', () => { if (P.moving) return moveTo(); P.step = 'details'; draw(); scrollTo(0, 0); });
}
async function moveTo() {
  if (!confirm(`Move your booking to ${dLong(P.day)} at ${hm12(P.slot)}?`)) { P.slot = null; return draw(); }
  try { await rpc('enc_booking_reschedule', { p_token: P.moving, p_start: at(P.day, P.slot) }); location.href = `/b/booking/?t=${encodeURIComponent(P.moving)}&moved=1`; }
  catch (x) { alertMsg(x.message); P.slot = null; await eventPage(P.mo); }
}
const alertMsg = (t) => { const n = document.createElement('p'); n.className = 'bp-toast'; n.setAttribute('role', 'alert'); n.textContent = t; document.body.appendChild(n); setTimeout(() => n.remove(), 5000); };

function drawDetails() {
  const d = P.data, e = d.event, pg = d.page, f = P.form;
  const pay = Number(e.price) > 0 && pg.take_payment;
  const first = (pg.host || pg.title || '').split(' ')[0];
  const locs = e.locations || [];
  const where = locs.length > 1 ? `<label class="bp-f"><span>Where</span><span class="bp-in sel"><select name="loc">${locs.map((l) => `<option value="${l.kind}"${l.kind === f.loc ? ' selected' : ''}>${esc(placeName(l))}</option>`).join('')}</select>${ic('Chevron down', 14)}</span></label>` : '';
  const needPhone = ['phone', 'whatsapp'].includes(f.loc);
  const rule = pg.cancel_hours ? `free up to ${pg.cancel_hours >= 48 && pg.cancel_hours % 24 === 0 ? `${pg.cancel_hours / 24} days` : `${pg.cancel_hours} hours`} before` : 'free any time before';
  root.innerHTML = `<div class="bp-card bp-det">${info(false)}
    <form class="bp-form" novalidate>
      <label class="bp-f"><span>Your name</span><span class="bp-in"><input name="name" value="${esc(f.name)}" autocomplete="name" maxlength="120" required></span></label>
      <label class="bp-f"><span>Email</span><span class="bp-in"><input name="email" type="email" value="${esc(f.email)}" autocomplete="email" maxlength="200" required></span></label>
      <label class="bp-f"><span>Phone or WhatsApp${needPhone ? '' : ''}</span><span class="bp-in"><input name="phone" type="tel" value="${esc(f.phone)}" autocomplete="tel" maxlength="40"${needPhone ? ' required' : ''}></span></label>
      ${where}
      <label class="bp-f"><span>What would you like to talk about?</span><span class="bp-in ta"><textarea name="notes" rows="3" maxlength="2000">${esc(f.notes)}</textarea></span></label>
      ${f.guests.map((g, i) => `<label class="bp-f"><span>Guest email</span><span class="bp-in"><input name="guest-${i}" type="email" value="${esc(g)}" maxlength="200"><button type="button" class="bp-x" data-rmg="${i}" aria-label="Remove guest">${ic('Close', 14)}</button></span></label>`).join('')}
      ${f.guests.length < 10 ? `<button type="button" class="bp-lk" data-addg>${ic('Plus', 14)}Add guests</button>` : ''}
      ${pay ? `<div class="bp-pay">${ic('Credit card', 16)}<div><b>Pay ${ngn(e.price)} to confirm</b><small>Bank transfer to ${esc(pg.title)}. Refunded if ${esc(first)} cancels.</small></div></div>` : ''}
      ${P.err ? `<p class="bp-err" role="alert">${esc(P.err)}</p>` : ''}
      <div class="bp-act"><button type="button" class="bp-b ghost" data-back>Back</button><button type="submit" class="bp-b pri"${P.busy ? ' aria-busy="true" disabled' : ''}>${pay ? 'Pay and book' : 'Book'}</button></div>
      <p class="bp-fine">By booking you agree to ${esc(pg.title)}${/s$/i.test(pg.title) ? '’' : '’s'} cancellation rules: ${rule}.</p>
    </form></div>${foot('Booking by')}`;
  const form = root.querySelector('form');
  const keep = () => { f.name = form.name.value; f.email = form.email.value; f.phone = form.phone.value; f.notes = form.notes.value; f.guests = f.guests.map((_, i) => form[`guest-${i}`]?.value || ''); if (form.loc) f.loc = form.loc.value; };
  form.addEventListener('input', keep);
  form.loc?.addEventListener('change', () => { keep(); drawDetails(); });
  root.querySelector('[data-addg]')?.addEventListener('click', () => { keep(); f.guests.push(''); drawDetails(); root.querySelector(`[name="guest-${f.guests.length - 1}"]`)?.focus(); });
  root.querySelectorAll('[data-rmg]').forEach((b) => b.addEventListener('click', () => { keep(); f.guests.splice(Number(b.dataset.rmg), 1); drawDetails(); }));
  root.querySelector('[data-back]').addEventListener('click', () => { keep(); P.step = 'pick'; P.err = ''; draw(); });
  if (!f.name) form.name.focus();
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault(); keep(); P.err = '';
    if (!f.name.trim()) { P.err = 'Add your name.'; return drawDetails(); }
    if (!EMAIL.test(f.email.trim())) { P.err = 'Check your email address.'; return drawDetails(); }
    if (needPhone && f.phone.replace(/\D/g, '').length < 7) { P.err = 'Add the number to call you on.'; return drawDetails(); }
    if (f.guests.some((g) => g.trim() && !EMAIL.test(g.trim()))) { P.err = 'Check your guests’ email addresses.'; return drawDetails(); }
    P.busy = true; drawDetails();
    try {
      const r = await rpc('enc_booking_create', { p_slug: slug, p_event: evSlug, p_start: at(P.day, P.slot), p_name: f.name.trim(), p_email: f.email.trim(), p_phone: f.phone.trim() || null, p_notes: f.notes.trim() || null, p_guests: f.guests.map((g) => g.trim()).filter(Boolean), p_location: f.loc });
      location.href = `/b/booking/?t=${encodeURIComponent(r.token)}&new=1`;
    } catch (x) {
      P.busy = false; P.err = x.message;
      if (/taken/i.test(x.message)) { P.step = 'pick'; P.slot = null; await eventPage(P.mo); alertMsg(x.message); return; }
      drawDetails();
    }
  });
}
mq.addEventListener?.('change', () => { if (P.data && P.step === 'pick') draw(); });

// ---------- The guest's booking (694:16042) ----------
async function bookingPage(token) {
  if (!/^[0-9a-f]{20,64}$/i.test(token)) return say('This link isn’t complete. Open it again from your confirmation email.');
  const b = await rpc('enc_booking_get', { p_token: token });
  if (!b) return say('We couldn’t find this booking. Check the link in your confirmation email.');
  paint(b.page); document.title = `${b.title} · ${b.page.title} | Encirco`;
  const k = dayKey(b.start_at), pg = b.page, l = b.location || {};
  const cancelled = b.status === 'cancelled', past = new Date(b.end_at) < new Date(), pending = b.status === 'pending';
  const owes = ['waiting', 'claimed'].includes(b.pay_status);
  const placeRow = PLACES[l.kind] ? `<div class="wv">${PLACES[l.kind].logo ? placeMark(l, ic, 22) : ic(PLACES[l.kind].icon, 20)}<div><b>${esc(PLACES[l.kind].name)}</b>${
    (l.kind === 'meet' || l.kind === 'zoom') && l.link ? `<a href="${esc(l.link)}" target="_blank" rel="noopener">${esc(l.link.replace(/^https:\/\//, ''))}</a>`
      : l.kind === 'in_person' && l.detail ? `<span>${esc(l.detail)}</span>` : (l.kind === 'phone' && l.detail) ? `<span>Call ${esc(l.detail)}, or ${esc(pg.title)} calls ${esc(b.phone || 'you')}</span>` : b.phone ? `<span>${esc(pg.title)} calls you on ${esc(b.phone)}</span>` : ''}</div></div>` : '';
  const paidRow = Number(b.price) > 0 ? (b.pay_status === 'paid' ? `${ngn(b.price)} · receipt sent` : b.pay_status === 'claimed' ? `${ngn(b.price)} · you said you’ve paid. ${esc(pg.title)} will confirm.` : b.pay_status === 'waiting' ? `${ngn(b.price)} · not paid yet` : ngn(b.price)) : '';
  const title = cancelled ? 'This booking is cancelled' : pending ? 'Request sent' : past ? 'This booking has passed' : owes && b.pay_status === 'waiting' ? 'Your time is held' : qs.get('moved') ? 'Your booking has moved' : 'You are booked in';
  const line = cancelled ? `${b.cancelled_by === 'owner' ? `${esc(pg.title)} cancelled it.` : 'You cancelled it.'} Book another time whenever you like.`
    : pending ? `${esc(pg.title)} confirms each booking. We’ll email ${esc(b.email)} when they reply.`
    : owes && b.pay_status === 'waiting' ? `Pay ${ngn(b.price)} below to confirm it. We emailed the details to ${esc(b.email)}.` : `We emailed the details to ${esc(b.email)}.`;
  const payBox = owes && !cancelled ? (b.pay ? `<div class="bp-bank"><b>Pay ${ngn(b.price)} by bank transfer</b><small>Send it to ${esc(pg.title)}, with ${esc(b.code)} as the reference.</small>
      <dl><div><dt>Bank</dt><dd>${esc(b.pay.bank || '')}</dd></div><div><dt>Account number</dt><dd>${esc(b.pay.account_no)}<button type="button" class="bp-x" data-cp="${esc(b.pay.account_no)}" aria-label="Copy account number">${ic('Copy', 14)}</button></dd></div><div><dt>Account name</dt><dd>${esc(b.pay.account_name || pg.title)}</dd></div><div><dt>Reference</dt><dd>${esc(b.code)}<button type="button" class="bp-x" data-cp="${esc(b.code)}" aria-label="Copy reference">${ic('Copy', 14)}</button></dd></div></dl>
      ${b.pay_status === 'claimed' ? `<p class="ok">${ic('Check circle', 14)}Thanks. ${esc(pg.title)} will confirm once it arrives.</p>` : '<button type="button" class="bp-b pri" data-claim>I’ve sent the money</button>'}
      <p class="fine">You pay ${esc(pg.title)} directly. Encirco never holds your money.</p></div>`
    : `<div class="bp-bank"><b>Pay ${ngn(b.price)} to confirm</b><small>${esc(pg.title)} will send you their bank details.</small></div>`) : '';
  root.innerHTML = `<div class="bp-card bp-done">
    <span class="ck${cancelled ? ' x' : pending ? ' wait' : ''}">${ic(cancelled ? 'Close' : pending ? 'Clock' : 'Check', 22)}</span>
    <h1>${title}</h1><p class="ln">${line}</p><hr>
    <div class="rw"><span>What</span><div><span class="v">${esc(b.title)} with ${esc(pg.title)}</span></div></div>
    <div class="rw"><span>When</span><div><b>${esc(dLong(k))}</b><small>${tm(b.start_at)} to ${tm(b.end_at)}, ${esc(pg.tz)}</small></div></div>
    <div class="rw"><span>Who</span><div><b>${esc(pg.host || pg.title)}, host</b><small>${esc(b.name)}${(b.guests || []).length ? ` and ${b.guests.length} guest${b.guests.length === 1 ? '' : 's'}` : ''}</small></div></div>
    ${placeRow ? `<div class="rw"><span>Where</span><div>${placeRow}</div></div>` : ''}
    ${paidRow ? `<div class="rw"><span>${b.pay_status === 'paid' ? 'Paid' : 'Price'}</span><div><span class="v">${paidRow}</span></div></div>` : ''}
    ${payBox}<hr>
    <div class="bp-act c">${cancelled || past ? `<a class="bp-b sec" href="/b/${encodeURIComponent(pg.slug)}/">Book another time</a>`
      : `<div class="bp-pop"><button type="button" class="bp-b sec" data-cal>${ic('Calendar check', 16)}Add to calendar</button></div><a class="bp-b ghost" href="/b/${encodeURIComponent(pg.slug)}/${encodeURIComponent(b.event_slug || '')}/?r=${encodeURIComponent(token)}"${b.event_slug ? '' : ' hidden'}>Reschedule</a><button type="button" class="bp-b ghost" data-cancel>Cancel</button>`}</div>
    <div class="bp-cx" hidden><label class="bp-f"><span>Tell ${esc(pg.title)} why (optional)</span><span class="bp-in ta"><textarea name="reason" rows="2" maxlength="500"></textarea></span></label>
      <div class="bp-act"><button type="button" class="bp-b ghost" data-keep>Keep my booking</button><button type="button" class="bp-b pri" data-docancel>Cancel booking</button></div></div>
  </div>`;
  root.querySelectorAll('[data-cp]').forEach((x) => x.addEventListener('click', async () => { try { await navigator.clipboard.writeText(x.dataset.cp); alertMsg('Copied.'); } catch { alertMsg(x.dataset.cp); } }));
  root.querySelector('[data-claim]')?.addEventListener('click', async (e) => { e.currentTarget.setAttribute('aria-busy', 'true'); try { await rpc('enc_booking_claim', { p_token: token }); await bookingPage(token); } catch (x) { alertMsg(x.message); } });
  root.querySelector('[data-cal]')?.addEventListener('click', (e) => {
    const host = e.currentTarget.parentElement; const open = host.querySelector('.bp-menu'); if (open) return open.remove();
    const f = (s) => new Date(s).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    const g = `https://calendar.google.com/calendar/render?${new URLSearchParams({ action: 'TEMPLATE', text: `${b.title} with ${pg.title}`, dates: `${f(b.start_at)}/${f(b.end_at)}`, details: location.href.split('&')[0], location: l.link || l.detail || '' })}`;
    const blob = URL.createObjectURL(new Blob([ics(b)], { type: 'text/calendar' }));
    host.insertAdjacentHTML('beforeend', `<div class="bp-menu" role="menu"><a role="menuitem" href="${g}" target="_blank" rel="noopener">Google Calendar</a><a role="menuitem" href="${blob}" download="booking.ics">Apple or Outlook (.ics)</a></div>`);
  });
  const cx = root.querySelector('.bp-cx');
  root.querySelector('[data-cancel]')?.addEventListener('click', () => { cx.hidden = false; cx.querySelector('textarea').focus(); });
  root.querySelector('[data-keep]')?.addEventListener('click', () => { cx.hidden = true; });
  root.querySelector('[data-docancel]')?.addEventListener('click', async (e) => { e.currentTarget.setAttribute('aria-busy', 'true'); try { await rpc('enc_booking_cancel', { p_token: token, p_reason: cx.querySelector('textarea').value.trim() || null }); await bookingPage(token); } catch (x) { alertMsg(x.message); e.currentTarget?.removeAttribute('aria-busy'); } });
}
