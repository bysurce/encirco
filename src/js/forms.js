// Newsletter + contact forms (anonymous inserts) and the signed-in state of the nav.
import cfg from './config.js';
import { restHeaders } from './content.js';

const ready = Boolean(cfg.url && cfg.key);

async function insert(table, row) {
  if (!ready) throw new Error('offline');
  const res = await fetch(`${cfg.url}/rest/v1/${table}`, {
    method: 'POST',
    headers: { ...restHeaders(cfg.key), 'Content-Type': 'application/json', Prefer: 'return=minimal' },
    body: JSON.stringify(row),
  });
  if (res.status === 409) return 'duplicate';
  if (!res.ok) throw new Error(String(res.status));
  return 'ok';
}

// ---------- Newsletter ----------
document.querySelectorAll('.js-subscribe').forEach((form) => {
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const input = form.querySelector('input[type=email]');
    const btn = form.querySelector('button');
    if (!input.checkValidity()) { input.focus(); input.reportValidity(); return; }
    btn.disabled = true;
    try {
      const r = await insert('enc_newsletter_subscribers', { email: input.value.trim(), source: location.pathname });
      form.innerHTML = r === 'duplicate'
        ? '<p class="form-note">You’re already subscribed with that address.</p>'
        : '<p class="form-note">Subscribed. Look out for the next issue in your inbox.</p>';
    } catch {
      btn.disabled = false;
      let note = form.parentElement.querySelector('.form-note.err');
      if (!note) { note = document.createElement('p'); note.className = 'form-note err'; form.after(note); }
      note.textContent = 'We couldn’t save your email. Check your connection and try again.';
    }
  });
});

// ---------- Contact ----------
const contact = document.querySelector('.js-contact');
if (contact) {
  const topic = new URLSearchParams(location.search).get('topic');
  const radio = topic && contact.querySelector(`input[name=topic][value="${CSS.escape(topic)}"]`);
  if (radio) radio.checked = true;
  const msg = contact.querySelector('.form-msg');
  contact.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!contact.reportValidity()) return;
    const f = Object.fromEntries(new FormData(contact));
    const btn = contact.querySelector('button[type=submit]');
    btn.disabled = true; msg.className = 'form-msg'; msg.textContent = '';
    try {
      await insert('enc_contact_requests', {
        name: f.name.trim(), email: f.email.trim(), phone: f.phone?.trim() || null,
        company: f.company?.trim() || null, topic: f.topic || 'general', message: f.message?.trim() || null,
      });
      contact.innerHTML = `<div class="form-stack"><h2 class="t-h2">Thanks, ${escapeHtml(f.name.split(' ')[0])}.</h2><p class="c-2">We’ve got your message and will reply to ${escapeHtml(f.email)} within one working day.</p><p><a class="btn btn-secondary btn-sm" href="/">Back to home</a></p></div>`;
    } catch {
      btn.disabled = false;
      msg.className = 'form-msg err';
      msg.textContent = 'Your message wasn’t sent. Check your connection and try again.';
    }
  });
}

