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

// ---------- Compass AI on the website (answered by enc-site-ask) ----------
// Hover (or tap) the Compass AI pill and type a question about Encirco. Every answer can also be taken
// to another AI (ChatGPT, Claude, Perplexity, Google AI) with the question already filled in.
(() => {
  if (!document.body.classList.contains('w') || document.querySelector('.w-ai')) return;
  const SPARK = (s = 16) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M15 2l.54 2.39a4.5 4.5 0 0 0 3.47 3.47L21.4 8.4l-2.39.54a4.5 4.5 0 0 0-3.47 3.47L15 14.8l-.54-2.39a4.5 4.5 0 0 0-3.47-3.47L8.6 8.4l2.39-.54a4.5 4.5 0 0 0 3.47-3.47z"/><path d="M7 13l.4 1.6a2.4 2.4 0 0 0 1.8 1.8L10.8 17l-1.6.4a2.4 2.4 0 0 0-1.8 1.8L7 20.8l-.4-1.6a2.4 2.4 0 0 0-1.8-1.8L3.2 17l1.6-.4a2.4 2.4 0 0 0 1.8-1.8z"/></svg>`;
  const ctx = (q) => `About Encirco (encir.co), the Nigerian service that registers businesses with CAC, handles SCUML, trademarks, bank accounts and business email: ${q}`;
  const AIS = [['ChatGPT', (q) => `https://chatgpt.com/?q=${encodeURIComponent(ctx(q))}`], ['Claude', (q) => `https://claude.ai/new?q=${encodeURIComponent(ctx(q))}`], ['Perplexity', (q) => `https://www.perplexity.ai/search?q=${encodeURIComponent(ctx(q))}`], ['Google AI', (q) => `https://www.google.com/search?udm=50&q=${encodeURIComponent(ctx(q))}`]];
  const aiLinks = (q) => AIS.map(([n, u]) => `<a href="${u(q)}" target="_blank" rel="noopener">${n}</a>`).join('');
  const box = document.createElement('div');
  box.className = 'w-ai fresh';
  box.innerHTML = `<div class="w-ai-p" aria-live="polite"></div>
    <div class="w-ai-chips"><button type="button" style="--d:60ms">How do I start my business?</button><button type="button" style="--d:130ms">What can Encirco do for my business?</button><button type="button" style="--d:200ms">I want to earn by referring customers</button></div>
    <div class="w-ai-ring"><form class="w-ai-f" role="search"><button type="button" class="w-ai-go" aria-label="Ask Compass AI about Encirco" aria-expanded="false">${SPARK(20)}</button><label class="sr" for="w-ai-q">Ask about Encirco</label><input id="w-ai-q" name="q" type="text" maxlength="500" autocomplete="off" placeholder="Ask about Encirco..." enterkeyhint="send"><button type="submit" class="w-ai-send" aria-label="Send"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button></form></div>`;
  document.body.append(box);
  const form = box.querySelector('form'), input = form.q, go = box.querySelector('.w-ai-go'), send = box.querySelector('.w-ai-send'), panel = box.querySelector('.w-ai-p'), ring = box.querySelector('.w-ai-ring');
  let hist = [], log = '', hideT;
  const open = (on) => { box.classList.toggle('open', on); go.setAttribute('aria-expanded', String(on)); if (on) setTimeout(() => input.focus(), 80); };
  // Hover (desktop): the pill opens into the bar so you can just type; it closes again if you leave it empty
  const canHover = matchMedia('(hover: hover)').matches;
  if (canHover) {
    ring.addEventListener('mouseenter', () => { clearTimeout(hideT); if (!box.classList.contains('open')) open(true); });
    ring.addEventListener('mouseleave', () => { hideT = setTimeout(() => { if (!input.value && !box.classList.contains('talk') && document.activeElement !== input) open(false); }, 600); });
    input.addEventListener('blur', () => { hideT = setTimeout(() => { if (!input.value && !box.classList.contains('talk') && !ring.matches(':hover')) open(false); }, 300); });
  }
  box.querySelectorAll('.w-ai-chips button').forEach((b) => b.addEventListener('click', () => { clearTimeout(hideT); input.value = b.textContent; form.requestSubmit(); }));
  [box.querySelector('.w-ai-chips')].forEach((el) => { el.addEventListener('mouseenter', () => clearTimeout(hideT)); el.addEventListener('mouseleave', () => { hideT = setTimeout(() => { if (!input.value && !box.classList.contains('talk') && document.activeElement !== input) open(false); }, 600); }); });
  go.addEventListener('click', () => open(!box.classList.contains('open')));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && box.classList.contains('open')) { open(false); go.focus(); } });
  document.addEventListener('click', (e) => { if (!box.contains(e.target) && !box.classList.contains('talk')) open(false); });
  // Answers: short paragraphs, "- " lines as a list, Encirco paths as small links
  const LABEL = { '/signup/': 'Sign up', '/pricing/': 'See pricing', '/dashboard/': 'Open your dashboard', '/refer/': 'Refer and earn', '/call': 'Book a call' };
  const fmt = (t) => {
    const out = []; let list = [];
    const flush = () => { if (list.length) { out.push(`<ul>${list.map((x) => `<li>${x}</li>`).join('')}</ul>`); list = []; } };
    const inline = (x) => escapeHtml(x).replace(/(^|\s)(\/[a-z0-9\-\/]+\/?)(?=[\s.,!?)]|$)/gi, (m, sp, path) => `${sp}<a class="go" href="${path}">${LABEL[path] || path} <span aria-hidden="true">›</span></a>`);
    String(t).split(/\n+/).forEach((line) => { const l = line.trim(); if (!l) return; if (/^[-•*]\s+/.test(l)) list.push(inline(l.replace(/^[-•*]\s+/, ''))); else { flush(); out.push(`<p>${inline(l)}</p>`); } });
    flush(); return out.join('');
  };
  const NAME = { gemini: 'Gemini', anthropic: 'Claude', openai: 'GPT' };
  const reset = () => { box.classList.remove('talk'); box.classList.add('fresh'); log = ''; hist = []; input.placeholder = 'Ask about Encirco...'; };
  const paint = (tail = '', foot = '') => {
    panel.innerHTML = `<header><span class="av">${SPARK(14)}</span><span class="tt"><b>Compass AI</b><small>Answers about Encirco, in seconds</small></span>
        <button type="button" class="ic" data-ai-new aria-label="New chat" title="New chat"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button>
        <button type="button" class="ic" data-ai-close aria-label="Close" title="Close"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></header>
      <div class="msgs">${log}${tail}</div>${foot ? `<footer>${foot}</footer>` : ''}`;
    panel.querySelector('[data-ai-close]').onclick = () => { reset(); open(false); };
    panel.querySelector('[data-ai-new]').onclick = () => { reset(); input.focus(); };
    const m = panel.querySelector('.msgs'); m.scrollTop = m.scrollHeight;
  };
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const q = input.value.trim(); if (!q || send.disabled) return;
    box.classList.remove('fresh'); box.classList.add('open', 'talk');
    log += `<div class="m me"><p>${escapeHtml(q)}</p></div>`; input.value = ''; send.disabled = true;
    paint('<div class="m ai think"><span class="av sm">' + SPARK(11) + '</span><span class="shimmer">Thinking…</span></div>');
    try {
      if (!ready) throw new Error('Compass isn’t available right now. Try again in a minute.');
      const res = await fetch(`${cfg.url}/functions/v1/enc-site-ask`, { method: 'POST', headers: { ...restHeaders(cfg.key), 'Content-Type': 'application/json' }, body: JSON.stringify({ q, history: hist }) });
      const data = await res.json().catch(() => ({}));
      if (res.status === 429) throw new Error('You’ve asked a lot in a short time. Sign up free to keep asking Compass, or try again in an hour.');
      if (!res.ok || !data.text) throw new Error('Compass couldn’t answer that just now. Try again in a minute.');
      hist = [...hist, { role: 'user', content: q }, { role: 'assistant', content: data.text }].slice(-4);
      log += `<div class="m ai"><span class="av sm">${SPARK(11)}</span><div class="body">${fmt(data.text)}${data.provider ? `<span class="via">Answered with ${NAME[data.provider] || data.provider}</span>` : ''}</div></div>`;
      paint('', `<div class="acts"><a class="pri" href="${signedIn ? '/dashboard/compass/' : '/signup/'}">${signedIn ? 'Continue in Compass' : 'Start your business'}</a><a href="/call" target="_blank" rel="noopener">Talk to a person</a></div><div class="ais"><span>Ask another AI</span>${aiLinks(q)}</div>`);
      input.placeholder = 'Ask a follow-up...';
    } catch (err) { log += `<div class="m ai err"><span class="av sm">${SPARK(11)}</span><div class="body"><p>${escapeHtml(err instanceof TypeError ? 'We couldn’t reach Compass. Check your connection and try again.' : err.message)}</p></div></div>`; paint(); }
    finally { send.disabled = false; input.focus(); }
  });
})();
