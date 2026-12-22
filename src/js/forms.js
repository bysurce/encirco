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

// ---------- Ask Compass: Encirco's AI agent on the website (answered by enc-site-ask) ----------
// Hover the pill to see what you can ask; tap a question or type your own. Every answer can also be taken
// to another AI (ChatGPT, Claude, Perplexity, Google AI) with the question already filled in.
(() => {
  if (!document.body.classList.contains('w') || document.querySelector('.w-ai')) return;
  const SPARK = (s = 16) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.5l1.7 5.2a3 3 0 0 0 1.9 1.9l5.2 1.7-5.2 1.7a3 3 0 0 0-1.9 1.9L12 20.1l-1.7-5.2a3 3 0 0 0-1.9-1.9L3.2 11.3l5.2-1.7a3 3 0 0 0 1.9-1.9z"/></svg>`;
  const QS = ['How do I register a business name?', 'Do I need SCUML for my business?', 'How much does a limited company cost?', 'Can you open a business bank account for me?'];
  const ctx = (q) => `About Encirco (encir.co), the Nigerian service that registers businesses with CAC, handles SCUML, trademarks, bank accounts and business email: ${q}`;
  const AIS = [['ChatGPT', (q) => `https://chatgpt.com/?q=${encodeURIComponent(ctx(q))}`], ['Claude', (q) => `https://claude.ai/new?q=${encodeURIComponent(ctx(q))}`], ['Perplexity', (q) => `https://www.perplexity.ai/search?q=${encodeURIComponent(ctx(q))}`], ['Google AI', (q) => `https://www.google.com/search?udm=50&q=${encodeURIComponent(ctx(q))}`]];
  const aiLinks = (q) => AIS.map(([n, u]) => `<a href="${u(q)}" target="_blank" rel="noopener">${n}</a>`).join('');
  const box = document.createElement('div');
  box.className = 'w-ai fresh';
  box.innerHTML = `<div class="w-ai-p" aria-live="polite"></div>
    <div class="w-ai-pop" role="dialog" aria-label="Questions you can ask Compass">
      <div class="hd"><span class="orb">${SPARK(14)}</span><span><b>Ask Compass</b><small>Encirco’s AI agent. Answers in seconds, free.</small></span></div>
      <div class="qs">${QS.map((q) => `<button type="button">${escapeHtml(q)}<span aria-hidden="true">→</span></button>`).join('')}</div>
      <div class="ais" data-ais><span>Or ask</span>${aiLinks('What does Encirco do and how much does it cost?')}</div>
    </div>
    <div class="w-ai-ring"><form class="w-ai-f" role="search"><button type="button" class="w-ai-go" aria-label="Ask Compass" aria-expanded="false"><span class="orb">${SPARK(15)}</span><span class="lbl">Ask Compass</span></button><label class="sr" for="w-ai-q">Ask about Encirco</label><input id="w-ai-q" name="q" type="text" maxlength="500" autocomplete="off" placeholder="Ask anything about starting your business..." enterkeyhint="send"><button type="submit" class="w-ai-send" aria-label="Send"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg></button></form></div>`;
  document.body.append(box);
  const form = box.querySelector('form'), input = form.q, go = box.querySelector('.w-ai-go'), send = box.querySelector('.w-ai-send'), panel = box.querySelector('.w-ai-p'), ring = box.querySelector('.w-ai-ring'), pop = box.querySelector('.w-ai-pop');
  let hist = [], log = '', hideT;
  const open = (on) => { box.classList.toggle('open', on); box.classList.remove('peek'); go.setAttribute('aria-expanded', String(on)); if (on) setTimeout(() => input.focus(), 80); };
  // Hover (desktop): peek at the questions without opening
  const peek = (on) => { clearTimeout(hideT); if (box.classList.contains('open')) return; if (on) box.classList.add('peek'); else hideT = setTimeout(() => box.classList.remove('peek'), 220); };
  [ring, pop].forEach((el) => { el.addEventListener('mouseenter', () => peek(true)); el.addEventListener('mouseleave', () => peek(false)); });
  go.addEventListener('focus', () => peek(true));
  go.addEventListener('click', () => open(!box.classList.contains('open')));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && (box.classList.contains('open') || box.classList.contains('peek'))) { open(false); go.focus(); } });
  document.addEventListener('click', (e) => { if (!box.contains(e.target) && !box.classList.contains('talk')) { open(false); box.classList.remove('peek'); } });
  box.querySelectorAll('.w-ai-pop .qs button').forEach((b) => b.addEventListener('click', () => { open(true); input.value = b.firstChild.textContent; form.requestSubmit(); }));
  const link = (t) => escapeHtml(t).replace(/(^|\s)(\/[a-z0-9\-\/]+\/)/gi, (m, a, path) => `${a}<a href="${path}">${path}</a>`);
  const NAME = { gemini: 'Gemini', anthropic: 'Claude', openai: 'GPT' };
  const paint = (tail = '') => {
    panel.innerHTML = `<div class="top"><span><span class="orb">${SPARK(12)}</span>Compass · Encirco’s AI agent</span><button type="button" data-ai-close>Close</button></div>${log}${tail}`;
    panel.querySelector('[data-ai-close]').onclick = () => { box.classList.remove('talk'); box.classList.add('fresh'); log = ''; hist = []; open(false); };
    panel.scrollTop = panel.scrollHeight;
  };
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const q = input.value.trim(); if (!q || send.disabled) return;
    box.classList.remove('fresh'); box.classList.add('open', 'talk');
    log += `<p class="q">${escapeHtml(q)}</p>`; input.value = ''; send.disabled = true;
    paint('<span class="dots" aria-label="Compass is thinking"><i></i><i></i><i></i></span>');
    try {
      if (!ready) throw new Error('Compass isn’t available right now. Try again in a minute.');
      const res = await fetch(`${cfg.url}/functions/v1/enc-site-ask`, { method: 'POST', headers: { ...restHeaders(cfg.key), 'Content-Type': 'application/json' }, body: JSON.stringify({ q, history: hist }) });
      const data = await res.json().catch(() => ({}));
      if (res.status === 429) throw new Error('You’ve asked a lot in a short time. Sign up free to keep asking Compass, or try again in an hour.');
      if (!res.ok || !data.text) throw new Error('Compass couldn’t answer that just now. Try again in a minute.');
      hist = [...hist, { role: 'user', content: q }, { role: 'assistant', content: data.text }].slice(-4);
      log += `<p class="a">${link(data.text)}</p>${data.provider ? `<span class="via">Answered with ${NAME[data.provider] || data.provider}</span>` : ''}`;
      paint(`<div class="acts"><a href="${signedIn ? '/dashboard/compass/' : '/signup/'}">${signedIn ? 'Continue in Compass' : 'Start your business'}</a><a href="/call" target="_blank" rel="noopener">Talk to a person</a></div><div class="ais"><span>Ask another AI</span>${aiLinks(q)}</div>`);
      input.placeholder = 'Ask a follow-up...';
    } catch (err) { log += `<p class="a">${escapeHtml(err instanceof TypeError ? 'We couldn’t reach Compass. Check your connection and try again.' : err.message)}</p>`; paint(); }
    finally { send.disabled = false; input.focus(); }
  });
})();
