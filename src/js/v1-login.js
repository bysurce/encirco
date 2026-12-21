// V1 · 00 Sign in (Figma page 517:265): sign in, wrong password, email code, forgot password,
// reset link sent, set a new password, password updated, and choosing a view for partner or admin accounts.
// Copy follows the Figma frames; anything Encirco can't actually do yet is left out rather than claimed.
import { sb, configured, friendly, esc } from './sb.js';
import cfg from './config.js';
import { ic } from './v1-icons.js';

const root = document.querySelector('[data-si]');
const top = document.querySelector('[data-top]');
const toastEl = document.querySelector('[data-toast]');
const $ = (s, el = root) => el.querySelector(s);
const $$ = (s, el = root) => [...el.querySelectorAll(s)];
const params = new URLSearchParams(location.search);
const safeNext = (p) => (p && p.startsWith('/') && !p.startsWith('//') ? p : null);
const next = safeNext(params.get('next'));
// Someone invited to add their director details may not have an account yet: let the email code create one.
const invited = /^\/dashboard\/director\/[0-9a-f-]{36}\/?$/.test(next || '');
const OFF = 'Accounts aren’t switched on yet. Contact us and we’ll set you up.';

const G = '<svg viewBox="0 0 48 48" width="16" height="16" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';
const X = '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>';

let session = null;
const S = { email: (params.get('email') || '').slice(0, 200), keep: true, wrong: false, signOutOthers: true, choice: 'app', access: null };

const toast = (t) => { toastEl.textContent = t; toastEl.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => { toastEl.hidden = true; }, 4200); };
const err = (el, t) => { if (el) el.textContent = t || ''; };
const busy = async (btn, fn) => { const t = btn.innerHTML; btn.disabled = true; try { return await fn(); } finally { if (btn.isConnected) { btn.disabled = false; btn.innerHTML = t; } } };
const mask = (e) => { const [u, d] = String(e).split('@'); return d ? `${esc(u.slice(0, 3))}•••@${esc(d)}` : esc(e); };
const codeErr = (e) => {
  const m = (e?.message || '').toLowerCase();
  if (m.includes('token') && (m.includes('expired') || m.includes('invalid'))) return 'That code is wrong or has expired. Check it, or send a new one.';
  if (m.includes('rate') || m.includes('seconds')) return 'Please wait a minute before asking for another email.';
  if (m.includes('signups not allowed') || m.includes('not found')) return 'We couldn’t find an Encirco account with that email.';
  return friendly(e);
};

// ---------- Kit pieces ----------
const field = ({ label, name, type = 'text', value = '', ph = '', attrs = '', bad = false }) => `<label class="k-field"><span>${label}</span><span class="k-box${bad ? ' bad' : ''}"><input name="${name}" type="${type}" value="${esc(value)}" placeholder="${esc(ph)}" ${attrs}></span></label>`;
const cb = (name, label, on) => `<label class="si-cb"><input type="checkbox" name="${name}"${on ? ' checked' : ''}><span class="box">${ic('Check', 12)}</span>${label}</label>`;
const badge = (icon, tone = '') => `<div class="si-badge ${tone}">${ic(icon, 28)}</div>`;
const head = (h, p) => `<h1>${h}</h1>${p ? `<p class="sub">${p}</p>` : ''}<div class="si-gap"></div>`;
const shell = (inner) => `<form class="si-form" novalidate data-form>${inner}</form>`;
const codeBoxes = () => `<div class="si-code" role="group" aria-label="6-digit code">${[0, 1, 2, 3, 4, 5].map((i) => `<input inputmode="numeric" autocomplete="${i ? 'off' : 'one-time-code'}" maxlength="1" aria-label="Digit ${i + 1}" data-d="${i}">`).join('')}</div>`;

function setTop(kind) {
  if (kind === 'auth') top.innerHTML = '<span>New to Encirco? <a href="/signup/">Create an account</a></span>';
  else top.innerHTML = `<span class="em">${esc(session?.user?.email || S.email)}</span>`;
}

