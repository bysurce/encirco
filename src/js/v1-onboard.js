// V1 · 01 Onboarding (Figma page 81:1030): create account → verify email → about you → what you need →
// your business → workspace ready → choose a plan → checkout (Growth trial / Scale) → invite your team.
// Copy follows the Figma frames word for word; names, business and prices come from the account and the database.
import { sb, configured, friendly, esc } from './sb.js';
import cfg from './config.js';
import { ic } from './v1-icons.js';

const root = document.querySelector('[data-ob1]');
const top = document.querySelector('[data-top]');
const toastEl = document.querySelector('[data-toast]');
const $ = (s, el = root) => el.querySelector(s);
const $$ = (s, el = root) => [...el.querySelectorAll(s)];
const naira = (n) => '₦' + Math.round(n).toLocaleString('en-NG');
const first = (name) => String(name || '').trim().split(/\s+/)[0] || '';
const PHOTO = { verify: 'v1-verify', about: 'v1-about', need: 'v1-need', business: 'v1-business', ready: 'v1-verify', invite: 'v1-need' };
const PROG = { verify: 1, about: 1, need: 2, business: 3, ready: 5, plan: 5, invite: 5 };
const VAT = 0.075;
// Plan prices (Figma "7 Choose a plan"); the yearly price is the total for 12 months.
const PRICE = { growth: { m: 10000, y: 96000 }, firms: { m: 30000, y: 200000 } };
const STATES = ['Abia', 'Abuja (FCT)', 'Adamawa', 'Akwa Ibom', 'Anambra', 'Bauchi', 'Bayelsa', 'Benue', 'Borno', 'Cross River', 'Delta', 'Ebonyi', 'Edo', 'Ekiti', 'Enugu', 'Gombe', 'Imo', 'Jigawa', 'Kaduna', 'Kano', 'Katsina', 'Kebbi', 'Kogi', 'Kwara', 'Lagos', 'Nasarawa', 'Niger', 'Ogun', 'Ondo', 'Osun', 'Oyo', 'Plateau', 'Rivers', 'Sokoto', 'Taraba', 'Yobe', 'Zamfara'];
const INDUSTRIES = ['Fashion and retail', 'Food and drink', 'Technology', 'Professional services', 'Health and beauty', 'Logistics and transport', 'Real estate and construction', 'Agriculture', 'Education', 'Media and creative', 'Finance', 'Manufacturing', 'Non-profit or NGO', 'Other'];
const ROLES = ['Founder or director', 'Co-founder', 'Accountant', 'Lawyer', 'Company secretary', 'Other'];
const NEEDS = [
  ['register', 'Building', 'Register my business', 'Limited company or business name with CAC'],
  ['email', 'Mail', 'Get a business email', 'Email on your own domain, read right here'],
  ['trademark', 'Trademark', 'Register a trademark', 'Protect your business name and logo'],
  ['scuml', 'Shield', 'Get a SCUML certificate', 'Needed by your bank for some businesses'],
  ['bank', 'Bank', 'Open a business bank account', 'Free, with Moniepoint, GTBank, Sterling, UBA or PremiumTrust'],
];

let session = null;
let S = { email: '', name: '', password: '', profile: null, biz: null, bill: 'y', period: 'm', pay: 'card' };

const toast = (t) => { toastEl.textContent = t; toastEl.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => { toastEl.hidden = true; }, 4200); };
const err = (el, t) => { if (el) el.textContent = t || ''; };
const authErr = (e) => {
  const m = (e?.message || '').toLowerCase();
  if (m.includes('token') && (m.includes('expired') || m.includes('invalid'))) return 'That code is wrong or has expired. Check it, or send a new one.';
  if (m.includes('rate') || m.includes('seconds')) return 'Please wait a minute before asking for another code.';
  return friendly(e);
};
const busy = async (btn, fn) => { const t = btn.innerHTML; btn.disabled = true; try { return await fn(); } finally { btn.disabled = false; btn.innerHTML = t; } };

