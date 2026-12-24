// Sign up, log in and onboarding (Figma "Flow 01 · Onboarding" S1–S6 and "Mobile app" M01–M07).
// Email code → about you → your business → your workspace → choose a plan (14-day trial) → done.
import { sb, configured, setMsg, friendly, esc } from './sb.js';
import cfg from './config.js';
import { helpers } from './content.js';

const { naira } = helpers;
const root = document.querySelector('[data-ob]');
const mode = root.dataset.ob; // 'signup' | 'login'
const params = new URLSearchParams(location.search);
const safeNext = (p) => (p && p.startsWith('/') && !p.startsWith('//') ? p : null);
const next = safeNext(params.get('next'));
const want = { plan: params.get('plan') };
const $ = (s, el = document) => el.querySelector(s);
const step = (name) => $(`[data-step="${name}"]`);
const form = (name) => $(`[data-form="${name}"]`);
const msg = (name) => $('.form-msg', form(name));

const PHOTOS = { email: 'photo-suit', code: 'photo-tailor', about: 'photo-office', business: 'photo-office', workspace: 'photo-office', plan: 'photo-office', done: 'photo-team' };
// Step number shown in the top bar and the six-part progress bar (sign-up only)
const NUM = { email: 1, code: 2, about: 3, business: 4, workspace: 5, plan: 6 };

let session = null;
let email = '';
let stack = [];
const S = { bizId: null, bizName: '', profile: null, plans: null, logoUrl: null, slugOk: false };

const on = (el, ev, fn) => el && el.addEventListener(ev, fn);
const busy = (btn, on, label) => { btn.disabled = on; if (label) btn.textContent = label; };

