// encir.co/refer/join · marketers sign themselves up: email code → about you → payout account → referral link.
// The database does the work: enc_marketer_join creates their reseller partner and code, enc_marketer_payout saves
// where commission is paid. Already signed in? Skip straight to "About you" (or to the link if they've joined).
import { sb, configured, friendly, esc } from './sb.js';

const $ = (s, r = document) => r.querySelector(s);
const S = { email: '', name: '', pid: null, code: '' };
const ORDER = ['email', 'code', 'about', 'payout', 'done'];
const PROG = { email: 1, code: 1, about: 2, payout: 3, done: 4 };
const FILING = { 'business-name': 'Business name', company: 'Limited company', scuml: 'SCUML certificate' };

function show(step) {
  for (const s of document.querySelectorAll('[data-rj]')) s.hidden = s.dataset.rj !== step;
  $('[data-rj-prog]').textContent = step === 'done' ? 'All set' : `Step ${PROG[step]} of 4`;
  const f = $(`[data-rj="${step}"] input:not([type=hidden]), [data-rj="${step}"] select`);
  if (f && !f.value) f.focus();
  window.scrollTo(0, 0);
}
const say = (form, text) => { const m = $('.pp-msg', form); m.className = text ? 'pp-msg err' : 'pp-msg'; m.textContent = text || ''; };
const busy = (form, on) => { const b = $('button[type=submit]', form); b.disabled = on; };

function done() {
  const link = `${location.origin}/r/${S.code}`;
  $('[data-rj-link]').textContent = link.replace(/^https?:\/\//, '');
  $('[data-rj-copy]').onclick = (e) => copy(link, e.currentTarget, 'Copy link');
  $('[data-rj-links]').innerHTML = Object.entries(FILING).map(([f, t]) => `<button type="button" data-l="${esc(`${link}?f=${f}`)}">${t}<small>Copy</small></button>`).join('');
  $('[data-rj-links]').onclick = (e) => { const b = e.target.closest('button'); if (b) copy(b.dataset.l, b.querySelector('small'), 'Copy'); };
  show('done');
}
async function copy(text, el, back) {
  try { await navigator.clipboard.writeText(text); el.textContent = 'Copied'; setTimeout(() => { el.textContent = back; }, 1500); } catch { el.textContent = 'Select and copy'; }
}

// Signed in already? Then they only need their details (or they've already joined).
async function resume() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return show('email');
  S.email = session.user.email || '';
  const { data: m } = await sb.from('enc_partner_members').select('partner_id, name, enc_partners(kind, slug)').eq('user_id', session.user.id);
  const mine = (m || []).find((x) => x.enc_partners?.kind === 'reseller');
  if (mine) { S.pid = mine.partner_id; S.code = mine.enc_partners.slug; return done(); }
  const { data: pr } = await sb.from('enc_profiles').select('full_name, phone').eq('id', session.user.id).maybeSingle();
  const a = $('[data-rj-form="about"]');
  a.name.value = pr?.full_name || session.user.user_metadata?.full_name || '';
  a.phone.value = pr?.phone || '';
  show('about');
}

$('[data-rj-form="email"]').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.currentTarget; say(f);
  if (!f.reportValidity()) return;
  if (!configured) return say(f, 'Sign-up isn’t switched on here. Email hello@encir.co.');
  S.name = f.name.value.trim(); S.email = f.email.value.trim().toLowerCase();
  busy(f, true);
  const { error } = await sb.auth.signInWithOtp({ email: S.email, options: { shouldCreateUser: true, data: { app: 'encirco', full_name: S.name, marketer: true } } });
  busy(f, false);
  if (error) return say(f, friendly(error));
  $('[data-rj-to]').textContent = S.email;
  show('code');
});

$('[data-rj-form="code"]').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.currentTarget; say(f);
  const token = f.code.value.replace(/\D/g, '');
  if (token.length !== 6) return say(f, 'Enter the 6-digit code from the email.');
  busy(f, true);
  const { error } = await sb.auth.verifyOtp({ email: S.email, token, type: 'email' });
  busy(f, false);
  if (error) return say(f, /expired|invalid/i.test(error.message || '') ? 'That code is wrong or has expired. Check it, or go back and send a new one.' : friendly(error));
  $('[data-rj-form="about"]').name.value = S.name;
  resume();
});
$('[data-rj-back]').addEventListener('click', () => show('email'));

$('[data-rj-form="about"]').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.currentTarget; say(f);
  if (!f.reportValidity()) return;
  busy(f, true);
  const { data, error } = await sb.rpc('enc_marketer_join', { p_name: f.name.value.trim(), p_phone: f.phone.value.trim(), p_bank: f.bank.value.trim(), p_role: f.role.value.trim(), p_city: f.city.value.trim(), p_volume: f.volume.value });
  busy(f, false);
  if (error) return say(f, friendly(error));
  S.pid = data.partner_id; S.code = data.code;
  if (data.existing) return done();
  $('[data-rj-form="payout"]').acct.value = f.name.value.trim();
  show('payout');
});

$('[data-rj-form="payout"]').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.currentTarget; say(f);
  if (!f.reportValidity()) return;
  busy(f, true);
  const { error } = await sb.rpc('enc_marketer_payout', { p_partner: S.pid, p_bank: f.bank.value.trim(), p_number: f.number.value.trim(), p_name: f.acct.value.trim() });
  busy(f, false);
  if (error) return say(f, friendly(error));
  done();
});
$('[data-rj-skip]').addEventListener('click', done);

resume();
