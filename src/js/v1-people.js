// Directors, shareholders and proprietors on a registration.
// The owner adds each person and either fills in their details or invites them by email.
// An invited person signs in with that email, sees only their own entry, fills it in and uploads
// their NIN slip and signature; after they submit they also see a summary of the registration.
import { field, note, esc, ic, bindCommon } from './v1-flows.js';

export const NG_STATES = ['Abia', 'Abuja (FCT)', 'Adamawa', 'Akwa Ibom', 'Anambra', 'Bauchi', 'Bayelsa', 'Benue', 'Borno', 'Cross River', 'Delta', 'Ebonyi', 'Edo', 'Ekiti', 'Enugu', 'Gombe', 'Imo', 'Jigawa', 'Kaduna', 'Kano', 'Katsina', 'Kebbi', 'Kogi', 'Kwara', 'Lagos', 'Nasarawa', 'Niger', 'Ogun', 'Ondo', 'Osun', 'Oyo', 'Plateau', 'Rivers', 'Sokoto', 'Taraba', 'Yobe', 'Zamfara'];
const NATIONS = ['Nigerian', 'Ghanaian', 'British', 'American', 'Canadian', 'South African', 'Kenyan', 'Indian', 'Chinese', 'Lebanese', 'Other'];
const PCTS = [5, 10, 15, 20, 25, 30, 33.33, 40, 45, 50, 51, 55, 60, 65, 66.67, 70, 75, 80, 85, 90, 95, 100];

export const pname = (p) => [p.first, p.other, p.last].filter(Boolean).join(' ').trim() || p.email || 'New person';
export const isDir = (p) => /director/i.test(p.role || '');
export const isSh = (p) => /shareholder/i.test(p.role || '');
export const pctOf = (p) => (isSh(p) ? Number(p.pct) || 0 : 0);
const fmtPct = (n) => `${Math.round(Number(n) * 100) / 100}%`;
// Fields CAC asks for. Owner-filled and invitee-filled people both need these before filing.
const NEED = ['first', 'last', 'dob', 'nationality', 'phone', 'nin', 'street', 'city', 'res_state'];
export const complete = (p) => NEED.every((k) => String(p[k] || '').trim()) && /^\d{11}$/.test(String(p.nin || ''));
export const roleLine = (p, co) => (co ? [isDir(p) ? 'Director' : '', isSh(p) ? `${isDir(p) ? 'shareholder' : 'Shareholder'}${pctOf(p) ? `, owns ${fmtPct(pctOf(p))}` : ''}` : ''].filter(Boolean).join(' and ') : 'Proprietor');
export function stateTag(p) {
  if (p.me) return ['green', 'You'];
  if (p.invite?.status === 'submitted') return ['green', 'Details in'];
  if (p.invite?.status === 'invited') return ['orange', 'Invited'];
  return complete(p) ? ['green', 'Details in'] : ['grey', 'Needs details'];
}

const dl = (id, list) => `<datalist id="${id}">${list.map((x) => `<option value="${x}">`).join('')}</datalist>`;
const pctField = (v) => `<label class="k-field pc1"><span>How much do they own?</span><span class="k-box"><input name="pct" type="text" required inputmode="decimal" list="pct-opts" value="${v ? esc(String(v)) : ''}" placeholder="Pick or type, e.g. 50" autocomplete="off"><span class="suf">%</span></span><small class="k-hint">Pick from the list or type your own. Everyone’s shares need to add up to 100%.</small></label>${dl('pct-opts', PCTS)}`;