// ---------- Step navigation ----------
function show(name, { push = true, focus = true } = {}) {
  document.querySelectorAll('[data-step]').forEach((el) => { el.hidden = el.dataset.step !== name; });
  if (push && stack[stack.length - 1] !== name) stack.push(name);
  $('main.ob').dataset.at = name;
  $('[data-photo]').src = `/assets/img/${PHOTOS[name] || 'photo-suit'}.jpg`;
  const canBack = (stack.length > 1 && !['about', 'done'].includes(name)) || (name === 'about' && mode === 'signup');
  $('[data-back]').hidden = !canBack;
  const n = mode === 'signup' ? NUM[name] : null;
  $('[data-logo]').hidden = name !== 'plan' && (canBack || (mode === 'signup' && n > 1));
  $('[data-stepno]').hidden = !n;
  if (n) $('[data-stepno]').textContent = `Step ${n} of 6`;
  const prog = $('[data-prog]');
  prog.hidden = !n || n < 2;
  [...prog.children].forEach((b, i) => b.classList.toggle('on', i < (n || 0)));
  const progD = $('[data-prog-d]');
  if (progD) {
    progD.hidden = !n;
    [...progD.children].forEach((b, i) => b.classList.toggle('on', i < (n || 0)));
  }
  const pre = name === 'email' || name === 'code';
  $('[data-top-auth]').hidden = !(name === 'email');
  $('[data-top-help]').hidden = name === 'email';
  if (focus) {
    const h = $('h1', step(name));
    h.setAttribute('tabindex', '-1');
    h.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
  return pre;
}
$('[data-back]').addEventListener('click', async () => {
  // Step 3 goes back to the start: sign out so a different email can be used
  if (stack[stack.length - 1] === 'about') { await sb.auth.signOut().catch(() => {}); stack = []; return show('email'); }
  if (stack.length < 2) return;
  stack.pop();
  show(stack[stack.length - 1], { push: false });
});

// ---------- Copy that depends on the page ----------
if (mode === 'signup') {
  $('[data-h-email]').textContent = 'Create your account';
  $('[data-p-email]').textContent = 'Free to start. Pay only when you file.';
  $('[data-fine-email]').innerHTML = 'By continuing you agree to Encirco’s <a href="/terms/">Terms</a> and <a href="/privacy/">Privacy Policy</a>.';
  $('[data-top-auth]').innerHTML = '<span class="lg">Already have an account? </span><a href="/login/">Log in</a>';
  $('[data-switch]').innerHTML = 'Already have an account? <a href="/login/">Log in</a>';
} else {
  $('[data-h-email]').textContent = 'Welcome back';
  $('[data-p-email]').textContent = 'Log in to Encirco. We’ll email you a sign-in code, no password needed.';
  $('[data-fine-email]').remove();
  $('[data-top-auth]').innerHTML = '<span class="lg">New to Encirco? </span><a href="/signup/">Sign up</a>';
  $('[data-switch]').innerHTML = 'New to Encirco? <a href="/signup/">Create an account</a>';
  // Figma "L2 · Two-step code": the login code step
  $('[data-h-code]').textContent = 'Enter your login code';
  $('[data-p-code]').innerHTML = 'We sent a <span data-otp-len>6</span>-digit code to <span data-sent-to></span>.';
  $('[data-code-btn]').textContent = 'Log in';
}
const CODE_BTN = mode === 'login' ? 'Log in' : 'Verify';

function needsConfig(m) {
  if (configured) return false;
  setMsg(m, 'Accounts aren’t switched on yet. Contact us and we’ll set you up.');
  return true;
}
const authError = (error) => {
  const m = (error?.message || '').toLowerCase();
  if (m.includes('signups not allowed') || m.includes('user not found')) return 'There’s no Encirco account for that email yet. Create one instead.';
  if (m.includes('token') && (m.includes('expired') || m.includes('invalid'))) return 'That code is wrong or has expired. Check it, or send a new one.';
  return friendly(error);
};

// ---------- Google / Apple ----------
let providers;
async function getProviders() {
  if (providers) return providers;
  try {
    const r = await fetch(`${cfg.url}/auth/v1/settings`, { headers: { apikey: cfg.key } });
    providers = (await r.json()).external || {};
  } catch { providers = {}; }
  return providers;
}
document.querySelectorAll('[data-oauth]').forEach((btn) => btn.addEventListener('click', async () => {
  const m = msg('email');
  if (needsConfig(m)) return;
  let provider = btn.dataset.oauth;
  const label = provider === 'google' ? 'Google' : 'X';
  const p = await getProviders();
  if (provider === 'twitter' || provider === 'x') provider = p.twitter ? 'twitter' : 'x';
  if (provider !== 'x' && !p[provider]) return setMsg(m, `${label} sign-in isn’t available yet. Continue with your email instead.`);
  btn.disabled = true;
  const redirectTo = location.origin + (mode === 'signup' ? '/signup/' : `/login/${next ? `?next=${encodeURIComponent(next)}` : ''}`);
  const { error } = await sb.auth.signInWithOAuth({ provider, options: { redirectTo } });
  if (error) { btn.disabled = false; setMsg(m, authError(error)); }
}));


// ---------- Email → code ----------
async function sendCode() {
  return sb.auth.signInWithOtp({
    email,
    options: {
      shouldCreateUser: mode === 'signup',
      data: mode === 'signup' ? { app: 'encirco' } : undefined,
      emailRedirectTo: location.origin + (mode === 'signup' ? '/signup/' : `/login/${next ? `?next=${encodeURIComponent(next)}` : ''}`),
    },
  });
}
form('email').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = form('email');
  const m = msg('email');
  if (needsConfig(m)) return;
  const input = f.elements.email;
  if (!input.value.trim() || !input.checkValidity()) { input.focus(); return setMsg(m, 'Enter a valid email address.'); }
  email = input.value.trim().toLowerCase();
  const btn = $('button[type=submit]', f);
  busy(btn, true, 'Sending code…');
  const { error } = await sendCode();
  busy(btn, false, 'Continue with email');
  if (error) return setMsg(m, authError(error));
  m.textContent = '';
  $('[data-sent-to]').textContent = email;
  buildOtp();
  countdown();
  show('code');
  $('[data-otp] input').focus();
});