// ---------- Views (text from the Figma frames) ----------
const VIEWS = {
  signin: () => shell(`${invited ? head('Add your details', 'You were invited to a company registration. Sign in with Google, or with an email code if you don’t have a password yet. New to Encirco is fine.') : head('Welcome back', 'Sign in to run your business.')}
    <div class="si-sso"><button class="k-btn secondary md" type="button" data-oauth="google">${G}Sign in with Google</button><button class="k-btn secondary md" type="button" data-oauth="x">${X}Sign in with X</button></div>
    <div class="si-or">or</div>
    ${field({ label: 'Email', name: 'email', type: 'email', value: S.email, ph: 'you@company.ng', attrs: 'autocomplete="email" required' })}
    ${field({ label: 'Password', name: 'password', type: 'password', ph: '', attrs: 'autocomplete="current-password" required', bad: S.wrong })}
    ${S.wrong ? `<p class="si-bad" role="alert">${ic('Warning circle', 16)}<span>That password is not right. Check it and try again, or reset it.</span></p>` : ''}
    <div class="si-row${S.wrong ? ' end' : ''}">${S.wrong ? '' : cb('keep', 'Keep me signed in', S.keep)}<a class="si-link" href="/reset/" data-forgot>Forgot password?</a></div>
    <button class="k-btn primary md block" type="submit" data-go>Sign in</button>
    <p class="k-err" role="alert" data-err></p>
    ${S.wrong ? '' : '<button class="si-link" type="button" data-code>Email me a sign-in code instead</button>'}`),

  code: () => shell(`${badge('Mail')}${head('Check your email', `We sent a 6-digit code to ${mask(S.email)}.`)}
    ${codeBoxes()}
    <button class="k-btn primary md block" type="submit" data-go>Verify and sign in</button>
    <p class="k-err" role="alert" data-err></p>
    <div class="si-resend"><span>Did not get it?</span><button type="button" data-resend disabled>Resend in 0:60</button></div>
    <button class="si-link" type="button" data-back>Back to sign in</button>`),

  forgot: () => shell(`${badge('Lock')}${head('Reset your password', 'Enter the email you use for Encirco and we will send you a link.')}
    ${field({ label: 'Email', name: 'email', type: 'email', value: S.email, ph: 'you@company.ng', attrs: 'autocomplete="email" required' })}
    <button class="k-btn primary md block" type="submit" data-go>Send reset link</button>
    <p class="k-err" role="alert" data-err></p>
    <a class="si-link" href="/login/" data-back>Back to sign in</a>`),

  sent: () => shell(`${badge('Mail')}${head('Check your email', `We sent a reset link to ${esc(S.email)}. The link works once.`)}
    <div class="si-two"><a class="k-btn secondary md" href="https://mail.google.com/" target="_blank" rel="noopener">Open Gmail</a><a class="k-btn secondary md" href="https://outlook.live.com/mail/" target="_blank" rel="noopener">Open Outlook</a></div>
    <p class="si-muted">Not there? Check spam, or resend the link.</p>
    <button class="si-link" type="button" data-resend disabled>Resend link</button>
    <p class="k-err" role="alert" data-err></p>`),

  newpw: () => shell(`${head('Choose a new password', `For ${esc(session?.user?.email || '')}`)}
    ${field({ label: 'New password', name: 'password', type: 'password', attrs: 'autocomplete="new-password" required minlength="8"' })}
    <div class="si-meter" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
    <p class="si-strength" data-strength aria-live="polite"></p>
    <ul class="si-rules">${[['len', 'At least 8 characters'], ['num', 'A number'], ['up', 'An uppercase letter'], ['sym', 'A symbol, like ! or #, makes it stronger']].map(([k, t]) => `<li data-r="${k}">${ic('Circle', 16, 'o')}${ic('Check', 16, 'y')}${t}</li>`).join('')}</ul>
    ${field({ label: 'Confirm new password', name: 'confirm', type: 'password', attrs: 'autocomplete="new-password" required' })}
    <div class="si-center">${cb('others', 'Sign me out on other devices', S.signOutOthers)}</div>
    <button class="k-btn primary md block" type="submit" data-go>Save and sign in</button>
    <p class="k-err" role="alert" data-err></p>`),

  updated: () => shell(`${badge('Check circle', 'ok')}${head('Your password is updated', S.signOutOthers ? 'We signed you out on your other devices. Use your new password next time.' : 'Use your new password next time.')}
    <button class="k-btn primary md block" type="submit" data-go>Continue to Encirco</button>`),

  choose: () => {
    const A = S.access || {};
    const p = A.partners?.[0];
    const KIND = { bank: 'Bank', reseller: 'Reseller', developer: 'Developer' };
    const opts = [...(A.app !== false ? [['app', 'Home', 'Encirco app', 'Your businesses and filings']] : []),
      ...(p ? [['partner', 'Link', 'Partner portal', `${esc(p.name)} · ${KIND[p.kind] || 'Partner'}`]] : []),
      ...(A.staff ? [['admin', 'Shield', 'Admin console', 'God mode · everything on Encirco']] : [])];
    return shell(`${head('Where to, today?', 'Your account has more than one view. You can switch any time from the menu at the top left.')}
    <div class="si-opts" role="radiogroup" aria-label="Where to go">${opts.map(([k, i, t, s]) => `<label class="si-opt"><input type="radio" name="where" value="${k}"${S.choice === k ? ' checked' : ''}>${ic(i, 22)}<span class="t"><b>${t}</b><small>${s}</small></span>${ic('Chevron right', 18)}</label>`).join('')}</div>
    ${A.app !== false ? `<div class="si-center">${cb('always', 'Always open the Encirco app', false)}</div>` : ''}
    <button class="k-btn primary md block" type="submit" data-go>Continue</button>`);
  },
};

