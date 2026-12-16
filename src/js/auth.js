// Log in, sign up and password reset.
import { sb, configured, setMsg, friendly } from './sb.js';

const params = new URLSearchParams(location.search);
const safeNext = (p) => (p && p.startsWith('/') && !p.startsWith('//') ? p : '/dashboard/');
const next = safeNext(params.get('next'));
const origin = location.origin;

function guard(form) {
  if (configured) return true;
  setMsg(form.querySelector('.form-msg'), 'Accounts aren’t switched on yet. Contact us and we’ll set you up.');
  return false;
}
const busy = (btn, on, label) => { btn.disabled = on; if (label) btn.textContent = label; };

// Already signed in? Skip the form.
if (configured && (document.querySelector('.js-login') || document.querySelector('.js-signup'))) {
  const { data } = await sb.auth.getSession();
  if (data.session) location.replace(next);
}

// ---------- Log in ----------
const login = document.querySelector('.js-login');
if (login) {
  const msg = login.querySelector('.form-msg');
  if (params.get('confirmed')) setMsg(msg, 'Email confirmed. Log in to continue.', 'ok');
  login.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!guard(login) || !login.reportValidity()) return;
    const btn = login.querySelector('button[type=submit]');
    const { email, password } = Object.fromEntries(new FormData(login));
    busy(btn, true, 'Logging in…');
    const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
    if (error) { busy(btn, false, 'Log in'); return setMsg(msg, friendly(error)); }
    location.replace(next);
  });
  const magic = login.querySelector('[data-magic]');
  magic.addEventListener('click', async () => {
    if (!guard(login)) return;
    const email = login.elements.email;
    if (!email.checkValidity() || !email.value) { email.focus(); return setMsg(msg, 'Enter your email first, then we’ll send the link.'); }
    busy(magic, true);
    const { error } = await sb.auth.signInWithOtp({ email: email.value.trim(), options: { shouldCreateUser: false, emailRedirectTo: origin + next } });
    busy(magic, false);
    if (error) return setMsg(msg, friendly(error));
    setMsg(msg, `Check ${email.value.trim()} for a sign-in link. It works once and expires in an hour.`, 'ok');
  });
}

// ---------- Sign up ----------
const signup = document.querySelector('.js-signup');
if (signup) {
  const msg = signup.querySelector('.form-msg');
  const plan = params.get('plan');
  const service = params.get('service');
  const radio = plan && signup.querySelector(`input[name=plan][value="${CSS.escape(plan)}"]`);
  if (radio) radio.checked = true;
  const SERVICES = { company: 'Company (Ltd) incorporation', 'business-name': 'business name registration', scuml: 'SCUML registration', trademark: 'trademark registration' };
  if (SERVICES[service]) document.querySelector('[data-service-note]').textContent = `Create your account, then start your ${SERVICES[service]} from the dashboard.`;
  const after = service && SERVICES[service] ? `/dashboard/?start=${encodeURIComponent(service)}` : '/dashboard/';

  signup.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!guard(signup) || !signup.reportValidity()) return;
    const f = Object.fromEntries(new FormData(signup));
    const btn = signup.querySelector('button[type=submit]');
    busy(btn, true, 'Creating account…');
    const { data, error } = await sb.auth.signUp({
      email: f.email.trim(),
      password: f.password,
      options: { data: { app: 'encirco', full_name: f.full_name.trim(), plan: f.plan || 'starter' }, emailRedirectTo: origin + after },
    });
    if (error) { busy(btn, false, 'Create account'); return setMsg(msg, friendly(error)); }
    if (data.session) return location.replace(after);
    // Email confirmation is on: an existing address also lands here without an error, so keep the wording neutral.
    signup.innerHTML = `<div class="form-stack"><p class="form-msg ok">Check ${f.email.trim().replace(/[<>&"]/g, '')} for a link to confirm your email. Then you can log in and add your business.</p><p class="auth-alt">No email after a few minutes? Check spam, or <a href="/login/">log in</a> if you already have an account.</p></div>`;
  });
}

// ---------- Password reset ----------
const request = document.querySelector('.js-reset-request');
const setPw = document.querySelector('.js-reset-set');
if (request && setPw) {
  const showSet = () => { request.hidden = true; setPw.hidden = false; setPw.elements.password.focus(); };
  if (configured) {
    sb.auth.onAuthStateChange((event) => { if (event === 'PASSWORD_RECOVERY') showSet(); });
    if (/type=(recovery|invite)/.test(location.hash)) showSet();
  }
  request.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!guard(request) || !request.reportValidity()) return;
    const msg = request.querySelector('.form-msg');
    const btn = request.querySelector('button[type=submit]');
    const email = request.elements.email.value.trim();
    busy(btn, true);
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: origin + '/reset/' });
    busy(btn, false);
    if (error) return setMsg(msg, friendly(error));
    setMsg(msg, `If there’s an account for ${email}, a reset link is on its way.`, 'ok');
  });
  setPw.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!guard(setPw) || !setPw.reportValidity()) return;
    const msg = setPw.querySelector('.form-msg');
    const btn = setPw.querySelector('button[type=submit]');
    busy(btn, true, 'Saving…');
    const { error } = await sb.auth.updateUser({ password: setPw.elements.password.value });
    if (error) { busy(btn, false, 'Save password'); return setMsg(msg, friendly(error)); }
    // Partners go to their portal and staff to the admin console; everyone else to their dashboard.
    let dest = '/dashboard/', where = 'your dashboard';
    try {
      const [pm, st] = await Promise.all([sb.from('enc_partner_members').select('partner_id').limit(1), sb.rpc('enc_is_staff')]);
      if (st.data === true) { dest = '/dashboard/ops/'; where = 'the admin console'; }
      else if (pm.data?.length) { dest = '/partners/'; where = 'your partner portal'; }
    } catch {}
    setMsg(msg, `Password saved. Taking you to ${where}…`, 'ok');
    setTimeout(() => location.replace(dest), 900);
  });
}