// The personal details CAC needs. `who` is "your" for the invited person, "their" for the owner.
export function detailsFields(p, who = 'their') {
  return `<div class="ob1-row">${field('First name', 'first', p.first || '', { attrs: 'required maxlength="60" autocomplete="given-name"' })}${field('Surname', 'last', p.last || '', { attrs: 'required maxlength="60" autocomplete="family-name"' })}</div>
    ${field('Other names', 'other', p.other || '', { attrs: 'maxlength="60" autocomplete="additional-name"' })}
    <div class="ob1-row">${field('Date of birth', 'dob', p.dob || '', { type: 'date', attrs: `required max="${new Date(Date.now() - 18 * 365.25 * 864e5).toISOString().slice(0, 10)}"` })}<label class="k-field"><span>Gender</span><span class="k-box"><select name="gender"><option value="">Select</option>${['Female', 'Male'].map((g) => `<option${p.gender === g ? ' selected' : ''}>${g}</option>`).join('')}</select>${ic('Chevron down', 16)}</span></label></div>
    <div class="ob1-row">${field('Nationality', 'nationality', p.nationality || 'Nigerian', { attrs: 'required maxlength="40" list="nat-opts"' })}${field('State or country of origin', 'origin', p.origin || '', { ph: 'e.g. Enugu', attrs: 'maxlength="40" list="origin-opts"' })}</div>${dl('nat-opts', NATIONS)}${dl('origin-opts', NG_STATES)}
    ${field('Occupation', 'occupation', p.occupation || '', { ph: 'e.g. Fashion designer', attrs: 'maxlength="60"' })}
    <div class="ob1-row">${field('Phone', 'phone', p.phone || '', { type: 'tel', ph: '+234 803 555 0100', attrs: 'required maxlength="20" autocomplete="tel"' })}${field('NIN', 'nin', p.nin || '', { ph: '11 digits', attrs: 'required inputmode="numeric" maxlength="11" pattern="\\d{11}"', hint: `The 11-digit number on ${who} NIN slip.` })}</div>
    <p class="pp1-h">Home address</p>
    <div class="ob1-row hs1">${field('House number', 'house', p.house || '', { ph: '12', attrs: 'maxlength="20"' })}${field('Street', 'street', p.street || '', { ph: 'Allen Avenue', attrs: 'required maxlength="120" autocomplete="address-line1"' })}</div>
    <div class="ob1-row">${field('City or town', 'city', p.city || '', { ph: 'Ikeja', attrs: 'required maxlength="60" autocomplete="address-level2"' })}${field('State', 'res_state', p.res_state || '', { ph: 'Lagos', attrs: 'required maxlength="40" list="res-opts" autocomplete="address-level1"' })}</div>${dl('res-opts', NG_STATES)}
    ${field('Country', 'country', p.country || 'Nigeria', { attrs: 'maxlength="40" autocomplete="country-name"' })}`;
}
export function readDetails(box) {
  const g = (n) => String(box.querySelector(`[name=${n}]`)?.value || '').trim();
  return { first: g('first'), last: g('last'), other: g('other'), dob: g('dob'), gender: g('gender'), nationality: g('nationality'), origin: g('origin'), occupation: g('occupation'), phone: g('phone'), nin: g('nin').replace(/\D/g, ''), house: g('house'), street: g('street'), city: g('city'), res_state: g('res_state'), country: g('country') };
}
export function checkDetails(d) {
  if (!d.first || !d.last) return 'Add the first name and surname.';
  if (!d.dob) return 'Add the date of birth.';
  if (!d.nationality) return 'Add the nationality.';
  if (!d.phone) return 'Add a phone number.';
  if (!/^\d{11}$/.test(d.nin)) return 'The NIN is 11 digits.';
  if (!d.street || !d.city || !d.res_state) return 'Add the home address: street, city and state.';
  return '';
}