// Must match Auth → Email → "Email OTP length" in Supabase (currently 6).
const OTP_LEN = 6;
document.querySelectorAll('[data-otp-len]').forEach((el) => { el.textContent = OTP_LEN; });
function buildOtp() {
  const box = $('[data-otp]');
  box.innerHTML = Array.from({ length: OTP_LEN }, (_, i) => `<input type="text" inputmode="numeric" maxlength="${OTP_LEN}" aria-label="Digit ${i + 1}"${i === 0 ? ' autocomplete="one-time-code"' : ' autocomplete="off"'}>`).join('');
  msg('code').textContent = '';
  $('button[type=submit]', form('code')).disabled = true;
}
const otpInputs = () => [...document.querySelectorAll('[data-otp] input')];
const otpValue = () => otpInputs().map((i) => i.value).join('');
function fillFrom(i, digits) {
  const cells = otpInputs();
  for (const d of digits) { if (i >= cells.length) break; cells[i++].value = d; }
  cells[Math.min(i, cells.length - 1)].focus();
  const full = otpValue().length === OTP_LEN;
  $('button[type=submit]', form('code')).disabled = !full;
  if (full) form('code').requestSubmit();
}
$('[data-otp]').addEventListener('input', (e) => {
  const cells = otpInputs();
  const i = cells.indexOf(e.target);
  const digits = e.target.value.replace(/\D/g, '');
  e.target.value = '';
  if (digits) fillFrom(i, digits);
  else $('button[type=submit]', form('code')).disabled = true;
});
$('[data-otp]').addEventListener('keydown', (e) => {
  const cells = otpInputs();
  const i = cells.indexOf(e.target);
  if (e.key === 'Backspace' && !e.target.value && i > 0) { cells[i - 1].value = ''; cells[i - 1].focus(); e.preventDefault(); }
  if (e.key === 'ArrowLeft' && i > 0) cells[i - 1].focus();
  if (e.key === 'ArrowRight' && i < cells.length - 1) cells[i + 1].focus();
});
$('[data-otp]').addEventListener('paste', (e) => {
  const digits = (e.clipboardData?.getData('text') || '').replace(/\D/g, '');
  if (!digits) return;
  e.preventDefault();
  otpInputs().forEach((c) => { c.value = ''; });
  fillFrom(0, digits);
});
form('code').addEventListener('submit', async (e) => {
  e.preventDefault();
  const token = otpValue();
  if (token.length !== OTP_LEN) return;
  const btn = $('button[type=submit]', form('code'));
  busy(btn, true, mode === 'login' ? 'Logging in…' : 'Verifying…');
  const { data, error } = await sb.auth.verifyOtp({ email, token, type: 'email' });
  busy(btn, false, CODE_BTN);
  if (error) {
    setMsg(msg('code'), authError(error));
    otpInputs().forEach((c) => { c.value = ''; });
    otpInputs()[0].focus();
    btn.disabled = true;
    return;
  }
  await signedIn(data.session);
});
let timer;
function countdown(sec = 60) {
  const btn = $('[data-resend]');
  clearInterval(timer);
  btn.disabled = true;
  const tick = () => {
    if (sec <= 0) { clearInterval(timer); btn.disabled = false; btn.textContent = 'Send a new code'; return; }
    btn.textContent = `Resend in 0:${String(sec).padStart(2, '0')}`;
    sec -= 1;
  };
  tick();
  timer = setInterval(tick, 1000);
}
$('[data-resend]').addEventListener('click', async () => {
  const btn = $('[data-resend]');
  btn.disabled = true;
  const { error } = await sendCode();
  if (error) { btn.disabled = false; return setMsg(msg('code'), authError(error)); }
  buildOtp();
  setMsg(msg('code'), `New code sent to ${email}.`, 'ok');
  countdown();
  otpInputs()[0].focus();
});

// ---------- After sign-in ----------
async function loadProfile() {
  const { data, error } = await sb.from('enc_profiles').select('full_name, phone, role, plan, onboarding, onboarded_at, workspace_name, workspace_slug, logo_url, trial_used').eq('id', session.user.id).maybeSingle();
  if (error) throw error;
  return data;
}
async function signedIn(s) {
  session = s;
  let profile;
  try { profile = await loadProfile(); } catch (err) {
    const where = stack.includes('code') ? 'code' : 'email';
    show(where, { push: false });
    return setMsg(msg(where), `We couldn’t load your account: ${friendly(err)}`);
  }
  if (profile?.onboarded_at) return location.replace(mode === 'login' ? next || '/dashboard/' : '/dashboard/');
  if (mode === 'login') return location.replace('/signup/');
  if (!profile) {
    show('email', { push: false });
    return setMsg(msg('email'), 'Your account is still being set up. Refresh the page in a moment.');
  }
  S.profile = profile;
  prefillAbout(profile);
  stack = [];
  // Pick up where they left off
  const ob = profile.onboarding || {};
  if (ob.step === 'plan' || ob.step === 'workspace' || ob.step === 'business') {
    await loadBusiness();
    stack = ['about'];
    if (ob.step !== 'business') { stack.push('business'); if (ob.step === 'plan') stack.push('workspace'); }
    if (ob.step === 'workspace' || ob.step === 'plan') prefillWorkspace();
    if (ob.step === 'plan') await drawPlans();
    return show(ob.step);
  }
  show('about');
}
const saveStep = (stepName, extra = {}) => sb.from('enc_profiles').update({ onboarding: { ...(S.profile.onboarding || {}), ...extra, step: stepName } }).eq('id', session.user.id)
  .then((r) => { if (!r.error) S.profile.onboarding = { ...(S.profile.onboarding || {}), ...extra, step: stepName }; return r; });