// ---------- Nav: show Dashboard when signed in ----------
const ref = ready ? new URL(cfg.url).hostname.split('.')[0] : '';
let signedIn = false;
try { signedIn = Boolean(ref && localStorage.getItem(`sb-${ref}-auth-token`)); } catch {}
if (signedIn) {
  // Signed in: one button, “Go to dashboard”. The Log in link would only repeat it, so hide it.
  document.querySelectorAll('[data-login], .nav-login').forEach((a) => { a.hidden = true; a.style.display = 'none'; });
  document.querySelectorAll('.w-nav [data-cta], .nav-cta').forEach((a) => {
    a.href = '/dashboard/';
    const label = [...a.childNodes].find((n) => n.nodeType === 3 && n.textContent.trim());
    a.textContent = 'Go to dashboard ›';
  });
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// ---------- Unsubscribe (link in every newsletter: /unsubscribe/?t=token) ----------
const unsub = document.querySelector('.js-unsub');
if (unsub) {
  const h = unsub.querySelector('[data-unsub-h]'), p = unsub.querySelector('[data-unsub-p]');
  const t = new URLSearchParams(location.search).get('t') || '';
  const fail = (title, text) => { h.textContent = title; p.textContent = text; };
  if (!/^[0-9a-f-]{36}$/i.test(t)) fail('This link isn’t complete', 'Open the unsubscribe link from the email again, or reply to any newsletter and we’ll take you off the list.');
  else if (!ready) fail('We couldn’t unsubscribe you', 'Email hello@encir.co and we’ll take you off the list.');
  else {
    fetch(`${cfg.url}/rest/v1/rpc/enc_newsletter_unsubscribe`, { method: 'POST', headers: { ...restHeaders(cfg.key), 'Content-Type': 'application/json' }, body: JSON.stringify({ p_token: t }) })
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((em) => (em
        ? fail('You’re unsubscribed', `${em} won’t get the Encirco newsletter any more. Emails about your account and filings still arrive as normal.`)
        : fail('We couldn’t find that subscription', 'It may already be removed. If you still get the newsletter, reply to it and we’ll take you off the list.')))
      .catch(() => fail('We couldn’t unsubscribe you', 'Check your connection and reload this page, or email hello@encir.co.'));
  }
}

// ---------- Referrals (encir.co/r/<code>, ?ref=<code>, encir.co/refer) ----------
// First link wins for 60 days. The app ties the account to the marketer after sign-in (enc_claim_referral).
const REF_KEY = 'enc-ref';
const rpc = (fn, body) => fetch(`${cfg.url}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { ...restHeaders(cfg.key), 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then((r) => (r.ok ? r.json() : Promise.reject(r.status)));
(function captureRef() {
  const m = location.pathname.match(/^\/r\/([a-z0-9-]{3,40})\/?$/i);
  const code = (m ? m[1] : new URLSearchParams(location.search).get('ref') || '').toLowerCase();
  if (!/^[a-z0-9-]{3,40}$/.test(code)) return;
  try {
    const old = JSON.parse(localStorage.getItem(REF_KEY) || 'null');
    if (!old || Date.now() - old.at > 60 * 864e5) localStorage.setItem(REF_KEY, JSON.stringify({ code, at: Date.now() }));
  } catch { /* storage off */ }
}());

const refPage = document.querySelector('.js-ref');
if (refPage) {
  const m = location.pathname.match(/^\/r\/([a-z0-9-]{3,40})\/?$/i);
  const f = new URLSearchParams(location.search).get('f');
  const pick = f && refPage.querySelector(`[data-ref-f="${CSS.escape(f)}"]`);
  if (pick) pick.classList.add('on');
  if (m && ready) {
    rpc('enc_referral_lookup', { p_code: m[1] }).then((d) => {
      if (!d || !d.name) return;
      const who = d.bank ? `${d.name} from ${d.bank}` : d.name;
      refPage.querySelector('[data-ref-tag]').textContent = `Recommended by ${who}`;
      refPage.querySelector('[data-ref-h]').textContent = pick ? `${d.name.split(' ')[0]} started your ${pick.querySelector('h3').textContent.toLowerCase()} registration.` : `${d.name.split(' ')[0]} recommended Encirco to register your business.`;
    }).catch(() => {});
  }
}

const referForm = document.querySelector('.js-refer');
if (referForm) {
  const msg = referForm.querySelector('.form-msg');
  referForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!referForm.reportValidity()) return;
    const v = Object.fromEntries(new FormData(referForm));
    const t = (x) => (x || '').trim() || null;
    const btn = referForm.querySelector('button[type=submit]');
    btn.disabled = true; msg.className = 'form-msg'; msg.textContent = '';
    try {
      await insert('enc_marketer_applications', { full_name: v.full_name.trim(), email: v.email.trim().toLowerCase(), phone: v.phone.trim(), bank: v.bank.trim(), role: t(v.role), city: t(v.city), volume: t(v.volume), note: t(v.note) });
      referForm.innerHTML = `<div class="form-stack"><h2 class="t-h2">Thanks, ${escapeHtml(v.full_name.trim().split(' ')[0])}.</h2><p class="c-2">We’ve got your application and will reply to ${escapeHtml(v.email.trim())} within two working days. Once you’re approved you’ll get your referral link and a sign-in for the Partner portal.</p><p><a class="btn btn-secondary btn-sm" href="/">Back to home</a></p></div>`;
    } catch {
      btn.disabled = false;
      msg.className = 'form-msg err';
      msg.textContent = 'Your application wasn’t sent. Check your connection and try again, or email hello@encir.co.';
    }
  });
}

// The commission rate on /refer comes from Site settings (refer_commission_pct); without one it just says "commission".
const rateEls = document.querySelectorAll('[data-refer-rate]');
if (rateEls.length && ready) {
  fetch(`${cfg.url}/rest/v1/enc_site_settings?key=eq.refer_commission_pct&select=value`, { headers: restHeaders(cfg.key) })
    .then((r) => r.json()).then((rows) => {
      const pct = Number(String(rows?.[0]?.value || '').replace('%', '').trim());
      if (pct > 0) rateEls.forEach((el) => { el.textContent = `${pct}% commission`; });
    }).catch(() => {});
}

// ---------- "Ask about Encirco": Compass answers visitors on the website (enc-site-ask) ----------
document.querySelectorAll('[data-askbar]').forEach((box) => {
  const form = box.querySelector('form'), input = form.q, btn = form.querySelector('button'), out = box.querySelector('[data-askout]');
  let hist = [];
  const show = (q, body) => { out.hidden = false; out.innerHTML = `<p class="q">${escapeHtml(q)}</p>${body}`; };
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const q = input.value.trim(); if (!q || btn.disabled) return;
    if (!ready) return show(q, '<p class="a">Compass isn’t available right now. Try again in a minute.</p>');
    btn.disabled = true; show(q, '<span class="dots" aria-label="Compass is thinking"><i></i><i></i><i></i></span>');
    try {
      const res = await fetch(`${cfg.url}/functions/v1/enc-site-ask`, { method: 'POST', headers: { ...restHeaders(cfg.key), 'Content-Type': 'application/json' }, body: JSON.stringify({ q, history: hist }) });
      const data = await res.json().catch(() => ({}));
      if (res.status === 429) throw new Error('You’ve asked a lot in a short time. Sign up free to keep asking Compass, or try again in an hour.');
      if (!res.ok || !data.text) throw new Error('Compass couldn’t answer that just now. Try again in a minute.');
      hist = [...hist, { role: 'user', content: q }, { role: 'assistant', content: data.text }].slice(-4);
      const link = (t) => escapeHtml(t).replace(/(^|\s)(\/[a-z0-9\-\/]+\/)/gi, (m, s1, path) => `${s1}<a href="${path}">${path}</a>`);
      show(q, `<p class="a">${link(data.text)}</p><div class="acts"><a class="w1-btn dark" href="${signedIn ? '/dashboard/compass/' : '/signup/'}">${signedIn ? 'Continue in Compass ›' : 'Start your business ›'}</a><a class="w1-btn white" href="/call" target="_blank" rel="noopener">Talk to a person ›</a></div>`);
      input.value = ''; input.placeholder = 'Ask a follow-up...';
    } catch (err) {
      show(q, `<p class="a">${escapeHtml(err.message)}</p>`);
    } finally { btn.disabled = false; }
  });
});