// ---------- Owner: the add / edit panel ----------
// kind: 'director' | 'shareholder' | 'proprietor'
export function personPanel(p, { kind, co, editing }) {
  const dir = kind === 'director', sh = kind === 'shareholder';
  const mode = p.me ? 'fill' : p.invite || p._mode === 'invite' ? 'invite' : 'fill';
  const title = editing ? `Edit ${esc(pname(p))}` : dir ? 'Add a director' : sh ? 'Add a shareholder' : 'Add a proprietor';
  return `<div class="cd2 pp1" data-kind="${kind}"><div class="pp1-t"><b>${title}</b>${p.invite ? `<span class="k-pill ${p.invite.status === 'submitted' ? 'green' : 'orange'}">${p.invite.status === 'submitted' ? 'Filled in by them' : `Invite sent to ${esc(p.email)}`}</span>` : ''}</div>
    ${p.me ? '' : `<div class="sg1" role="radiogroup" aria-label="Who fills in the details"><label><input type="radio" name="mode" value="fill"${mode === 'fill' ? ' checked' : ''}><span>I’ll fill in their details</span></label><label><input type="radio" name="mode" value="invite"${mode === 'invite' ? ' checked' : ''}><span>Invite them by email</span></label></div>`}
    <div data-m="invite"${mode === 'invite' ? '' : ' hidden'}>
      <div class="ob1-row">${field('First name', 'i_first', p.first || '', { attrs: 'required maxlength="60"' })}${field('Surname', 'i_last', p.last || '', { attrs: 'required maxlength="60"' })}</div>
      ${field('Their email', 'i_email', p.email || '', { type: 'email', ph: 'name@example.com', attrs: 'required maxlength="120"', hint: 'They get a link to add their own details, NIN slip and signature. They only see their own information until they submit.' })}
    </div>
    <div data-m="fill"${mode === 'fill' ? '' : ' hidden'}>${detailsFields(p)}${field('Email', 'email', p.email || '', { type: 'email', attrs: 'maxlength="120"' })}</div>
    ${dir && co ? `<label class="ck1 sh1"><input type="checkbox" name="also_sh"${isSh(p) ? ' checked' : ''}><span>This director is also a shareholder</span></label><div data-pct${isSh(p) ? '' : ' hidden'}>${pctField(p.pct)}</div>` : ''}
    ${sh ? pctField(p.pct) : ''}
    <p class="k-err" role="alert" data-perr></p>
    <div class="acts1">${editing && !p.me ? '<button class="k-btn ghost md" type="button" data-pdel>Remove</button>' : ''}<span class="sp"></span><button class="k-btn secondary md" type="button" data-pcancel>Cancel</button><button class="k-btn primary md" type="button" data-psave>${mode === 'invite' && !(p.invite?.status === 'submitted') ? (p.invite ? 'Save and resend invite' : 'Send invite') : editing ? 'Save' : 'Add'}</button></div></div>`;
}
export function bindPanel(box, p, kind) {
  const saveBtn = box.querySelector('[data-psave]');
  box.querySelectorAll('input[name=mode]').forEach((r) => r.addEventListener('change', () => {
    const m = box.querySelector('input[name=mode]:checked').value;
    box.querySelectorAll('[data-m]').forEach((el) => { el.hidden = el.dataset.m !== m; });
    saveBtn.textContent = m === 'invite' ? (p.invite ? 'Save and resend invite' : 'Send invite') : p.id ? 'Save' : 'Add';
    // carry names across so switching doesn't lose them
    const a = box.querySelector(m === 'invite' ? '[name=first]' : '[name=i_first]'), b = box.querySelector(m === 'invite' ? '[name=i_first]' : '[name=first]');
    if (a && b && !b.value) b.value = a.value;
    const c = box.querySelector(m === 'invite' ? '[name=last]' : '[name=i_last]'), d = box.querySelector(m === 'invite' ? '[name=i_last]' : '[name=last]');
    if (c && d && !d.value) d.value = c.value;
  }));
  box.querySelector('[name=also_sh]')?.addEventListener('change', (e) => { const w = box.querySelector('[data-pct]'); w.hidden = !e.target.checked; if (!w.hidden) w.querySelector('input')?.focus(); });
}
// Returns { person, invite: email|null } or { error }
export function readPanel(box, p, kind, co) {
  const mode = p.me ? 'fill' : box.querySelector('input[name=mode]:checked')?.value || 'fill';
  const g = (n) => String(box.querySelector(`[name=${n}]`)?.value || '').trim();
  let np = { ...p }; delete np._mode;
  let invite = null;
  if (mode === 'invite' && p.invite?.status !== 'submitted') {
    np.first = g('i_first'); np.last = g('i_last'); np.email = g('i_email').toLowerCase();
    if (!np.first || !np.last) return { error: 'Add their first name and surname.' };
    if (!/^\S+@\S+\.\S+$/.test(np.email)) return { error: 'Add the email to send the invite to.' };
    if (!p.invite || p.invite.status !== 'invited' || (p.email || '').toLowerCase() !== np.email) invite = np.email;
  } else {
    const d = readDetails(box);
    const e = checkDetails(d); if (e) return { error: e };
    np = { ...np, ...d, email: g('email').toLowerCase() || np.email || '' };
  }
  const shOn = kind === 'shareholder' || (kind === 'director' && box.querySelector('[name=also_sh]')?.checked);
  if (co) {
    np.role = kind === 'director' ? (shOn ? 'Director and shareholder' : 'Director') : 'Shareholder';
    if (shOn) {
      const v = Number(g('pct').replace(/[^\d.]/g, ''));
      if (!v || v <= 0 || v > 100) return { error: 'Pick how much they own, between 1% and 100%.' };
      np.pct = Math.round(v * 100) / 100;
    } else np.pct = 0;
  } else np.role = 'Proprietor';
  return { person: np, invite };
}

// Before leaving the people step.
export function checkPeople(ds, co) {
  if (!ds.length) return co ? 'Add at least one director.' : 'Add at least one proprietor.';
  if (co) {
    if (!ds.some(isDir)) return 'Add at least one director.';
    const shs = ds.filter(isSh);
    if (!shs.length) return 'Add at least one shareholder. A director can also be a shareholder.';
    const tot = Math.round(shs.reduce((s, p) => s + pctOf(p), 0) * 100) / 100;
    if (Math.abs(tot - 100) > 0.05) return `Shares add up to ${fmtPct(tot)}. They need to add up to 100%.`;
  }
  const miss = ds.find((p) => !p.invite && !complete(p));
  if (miss) return `Add ${pname(miss)}’s details, or invite them to fill them in.`;
  return '';
}
export const sharesTotal = (ds) => Math.round(ds.filter(isSh).reduce((s, p) => s + pctOf(p), 0) * 100) / 100;