// ---------- About you (S3 / M03) ----------
function prefillAbout(p) {
  const f = form('about');
  const meta = session.user.user_metadata || {};
  const full = (p.full_name || meta.full_name || meta.name || '').trim();
  if (full) { const [a, ...rest] = full.split(/\s+/); f.elements.first.value = a; f.elements.last.value = rest.join(' '); }
  if (p.role) f.elements.role.value = p.role;
  if (p.phone) f.elements.phone.value = p.phone.startsWith('+234') ? p.phone.slice(4) : p.phone;
  const heard = p.onboarding?.heard;
  if (heard) { const r = f.querySelector(`input[name=heard][value="${CSS.escape(heard)}"]`); if (r) r.checked = true; }
}
// A number typed with + is international; otherwise it's Nigerian (+234)
on(form('about')?.elements.phone, 'input', (e) => { $('[data-dial]', form('about')).hidden = e.target.value.trim().startsWith('+'); });
on(form('about'), 'submit', async (e) => {
  e.preventDefault();
  const f = form('about');
  const m = msg('about');
  for (const el of [f.elements.first, f.elements.last, f.elements.phone]) {
    if (!el.value.trim() || !el.checkValidity()) {
      el.focus();
      return setMsg(m, el.name === 'phone' ? 'Enter a phone number with digits only, like 803 555 0192.' : 'Enter your first and last name as they appear on your ID.');
    }
  }
  const raw = f.elements.phone.value.replace(/\s/g, '');
  const phone = raw.startsWith('+') ? raw : '+234' + raw.replace(/^0/, '');
  const btn = $('button[type=submit]', f);
  busy(btn, true, 'Saving…');
  const { error } = await sb.from('enc_profiles').update({
    full_name: `${f.elements.first.value.trim()} ${f.elements.last.value.trim()}`,
    phone,
    role: f.elements.role.value,
    onboarding: { ...(S.profile.onboarding || {}), heard: f.elements.heard.value || undefined, step: 'business' },
  }).eq('id', session.user.id);
  busy(btn, false, 'Continue');
  if (error) return setMsg(m, friendly(error));
  S.profile.onboarding = { ...(S.profile.onboarding || {}), step: 'business' };
  m.textContent = '';
  await loadBusiness();
  show('business');
});

