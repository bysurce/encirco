// V1 · 08 Settings (Figma 412:297): Profile, Business, Team (+ invite), Notifications, Plan and billing (+ change plan), Security,
// Support (+ new request, request detail), Upgrade, and V1 · 09 Compass (Figma 413:305): Ask and Answer.
// Everything reads and writes the account. Things that are not wired yet (card payments, 2-step codes) say so plainly.
import { NG_STATES } from './v1-people.js';
import { field, area, select, note, dt, dm, dmy, N, ic, esc, bindCommon } from './v1-flows.js';

let C;
export function install(ctx) {
  C = ctx;
  C.ROUTES.settings = settings;
  C.ROUTES.support = support;
  C.ROUTES.upgrade = upgrade;
  C.ROUTES.compass = compassRoute;
  C.ROUTES.partner = partnerApply;
}

const btn = (style, label, href = '', attrs = '') => (href ? `<a class="k-btn ${style} md" href="${href}"${href.startsWith('/dashboard/') ? ' data-link' : ''} ${attrs}>${label}</a>` : `<button class="k-btn ${style} md" type="button" ${attrs}>${label}</button>`);
const tag = (tone, t) => `<span class="k-tag ${tone}">${esc(t)}</span>`;
const sec = (title, sub, body, cls = '') => `<section class="sx ${cls}"><div class="sx-a"><h2>${title}</h2>${sub ? `<p>${sub}</p>` : ''}</div><div class="sx-c">${body}</div></section>`;
const ob = () => C.D.profile?.onboarding || {};
async function saveOb(patch) {
  const onboarding = { ...ob(), ...patch };
  const { error } = await C.sb.from('enc_profiles').update({ onboarding }).eq('id', C.D.user.id);
  if (error) throw error;
  C.D.profile.onboarding = onboarding;
}
const busy = async (b, fn) => { const t = b.textContent; b.disabled = true; try { await fn(); } catch (e) { C.toast(C.friendly(e)); } finally { if (b.isConnected) { b.disabled = false; b.textContent = t; } } };
const LIMITS = { starter: { team: 1, email: 0, off: 0 }, growth: { team: 3, email: 2, off: 10 }, firms: { team: 10, email: 20, off: 20 }, enterprise: { team: 50, email: 20, off: 20 } };
const lim = () => LIMITS[C.plan().slug] || LIMITS.starter;
const signed = {};
async function signedUrl(path) {
  if (!path) return null;
  if (signed[path]) return signed[path];
  const { data } = await C.sb.storage.from('enc-vault').createSignedUrl(path, 3600);
  signed[path] = data?.signedUrl || null; return signed[path];
}
async function upload(file, folder) {
  if (file.size > 5 * 1024 * 1024) throw new Error('Pick a file up to 5 MB.');
  const path = `${C.D.user.id}/${folder}/${Date.now()}-${file.name.replace(/[^\w.-]+/g, '_')}`;
  const { error } = await C.sb.storage.from('enc-vault').upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw error;
  return path;
}