// ---------- Invited person: /dashboard/director/:id/ ----------
const dt = (k, v) => `<div class="kv1"><span>${esc(k)}</span><b>${v}</b></div>`;
export async function invitePage(C, id) {
  const view = document.querySelector('[data-view]');
  document.body.classList.add('inv1-only');
  const head = document.querySelector('[data-head]');
  if (head) head.innerHTML = `<div class="ah1-bc"><a href="/" aria-label="Encirco"><img src="/assets/icons/logo.svg" alt="encirco" width="96" height="22"></a></div><div class="ah1-r"><button class="k-btn ghost sm" type="button" data-signout>Sign out</button></div>`;
  const { data, error } = await C.sb.rpc('enc_person_invite_view', { p_invite: id });
  if (error) { view.innerHTML = `<div class="ct1 inv1"><div class="ep1"><span class="bg">${ic('Warning circle', 32)}</span><b>We couldn’t open this invite</b><p>${esc(C.friendly(error))}</p><a class="k-btn secondary md" href="/dashboard/">Go to Encirco</a></div></div>`; return; }
  const v = data, me = v.me || {}, co = v.kind === 'company';
  const role = co ? roleLine(me, true) : 'Proprietor';
  document.title = `Your details · ${v.company}`;
  if (v.status === 'submitted' && !location.hash.includes('edit')) return done(C, v);
  // Their own uploads for this invite (stored in their folder under invite-<id>/).
  const mine = ((await C.sb.from('enc_documents').select('id, kind, path, created_at').eq('owner_id', C.D.user.id).order('created_at', { ascending: false })).data || []).filter((d) => String(d.path || '').includes(`/invite-${v.id}/`));
  const have = (k) => v.uploaded?.[k] || mine.find((d) => d.kind === k);
  const up = (k, label) => `<div class="dr1"><span class="ic">${ic('File text', 18)}</span><span class="c"><b>${label}</b><small data-ups="${k}">${have(k) ? 'Uploaded' : 'Photo or PDF, up to 10 MB'}</small></span><label class="k-btn secondary md" style="cursor:pointer">${have(k) ? 'Replace' : 'Upload'}<input type="file" accept="image/*,application/pdf" data-upk="${k}" hidden></label></div>`;
  view.innerHTML = `<div class="ct1 inv1"><form class="fm1" novalidate data-inv>
    <p class="inv1-k">${esc(v.inviter)} invited you</p>
    <h1>Add your details for ${esc(v.company)}</h1>
    <p class="lead">You’re on this registration as <b>${esc(role)}</b>. The Corporate Affairs Commission needs these details for everyone on it. Only you, ${esc(v.inviter)} and the Encirco team can see them.</p>
    <div class="cd2">${detailsFields(me, 'your')}</div>
    <div class="cd2"><p class="q">ID and signature</p>${up('nin', 'NIN slip')}${up('signature', 'Signature')}${note('Info', 'Sign on white paper and take a clear photo. We use it on the incorporation forms.')}</div>
    <label class="ck1"><input type="checkbox" name="agree" required>I confirm these details are correct and I agree to be named on this registration.</label>
    <div class="acts1"><span class="sp"></span><button class="k-btn brand md" type="submit">Submit my details</button></div><p class="k-err" role="alert" data-err></p>
  </form></div>`;
  const fm = view.querySelector('[data-inv]');
  bindCommon(fm);
  const err = (t) => { fm.querySelector('[data-err]').textContent = t || ''; };
  fm.querySelectorAll('[data-upk]').forEach((inp) => inp.addEventListener('change', async () => {
    const file = inp.files?.[0]; if (!file) return;
    if (file.size > 10 * 1024 * 1024) return err('That file is over 10 MB. Try a smaller photo.');
    const k = inp.dataset.upk, s = fm.querySelector(`[data-ups="${k}"]`); s.textContent = 'Uploading…'; err('');
    try {
      const path = `${C.D.user.id}/invite-${v.id}/${k}-${Date.now()}-${file.name.replace(/[^\w.-]+/g, '_')}`;
      const r1 = await C.sb.storage.from('enc-vault').upload(path, file, { contentType: file.type, upsert: false }); if (r1.error) throw r1.error;
      const r2 = await C.sb.rpc('enc_person_invite_doc', { p_invite: v.id, p_kind: k, p_path: path, p_name: file.name, p_size: file.size, p_mime: file.type || 'application/octet-stream' }); if (r2.error) throw r2.error;
      v.uploaded = { ...(v.uploaded || {}), [k]: true }; s.textContent = `Uploaded ${file.name}`; inp.closest('label').firstChild.textContent = 'Replace';
    } catch (e) { s.textContent = 'Not uploaded'; err(C.friendly(e)); }
  }));
  fm.addEventListener('submit', async (e) => {
    e.preventDefault(); err('');
    const d = readDetails(fm); const m = checkDetails(d); if (m) return err(m);
    if (!have('nin')) return err('Upload your NIN slip.');
    if (!have('signature')) return err('Upload your signature.');
    if (!fm.agree.checked) return err('Tick the box to confirm your details.');
    const b = fm.querySelector('[type=submit]'); b.disabled = true; b.textContent = 'Submitting…';
    const { data: nv, error: er } = await C.sb.rpc('enc_person_invite_submit', { p_invite: v.id, p_person: d });
    if (er) { b.disabled = false; b.textContent = 'Submit my details'; return err(C.friendly(er)); }
    history.replaceState(null, '', location.pathname); window.scrollTo(0, 0); done(C, nv);
  });
}
function done(C, v) {
  const view = document.querySelector('[data-view]');
  const me = v.me || {}, s = v.summary || {}, co = v.kind === 'company';
  const addr = (a) => [a?.street, a?.state].filter(Boolean).join(', ');
  view.innerHTML = `<div class="ct1 inv1">
    <div class="inv1-ok">${ic('Check circle', 28)}<div><h1>Thanks, your details are in</h1><p>${esc(v.inviter)} can see them now, and Encirco will file once everyone has added theirs. We’ll email you if we need anything else.</p></div></div>
    <section class="cd2"><p class="q">The registration</p>
      ${dt(co ? 'Company name' : 'Business name', esc((s.names || [v.company])[0] || v.company))}
      ${(s.names || [])[1] ? dt('Second choice', esc(s.names[1])) : ''}
      ${dt('Type', co ? 'Private company limited by shares' : 'Business name')}
      ${s.activity ? dt('What it does', esc(s.activity)) : ''}
      ${s.address ? dt('Registered address', esc(addr(s.address)) || '—') : ''}
      ${co && s.share_capital ? dt('Share capital', `₦${Number(s.share_capital).toLocaleString('en-NG')}`) : ''}
      <p class="q" style="margin-top:8px">${co ? 'Directors and shareholders' : 'Proprietors'}</p>
      ${(s.people || []).map((p) => `<div class="pr1"><span class="av1 s36">${esc(C.initials(p.name || '?'))}</span><span class="c"><b>${esc(p.name || 'Someone')}${p.me ? ' (you)' : ''}</b><small>${esc(co ? roleLine({ role: p.role, pct: p.pct }, true) : 'Proprietor')}</small></span></div>`).join('')}
    </section>
    <section class="cd2"><p class="q">What you submitted</p>
      ${dt('Name', esc(pname(me)))}${dt('Date of birth', esc(me.dob ? new Date(me.dob).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '—'))}${me.gender ? dt('Gender', esc(me.gender)) : ''}${dt('Nationality', esc(me.nationality || '—'))}${me.origin ? dt('State or country of origin', esc(me.origin)) : ''}${me.occupation ? dt('Occupation', esc(me.occupation)) : ''}
      ${dt('Phone', esc(me.phone || '—'))}${dt('NIN', esc(me.nin ? `•••••••${String(me.nin).slice(-4)}` : '—'))}
      ${dt('Home address', esc([[me.house, me.street].filter(Boolean).join(' '), me.city, me.res_state, me.country].filter(Boolean).join(', ') || '—'))}
      ${['approved', 'rejected'].includes(s.filing_status) ? '' : '<a class="k-btn secondary md" href="#edit" data-reedit>Change my details</a>'}
    </section>
    ${/director/i.test(me.role || '') ? `<section class="cd2 inv1-dir"><p class="q">You’re a director</p><p class="lead">Directors help run the company, so you can now see ${esc(v.company)} in Encirco: its filings, progress and documents.</p><a class="k-btn brand md" href="/dashboard/">Open ${esc(v.company)}</a></section>` : ''}
    </div>`;
  view.querySelector('[data-reedit]')?.addEventListener('click', (e) => { e.preventDefault(); location.hash = 'edit'; invitePage(C, v.id); });
}