// ---------- Your business (S4 / M04) ----------
const STATES = ['Abia', 'Adamawa', 'Akwa Ibom', 'Anambra', 'Bauchi', 'Bayelsa', 'Benue', 'Borno', 'Cross River', 'Delta', 'Ebonyi', 'Edo', 'Ekiti', 'Enugu', 'FCT Abuja', 'Gombe', 'Imo', 'Jigawa', 'Kaduna', 'Kano', 'Katsina', 'Kebbi', 'Kogi', 'Kwara', 'Lagos', 'Nasarawa', 'Niger', 'Ogun', 'Ondo', 'Osun', 'Oyo', 'Plateau', 'Rivers', 'Sokoto', 'Taraba', 'Yobe', 'Zamfara', 'Outside Nigeria'];
const stateSel = $('[data-states]');
if (stateSel) stateSel.innerHTML = STATES.map((s) => `<option${s === 'Lagos' ? ' selected' : ''}>${s}</option>`).join('');
async function loadBusiness() {
  if (S.bizId) return;
  const { data } = await sb.from('enc_businesses').select('id, name, industry, state, registered, team_size').order('created_at').limit(1);
  const b = data?.[0];
  if (!b) return;
  S.bizId = b.id; S.bizName = b.name;
  const f = form('business');
  f.elements.name.value = b.name;
  if (b.industry) f.elements.industry.value = b.industry;
  if (b.state) f.elements.state.value = b.state;
  if (b.registered != null) f.querySelector(`input[name=registered][value=${b.registered ? 'yes' : 'no'}]`).checked = true;
  if (b.team_size) { const r = f.querySelector(`input[name=team][value="${CSS.escape(b.team_size)}"]`); if (r) r.checked = true; }
}
on(form('business'), 'submit', async (e) => {
  e.preventDefault();
  const f = form('business');
  const m = msg('business');
  const name = f.elements.name.value.trim().replace(/\s+/g, ' ');
  if (name.length < 2) { f.elements.name.focus(); return setMsg(m, 'Enter your business name, or the name you’d like to use.'); }
  if (!f.elements.industry.value) { f.elements.industry.focus(); return setMsg(m, 'Choose the industry closest to what you do.'); }
  const row = { name, industry: f.elements.industry.value, state: f.elements.state.value, registered: f.elements.registered.value === 'yes', team_size: f.elements.team.value };
  const btn = $('button[type=submit]', f);
  busy(btn, true, 'Saving…');
  const res = S.bizId
    ? await sb.from('enc_businesses').update(row).eq('id', S.bizId).select('id').single()
    : await sb.from('enc_businesses').insert(row).select('id').single();
  if (res.error) { busy(btn, false, 'Continue'); return setMsg(m, friendly(res.error)); }
  S.bizId = res.data.id; S.bizName = name;
  await saveStep('workspace');
  busy(btn, false, 'Continue');
  m.textContent = '';
  prefillWorkspace();
  show('workspace');
});