// ---------- Where to after sign-in ----------
const DEST = { app: '/dashboard/', partner: '/partners/', admin: '/dashboard/ops/' };
async function afterSignIn() {
  if (next) return location.replace(next);
  let always = false;
  try { always = localStorage.getItem('enc-open-app') === '1'; } catch { /* storage off */ }
  if (!always) {
    let data = null;
    try { ({ data } = await sb.rpc('enc_my_access')); } catch { /* go to the app */ }
    if (data) {
      // Only the Encirco app → straight to the dashboard. More than one place (partner portal, admin) → let them pick.
      // Someone with only a partner account (e.g. a marketer who never set up the app) goes straight to the portal.
      const { data: { session: ss } } = await sb.auth.getSession();
      const { data: pr } = ss ? await sb.from('enc_profiles').select('onboarded_at').eq('id', ss.user.id).maybeSingle() : { data: null };
      data.app = Boolean(pr?.onboarded_at) || (!data.staff && !data.partners?.length);
      S.access = data;
      const places = (data.app ? 1 : 0) + (data.partners?.length ? 1 : 0) + (data.staff ? 1 : 0);
      if (places > 1) { S.choice = data.app ? 'app' : data.partners?.length ? 'partner' : 'admin'; return go('choose'); }
      if (!data.app && data.partners?.length) return location.replace(DEST.partner);
      if (!data.app && data.staff) return location.replace(DEST.admin);
    }
  }
  location.replace('/dashboard/');
}
function keepSignedIn(on) {
  try { if (on) localStorage.removeItem('enc-keep'); else localStorage.setItem('enc-keep', '0'); sessionStorage.setItem('enc-alive', '1'); } catch { /* storage off */ }
}