// ---------- Kit pieces (mirror the Figma components) ----------
const prog = (n) => `<div class="k-prog" aria-label="Step ${n} of 5">${[1, 2, 3, 4, 5].map((i) => `<i class="${i < n ? 'done' : i === n ? 'cur' : ''}"></i>`).join('')}</div>`;
const field = ({ label, name, type = 'text', value = '', ph = '', attrs = '', pre = '' }) => `<label class="k-field"><span>${label}</span><span class="k-box">${pre}<input name="${name}" type="${type}" value="${esc(value)}" placeholder="${esc(ph)}" ${attrs}></span></label>`;
const select = ({ label, name, opts, value = '' }) => `<label class="k-field"><span>${label}</span><span class="k-box"><select name="${name}">${opts.map((o) => `<option${o === value ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>${ic('Chevron down', 16)}</span></label>`;
const acts = (label, { back = true, id = 'go' } = {}) => `<div class="ob1-acts">${back ? `<button class="k-back" type="button" data-back aria-label="Back">${ic('Arrow left', 20)}</button>` : ''}<button class="k-btn primary md" type="submit" data-${id}>${label}</button></div><p class="k-err" role="alert" data-err></p>`;
const split = (step, inner) => `<div class="ob1-main"><div class="ob1-left"><form class="ob1-form" novalidate data-form>${inner}</form></div><div class="ob1-photo" style="background-image:url('/assets/img/${PHOTO[step]}.jpg')" role="img" aria-label=""></div></div>`;
const star = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8Z"/></svg>';

function setTop(kind) {
  if (kind === 'auth') top.innerHTML = '<span>Already have an account? <a href="/login/">Log in</a></span>';
  else top.innerHTML = `<span class="em">${esc(session?.user?.email || S.email)}</span><span style="position:relative"><button class="k-more" type="button" aria-label="More" aria-haspopup="menu" aria-expanded="false" data-more>${ic('More', 18)}</button><div class="k-menu" role="menu" hidden data-menu><button type="button" role="menuitem" data-out>${ic('Log out', 16)}Log out</button></div></span>`;
}
top.addEventListener('click', async (e) => {
  const m = e.target.closest('[data-more]');
  if (m) { const menu = top.querySelector('[data-menu]'); menu.hidden = !menu.hidden; m.setAttribute('aria-expanded', String(!menu.hidden)); return; }
  if (e.target.closest('[data-out]')) { await sb.auth.signOut().catch(() => {}); location.replace('/signup/'); }
});
document.addEventListener('click', (e) => { if (!e.target.closest('[data-more],[data-menu]')) { const m = top.querySelector('[data-menu]'); if (m) m.hidden = true; } });

const ORDER = ['about', 'need', 'business', 'ready', 'plan'];
let current = null;
function go(step, opts = {}) {
  current = step;
  setTop(step === 'create' ? 'auth' : 'user');
  root.innerHTML = VIEWS[step]();
  BIND[step]?.(opts);
  const h = $('h1');
  if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
  window.scrollTo(0, 0);
  if (session && ORDER.includes(step)) saveOnb({ step });
  const back = $('[data-back]');
  if (back) back.addEventListener('click', () => {
    if (step === 'verify') return go('create');
    if (step === 'about') return sb.auth.signOut().finally(() => { session = null; go('create'); });
    if (step === 'checkout-growth' || step === 'checkout-scale') return go('plan');
    if (step === 'invite') return go('plan');
    go(ORDER[ORDER.indexOf(step) - 1] || 'about');
  });
}
const saveOnb = (extra) => {
  if (!session) return Promise.resolve({});
  const onboarding = { ...(S.profile?.onboarding || {}), ...extra };
  if (S.profile) S.profile.onboarding = onboarding;
  return sb.from('enc_profiles').update({ onboarding }).eq('id', session.user.id);
};

// ---------- Views (text from the Figma frames) ----------
const VIEWS = {
  create: () => `<div class="ob1-main solo"><form class="ob1-create" novalidate data-form>
    <h1>Create your account</h1>
    <p class="sub">Free to start. Pay only when you file.</p>
    <div class="ob1-sso"><button class="k-btn secondary md" type="button" data-oauth="google"><svg viewBox="0 0 48 48" width="16" height="16" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>Sign up with Google</button><button class="k-btn secondary md" type="button" data-oauth="x"><svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>Sign up with X</button></div>
    <div class="ob1-or">or</div>
    <div class="ob1-fields">
      ${field({ label: 'Email', name: 'email', type: 'email', value: S.email, ph: 'you@company.ng', attrs: 'autocomplete="email" required' })}
      ${field({ label: 'Full name', name: 'name', value: S.name, ph: 'Chidera Okafor', attrs: 'autocomplete="name" required maxlength="80"' })}
      ${field({ label: 'Password', name: 'password', type: 'password', ph: 'At least 8 characters', attrs: 'autocomplete="new-password" required minlength="8"' })}
    </div>
    <p class="ob1-fine">By creating an account you agree to Encirco’s <a href="/terms/">Terms</a> and <a href="/privacy/">Privacy Policy</a>.</p>
    <button class="k-btn primary md block" type="submit" data-go>Create free account</button>
    <p class="k-err" role="alert" data-err></p>
    <div class="ob1-rev"><span class="ob1-stars" aria-hidden="true">${star.repeat(5)}</span>4.8 from 42 Google reviews</div>
    <p class="ob1-quote">“Getting my business certificate was so easy and stress-free.” Joan Michael</p>
  </form></div>`,

  verify: () => split('verify', `${prog(1)}
    <h1>Check your email</h1>
    <p class="sub">We sent a 6-digit code to ${esc(S.email)}. It expires in 10 minutes.</p>
    <div class="gap28"></div>
    <div class="ob1-code" role="group" aria-label="6-digit code">${[0, 1, 2, 3, 4, 5].map((i) => `<input inputmode="numeric" autocomplete="${i ? 'off' : 'one-time-code'}" maxlength="1" aria-label="Digit ${i + 1}" data-d="${i}">`).join('')}</div>
    <div class="ob1-resend"><span>Did not get it?</span><button type="button" data-resend disabled>Resend in 1:00</button></div>
    <p class="ob1-note">${ic('Message', 16)}Not there? Check your spam folder, or we can send a new code to the same email.</p>
    ${acts('Verify and continue').replace('margin-top:32px', '')}`),

  about: () => {
    const p = S.profile || {};
    const role = p.role && ROLES.includes(p.role) ? p.role : ROLES[0];
    return split('about', `${prog(1)}
    <h1>Hi ${esc(first(p.full_name) || 'there')},\ntell us about you</h1>
    <p class="sub">We use this on your registration forms, so it should match your ID.</p>
    <div class="gap32"></div>
    <p class="k-label" id="role-l">Your role</p><div class="gap12"></div>
    <div class="k-tiles" role="radiogroup" aria-labelledby="role-l">${ROLES.map((r) => `<label class="k-tile"><input type="radio" name="role" value="${r}"${r === role ? ' checked' : ''}>${ic('Building', 18)}${r}</label>`).join('')}</div>
    <div class="gap24"></div>
    ${field({ label: 'Phone number', name: 'phone', type: 'tel', value: p.phone || '', ph: '+234 803 555 0192', attrs: 'autocomplete="tel" inputmode="tel" required maxlength="20"' })}
    ${acts('Continue')}`);
  },

  need: () => {
    const picked = S.profile?.onboarding?.needs || ['register', 'email'];
    return split('need', `${prog(2)}
    <h1>What can we help you with?</h1>
    <p class="sub">Pick everything you need. We’ll set up your checklist in this order.</p>
    <div class="gap28"></div>
    <div class="k-stack" role="group" aria-label="Services">${NEEDS.map(([k, i, t, d]) => `<label class="k-ocard"><input type="checkbox" name="need" value="${k}"${picked.includes(k) ? ' checked' : ''}>${ic(i, 22)}<span class="t"><b>${t}</b><small>${d}</small></span></label>`).join('')}</div>
    ${acts('Continue')}`);
  },

  business: () => {
    const b = S.biz || {};
    const reg = b.registered === true;
    return split('business', `${prog(3)}
    <h1>Tell us about your business</h1>
    <p class="sub">Registered already or still an idea, we’ll set up your workspace around it.</p>
    <div class="gap28"></div>
    <p class="k-label" id="reg-l">Is it registered with the Corporate Affairs Commission?</p><div class="gap12"></div>
    <div class="k-stack" role="radiogroup" aria-labelledby="reg-l">
      <label class="k-ocard"><input type="radio" name="reg" value="no"${reg ? '' : ' checked'}>${ic('Building', 22)}<span class="t"><b>Not yet</b><small>We’ll register it for you</small></span></label>
      <label class="k-ocard"><input type="radio" name="reg" value="yes"${reg ? ' checked' : ''}>${ic('Check circle', 22)}<span class="t"><b>Yes, it’s registered</b><small>You have an RC or BN number</small></span></label>
    </div>
    <div class="gap24"></div>
    ${field({ label: 'Business name', name: 'name', value: b.name || '', ph: 'Chidera Ventures', attrs: 'required maxlength="120" autocomplete="organization"' })}
    <div class="gap16"></div>
    <div class="ob1-row">${select({ label: 'State', name: 'state', opts: STATES, value: b.state || 'Lagos' })}${select({ label: 'Industry', name: 'industry', opts: INDUSTRIES, value: b.industry || INDUSTRIES[0] })}</div>
    ${acts('Continue')}`);
  },

  ready: () => {
    const p = S.profile || {}, b = S.biz || {};
    const needs = p.onboarding?.needs || [];
    const label = { register: 'Register', email: 'business email', trademark: 'trademark', scuml: 'SCUML', bank: 'the bank account' };
    const order = needs.map((n) => label[n]);
    const orderLine = order.length ? (order.length === 1 ? order[0] : `${order.slice(0, -1).join(', ')}, then ${order[order.length - 1]}`) : 'Register, business email, then the bank account';
    const kind = b.kind === 'business-name' ? 'business name' : 'limited company';
    const row = (t, s) => `<div>${ic('Check circle', 20)}<span><b>${esc(t)}</b><small>${esc(s)}</small></span></div>`;
    return split('ready', `${prog(5)}
    <h1>Your workspace is ready, ${esc(first(p.full_name))}</h1>
    <p class="sub">We used your answers to set up ${esc(b.name || 'your business')}. Pick a plan next, you can change it any time.</p>
    <div class="gap28"></div>
    <div class="ob1-done">
      ${row(`${b.name || 'Your'} workspace`, `${b.state || 'Lagos'} · ${kind}, ${b.registered ? 'registered' : 'not registered yet'}`)}
      ${row('A checklist in your order', orderLine.charAt(0).toUpperCase() + orderLine.slice(1))}
      ${row('Reminders turned on', 'Annual returns, SCUML and trademark renewals')}
      ${row('Queen, Queen', 'Replies in about 10 minutes, Mon to Sat')}
    </div>
    ${acts('See plans')}`);
  },

  plan: () => {
    const b = S.biz || {}, needs = S.profile?.onboarding?.needs || [];
    const y = S.period === 'y';
    const why = needs.includes('email') && needs.includes('register') ? 'Growth fits you: you picked business email and a company registration, and Growth files your annual returns.'
      : needs.includes('register') ? 'Growth fits you: you picked a company registration, and Growth files your annual returns.'
        : needs.includes('email') ? 'Growth fits you: you picked business email, and Growth includes 2 business emails.' : '';
    const price = (k) => (y ? `<b>${naira(Math.round(PRICE[k].y / 12))}</b><span>a month</span>` : `<b>${naira(PRICE[k].m)}</b><span>a month</span>`);
    const alt = (k) => (y ? `${naira(PRICE[k].y)} billed yearly` : `or ${naira(Math.round(PRICE[k].y / 12))} a month, billed yearly`);
    const li = (t) => `<li>${ic('Check', 16)}${t}</li>`;
    const trial = !S.profile?.trial_used;
    return `<div class="ob1-plans">
      ${prog(5)}
      <h1>Choose how to run ${esc(b.name || 'your business')}</h1>
      <p class="sub">Start on Free and pay per filing, or let us handle compliance for you. Change or cancel any time.</p>
      <div class="k-seg" role="group" aria-label="Billing"><button type="button" data-period="m" aria-pressed="${!y}">Monthly</button><button type="button" data-period="y" aria-pressed="${y}">Yearly, save up to 44%</button></div>
      ${why ? `<p class="ob1-why">${ic('Sparkle', 16)}${why}</p>` : ''}
      <div class="ob1-pgrid">
        <div class="ob1-plan"><div class="t">Free</div><div class="p"><b>Free</b></div><span class="or">No card needed</span><p class="d">For a new business getting started</p>
          <button class="k-btn secondary md block" type="button" data-pick="starter">Continue on Free</button><hr>
          <ul>${li('Pay per filing')}${li('Compass, 20 questions a month')}${li('Business email, ₦4,500 a mailbox')}${li('1 team member')}</ul></div>
        <div class="ob1-plan rec"><div class="t">Growth <span class="k-tag blue">Recommended for you</span></div><div class="p">${price('growth')}</div><span class="or">${alt('growth')}</span><p class="d">For businesses that want compliance handled</p>
          <button class="k-btn brand md block" type="button" data-pick="growth">${trial ? 'Try Growth free for 14 days' : 'Choose Growth'}</button><hr>
          <ul>${li('Unlimited Compass, your AI advisor')}${li('10% off every filing')}${li('We file your annual returns')}${li('2 business emails included')}${li('3 team members')}</ul></div>
        <div class="ob1-plan"><div class="t">Scale</div><div class="p">${price('firms')}</div><span class="or">${alt('firms')}</span><p class="d">For larger organisations with a team</p>
          <button class="k-btn secondary md block" type="button" data-pick="firms">Choose Scale</button><hr>
          <ul>${li('20 business emails included')}${li('10 team members, add more any time')}${li('20% off every filing')}${li('Annual returns filed automatically')}${li('Reminders for every deadline')}</ul></div>
      </div>
      <p class="k-err" role="alert" data-err></p>
      <div class="ob1-trust"><span>★★★★★ 4.8 from 42 Google reviews</span><span>One price, all in</span><span>Cancel any time</span></div>
    </div>`;
  },

  'checkout-growth': () => checkout('growth'),
  'checkout-scale': () => checkout('firms'),

  invite: () => {
    const b = S.biz || {};
    const dom = (b.name || 'yourbusiness').toLowerCase().replace(/\b(ltd|limited|plc|enterprises?)\b/g, '').replace(/[^a-z0-9]/g, '') + '.ng';
    const rows = (S.invites || [['', 'Admin'], ['', 'Member'], ['', 'Accountant']]);
    return split('invite', `${prog(5)}
    <h1>Invite your team</h1>
    <p class="sub">Scale includes 10 team members and 20 business emails. Add people now or later from Settings.</p>
    <div class="gap28"></div>
    <div class="k-stack" style="gap:12px" data-rows>${rows.map(([e, r]) => invRow(e, r)).join('')}</div>
    <div class="gap12"></div>
    <button class="ob1-add" type="button" data-addrow>+ Add another person</button>
    <div class="gap12"></div>
    <div class="ob1-mail"><span class="c"><b>Give each person a business email</b><small data-mailsub>${mailSub(dom)}</small></span><button class="k-toggle" type="button" role="switch" aria-checked="true" aria-label="Give each person a business email" data-mailt></button></div>
    ${acts('Send invites')}`);
  },
};
const invRow = (e = '', r = 'Member') => `<div class="ob1-inv">${field({ label: 'Email', name: 'iemail', type: 'email', value: e, ph: 'emeka@gmail.com', attrs: 'autocomplete="off"' })}${select({ label: 'Role', name: 'irole', opts: ['Admin', 'Member', 'Accountant'], value: r })}</div>`;
function mailSub(dom) {
  const names = $$('[name="iemail"]').map((i) => i.value.trim().split('@')[0]).filter(Boolean);
  const n = names.length;
  if (!n) return `Each person gets name@${dom} · uses 0 of 20`;
  const list = n === 1 ? `${names[0]}@` : `${names.slice(0, -1).map((x) => x + '@').join(', ')} and ${names[n - 1]}@`;
  return `${list}${dom} · uses ${n} of 20`;
}

function checkout(slug) {
  const growth = slug === 'growth';
  const P = PRICE[slug], y = S.bill === 'y';
  const base = y ? P.y : P.m, vat = Math.round(base * VAT), total = base + vat;
  if (S.promo === undefined) S.promo = S.profile?.onboarding?.promo || null;
  const promoOff = S.promo ? (S.promo.kind === 'percent' ? Math.round(total * S.promo.value / 100) : Math.min(S.promo.value, total)) : 0;
  const name = growth ? 'Growth' : 'Scale';
  const ends = new Date(Date.now() + 14 * 864e5).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  const li = (t) => `<li>${ic('Check', 16)}${t}</li>`;
  const bill = (k, t, s, tag) => `<button type="button" class="ob1-bill" role="radio" aria-checked="${S.bill === k}" data-bill="${k}">${ic(S.bill === k ? 'Radio button' : 'Circle', 18)}<span class="c"><b>${t}</b><small>${s}</small></span>${tag || ''}</button>`;
  const trial = growth && !S.profile?.trial_used;
  return `<div class="ob1-co">
    <form class="ob1-pay" novalidate data-form>
      <h1>${growth ? 'Start your 14-day free trial' : 'Start Scale'}</h1>
      <div class="k-seg" role="group" aria-label="Pay with"><button type="button" data-pay="bank" aria-pressed="${S.pay === 'bank'}">Bank transfer or USSD</button><button type="button" data-pay="card" aria-pressed="${S.pay === 'card'}">Card</button></div>
      <p class="ob1-soon"><span class="k-tag orange">Arriving soon</span>Card, bank transfer and USSD payments are not switched on yet.</p>
      <fieldset disabled aria-label="Payment details, arriving soon">
        ${S.pay === 'card' ? `${field({ label: 'Name on card', name: 'cname', ph: esc(S.profile?.full_name || 'Chidera Okafor') })}
        <div class="row3">${field({ label: 'Card number', name: 'cnum', ph: '5399 8312 4081 ····' })}${field({ label: 'Expiry', name: 'cexp', ph: '08 / 28' })}${field({ label: 'CVV', name: 'ccvv', ph: '•••' })}</div>`
    : `<p class="ob1-lock">${ic('Bank', 14)}You will get account details to pay into, or a USSD code to dial.</p>`}
      </fieldset>
      ${growth
    ? `<button class="k-btn primary lg block" type="submit" data-go${trial ? '' : ' disabled'}>Start free trial</button>
         <p class="ob1-lock">${ic('Lock', 14)}<span>${trial ? `No charge today. Your trial runs until ${ends}. After that Growth is ${naira(total)} ${y ? 'for the year' : 'a month'}, VAT included. Cancel before then and pay nothing.` : 'You have already used your free trial. Continue on Free, and we will contact you to set up Growth billing when payments are live.'}</span></p>`
    : `<button class="k-btn primary lg block" type="submit" disabled>Pay ${naira(total)}</button>
         <p class="ob1-lock">${ic('Lock', 14)}<span>Secure payment by Paystack. You can cancel any time.</span></p>
         ${S.profile?.trial_used ? '' : '<button class="k-btn ghost md" type="button" data-scaletrial>Try Scale free for 14 days while payments arrive</button>'}`}
      <button class="k-btn ghost md" type="button" data-free>Continue on Free for now</button>
      <p class="k-err" role="alert" data-err></p>
    </form>
    <aside class="ob1-sum" aria-label="Summary">
      <div class="r h"><b>${name} plan</b><button type="button" data-change>Change</button></div>
      <hr>
      ${bill('m', `${naira(P.m)} a month`, 'Billed monthly')}
      ${bill('y', `${naira(P.y)} a year`, 'Billed yearly', `<span class="k-tag green">Save ${naira(P.m * 12 - P.y)}</span>`)}
      <div class="r"><span>${name}, ${y ? '12 months' : '1 month'}</span><b>${naira(base)}</b></div>
      <div class="r"><span>VAT 7.5%</span><b>${naira(vat)}</b></div>
      ${promoOff ? `<div class="r"><span>Code ${esc(S.promo.code)} <button type="button" class="ob1-promo" data-promox style="display:inline;padding:0">Remove</button></span><b style="color:var(--text-success)">−${naira(promoOff)}</b></div>` : ''}
      <hr>
      <div class="r tot"><span>Due today</span><span>${growth ? '₦0' : naira(total - promoOff)}</span></div>${growth && promoOff ? `<p class="ob1-lock" style="margin:0">After the trial: ${naira(total - promoOff)} ${y ? 'for the year' : 'a month'} with your code.</p>` : ''}
      <p class="ob1-get">What you get</p>
      <ul>${growth ? li('10% off every filing, starting today') + li('We file your annual returns by 30 Jun') + li('2 business emails, ready to set up') + li('Unlimited Compass')
    : li('20% off every filing, starting today') + li('Annual returns filed automatically') + li('20 business emails and 10 team members') + li('Reminders for every deadline')}</ul>
      ${S.promo ? '' : `<div class="dc1-r" data-promobox><input class="k-in" data-promocode aria-label="Discount code" placeholder="Discount code" maxlength="24" autocomplete="off"><button class="k-btn secondary md" type="button" data-promo>Apply</button></div><p class="k-err" role="alert" data-promoerr></p>`}
    </aside>
  </div>`;
}

// ---------- Behaviour ----------
const BIND = {
  create() {
    const f = $('[data-form]'), e = $('[data-err]');
    $$('[data-oauth]').forEach((btn) => btn.addEventListener('click', async () => {
      if (!configured) return err(e, 'Accounts aren’t switched on yet. Contact us and we’ll set you up.');
      let provider = btn.dataset.oauth; const label = provider === 'google' ? 'Google' : 'X';
      let ext = {};
      try { ext = (await (await fetch(`${cfg.url}/auth/v1/settings`, { headers: { apikey: cfg.key } })).json()).external || {}; } catch { /* offline */ }
      if (provider === 'twitter' || provider === 'x') provider = ext.twitter ? 'twitter' : 'x';
      if (provider !== 'x' && !ext[provider]) return err(e, `${label} sign-in isn’t available yet. Use your email instead.`);
      const { error } = await sb.auth.signInWithOAuth({ provider, options: { redirectTo: location.origin + '/signup/' } });
      if (error) err(e, friendly(error));
    }));
    f.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const email = f.email.value.trim().toLowerCase(), name = f.name.value.trim(), pw = f.password.value;
      if (!/^\S+@\S+\.\S+$/.test(email)) return err(e, 'Enter your email address.'), f.email.focus();
      if (name.length < 2) return err(e, 'Enter your full name, as it appears on your ID.'), f.name.focus();
      if (pw.length < 8) return err(e, 'Use at least 8 characters for your password.'), f.password.focus();
      if (!configured) return err(e, 'Accounts aren’t switched on yet. Contact us and we’ll set you up.');
      busy($('[data-go]'), async () => {
        err(e, '');
        const { error } = await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: true, data: { app: 'encirco', full_name: name }, emailRedirectTo: location.origin + '/signup/' } });
        if (error) return err(e, authErr(error));
        Object.assign(S, { email, name, password: pw });
        go('verify');
      });
    });
  },

  verify() {
    const f = $('[data-form]'), e = $('[data-err]'), boxes = $$('[data-d]');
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
    const rb = $('[data-resend]');
    let left = 60;
    const tick = () => { if (left <= 0) { rb.disabled = false; rb.textContent = 'Send a new code'; return; } rb.disabled = true; rb.textContent = `Resend in ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`; left -= 1; tick.t = setTimeout(tick, 1000); };
    tick();
    rb.addEventListener('click', async () => {
      const { error } = await sb.auth.signInWithOtp({ email: S.email, options: { shouldCreateUser: true, data: { app: 'encirco', full_name: S.name } } });
      if (error) return err(e, authErr(error));
      toast(`We sent a new code to ${S.email}.`); left = 60; tick();
    });
    f.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const token = boxes.map((x) => x.value).join('');
      if (token.length !== 6) return err(e, 'Enter the 6-digit code from the email.');
      busy($('[data-go]'), async () => {
        const { data, error } = await sb.auth.verifyOtp({ email: S.email, token, type: 'email' });
        if (error) { boxes.forEach((x) => { x.value = ''; }); boxes[0].focus(); return err(e, authErr(error)); }
        session = data.session;
        if (S.password) { const { error: pe } = await sb.auth.updateUser({ password: S.password, data: { full_name: S.name } }); S.password = ''; if (pe) toast('Your password wasn’t saved. You can set it later from Settings.'); }
        await load();
        if (S.name && !S.profile.full_name) { await sb.from('enc_profiles').update({ full_name: S.name }).eq('id', session.user.id); S.profile.full_name = S.name; }
        route();
      });
    });
  },

  about() {
    const f = $('[data-form]'), e = $('[data-err]');
    f.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const phone = f.phone.value.trim();
      if (!/^\+?[0-9 ()-]{7,20}$/.test(phone)) return err(e, 'Enter a phone number we can reach you on, like +234 803 555 0192.'), f.phone.focus();
      busy($('[data-go]'), async () => {
        const role = f.role.value;
        const { error } = await sb.from('enc_profiles').update({ role, phone }).eq('id', session.user.id);
        if (error) return err(e, friendly(error));
        Object.assign(S.profile, { role, phone });
        go('need');
      });
    });
  },

  need() {
    const f = $('[data-form]'), e = $('[data-err]');
    f.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const needs = $$('[name="need"]:checked').map((i) => i.value);
      if (!needs.length) return err(e, 'Pick at least one thing, you can add more later.');
      busy($('[data-go]'), async () => { const { error } = await saveOnb({ needs }); if (error) return err(e, friendly(error)); go('business'); });
    });
  },

  business() {
    const f = $('[data-form]'), e = $('[data-err]');
    f.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const name = f.name.value.trim();
      if (name.length < 2) return err(e, 'Enter your business name, or the name you plan to use.'), f.name.focus();
      busy($('[data-go]'), async () => {
        const row = { name, state: f.state.value, industry: f.industry.value, registered: f.reg.value === 'yes' };
        // owner and type are set once, when the business is created; they can't be changed afterwards.
        if (!S.biz?.id) { row.owner_id = session.user.id; row.kind = S.biz?.kind || 'company'; }
        const q = S.biz?.id ? sb.from('enc_businesses').update(row).eq('id', S.biz.id) : sb.from('enc_businesses').insert(row);
        const { data, error } = await q.select('id, name, kind, state, industry, registered').single();
        if (error) return err(e, friendly(error));
        S.biz = data;
        await sb.from('enc_profiles').update({ workspace_name: name }).eq('id', session.user.id);
        go('ready');
      });
    });
  },

  ready() {
    $('[data-form]').addEventListener('submit', (ev) => { ev.preventDefault(); go('plan'); });
  },

  plan() {
    $$('[data-period]').forEach((b) => b.addEventListener('click', () => { S.period = b.dataset.period; go('plan'); }));
    $$('[data-pick]').forEach((b) => b.addEventListener('click', () => {
      const k = b.dataset.pick;
      saveOnb({ plan: k });
      if (k === 'starter') return busy(b, () => finish('starter'));
      S.bill = 'y';
      go(k === 'growth' ? 'checkout-growth' : 'checkout-scale');
    }));
  },

  'checkout-growth': () => bindCheckout('growth'),
  'checkout-scale': () => bindCheckout('firms'),

  invite() {
    const f = $('[data-form]'), e = $('[data-err]'), rows = $('[data-rows]');
    const dom = () => $('[data-mailsub]').textContent.split('@').pop().split(' ·')[0];
    const d0 = dom();
    const refresh = () => { $('[data-mailsub]').textContent = mailSub(d0); };
    rows.addEventListener('input', refresh);
    $('[data-addrow]').addEventListener('click', () => { if ($$('.ob1-inv').length >= 9) return toast('Scale includes 10 team members, including you.'); rows.insertAdjacentHTML('beforeend', invRow()); $$('[name="iemail"]').pop().focus(); });
    const t = $('[data-mailt]');
    t.addEventListener('click', () => t.setAttribute('aria-checked', String(t.getAttribute('aria-checked') !== 'true')));
    f.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const list = $$('.ob1-inv').map((r) => [r.querySelector('[name="iemail"]').value.trim().toLowerCase(), r.querySelector('[name="irole"]').value]).filter(([m]) => m);
      const bad = list.find(([m]) => !/^\S+@\S+\.\S+$/.test(m));
      if (bad) return err(e, `Check the email ${bad[0]}.`);
      busy($('[data-go]'), async () => {
        if (list.length) {
          const { error } = await sb.from('enc_invites').insert(list.map(([email, role]) => ({ owner_id: session.user.id, email, role: role.toLowerCase(), business_ids: S.biz?.id ? [S.biz.id] : [] })));
          if (error) return err(e, friendly(error));
        }
        await saveOnb({ invites: list.map(([email, role]) => ({ email, role })), mailboxes: t.getAttribute('aria-checked') === 'true' });
        await finish(null);
      });
    });
  },
};

function bindCheckout(slug) {
  const f = $('[data-form]'), e = $('[data-err]');
  const again = () => go(slug === 'growth' ? 'checkout-growth' : 'checkout-scale');
  $$('[data-bill]').forEach((b) => b.addEventListener('click', () => { S.bill = b.dataset.bill; again(); }));
  $$('[data-pay]').forEach((b) => b.addEventListener('click', () => { S.pay = b.dataset.pay; again(); }));
  $('[data-change]').addEventListener('click', () => go('plan'));
  $('[data-promo]')?.addEventListener('click', (ev) => busy(ev.currentTarget, async () => {
    const code = ($('[data-promocode]')?.value || '').trim(), pe = $('[data-promoerr]');
    if (!code) { pe.textContent = 'Enter a code.'; return; }
    const { data, error } = await sb.rpc('enc_check_promo', { p_code: code, p_plan: slug });
    if (error) { pe.textContent = friendly(error); return; }
    S.promo = data; S.profile.onboarding = { ...(S.profile.onboarding || {}), promo: { ...data, plan: slug } }; toast(`Code ${data.code} applied.`); again();
  }));
  $('[data-promocode]')?.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); $('[data-promo]').click(); } });
  $('[data-promox]')?.addEventListener('click', async () => { S.promo = null; await saveOnb({ promo: null }); again(); });
  $('[data-free]').addEventListener('click', (ev) => busy(ev.currentTarget, () => finish('starter')));
  const startTrial = async (plan) => {
    const { error } = await sb.rpc('enc_start_trial', { p_plan: plan });
    if (error) { err(e, friendly(error)); return false; }
    S.profile.trial_used = true; S.profile.plan = plan;
    await saveOnb({ plan, billing: S.bill === 'y' ? 'yearly' : 'monthly' });
    return true;
  };
  f.addEventListener('submit', (ev) => {
    ev.preventDefault();
    if (slug !== 'growth') return;
    busy($('[data-go]'), async () => { if (await startTrial('growth')) await finish(null); });
  });
  $('[data-scaletrial]')?.addEventListener('click', (ev) => busy(ev.currentTarget, async () => { if (await startTrial('firms')) go('invite'); }));
}

async function finish(plan) {
  const upd = { onboarded_at: new Date().toISOString(), onboarding: { ...(S.profile.onboarding || {}), step: 'done' } };
  // Free is the default plan, and paid plans are set by the trial or checkout, so the plan isn't written from here.
  void plan;
  const { error } = await sb.from('enc_profiles').update(upd).eq('id', session.user.id);
  if (error) { err($('[data-err]'), friendly(error)); return; }
  location.replace('/dashboard/');
}

async function load() {
  const { data } = await sb.from('enc_profiles').select('full_name, phone, role, plan, onboarding, onboarded_at, trial_used').eq('id', session.user.id).maybeSingle();
  S.profile = data || { onboarding: {} };
  if (!S.profile.full_name) S.profile.full_name = session.user.user_metadata?.full_name || S.name || '';
  const { data: bz } = await sb.from('enc_businesses').select('id, name, kind, state, industry, registered').order('created_at').limit(1);
  S.biz = bz?.[0] || null;
}

function route() {
  if (S.profile?.onboarded_at) return location.replace('/dashboard/');
  const s = S.profile?.onboarding?.step;
  const ok = ['about', 'need', 'business', 'ready', 'plan'];
  if (S.profile?.plan === 'firms' && S.profile?.trial_used && s !== 'done') return go('invite');
  go(ok.includes(s) ? s : 'about');
}

(async function start() {
  if (!configured) return go('create');
  const { data } = await sb.auth.getSession();
  session = data.session;
  if (!session) return go('create');
  S.email = session.user.email;
  await load();
  route();
}());