// ---------- Your workspace (S5 / M05) ----------
const initials = (s) => (s || '').split(/\s+/).filter(Boolean).map((w) => w[0]).join('').slice(0, 2).toUpperCase() || 'E';
const slugify = (s) => (s || '').toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').replace(/[\s_]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
function drawMark() {
  const mark = $('[data-mark]');
  const name = form('workspace').elements.wname.value || S.bizName;
  if (S.logoUrl) mark.innerHTML = `<img src="${esc(S.logoUrl)}" alt="">`;
  else mark.textContent = initials(name);
}
let slugTouched = false;
function prefillWorkspace() {
  const f = form('workspace');
  const p = S.profile;
  f.elements.wname.value = p.workspace_name || S.bizName;
  f.elements.slug.value = p.workspace_slug || slugify(f.elements.wname.value);
  slugTouched = Boolean(p.workspace_slug);
  S.logoUrl = p.logo_url || null;
  const inv = p.onboarding?.invites?.[0];
  if (inv) { f.elements.invite.value = inv.email; f.elements.irole.value = inv.role || 'Admin'; }
  drawMark();
  checkSlug();
}
let slugTimer, slugSeq = 0;
async function checkSlug() {
  const f = form('workspace');
  const el = f.elements.slug;
  const ok = $('[data-slug-ok]');
  const note = $('[data-slug-note]');
  S.slugOk = false; ok.hidden = true;
  if (!el.value || !el.checkValidity()) { note.textContent = 'Use 3–40 lowercase letters, numbers and dashes.'; note.className = ''; return; }
  const seq = ++slugSeq;
  const { data, error } = await sb.rpc('enc_slug_available', { p_slug: el.value });
  if (seq !== slugSeq) return;
  if (error) { note.textContent = 'We couldn’t check this address. You can still continue.'; S.slugOk = true; return; }
  S.slugOk = data === true;
  ok.hidden = !S.slugOk;
  note.textContent = S.slugOk ? `encir.co/${el.value} is free.` : 'That address is taken. Try another.';
  note.className = S.slugOk ? 'ok' : 'err';
}
on(form('workspace')?.elements.wname, 'input', (e) => {
  if (!slugTouched) { form('workspace').elements.slug.value = slugify(e.target.value); clearTimeout(slugTimer); slugTimer = setTimeout(checkSlug, 300); }
  drawMark();
});
on(form('workspace')?.elements.slug, 'input', (e) => {
  slugTouched = true;
  const v = e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '');
  if (v !== e.target.value) e.target.value = v;
  clearTimeout(slugTimer); slugTimer = setTimeout(checkSlug, 300);
});
on($('[data-logo-file]'), 'change', async (e) => {
  const file = e.target.files[0];
  const m = msg('workspace');
  if (!file) return;
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) return setMsg(m, 'Upload a PNG, JPG or WebP image.');
  if (file.size > 1024 * 1024) return setMsg(m, 'That image is over 1 MB. Use a smaller file.');
  const label = e.target.nextElementSibling;
  label.textContent = 'Uploading…';
  const ext = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }[file.type];
  const path = `${session.user.id}/logo-${Date.now()}.${ext}`;
  const { error } = await sb.storage.from('enc-logos').upload(path, file, { contentType: file.type, upsert: true });
  label.textContent = 'Upload';
  e.target.value = '';
  if (error) return setMsg(m, `We couldn’t upload your logo: ${friendly(error)}`);
  S.logoUrl = sb.storage.from('enc-logos').getPublicUrl(path).data.publicUrl;
  m.textContent = '';
  drawMark();
});
on(form('workspace'), 'submit', async (e) => {
  e.preventDefault();
  const f = form('workspace');
  const m = msg('workspace');
  const wname = f.elements.wname.value.trim();
  if (wname.length < 2) { f.elements.wname.focus(); return setMsg(m, 'Give your workspace a name.'); }
  if (!f.elements.slug.checkValidity()) { f.elements.slug.focus(); return setMsg(m, 'Use 3–40 lowercase letters, numbers and dashes for the address.'); }
  const inv = f.elements.invite.value.trim();
  if (inv && !f.elements.invite.checkValidity()) { f.elements.invite.focus(); return setMsg(m, 'Check your teammate’s email address, or leave it empty.'); }
  const btn = $('button[type=submit]', f);
  busy(btn, true, 'Saving…');
  await checkSlug();
  if (!S.slugOk) { busy(btn, false, 'Continue to plans'); f.elements.slug.focus(); return setMsg(m, 'That workspace address is taken. Try another.'); }
  const invites = inv ? [{ email: inv.toLowerCase(), role: f.elements.irole.value }] : [];
  const { error } = await sb.from('enc_profiles').update({
    workspace_name: wname,
    workspace_slug: f.elements.slug.value,
    logo_url: S.logoUrl,
    onboarding: { ...(S.profile.onboarding || {}), invites, step: 'plan' },
  }).eq('id', session.user.id);
  if (error) { busy(btn, false, 'Continue to plans'); return setMsg(m, error.code === '23505' ? 'That workspace address is taken. Try another.' : friendly(error)); }
  Object.assign(S.profile, { workspace_name: wname, workspace_slug: f.elements.slug.value, logo_url: S.logoUrl });
  S.profile.onboarding = { ...(S.profile.onboarding || {}), invites, step: 'plan' };
  m.textContent = '';
  await drawPlans();
  busy(btn, false, 'Continue to plans');
  show('plan');
});