// ====================== Settings ======================
const TABS = [['', 'Profile'], ['business', 'Business'], ['team', 'Team'], ['notifications', 'Notifications'], ['billing', 'Plan and billing'], ['security', 'Security']];
const tabs = (cur) => `<nav class="k-tabs st2-tabs" aria-label="Settings">${TABS.map(([k, t]) => `<a href="${C.BASE}settings/${k ? k + '/' : ''}" data-link${k === cur ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</nav>`;
const wrap = (cur, body) => `<div class="st2">${tabs(cur)}${body}</div>`;

function settings(p) {
  const [a = '', b = ''] = p;
  const crumbs = [['Settings']];
  if (a === 'business') return { crumbs, html: wrap('business', business()), bind: bindBusiness };
  if (a === 'team') return { crumbs, html: wrap('team', (b === 'invite' ? invite() : '') + team(b === 'invite')), bind: bindTeam };
  if (a === 'notifications') return { crumbs, html: wrap('notifications', notifs()), bind: bindNotifs };
  if (a === 'billing') return { crumbs, html: wrap('billing', b === 'plans' ? plans(false) : billing()), bind: bindBilling };
  if (a === 'security') return { crumbs, html: wrap('security', security()), bind: bindSecurity };
  return { crumbs, html: wrap('', profile()), bind: bindProfile };
}

// ---------- Profile ----------
const TZ = [['Africa/Lagos', 'West Africa Time, Lagos'], ['Europe/London', 'United Kingdom, London'], ['America/New_York', 'Eastern Time, New York'], ['Africa/Johannesburg', 'South Africa, Johannesburg'], ['Asia/Dubai', 'Gulf Time, Dubai']];
function profile() {
  const pr = C.D.profile || {}, [fn, ...ln] = String(pr.full_name || '').trim().split(/\s+/);
  const av = ob().avatar_path;
  return `<form class="st2-f" data-pf novalidate>
    ${sec('Photo', 'Shown to your team and your Encirco agent.', `<div class="ph1"><span class="av1 s56" data-av>${av ? '' : esc(C.initials(pr.full_name))}</span><span class="c"><b>${esc(pr.full_name || 'Your name')}</b><small>JPG or PNG, up to 5 MB</small></span><label class="k-btn secondary md" style="cursor:pointer">${ic('Upload', 18)}Upload new<input type="file" accept="image/png,image/jpeg" class="sr" data-avup></label>${av ? btn('ghost', 'Remove', '', 'data-avrm') : ''}</div>`)}
    ${sec('Personal details', 'Used on your filings. Your name must match your NIN.', `<div class="f2">${field('First name', 'first', fn || '', { attrs: 'required maxlength="40" autocomplete="given-name"' })}${field('Last name', 'last', ln.join(' '), { attrs: 'maxlength="60" autocomplete="family-name"' })}</div>
      ${field('Email', 'email', C.D.user?.email || '', { type: 'email', attrs: 'required autocomplete="email"' })}${field('Phone', 'phone', pr.phone || '', { type: 'tel', attrs: 'maxlength="20" autocomplete="tel"', ph: '+234 803 555 0192' })}
      ${note('Check circle', C.D.user?.email_confirmed_at ? 'Your email is verified. Changing it sends a code to the new address.' : 'Changing your email sends a code to the new address.', C.D.user?.email_confirmed_at ? 'ok' : '')}`)}
    ${sec('Language and region', 'Dates, times and reminders use these.', `<div class="f2">${select('Language', 'lang', [['en', 'English']], 'en')}${select('Time zone', 'tz', TZ, ob().tz || 'Africa/Lagos')}</div>`)}
    <div class="acts1 st2-acts"><span class="sp"></span><a class="k-btn secondary md" href="${C.BASE}" data-link>Cancel</a><button class="k-btn brand md" type="submit">Save changes</button></div></form>`;
}
function bindProfile() {
  const f = document.querySelector('[data-pf]'); if (!f) return;
  const av = ob().avatar_path;
  if (av) signedUrl(av).then((u) => { const el = f.querySelector('[data-av]'); if (u && el) el.innerHTML = `<img src="${esc(u)}" alt="">`; });
  f.querySelector('[data-avup]')?.addEventListener('change', (e) => busy(e.target.closest('label'), async () => {
    const file = e.target.files?.[0]; if (!file) return;
    const path = await upload(file, 'profile'); await saveOb({ avatar_path: path }); C.toast('Photo updated.'); C.render();
  }));
  f.querySelector('[data-avrm]')?.addEventListener('click', (e) => busy(e.currentTarget, async () => { await saveOb({ avatar_path: null }); C.render(); }));
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    const first = f.first.value.trim(), last = f.last.value.trim(), email = f.email.value.trim();
    if (!first) return C.toast('Add your first name.');
    busy(f.querySelector('[type=submit]'), async () => {
      const row = { full_name: [first, last].filter(Boolean).join(' '), phone: f.phone.value.trim() || null };
      const { error } = await C.sb.from('enc_profiles').update(row).eq('id', C.D.user.id); if (error) throw error;
      Object.assign(C.D.profile, row);
      await saveOb({ tz: f.tz.value, lang: 'en' });
      if (email && email !== C.D.user.email) { const r = await C.sb.auth.updateUser({ email }); if (r.error) throw r.error; C.toast(`Saved. Check ${email} for a link to confirm the change.`); }
      else C.toast('Saved.');
      C.render();
    });
  });
}

// ---------- Business ----------
function business() {
  const cur = C.curBiz(), pl = C.plan();
  const tone = { starter: 'grey', growth: 'grey', firms: 'blue', enterprise: 'blue' }[pl.slug];
  return `${sec('Your businesses', 'Switch between businesses from the menu at the top left.', `<div class="lr1-list">${C.D.biz.map((b) => `<div class="lr1"><span class="lg1">${esc(C.initials(b.name))}</span><span class="c"><b>${esc(b.name)}</b><small>${b.rc_number ? `${b.kind === 'business-name' ? 'BN' : 'RC'} ${esc(b.rc_number)}` : 'Not registered yet'} · ${b.kind === 'business-name' ? 'Business name' : 'Limited company'}</small></span>${tag(tone, pl.name)}${b.id === cur?.id ? tag('green', 'Current') : btn('secondary', 'Switch', '', `data-pickbiz="${b.id}"`)}</div>`).join('') || '<p class="lead">No businesses yet.</p>'}</div><div>${btn('secondary', 'Add a business', `${C.BASE}new/`)}</div>`)}
    ${cur ? `<form data-bz novalidate class="st2-f">${sec('Business details', 'From your CAC records. Changes to the legal name or address need a new filing with the Corporate Affairs Commission.', `${field('Legal name', 'name', cur.name, { attrs: cur.registered ? 'disabled' : 'required maxlength="120"' })}
      <div class="f2">${field(cur.kind === 'business-name' ? 'BN number' : 'RC number', 'rc', cur.rc_number || '', { attrs: 'disabled', ph: 'After registration' })}${field('TIN', 'tin', cur.tin || '', { attrs: 'maxlength="20" inputmode="numeric"', ph: '24781190-0001' })}</div>
      ${field('Registered address', 'address', cur.address || '', { attrs: cur.registered && cur.address ? 'disabled' : 'maxlength="200"', ph: '14 Adeola Odeku St, Victoria Island, Lagos' })}
      ${select('State', 'state', [['', 'Choose a state'], ...NG_STATES.map((x) => [x, x])], cur.state || '')}
      ${field('Industry', 'industry', cur.industry || '', { attrs: 'maxlength="80"', ph: 'Fashion and retail' })}
      ${note('Info', `Need to change your legal name or address? <a href="${C.BASE}support/new/?topic=filing&amp;s=${encodeURIComponent('Change registered address')}" data-link>Ask us</a> and we will file it with the Corporate Affairs Commission.`)}`)}
      ${sec('Logo and brand', 'Used on invoices, your business profile and documents we prepare.', `<div class="ph1"><span class="lg1 s56" data-logo>${cur.logo_path ? '' : esc(C.initials(cur.name))}</span><span class="c"><b>${cur.logo_path ? esc(cur.logo_path.split('/').pop().replace(/^\d+-/, '')) : 'No logo yet'}</b><small>Square, at least 400 px</small></span><label class="k-btn secondary md" style="cursor:pointer">${ic('Upload', 18)}${cur.logo_path ? 'Replace' : 'Upload'}<input type="file" accept="image/png,image/jpeg,image/svg+xml" class="sr" data-logoup></label></div>`)}
      <div class="acts1 st2-acts"><span class="sp"></span><a class="k-btn secondary md" href="${C.BASE}" data-link>Cancel</a><button class="k-btn brand md" type="submit">Save changes</button></div></form>` : ''}
    ${cur && cur.owner_id === C.D.user.id ? sec('Delete workspace', 'Removes this workspace, its drafts and the files uploaded for them. Completed filings and certificates stay on record.', `<div class="lr1-list"><div class="lr1"><span class="c"><b>Delete ${esc(cur.name)}</b><small>You can’t undo this. A filing in progress has to be closed first.</small></span><button type="button" class="k-btn secondary md" data-delbiz="${cur.id}">Delete workspace</button></div></div>`) : ''}`;
}
// Delete a workspace: type its name to confirm, then the database checks nothing is in progress.
function askDeleteBiz(btn) {
  const b = C.D.biz.find((x) => x.id === btn.dataset.delbiz); if (!b) return;
  document.querySelector('.db1-bd')?.remove();
  const bd = document.createElement('div'); bd.className = 'qn1-bd db1-bd';
  bd.innerHTML = `<div class="qn1" role="dialog" aria-modal="true" aria-labelledby="db1-h"><span class="lt1-ic">${C.ic('Trash', 22)}</span><h2 id="db1-h">Delete ${esc(b.name)}?</h2>
    <p>Its drafts and the files uploaded for them are removed. Completed filings and certificates stay on record. This can’t be undone.</p>
    <label class="k-field"><span>Type <b>${esc(b.name)}</b> to confirm</span><span class="k-box"><input data-dbname autocomplete="off"></span></label><p class="k-err" role="alert" data-dberr></p>
    <div class="lt1-b"><button type="button" class="k-btn secondary md" data-db="keep">Keep it</button><button type="button" class="k-btn brand md" data-db="go" disabled>Delete workspace</button></div></div>`;
  const go = bd.querySelector('[data-db=go]'), inp = bd.querySelector('[data-dbname]');
  const close = () => { bd.remove(); document.removeEventListener('keydown', key); };
  const key = (e) => { if (e.key === 'Escape') close(); };
  inp.addEventListener('input', () => { go.disabled = inp.value.trim().toLowerCase() !== b.name.trim().toLowerCase(); });
  bd.addEventListener('click', async (e) => {
    const a = e.target.closest('[data-db]')?.dataset.db;
    if (e.target === bd || a === 'keep') return close();
    if (a !== 'go') return;
    go.disabled = true; go.textContent = 'Deleting…';
    const { data: paths, error } = await C.sb.rpc('enc_delete_business', { p_business: b.id });
    if (error) { bd.querySelector('[data-dberr]').textContent = C.friendly(error); go.disabled = false; go.textContent = 'Delete workspace'; return; }
    if (paths?.length) await C.sb.storage.from('enc-vault').remove(paths);
    C.D.biz = C.D.biz.filter((x) => x.id !== b.id);
    C.D.filings = C.D.filings.filter((x) => !(x.business_id === b.id && x.status === 'draft'));
    if (C.store.get('enc-biz') === b.id && C.D.biz[0]) C.store.set('enc-biz', C.D.biz[0].id);
    close(); C.toast(`${b.name} deleted.`); C.nav(C.BASE);
  });
  document.addEventListener('keydown', key);
  document.body.append(bd); inp.focus();
}
function bindBusiness() {
  document.querySelector('[data-delbiz]')?.addEventListener('click', (e) => askDeleteBiz(e.currentTarget));
  const cur = C.curBiz(); const f = document.querySelector('[data-bz]'); if (!f || !cur) return;
  if (cur.logo_path) signedUrl(cur.logo_path).then((u) => { const el = f.querySelector('[data-logo]'); if (u && el) el.innerHTML = `<img src="${esc(u)}" alt="">`; });
  const upd = async (row) => { const { error } = await C.sb.from('enc_businesses').update(row).eq('id', cur.id); if (error) throw error; Object.assign(cur, row); };
  f.querySelector('[data-logoup]')?.addEventListener('change', (e) => busy(e.target.closest('label'), async () => { const file = e.target.files?.[0]; if (!file) return; await upd({ logo_path: await upload(file, 'logo') }); C.toast('Logo updated.'); C.render(); }));
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    const row = { tin: f.tin.value.trim() || null, industry: f.industry.value.trim() || null };
    if (!f.address.disabled) row.address = f.address.value.trim() || null;
    row.state = f.state.value || null;
    if (!f.name.disabled) { if (!f.name.value.trim()) return C.toast('Add the business name.'); row.name = f.name.value.trim(); }
    busy(f.querySelector('[type=submit]'), async () => { await upd(row); C.toast('Saved.'); C.render(); });
  });
}

// ---------- Team ----------
const ROLES = [['admin', 'Admin', 'Start filings, open bank accounts and invite people'], ['member', 'Member', 'See filings and upload documents they are asked for'], ['accountant', 'Accountant', 'View filings, certificates and receipts. Cannot pay or file']];
const roleName = (r) => (ROLES.find((x) => x[0] === r) || [r, r ? r[0].toUpperCase() + r.slice(1) : 'Member'])[1];
function team(inviting) {
  const pr = C.D.profile || {}, inv = C.D.invites || [], biz = C.curBiz();
  const n = 1 + inv.length, max = lim().team;
  return `${inviting ? '' : `<div class="st2-bar"><p>Invite people to help run the business. You stay the owner.</p>${n >= max ? btn('brand', 'Upgrade for more seats', `${C.BASE}upgrade/`) : btn('brand', 'Invite teammate', `${C.BASE}settings/team/invite/`)}</div>`}
    ${sec('Team members', `People who can see and manage ${esc(biz?.name || 'your business')}.`, `<p class="lead">${n} ${n === 1 ? 'member' : 'members'} · ${n} of ${max} seats on ${C.plan().name}</p><div class="lr1-list">
      <div class="lr1"><span class="av1 s36">${esc(C.initials(pr.full_name))}</span><span class="c"><b>${esc(pr.full_name || 'You')}</b><small>${esc(C.D.user?.email || '')}</small></span><span class="rl1">Owner</span>${tag('purple', 'Owner')}<span class="k-more" aria-hidden="true" style="visibility:hidden"></span></div>
      ${inv.map((i) => `<div class="lr1"><span class="av1 s36">${esc(i.email.slice(0, 2).toUpperCase())}</span><span class="c"><b>${esc(i.email.split('@')[0])}</b><small>${esc(i.email)}</small></span><label class="rl1 sel"><span class="sr">Role for ${esc(i.email)}</span><select data-role="${i.id}">${ROLES.map(([k, t]) => `<option value="${k}"${k === i.role ? ' selected' : ''}>${t}</option>`).join('')}</select>${ic('Chevron down', 14)}</label>${tag('orange', 'Invite sent')}<span style="position:relative"><button class="k-more" type="button" aria-label="More for ${esc(i.email)}" aria-haspopup="menu" data-mm>${ic('More', 18)}</button><div class="k-menu" role="menu" hidden><button type="button" role="menuitem" data-uninvite="${i.id}">${ic('Trash', 16)}Remove invite</button></div></span></div>`).join('')}</div>`)}
    ${sec('Roles', 'What each role can do.', `<div class="dl1"><div><b>Owner</b><span>Everything, including billing and deleting the business</span></div>${ROLES.map(([, t, d]) => `<div><b>${t}</b><span>${d}</span></div>`).join('')}</div>`)}`;
}
function invite() {
  return `<form data-inv novalidate>${sec('Invite a teammate', 'They join when they sign up or sign in with this email.', `${field('Email address', 'email', '', { type: 'email', attrs: 'required autocomplete="off" maxlength="120"', ph: 'tunde@yourbusiness.ng' })}
    <p class="q">Role</p><div class="k-stack" role="radiogroup">${ROLES.map(([k, t, d]) => `<label class="k-ocard"><input type="radio" name="role" value="${k}"${k === 'member' ? ' checked' : ''}>${ic(k === 'admin' ? 'Shield' : k === 'accountant' ? 'Receipt' : 'User', 22)}<span class="t"><b>${t}</b><small>${d}</small></span></label>`).join('')}</div>
    <p class="q">Which businesses?</p><div class="ck2">${C.D.biz.map((b) => `<label><input type="checkbox" name="biz" value="${b.id}"${b.id === C.curBiz()?.id ? ' checked' : ''}><span>${esc(b.name)}</span></label>`).join('')}</div>
    ${area('Personal note (optional)', 'note', '', 500, 'Hi Tunde, adding you so you can upload the director IDs.')}
    <div class="acts1"><span class="sp"></span><a class="k-btn secondary md" href="${C.BASE}settings/team/" data-link>Cancel</a><button class="k-btn brand md" type="submit">Send invite</button></div><p class="k-err" role="alert" data-err></p>`)}</form>`;
}
function bindTeam() {
  document.querySelectorAll('[data-role]').forEach((s) => s.addEventListener('change', async () => { const { error } = await C.sb.from('enc_invites').update({ role: s.value }).eq('id', s.dataset.role); if (error) return C.toast(C.friendly(error)); const i = C.D.invites.find((x) => x.id === s.dataset.role); if (i) i.role = s.value; C.toast('Role updated.'); }));
  document.querySelectorAll('[data-mm]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); const m = b.nextElementSibling; m.hidden = !m.hidden; }));
  document.querySelectorAll('[data-uninvite]').forEach((b) => b.addEventListener('click', () => busy(b, async () => { const { error } = await C.sb.from('enc_invites').delete().eq('id', b.dataset.uninvite); if (error) throw error; C.D.invites = C.D.invites.filter((x) => x.id !== b.dataset.uninvite); C.toast('Invite removed.'); C.render(); })));
  const f = document.querySelector('[data-inv]'); if (!f) return;
  bindCommon(f);
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    const email = f.email.value.trim().toLowerCase(), err = f.querySelector('[data-err]');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return (err.textContent = 'Enter a valid email address.');
    if (email === C.D.user.email || C.D.invites.some((x) => x.email === email)) return (err.textContent = 'That person is already on the team.');
    if (1 + C.D.invites.length >= lim().team) return (err.textContent = `${C.plan().name} includes ${lim().team} ${lim().team === 1 ? 'seat' : 'seats'}. Upgrade to add more people.`);
    const ids = [...f.querySelectorAll('[name=biz]:checked')].map((x) => x.value);
    if (!ids.length) return (err.textContent = 'Pick at least one business.');
    busy(f.querySelector('[type=submit]'), async () => {
      const { data, error } = await C.sb.from('enc_invites').insert({ owner_id: C.D.user.id, email, role: f.role.value, business_ids: ids, note: f.note.value.trim() || null }).select('*').single();
      if (error) throw error;
      C.D.invites = [...C.D.invites, data]; C.toast(`Invite saved for ${email}. They join when they sign up with that email.`); C.nav(`${C.BASE}settings/team/`);
    });
  });
}

// ---------- Notifications ----------
const NOTIF = [['filings', 'Filing updates', 'Submitted, approved, certificate ready', [1, 1]], ['queries', 'Questions about your filings', 'When we need something from you to keep a filing moving', [1, 1]], ['deadlines', 'Deadlines and reminders', 'Annual returns, SCUML, trademark renewals', [1, 1]], ['payments', 'Payments and receipts', 'Every payment and refund', [1, 1]], ['banks', 'Bank account updates', 'When a partner bank opens or needs you', [1, 1]], ['news', 'Product news', 'New services and tips, about once a month', [0, 1]]];
const LOCKED = ['queries', 'payments'];
function notifs() {
  const p = ob().notif || {};
  const on = (k, ch, def) => (p[k]?.[ch] ?? Boolean(def));
  const tg = (k, ch, def, label) => { const lock = ch === 'email' && LOCKED.includes(k); return `<button type="button" class="k-toggle" role="switch" aria-checked="${lock || on(k, ch, def)}" aria-label="${esc(label)}" data-n="${k}|${ch}"${lock ? ' disabled title="Always on"' : ''}></button>`; };
  return `${sec('What we tell you about', 'Pick where each update reaches you. We always email you about payments and anything a regulator needs from you.', `<div class="ng1" role="table"><div class="r h" role="row"><span>Update</span><span>Email</span><span>In app</span></div>
    ${NOTIF.map(([k, t, s, [e, a]]) => `<div class="r" role="row"><span class="c"><b>${t}</b><small>${s}</small></span><span>${tg(k, 'email', e, `${t} by email`)}</span><span>${tg(k, 'app', a, `${t} in app`)}</span></div>`).join('')}</div>`)}
    ${sec('Summaries', 'A short digest of what moved.', `<div class="lr1-list"><div class="lr1"><span class="c"><b>Weekly summary</b><small>Every Monday at 8:00 am, by email</small></span><button type="button" class="k-toggle" role="switch" aria-checked="${p.weekly ?? true}" aria-label="Weekly summary" data-n="weekly"></button></div></div>`)}`;
}
function bindNotifs() {
  document.querySelectorAll('[data-n]').forEach((b) => b.addEventListener('click', async () => {
    if (b.disabled) return;
    const v = b.getAttribute('aria-checked') !== 'true'; b.setAttribute('aria-checked', String(v));
    const cur = structuredClone(ob().notif || {});
    const [k, ch] = b.dataset.n.split('|');
    if (ch) cur[k] = { ...(cur[k] || {}), [ch]: v }; else cur[k] = v;
    try { await saveOb({ notif: cur }); C.toast('Saved.'); } catch (e) { b.setAttribute('aria-checked', String(!v)); C.toast(C.friendly(e)); }
  }));
}

// ---------- Plan and billing ----------
const PLANS = [
  ['starter', 'Free', null, null, 'For a new business getting started', ['Pay per filing', 'Compass, 20 questions a month', 'Business email, ₦4,500 a mailbox', '1 team member']],
  ['growth', 'Growth', 10000, 96000, 'For businesses that want compliance handled', ['Unlimited Compass, your AI advisor', '10% off every filing', 'We file your annual returns', '2 business emails included', '3 team members']],
  ['firms', 'Scale', 30000, 200000, 'For larger organisations with a team', ['20 business emails included', '10 team members, add more any time', '20% off every filing', 'Annual returns filed automatically', 'Reminders for every deadline']],
];
function billing() {
  const pl = C.plan(), L = lim();
  const P = PLANS.find((x) => x[0] === pl.slug) || PLANS[0];
  const yr = new Date().getFullYear();
  const paid = C.D.filings.filter((f) => f.payment_status && f.payment_status !== 'unpaid').sort((a, b) => new Date(b.paid_at || b.updated_at) - new Date(a.paid_at || a.updated_at));
  const mail = C.D.filings.find((f) => f.filing_slug === 'business-email' && f.status !== 'draft');
  return `${sec('Your plan', pl.trial && pl.ends ? `Free trial until ${dmy(pl.ends)}.` : pl.slug === 'starter' ? 'You pay for each filing as you go.' : `For ${esc(C.curBiz()?.name || 'your business')}.`, `<div class="pl3"><span class="c"><b>${P[1]}</b>${pl.trial ? tag('blue', 'Trial') : ''}<small>${P[2] ? `${N(P[2])} a month, or ${N(Math.round(P[3] / 12))} a month billed yearly` : 'Free, pay per filing'}</small></span>${btn('brand', 'Change plan', `${C.BASE}settings/billing/plans/`)}</div><hr>
    <div>${dt('Filings this year', `${C.D.filings.filter((f) => f.status !== 'draft' && new Date(f.created_at).getFullYear() === yr).length}${L.off ? ` · ${L.off}% off each` : ''}`)}${dt('Team members', `${1 + (C.D.invites || []).length} of ${L.team}`)}${dt('Compass', pl.slug === 'starter' ? '20 questions a month' : 'Unlimited')}${dt('Business email', `${mail ? (mail.data?.mailboxes || []).length : 0} of ${L.email || 'pay per'} mailboxes`)}${dt('Annual returns', pl.slug === 'firms' ? 'Filed automatically' : pl.slug === 'growth' ? 'We file them for you' : 'You file, or pay per filing')}</div>`)}
    ${sec('Payment method', 'Charged for your plan and any filing fees you approve.', `<div class="lr1-list"><div class="lr1"><span class="k-ibox">${ic('Credit card', 20)}</span><span class="c"><b>Pay each filing through Paystack</b><small>Card, bank transfer or USSD when you submit a filing. For plans, Queen sends bank transfer details when your trial ends.</small></span>${tag('green', 'Paystack')}</div>
      <div class="lr1"><span class="c"><b>Billing email</b><small data-be>${esc(ob().billing_email || C.D.user?.email || '')}</small></span>${btn('ghost', 'Edit', '', 'data-beedit')}</div></div>`)}
    ${sec('Payments', 'Every filing payment, for your records or your accountant.', `<div class="lr1-list">${paid.map((f) => `<a class="lr1" href="${C.BASE}${f.filing_slug === 'scuml' ? 'scuml' : f.filing_slug === 'trademark' ? 'trademarks' : f.filing_slug === 'bank-account' ? 'bank-accounts' : f.filing_slug === 'business-email' ? 'business-email' : 'registrations'}/${f.filing_slug === 'business-email' ? '' : f.id + '/payments/'}" data-link><span class="c"><b>${esc(f.title || C.SERVICE[f.filing_slug] || 'Filing')}</b><small>${dmy(f.paid_at || f.updated_at)}</small></span><span class="amt">${N(f.amount_ngn)}</span>${f.payment_status === 'paid' ? tag('green', 'Paid') : tag('orange', 'Awaiting payment')}${ic('Chevron right', 16)}</a>`).join('') || '<p class="lead">No payments yet.</p>'}</div>`)}`;
}
function plans(standalone) {
  const pl = C.plan();
  const yearly = new URLSearchParams(location.search).get('b') !== 'm';
  const card = ([k, name, m, y, d, feats]) => {
    const cur = k === pl.slug;
    let cta;
    if (cur) cta = btn('secondary', 'Current plan', '', 'disabled');
    else if (k === 'starter') cta = btn('secondary', 'Switch to Free', `${C.BASE}support/new/?topic=account&s=${encodeURIComponent('Switch to the Free plan')}`);
    else if (!C.D.profile?.trial_used) cta = btn(k === 'growth' && standalone ? 'brand' : 'secondary', `Try ${name} free for 14 days`, '', `data-trial="${k}"`);
    else cta = btn(standalone && k === 'firms' ? 'brand' : 'secondary', `${standalone ? 'Upgrade to' : 'Switch to'} ${name}`, `${C.BASE}support/new/?topic=payment&s=${encodeURIComponent(`Switch to ${name}, ${yearly ? 'yearly' : 'monthly'}`)}`);
    return `<div class="pl2${cur ? ' cur' : ''}"><div class="h"><b>${name}</b>${cur ? tag('blue', 'Current') : standalone && k === 'growth' ? tag('purple', 'Recommended') : ''}</div><p class="pr">${m ? `<b>${N(yearly ? Math.round(y / 12) : m)}</b><span>a month</span>` : '<b>Free</b>'}</p>${m ? `<small class="alt">${yearly ? `${N(y)} billed yearly` : `or ${N(Math.round(y / 12))} a month, billed yearly`}</small>` : '<small class="alt">&nbsp;</small>'}<p class="d">${d}</p><ul>${feats.map((t) => `<li>${ic('Check', 16)}${t}</li>`).join('')}</ul>${cta}</div>`;
  };
  return `<div class="st2-bar"><h2 class="h20">Choose a plan</h2><div class="k-seg" role="group" aria-label="Billing"><button type="button" aria-pressed="${!yearly}" data-bill="m">Monthly</button><button type="button" aria-pressed="${yearly}" data-bill="y">Yearly, save up to 44%</button></div></div>
    <div class="pl2-grid">${PLANS.map(card).join('')}</div>
    ${note('Info', pl.slug === 'starter' ? 'Start with a 14-day free trial, no card needed. When it ends, Queen sends bank transfer details for your plan.' : 'Moving down takes effect when your billing period ends. Moving up starts today and we credit what is left.')}
    ${(() => { const pr = C.D.profile?.onboarding?.promo; return `<div class="dc1" data-plpromo>${pr ? `<p class="lead" style="margin:0">Code <b>${esc(pr.code)}</b> saved: ${pr.kind === 'percent' ? `${esc(pr.value)}% off` : `${N(pr.value)} off`} your plan when billing starts. <button type="button" class="k-btn ghost sm" data-plpromox>Remove</button></p>` : `<label class="dc1-l" for="pl-code">Discount code for a plan</label><div class="dc1-r" style="max-width:420px"><input class="k-in" id="pl-code" data-plcode placeholder="Enter a code" maxlength="24" autocomplete="off"><button type="button" class="k-btn secondary md" data-plapply>Apply</button></div><p class="k-err" role="alert" data-plerr></p>`}</div>`; })()}`;
}
function bindBilling() {
  document.querySelector('[data-plapply]')?.addEventListener('click', (e) => busy(e.currentTarget, async () => {
    const code = (document.querySelector('[data-plcode]')?.value || '').trim(), er = document.querySelector('[data-plerr]');
    if (!code) { er.textContent = 'Enter a code.'; return; }
    const { data, error } = await C.sb.rpc('enc_check_promo', { p_code: code, p_plan: null });
    if (error) { er.textContent = C.friendly(error); return; }
    C.D.profile.onboarding = { ...(C.D.profile.onboarding || {}), promo: data }; C.toast(`Code ${data.code} saved.`); C.render();
  }));
  document.querySelector('[data-plcode]')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); document.querySelector('[data-plapply]').click(); } });
  document.querySelector('[data-plpromox]')?.addEventListener('click', (e) => busy(e.currentTarget, async () => {
    const ob = { ...(C.D.profile.onboarding || {}) }; delete ob.promo;
    const { error } = await C.sb.from('enc_profiles').update({ onboarding: ob }).eq('id', C.D.user.id); if (error) throw error;
    C.D.profile.onboarding = ob; C.render();
  }));
  document.querySelectorAll('[data-bill]').forEach((b) => b.addEventListener('click', () => C.nav(`${location.pathname}${b.dataset.bill === 'm' ? '?b=m' : ''}`)));
  document.querySelectorAll('[data-trial]').forEach((b) => b.addEventListener('click', () => busy(b, async () => {
    const { data, error } = await C.sb.rpc('enc_start_trial', { p_plan: b.dataset.trial }); if (error) throw error;
    Object.assign(C.D.profile, { plan: b.dataset.trial, trial_ends_at: data, trial_used: true });
    C.toast(`Your 14-day trial has started. It ends on ${dmy(data)}.`); C.nav(C.BASE);
  })));
  const be = document.querySelector('[data-beedit]');
  be?.addEventListener('click', () => {
    const small = document.querySelector('[data-be]');
    small.outerHTML = `<form data-bef class="bef"><label class="sr" for="bem">Billing email</label><input id="bem" type="email" class="k-in" value="${esc(ob().billing_email || C.D.user.email)}" required maxlength="120"><button class="k-btn brand md" type="submit">Save</button></form>`;
    be.remove();
    const f = document.querySelector('[data-bef]'); f.querySelector('input').focus();
    f.addEventListener('submit', (e) => { e.preventDefault(); const v = f.querySelector('input').value.trim(); if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return C.toast('Enter a valid email address.'); busy(f.querySelector('button'), async () => { await saveOb({ billing_email: v }); C.toast('Billing email saved.'); C.render(); }); });
  });
}

// ---------- Upgrade ----------
function upgrade() {
  const pl = C.plan();
  const due = C.D.biz.find((b) => b.registered);
  const save = C.D.prices.scuml ? Math.round((C.D.prices.scuml.encirco_fee_ngn || 0) * 0.1) : 0;
  const rows = [['Compass', '20 a month', 'Unlimited', 'Unlimited'], ['Filing discount', 'None', '10%', '20%'], ['Annual returns', 'You file', 'We file', 'Filed automatically'], ['Business emails', '₦4,500 each', '2 included', '20 included'], ['Team members', '1', '3', '10, add more'], ['Reminders', 'Email', 'Email', 'Every deadline']];
  return { crumbs: [['Upgrade']], html: `<div class="ct1 up1"><div><h1 class="h20">Get more done for less</h1><p class="sub15">${pl.slug === 'starter' ? 'You are on Free and paying for each filing. Growth saves you money from your second filing.' : `You are on ${pl.name}${pl.trial && pl.ends ? `, free trial until ${dmy(pl.ends)}` : ''}.`}</p></div>
    ${pl.slug === 'starter' ? `<div class="bnr info">${ic('Sparkle', 20)}<span class="c"><b>${due ? `Annual returns for ${esc(due.name)} are due every year by 30 June.` : 'Growth files your annual returns once you are registered.'} On Growth we file them for you${save ? `, and your SCUML filing costs ${N(save)} less` : ''}.</b></span></div>` : ''}
    ${plans(true)}
    <div class="tb2 cmp1" role="table"><div class="tr th" role="row"><span></span><span>Free</span><span>Growth</span><span>Scale</span></div>${rows.map((r) => `<div class="tr" role="row">${r.map((c, i) => `<span${i ? '' : ' class="k"'}>${c}</span>`).join('')}</div>`).join('')}</div></div>`, bind: bindBilling };
}

// ---------- Security ----------
function device() {
  const ua = navigator.userAgent;
  const br = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Browser';
  const os = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' : /Mac/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : 'Linux';
  return [`${br} on ${os}`, /iPhone|Android/.test(ua) ? 'Phone' : 'Monitor'];
}
function security() {
  const [d, i] = device();
  const last = C.D.user?.last_sign_in_at;
  return `${sec('Password', 'Use at least 8 characters with a number.', `<div class="lr1-list"><div class="lr1"><span class="c"><b>Password</b><small>${C.D.user?.updated_at ? `Last account change ${dmy(C.D.user.updated_at)}` : 'Set when you signed up'}</small></span>${btn('secondary', 'Change password', '', 'data-pw')}</div></div><div data-pwf></div>`)}
    ${sec('Two-step verification', 'Ask for a code when you sign in on a new device.', `<div class="lr1-list"><div class="lr1"><span class="c"><b>Authenticator app</b><small>Arriving soon. Until then every sign in confirms your email with a code.</small></span>${tag('grey', 'Arriving soon')}</div></div>`)}
    ${sec('Where you are signed in', 'Sign out anywhere you do not recognise.', `<div class="lr1-list"><div class="lr1"><span class="k-ibox">${ic(i, 20)}</span><span class="c"><b>${esc(d)}</b><small>${last ? `Signed in ${dmy(last)}` : 'Now'}</small></span>${tag('blue', 'This device')}</div></div><div>${btn('ghost', 'Sign out everywhere else', '', 'data-others')}</div>`)}
    ${sec('Delete account', 'Removes your login. Your businesses, filings and certificates stay on record as the law requires.', `<div class="lr1-list"><div class="lr1"><span class="c"><b>Delete my account</b><small>We confirm with you before anything is removed</small></span>${btn('secondary', 'Delete account', `${C.BASE}support/new/?topic=account&s=${encodeURIComponent('Delete my account')}`)}</div></div>`)}`;
}
function bindSecurity() {
  document.querySelector('[data-others]')?.addEventListener('click', (e) => busy(e.currentTarget, async () => { const { error } = await C.sb.auth.signOut({ scope: 'others' }); if (error) throw error; C.toast('Signed out of every other device.'); }));
  document.querySelector('[data-pw]')?.addEventListener('click', () => {
    const h = document.querySelector('[data-pwf]');
    h.innerHTML = `<form class="pwf" data-pwform novalidate>${field('New password', 'pw', '', { type: 'password', attrs: 'required minlength="8" autocomplete="new-password"' })}${field('Type it again', 'pw2', '', { type: 'password', attrs: 'required autocomplete="new-password"' })}<div class="acts1"><span class="sp"></span><button class="k-btn brand md" type="submit">Save password</button></div><p class="k-err" role="alert" data-err></p></form>`;
    const f = h.querySelector('form'); f.pw.focus();
    f.addEventListener('submit', (e) => {
      e.preventDefault(); const er = f.querySelector('[data-err]');
      if (f.pw.value.length < 8 || !/\d/.test(f.pw.value)) return (er.textContent = 'Use at least 8 characters with a number.');
      if (f.pw.value !== f.pw2.value) return (er.textContent = 'The two passwords do not match.');
      busy(f.querySelector('[type=submit]'), async () => { const { error } = await C.sb.auth.updateUser({ password: f.pw.value }); if (error) throw error; C.toast('Password changed.'); h.innerHTML = ''; });
    });
  });
}

// ====================== Support ======================
const RQ = { open: ['blue', 'Received'], in_progress: ['blue', 'In progress'], waiting: ['orange', 'Waiting on you'], solved: ['green', 'Solved'] };
const POPULAR = ['How long does CAC registration take?', 'Do I need a SCUML certificate?', 'Which bank should I open my business account with?', 'When are my annual returns due?'];
let REQS = null;
async function loadReqs() { const { data } = await C.sb.from('enc_support_requests').select('*').eq('owner_id', C.D.user.id).order('updated_at', { ascending: false }).limit(50); REQS = data || []; C.render(); }
function support(p) {
  const [a = ''] = p;
  if (a === 'new') return newRequest();
  if (REQS === null) loadReqs();
  if (a) { const r = (REQS || []).find((x) => x.id === a); return requestView(r); }
  const fn = C.first(C.D.profile?.full_name);
  return { crumbs: [['Support']], html: `<div class="ct1 su1">
    <div class="su1-hero"><h1>How can we help${fn ? `, ${esc(fn)}` : ''}?</h1><form class="k-search wide" role="search" data-hs>${ic('Search', 16)}<input name="q" placeholder="Search help, like “change company address”" aria-label="Search help"><kbd>⌘K</kbd></form></div>
    <div class="su1-ways">
      <a class="wy" href="#" data-open-chat><span class="i blue">${ic('Chat', 20)}</span><b>Live chat</b><small>Compass answers first, Queen joins if you need a person</small></a>
      <a class="wy" href="mailto:help@encir.co"><span class="i grey">${ic('Mail', 20)}</span><b>Email support</b><small>help@encir.co, reply within 4 hours</small></a>
      <a class="wy" href="/call" target="_blank" rel="noopener"><span class="i orange">${ic('Calendar', 20)}</span><b>Book a call</b><small>15 minutes with a filing expert</small></a>
      <a class="wy" href="/docs/"><span class="i green">${ic('Book', 20)}</span><b>Help centre</b><small>Guides for every filing</small></a>
    </div>
    <div class="su1-2"><div class="cd2"><div class="st2-bar"><b>Your requests</b>${btn('brand', `${ic('Plus', 18)}New request`, `${C.BASE}support/new/`)}</div>
      ${REQS === null ? '<p class="lead">Loading…</p>' : REQS.length ? `<div class="rq-list">${REQS.map((r) => `<a class="rq" href="${C.BASE}support/${r.id}/" data-link><span class="c"><b>${esc(r.subject)}</b><small>${esc(r.ref)} · ${r.status === 'solved' ? 'closed' : 'updated'} ${esc(ago(r.updated_at))}</small></span>${tag(...RQ[r.status])}${ic('Chevron right', 16)}</a>`).join('')}</div>` : '<p class="lead">No requests yet. Anything you send shows here with its status.</p>'}</div>
      <div class="cd2 ag2"><b>Your agent</b><div class="ag2-r"><span class="av1 s40"><img src="/assets/img/queen.png" alt="" width="40" height="40"></span><span class="c"><b>Queen from Encirco</b><small>${esc(C.agentLine())}</small></span></div><button class="k-btn secondary md" type="button" data-queen="" style="width:100%">${ic('Chat', 18)}Message Queen</button></div></div>
    <div class="cd2"><b>Popular questions</b><div class="pq">${POPULAR.map((q) => `<a href="${C.BASE}compass/?q=${encodeURIComponent(q)}" data-link>${esc(q)}${ic('Chevron right', 16)}</a>`).join('')}</div></div></div>`,
  bind: () => { const f = document.querySelector('[data-hs]'); f?.addEventListener('submit', (e) => { e.preventDefault(); const q = f.q.value.trim(); if (q) C.nav(`${C.BASE}compass/?q=${encodeURIComponent(q)}`); }); } };
}
function ago(iso) { const m = Math.round((Date.now() - new Date(iso)) / 6e4); if (m < 60) return m <= 1 ? 'just now' : `${m} minutes ago`; const h = Math.round(m / 60); if (h < 24) return h === 1 ? 'an hour ago' : `${h} hours ago`; const d = Math.round(h / 24); return d === 1 ? 'yesterday' : d < 7 ? `${d} days ago` : dm(iso); }
const TOPICS = [['filing', 'A filing', 'File text'], ['payment', 'A payment', 'Credit card'], ['account', 'My account', 'User'], ['other', 'Other', 'Chat']];
function newRequest() {
  const sp = new URLSearchParams(location.search), topic = sp.get('topic') || 'filing', subj = sp.get('s') || '';
  const fs = C.D.filings.filter((f) => f.status !== 'draft');
  return { crumbs: [['Support', `${C.BASE}support/`], ['New request']], html: `<div class="ct1" style="max-width:820px"><div class="st2-bar"><h1 class="h20">New request</h1>${btn('ghost', 'Back to support', `${C.BASE}support/`)}</div>
    <form data-rq novalidate>${sec('What do you need help with?', 'Pick the closest match. Your filing agent picks it up.', `<div class="k-tiles t4" role="radiogroup" aria-label="Topic">${TOPICS.map(([k, t, i]) => `<label class="k-tile"><input type="radio" name="topic" value="${k}"${k === topic ? ' checked' : ''}>${ic(i, 18)}${t}</label>`).join('')}</div>
      ${field('Subject', 'subject', subj, { attrs: 'required maxlength="140"', ph: 'Change of registered address' })}
      ${C.D.biz.length ? select('Which business?', 'biz', [['', 'Not about a business'], ...C.D.biz.map((b) => [b.id, b.name])], C.curBiz()?.id || '') : ''}
      ${fs.length ? select('Which filing?', 'filing', [['', 'Not about a filing'], ...fs.map((f) => [f.id, f.title || C.SERVICE[f.filing_slug] || 'Filing'])], '') : ''}
      ${area('Tell us more', 'body', '', 2000, 'We moved to 22 Admiralty Way, Lekki. Can you update the Corporate Affairs Commission and send the new certificate?')}
      <div data-att><label class="dr1" style="cursor:pointer;position:relative"><span class="ic">${ic('Paperclip', 18)}</span><span class="c"><b>Attach a file</b><small>PDF or image, up to 5 MB</small></span><input type="file" accept="application/pdf,image/*" data-file></label></div>
      <div class="acts1"><span class="sp"></span><a class="k-btn secondary md" href="${C.BASE}support/" data-link>Cancel</a><button class="k-btn brand md" type="submit">Send request</button></div><p class="k-err" role="alert" data-err></p>`)}</form></div>`,
  bind: () => {
    const f = document.querySelector('[data-rq]'); bindCommon(f); let file = null;
    f.querySelector('[data-file]').addEventListener('change', (e) => { file = e.target.files?.[0] || null; if (file) { const lab = e.target.closest('label'); lab.querySelector('b').textContent = file.name; lab.querySelector('small').textContent = `${(file.size / 1048576).toFixed(1)} MB · attached`; } });
    f.addEventListener('submit', (e) => {
      e.preventDefault(); const er = f.querySelector('[data-err]');
      const subject = f.subject.value.trim(), body = f.body.value.trim();
      if (subject.length < 2) return (er.textContent = 'Add a short subject.');
      if (body.length < 2) return (er.textContent = 'Tell us a little more.');
      busy(f.querySelector('[type=submit]'), async () => {
        const attachment_path = file ? await upload(file, 'support') : null;
        const { data, error } = await C.sb.from('enc_support_requests').insert({ owner_id: C.D.user.id, topic: f.topic.value, subject, body, business_id: f.biz?.value || null, filing_id: f.filing?.value || null, attachment_path }).select('*').single();
        if (error) throw error;
        REQS = [data, ...(REQS || [])]; C.toast(`Request ${data.ref} sent. ${C.agentLine()}.`); C.nav(`${C.BASE}support/${data.id}/`);
      });
    });
  } };
}
function requestView(r) {
  if (!r) return { crumbs: [['Support', `${C.BASE}support/`], ['Request']], html: `<div class="ct1"><p class="lead">${REQS === null ? 'Loading…' : 'We could not find that request.'}</p></div>` };
  const b = C.D.biz.find((x) => x.id === r.business_id), f = C.D.filings.find((x) => x.id === r.filing_id);
  return { crumbs: [['Support', `${C.BASE}support/`], [r.ref]], html: `<div class="ct1" style="max-width:820px"><div class="st2-bar"><div><h1 class="h20">${esc(r.subject)}</h1><p class="sub15">${esc(r.ref)} · sent ${dm(r.created_at, true)}</p></div>${tag(...RQ[r.status])}</div>
    <div class="cd2"><p style="white-space:pre-wrap;font-size:15px;line-height:1.5">${esc(r.body)}</p><hr><div>${dt('Topic', esc(TOPICS.find((t) => t[0] === r.topic)?.[1] || r.topic))}${b ? dt('Business', esc(b.name)) : ''}${f ? dt('Filing', esc(f.title || C.SERVICE[f.filing_slug])) : ''}${dt('Status', esc(RQ[r.status][1]))}</div>${r.attachment_path ? `<div class="dr1"><span class="ic">${ic('File text', 18)}</span><span class="c"><b>${esc(r.attachment_path.split('/').pop().replace(/^\d+-/, ''))}</b><small>Attached</small></span>${btn('secondary', 'Open', '', `data-open="${esc(r.attachment_path)}"`)}</div>` : ''}
    ${note('Clock', `${C.agentLine()}. We reply by email to ${esc(C.D.user?.email || 'you')} and update this page.`)}</div></div>`,
  bind: () => document.querySelectorAll('[data-open]').forEach((x) => x.addEventListener('click', async () => { const u = await signedUrl(x.dataset.open); if (u) window.open(u, '_blank', 'noopener'); })) };
}

// ====================== Compass ======================
const SUGG = [['Building', 'Register a business name'], ['Shield', 'Do I need SCUML?'], ['Bank', 'Open a bank account'], ['Trademark', 'Protect my brand name'], ['Mail', 'Set up business email']];
// Starter questions that fit where this customer is: what's open, what's registered, what's next.
function sugg() {
  const fs = C.D.filings || [], has = (s) => fs.some((f) => f.filing_slug === s && f.status !== 'draft');
  const reg = fs.some((f) => ['company', 'business-name'].includes(f.filing_slug) && f.status === 'approved');
  const open = fs.some((f) => !['approved', 'rejected', 'draft'].includes(f.status));
  const out = [];
  if (open) out.push(['Clock', 'Where are my filings up to?']);
  if (reg) out.push(['Calendar', 'When are my annual returns due?'], ['Percent', 'Does my company pay tax under the 2026 rules?']);
  if (!reg && !open) out.push(['Building', 'Business name or limited company?']);
  if (!has('scuml')) out.push(['Shield', 'Do I need SCUML?']);
  if (!has('bank-account')) out.push(['Bank', 'How do I open a business bank account?']);
  if (!has('trademark')) out.push(['Trademark', 'How do I protect my brand name?']);
  return out.slice(0, 5);
}
const RKEY = 'enc-compass-recent';
const recent = () => { try { return JSON.parse(C.store.get(RKEY) || '[]'); } catch { return []; } };
const remember = (q) => C.store.set(RKEY, JSON.stringify([{ q, at: Date.now() }, ...recent().filter((x) => x.q !== q)].slice(0, 8)));
const composer = (ph, big) => `<form class="cmp2${big ? ' big' : ''}" data-ask><label class="sr" for="cq">Your question</label><textarea id="cq" name="q" rows="${big ? 2 : 1}" maxlength="2000" placeholder="${ph}"></textarea><div class="r"><span class="sp"></span><button class="snd" type="submit" aria-label="Ask">${ic('Arrow up', 18)}</button></div></form>`;
const ACTIONS = [
  [/scuml|efcc/i, 'scuml', 'Shield', 'SCUML filing', 'scuml/new/', 'Start SCUML filing'],
  [/trademark|brand name|protect my brand|logo/i, 'trademark', 'Trademark', 'Trademark registration', 'trademarks/new/', 'Start trademark'],
  [/bank account|open a bank|bank/i, 'bank-account', 'Bank', 'Business bank account', 'bank-accounts/new/', 'Open an account'],
  [/business email|email|mailbox|domain/i, 'business-email', 'Mail', 'Business email', 'business-email/new/', 'Set up business email'],
  [/business name|enterprise|sole/i, 'business-name', 'Building', 'Business name registration', 'registrations/new/?type=business-name', 'Start registration'],
  [/compan|limited|ltd|incorporat|register/i, 'company', 'Building', 'Company registration', 'registrations/new/?type=company', 'Start registration'],
];
function compassRoute() {
  const q = new URLSearchParams(location.search).get('q');
  C.compassThread = null;
  if (q) return thread(q);
  const fn = C.first(C.D.profile?.full_name), R = recent();
  return { crumbs: [['Compass']], html: `<div class="cp1"><span class="okb" style="background:var(--bg-accent-subtle)">${ic('Sparkle', 24).replace('k-i', 'k-i" style="color:var(--icon-accent)')}</span><h1>What do you need help with${fn ? `, ${esc(fn)}` : ''}?</h1>
    ${composer('Ask about your business, a filing or a fee…', true)}
    <div class="chips2">${sugg().map(([i, t]) => `<a href="${C.BASE}compass/?q=${encodeURIComponent(t)}" data-link>${ic(i, 16)}${t}</a>`).join('')}</div>
    ${R.length ? `<div class="rc2"><p>Recent</p>${R.map((r) => `<a href="${C.BASE}compass/?q=${encodeURIComponent(r.q)}" data-link>${ic('Chat', 16)}<span>${esc(r.q)}</span><small>${esc(ago(new Date(r.at).toISOString()))}</small></a>`).join('')}</div>` : ''}</div>`, bind: bindAsk };
}
function bindAsk() {
  const f = document.querySelector('[data-ask]'); if (!f) return;
  const ta = f.q;
  ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); f.requestSubmit(); } });
  f.addEventListener('submit', (e) => { e.preventDefault(); const q = ta.value.trim(); if (!q) return; if (C.compassThread) return C.compassThread(q); C.nav(`${C.BASE}compass/?q=${encodeURIComponent(q)}`); });
}
function action(text) {
  const a = ACTIONS.find(([re]) => re.test(text)); if (!a) return '';
  const [, slug, icon, label, path, cta] = a;
  const p = C.D.prices[slug], biz = C.curBiz();
  const open = C.D.filings.find((f) => f.filing_slug === slug && f.status !== 'draft' && f.business_id === biz?.id);
  if (open) return '';
  return `<div class="ac1"><span class="k-ibox">${ic(icon, 20)}</span><span class="c"><b>${esc(label)}${biz ? ` for ${esc(biz.name)}` : ''}</b><small>${slug === 'business-email' ? `Domain from ₦9,500 a year, ${lim().email ? `${lim().email} mailboxes in your plan` : '₦4,500 a mailbox a month'}` : p ? `${N(p.total_ngn)} total${p.typical_time ? `, ${esc(p.typical_time)}` : ''}` : 'Queen confirms the price first'}</small></span><div class="acts1">${btn('brand', cta, `${C.BASE}${path}`)}${btn('secondary', 'Not now', '', 'data-notnow-ac')}</div></div>`;
}
function thread(q0) {
  return { crumbs: [['Compass', `${C.BASE}compass/`], [q0.length > 48 ? q0.slice(0, 46) + '…' : q0]], html: `<div class="cp2"><div class="th2" data-thread aria-live="polite"></div>${composer('Ask a follow-up…', false)}</div>`,
    bind: () => {
      bindAsk();
      const th = document.querySelector('[data-thread]'), hist = [];
      const ask = async (q) => {
        remember(q);
        th.insertAdjacentHTML('beforeend', `<div class="you">${esc(q)}</div><div class="bot" data-a><p class="who">${ic('Sparkle', 16)}Encirco</p><div class="ans"><span class="think">Compass is thinking…</span></div></div>`);
        const box = [...th.querySelectorAll('[data-a]')].pop(), ans = box.querySelector('.ans');
        box.scrollIntoView({ block: 'nearest' });
        try {
          const r = await C.compass({ q, history: hist, business_id: C.curBiz()?.id });
          ans.innerHTML = C.aiHtml(r);
          hist.push({ role: 'user', content: q }, { role: 'assistant', content: r });
          ans.insertAdjacentHTML('afterend', hist.length === 2 ? action(q) : '');
          box.querySelector('[data-notnow-ac]')?.addEventListener('click', (e) => e.target.closest('.ac1').remove());
        } catch (e) { ans.innerHTML = `<div class="k-err">${C.aiHtml(e.message || 'Compass could not answer just now. Try again in a minute.')}</div>`; }
      };
      C.compassThread = (q) => { document.querySelector('[data-ask]').q.value = ''; ask(q); };
      ask(q0);
    } };
}

// ====================== Become a partner (Figma "Access & roles" 4 and 5) ======================
const PKINDS = [['bank', 'Bank', 'Bank', 'Receive business account requests from Encirco customers'], ['reseller', 'Accountant or reseller', 'Briefcase', 'File for your clients and earn 15% of every Encirco fee'], ['developer', 'Developer', 'Code', 'Use the Encirco API and MCP server in your product']];
const CLIENTS = ['1 to 10', '10 to 50', '50 to 200', 'More than 200'];
function partnerApply() {
  const A = C.D.access || {}, ap = A.application;
  const crumbs = [['Become a partner']];
  if ((A.partners || []).length) return { crumbs, html: `<div class="ct1" style="max-width:640px"><div class="ep2" style="padding-top:64px"><span class="bg">${ic('Link', 32)}</span><h1>You are an Encirco partner</h1><p>Open the Partner portal from the menu at the top left. Your own businesses stay in the app.</p><div class="row"><a class="k-btn brand md" href="/partners/">Open Partner portal</a></div></div></div>` };
  if (ap?.status === 'pending') {
    const t = new Date(ap.created_at);
    return { crumbs, html: `<div class="ct1" style="max-width:640px"><div class="ep2" style="padding-top:64px"><span class="bg">${ic('Clock', 32)}</span><h1>Your application is in review</h1><p>We are checking ${esc(ap.company)}. You will hear from us at ${esc(ap.work_email)} within 1 working day.</p>
      <div class="tl1" style="text-align:left;width:100%;max-width:420px"><div class="done">${ic('Check circle', 20)}<span><b>Application sent, ${t.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}, ${t.toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true }).toLowerCase()}</b></span></div><div class="now">${ic('Spinner', 20)}<span><b>Encirco is checking your company</b></span></div><div class="wait">${ic('Circle', 20)}<span><b>Partner portal appears in your menu</b></span></div></div>
      <div class="row"><a class="k-btn secondary md" href="${C.BASE}" data-link>Back to my businesses</a></div></div></div>` };
  }
  const declined = ap?.status === 'declined';
  return { crumbs, html: `<div class="ct1 bp1"><form class="cd2" data-bp novalidate><b style="font-size:15px">Become an Encirco partner</b><p class="lead">You keep the same Encirco account. Once we approve you, a Partner portal option appears in your menu.</p>
    ${declined ? note('Info', `We could not approve ${esc(ap.company)} last time. You can apply again with more detail, or message us from Support.`) : ''}
    <p class="q">What kind of partner are you?</p><div class="k-stack" role="radiogroup">${PKINDS.map(([k, t, i, d]) => `<label class="k-ocard"><input type="radio" name="kind" value="${k}"${k === 'reseller' ? ' checked' : ''}>${ic(i, 22)}<span class="t"><b>${t}</b><small>${d}</small></span></label>`).join('')}</div>
    ${field('Company name', 'company', '', { attrs: 'required maxlength="120"', ph: 'Bolu & Co Chartered Accountants' })}
    ${field('Email', 'email', C.D.user?.email || '', { type: 'email', attrs: 'required maxlength="120"' })}
    <div data-cl>${select('How many clients do you file for?', 'clients', CLIENTS, '10 to 50')}</div>
    <div class="acts1"><span class="sp"></span><a class="k-btn secondary md" href="${C.BASE}" data-link>Cancel</a><button class="k-btn brand md" type="submit">Send application</button></div><p class="k-err" role="alert" data-err></p></form>
    <aside class="cd2 hw1"><b>How it works</b>${[['You already have an Encirco account', 'Partners sign in with the same email and password'], ['Apply here', 'We check your company within 1 working day'], ['Switch from your menu', 'Open the Partner portal from the menu at the top left. Your own businesses stay in the app']].map(([t, d], i) => `<div class="hw1-r"><span class="n">${i + 1}</span><span><b>${t}</b><small>${d}</small></span></div>`).join('')}</aside></div>`,
  bind: () => {
    const f = document.querySelector('[data-bp]'); if (!f) return;
    const cl = f.querySelector('[data-cl]');
    f.addEventListener('change', () => { cl.hidden = f.kind.value !== 'reseller'; });
    f.addEventListener('submit', (e) => {
      e.preventDefault(); const er = f.querySelector('[data-err]');
      const company = f.company.value.trim(), email = f.email.value.trim();
      if (company.length < 2) return (er.textContent = 'Add your company name.');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return (er.textContent = 'Enter a valid email.');
      busy(f.querySelector('[type=submit]'), async () => {
        const { error } = await C.sb.rpc('enc_apply_partner', { p_kind: f.kind.value, p_company: company, p_email: email, p_clients: f.kind.value === 'reseller' ? f.clients.value : null });
        if (error) throw error;
        const { data } = await C.sb.rpc('enc_my_access'); C.D.access = data || {};
        C.render();
      });
    });
  } };
}