// ---------- Behaviour ----------
function bindCode(boxes, f) {
  boxes[0].focus();
  boxes.forEach((b, i) => {
    b.addEventListener('input', () => {
      const v = b.value.replace(/\D/g, '');
      if (v.length > 1) { v.split('').slice(0, 6 - i).forEach((d, j) => { boxes[i + j].value = d; }); boxes[Math.min(5, i + v.length)].focus(); } else { b.value = v; if (v && i < 5) boxes[i + 1].focus(); }
      if (boxes.every((x) => x.value)) f.requestSubmit();
    });
    b.addEventListener('keydown', (ev) => { if (ev.key === 'Backspace' && !b.value && i) boxes[i - 1].focus(); });
    b.addEventListener('paste', (ev) => { const t = (ev.clipboardData?.getData('text') || '').replace(/\D/g, '').slice(0, 6); if (t.length) { ev.preventDefault(); t.split('').forEach((d, j) => { if (boxes[j]) boxes[j].value = d; }); if (t.length === 6) f.requestSubmit(); else boxes[t.length].focus(); } });
  });
}
function countdown(btn, label, idle) {
  let left = 60;
  const tick = () => { if (!btn.isConnected) return; if (left <= 0) { btn.disabled = false; btn.textContent = idle; return; } btn.disabled = true; btn.textContent = label ? `${label} ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : idle; left -= 1; setTimeout(tick, 1000); };
  tick();
  return () => { left = 60; tick(); };
}

const BIND = {
  signin() {
    const f = $('[data-form]'), e = $('[data-err]');
    $$('[data-oauth]').forEach((btn) => btn.addEventListener('click', async () => {
      if (!configured) return err(e, OFF);
      let provider = btn.dataset.oauth; const label = provider === 'google' ? 'Google' : 'X';
      let ext = {};
      try { ext = (await (await fetch(`${cfg.url}/auth/v1/settings`, { headers: { apikey: cfg.key } })).json()).external || {}; } catch { /* offline */ }
      // X can be set up in Supabase as "X / Twitter (OAuth 2.0)" (provider "x") or the older "Twitter" (provider "twitter"): use whichever is on.
      // Supabase's settings list only the old "twitter" provider; the newer "X / Twitter (OAuth 2.0)" ("x") isn't reported there, so use it whenever the old one is off.
      if (provider === 'twitter' || provider === 'x') provider = ext.twitter ? 'twitter' : 'x';
      if (provider !== 'x' && !ext[provider]) return err(e, `${label} sign-in isn’t available yet. Use your email instead.`);
      keepSignedIn(true);
      const { error } = await sb.auth.signInWithOAuth({ provider, options: { redirectTo: location.origin + '/login/' + (next ? `?next=${encodeURIComponent(next)}` : '') } });
      if (error) err(e, friendly(error));
    }));
    f.password.addEventListener('input', () => { if (S.wrong) { f.password.closest('.k-box').classList.remove('bad'); } });
    $('[data-forgot]').addEventListener('click', (ev) => { ev.preventDefault(); S.email = f.email.value.trim(); go('forgot'); });
    $('[data-code]')?.addEventListener('click', (ev) => {
      const email = f.email.value.trim().toLowerCase();
      if (!/^\S+@\S+\.\S+$/.test(email)) return err(e, 'Enter your email first, then we’ll send the code.'), f.email.focus();
      if (!configured) return err(e, OFF);
      busy(ev.currentTarget, async () => {
        const { error } = await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: invited } });
        if (error) return err(e, codeErr(error));
        S.email = email; S.keep = f.keep?.checked ?? true;
        go('code');
      });
    });
    f.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const email = f.email.value.trim().toLowerCase(), password = f.password.value;
      if (!/^\S+@\S+\.\S+$/.test(email)) return err(e, 'Enter your email address.'), f.email.focus();
      if (!password) return err(e, 'Enter your password.'), f.password.focus();
      if (!configured) return err(e, OFF);
      const keep = f.keep ? f.keep.checked : S.keep;
      busy($('[data-go]'), async () => {
        err(e, '');
        const { data, error } = await sb.auth.signInWithPassword({ email, password });
        S.email = email; S.keep = keep;
        if (error) {
          const m = (error.message || '').toLowerCase();
          if (m.includes('invalid login')) { S.wrong = true; go('signin'); return $('[name=password]').focus(); }
          if (m.includes('not confirmed')) return err(e, 'Confirm your email first. Use “Email me a sign-in code” below to get in now.');
          return err(e, friendly(error));
        }
        session = data.session; keepSignedIn(keep);
        await afterSignIn();
      });
    });
  },

  code() {
    const f = $('[data-form]'), e = $('[data-err]'), boxes = $$('[data-d]');
    bindCode(boxes, f);
    const rb = $('[data-resend]');
    const again = countdown(rb, 'Resend in', 'Send a new code');
    rb.addEventListener('click', async () => {
      const { error } = await sb.auth.signInWithOtp({ email: S.email, options: { shouldCreateUser: invited } });
      if (error) return err(e, codeErr(error));
      toast(`We sent a new code to ${S.email}.`); again();
    });
    $('[data-back]').addEventListener('click', () => go('signin'));
    f.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const token = boxes.map((x) => x.value).join('');
      if (token.length !== 6) return err(e, 'Enter the 6-digit code from the email.');
      busy($('[data-go]'), async () => {
        const { data, error } = await sb.auth.verifyOtp({ email: S.email, token, type: 'email' });
        if (error) { boxes.forEach((x) => { x.value = ''; }); boxes[0].focus(); return err(e, codeErr(error)); }
        session = data.session; keepSignedIn(S.keep);
        await afterSignIn();
      });
    });
  },

  forgot() {
    const f = $('[data-form]'), e = $('[data-err]');
    $('[data-back]').addEventListener('click', (ev) => { if (root.dataset.si === 'signin') { ev.preventDefault(); go('signin'); } });
    f.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const email = f.email.value.trim().toLowerCase();
      if (!/^\S+@\S+\.\S+$/.test(email)) return err(e, 'Enter the email you use for Encirco.'), f.email.focus();
      if (!configured) return err(e, OFF);
      busy($('[data-go]'), async () => {
        const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + '/reset/' });
        if (error) return err(e, codeErr(error));
        S.email = email; go('sent');
      });
    });
  },

  sent() {
    const e = $('[data-err]'), rb = $('[data-resend]');
    const again = countdown(rb, '', 'Resend link');
    rb.addEventListener('click', async () => {
      const { error } = await sb.auth.resetPasswordForEmail(S.email, { redirectTo: location.origin + '/reset/' });
      if (error) return err(e, codeErr(error));
      toast(`We sent a new link to ${S.email}.`); again();
    });
  },

  newpw() {
    const f = $('[data-form]'), e = $('[data-err]');
    const bars = $$('.si-meter i'), lab = $('[data-strength]');
    const check = () => {
      const v = f.password.value;
      const r = { len: v.length >= 8, num: /\d/.test(v), up: /[A-Z]/.test(v), sym: /[^A-Za-z0-9]/.test(v) };
      Object.entries(r).forEach(([k, on]) => $(`[data-r="${k}"]`).classList.toggle('on', on));
      const n = v ? Object.values(r).filter(Boolean).length : 0;
      const tone = n >= 3 && r.len ? 'ok' : n === 2 ? 'mid' : 'low';
      bars.forEach((b, i) => { b.className = i < n ? tone : ''; });
      lab.className = `si-strength ${tone}`;
      lab.textContent = !v ? '' : tone === 'ok' ? 'Strong password' : tone === 'mid' ? 'Fair password' : 'Weak password';
      return r;
    };
    f.password.addEventListener('input', check);
    f.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const r = check();
      if (!r.len || !r.num || !r.up) return err(e, 'Use at least 8 characters with a number and an uppercase letter.'), f.password.focus();
      if (f.confirm.value !== f.password.value) return err(e, 'The two passwords don’t match.'), f.confirm.focus();
      S.signOutOthers = f.others.checked;
      busy($('[data-go]'), async () => {
        const { error } = await sb.auth.updateUser({ password: f.password.value });
        if (error) return err(e, friendly(error));
        if (S.signOutOthers) await sb.auth.signOut({ scope: 'others' }).catch(() => {});
        keepSignedIn(true);
        history.replaceState(null, '', '/reset/');
        go('updated');
      });
    });
  },

  updated() {
    $('[data-form]').addEventListener('submit', (ev) => { ev.preventDefault(); busy($('[data-go]'), afterSignIn); });
  },

  choose() {
    const f = $('[data-form]');
    f.addEventListener('change', () => { S.choice = f.where.value; });
    f.addEventListener('submit', (ev) => {
      ev.preventDefault();
      if (f.always?.checked) { try { localStorage.setItem('enc-open-app', '1'); } catch { /* storage off */ } location.replace(DEST.app); return; }
      location.replace(DEST[f.where.value] || DEST.app);
    });
    $$('.si-opt').forEach((o) => o.addEventListener('dblclick', () => f.requestSubmit()));
  },
};

function go(view) {
  root.dataset.view = view;
  setTop(['signin', 'forgot', 'sent'].includes(view) && !session ? 'auth' : 'user');
  root.innerHTML = VIEWS[view]();
  BIND[view]?.();
  const h = $('h1');
  if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
  window.scrollTo(0, 0);
  const T = { signin: 'Sign in', code: 'Check your email', forgot: 'Reset your password', sent: 'Check your email', newpw: 'Choose a new password', updated: 'Password updated', choose: 'Where to, today?' };
  document.title = `${T[view]}, Encirco`;
}

if (location.hostname === 'local.test') window.__go = (v) => { S.email = 'chidera@chideraventures.ng'; S.access = { staff: true, partners: [{ name: 'Bolu & Co', kind: 'reseller' }] }; go(v); };
(async function start() {
  const page = root.dataset.si; // 'signin' on /login/, 'reset' on /reset/
  if (!configured) return go(page === 'reset' ? 'forgot' : 'signin');
  let recovered = false;
  sb.auth.onAuthStateChange((ev, s) => { if (ev === 'PASSWORD_RECOVERY') { recovered = true; session = s; if (root.dataset.view !== 'newpw') go('newpw'); } });
  const { data } = await sb.auth.getSession();
  session = data.session;
  if (page === 'reset') {
    if (recovered) return;
    if (session) return go('newpw');
    const hashErr = new URLSearchParams(location.hash.slice(1)).get('error_description');
    go('forgot');
    if (hashErr) err($('[data-err]'), 'That reset link has expired or was already used. Send a new one.');
    return;
  }
  if (session) return afterSignIn();
  go('signin');
}());