// ---------- Choose a plan (S6 / M06) ----------
const SHORT = {
  starter: '1 business · pay per filing · 1 bank account',
  growth: 'Autopilot · Compass AI advisor · multiple bank accounts · up to 5 businesses',
  firms: 'Unlimited client businesses · bulk filings · API & MCP',
};
const VAT = 0.075;
const trialEnd = () => new Date(Date.now() + 14 * 864e5);
const dm = (d) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
async function drawPlans() {
  $('[data-bizname]').textContent = S.bizName || 'your business';
  if (!S.plans) {
    const { data, error } = await sb.from('enc_plans').select('slug,name,badge,description,price_monthly_ngn,price_yearly_ngn,price_label,features').order('sort');
    if (error) { $('[data-plans]').innerHTML = `<p class="form-msg err">We couldn’t load plans: ${esc(friendly(error))}</p>`; return; }
    S.plans = data.filter((p) => ['starter', 'growth', 'firms'].includes(p.slug));
  }
  const yearly = form('plan').elements.bill.value === 'yearly';
  const trial = !S.profile.trial_used;
  $('[data-plans]').innerHTML = S.plans.map((p) => {
    const price = p.price_monthly_ngn == null ? null : yearly ? Math.round((p.price_yearly_ngn ?? p.price_monthly_ngn * 12) / 12) : p.price_monthly_ngn;
    const paid = price != null;
    const badge = p.slug === 'growth' ? '<span class="ob-badge"><span class="lg">Most popular</span><span class="sm">Popular</span></span>' : '';
    const label = !paid ? 'Start free' : trial ? 'Start 14-day trial' : `Choose ${p.name}`;
    const style = p.slug === 'growth' ? 'ob-btn-accent' : 'ob-btn-line';
    return `<div class="ob-plan${p.slug === 'growth' ? ' pop' : ''}${p.slug === want.plan ? ' want' : ''}">
      <span class="ob-plan-h"><b>${esc(p.name)}</b>${badge}</span>
      <span class="ob-plan-p">${!paid ? `<b>${esc(p.price_label || 'Free')}</b>` : `<b>${naira(price)}</b><small>/month${yearly ? ', billed yearly' : ''}</small>`}</span>
      <span class="ob-plan-d sm">${esc(SHORT[p.slug] || p.description)}</span>
      <span class="ob-plan-d lg">${esc(p.description)}</span>
      <button class="ob-btn ${style}" type="submit" name="plan" value="${esc(p.slug)}" data-plan-btn>${esc(label)}</button>
      <ul class="ob-plan-f lg">${(p.features || []).slice(0, 8).map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>`;
  }).join('');
  $('[data-plan-fine]').textContent = trial
    ? 'Trials end automatically after 14 days unless you add a card. Change or cancel anytime in Settings → Billing.'
    : 'You’ve already used your free trial. Pick a paid plan and we’ll contact you to set up billing.';
}
on(form('plan'), 'change', (e) => { if (e.target.name === 'bill') drawPlans(); });
on(form('plan'), 'submit', async (e) => {
  e.preventDefault();
  const f = form('plan');
  const m = msg('plan');
  const btn = e.submitter?.matches?.('[data-plan-btn]') ? e.submitter : $(`[data-plan-btn][value="${CSS.escape(want.plan || 'growth')}"]`);
  const slug = btn?.value;
  const p = S.plans?.find((x) => x.slug === slug);
  if (!p) return setMsg(m, 'Choose a plan to continue.');
  f.querySelectorAll('[data-plan-btn]').forEach((b) => { if (b !== btn) b.disabled = true; });
  const label = btn.textContent;
  busy(btn, true, 'Setting up…');
  let trialEnds = null;
  if (p.price_monthly_ngn != null && !S.profile.trial_used) {
    const { data, error } = await sb.rpc('enc_start_trial', { p_plan: slug });
    if (error) { busy(btn, false, label); f.querySelectorAll('[data-plan-btn]').forEach((b) => { b.disabled = false; }); return setMsg(m, friendly(error)); }
    trialEnds = new Date(data);
  }
  const { error } = await sb.from('enc_profiles').update({
    onboarding: { ...(S.profile.onboarding || {}), plan: slug, billing: f.elements.bill.value, step: 'done' },
    onboarded_at: new Date().toISOString(),
  }).eq('id', session.user.id);
  busy(btn, false, label); f.querySelectorAll('[data-plan-btn]').forEach((b) => { b.disabled = false; });
  if (error) return setMsg(m, friendly(error));
  if (!trialEnds) return location.replace('/dashboard/');
  drawDone(p, trialEnds);
  show('done');
});

// ---------- Trial started (P2) ----------
const UNLOCKS = {
  growth: ['Autopilot', 'Up to 5 businesses', 'Multiple bank accounts', 'Compass, your AI business advisor', 'Unlimited Vault & invoices'],
  firms: ['Unlimited client businesses', 'Bulk filings and client portal', 'Team roles and approval rules', 'API and MCP access', 'Everything in Growth'],
};
function drawDone(p, ends) {
  const when = ends.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  $('[data-done-h]').textContent = `Your ${p.name} trial has started`;
  $('[data-done-sub]').textContent = `Nothing to pay today. Your trial runs until ${when}, we’ll remind you 3 days before. These features are now unlocked:`;
  $('[data-done-list]').innerHTML = (UNLOCKS[p.slug] || []).map((t) => `<li><span>${esc(t)}</span><em>Unlocked</em></li>`).join('');
}

// ---------- Start ----------
show('email', { focus: false });
if (configured) {
  const { data } = await sb.auth.getSession();
  if (data.session) await signedIn(data.session);
  else if (params.get('error_description')) setMsg(msg('email'), params.get('error_description'));
}
