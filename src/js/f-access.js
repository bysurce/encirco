// Sign-in and roles: the Team & roles screen (AD10) and the People block on a partner's page (AD20).
// Admins create logins here. New accounts go through the enc-admin-users server function, which
// checks the caller is an admin. Role changes and removals go through database functions and
// row-level security, so they hold even if someone calls the database directly.
import { FLOW_ROUTES } from './flows.js';
import { opsKit } from './f-ops.js';

const { O, B, $, C, W, sb, esc, di, friendly, shell, view, head, tbl, td, pill, audit, isAdmin, short, age, ini } = opsKit;

const CSS = `.acc-plan{display:flex;gap:6px;align-items:center;flex-wrap:wrap}.acc-plan input[type=date]{width:auto}.acc-form{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;align-items:end}.acc-form .w2{grid-column:1/-1}
.acc-f{display:flex;flex-direction:column;gap:4px;min-width:0}.acc-f>span{font-size:13px;line-height:18px;font-weight:500;color:var(--m)}
.acc-how{display:flex;gap:16px;flex-wrap:wrap;font-size:13px;line-height:18px;color:var(--k)}.acc-how label{display:inline-flex;align-items:center;gap:6px;cursor:pointer}
.acc-acts{display:flex;gap:8px;justify-content:flex-end;align-items:center;flex-wrap:wrap}.acc-msg{flex:1;min-width:200px;margin:0;font-size:12px;line-height:16px;color:var(--rd)}
.acc-who{display:flex;flex-direction:column;gap:1px;min-width:0}.acc-who small{font-size:12px;line-height:16px;color:var(--f);overflow:hidden;text-overflow:ellipsis}
.acc-sel{height:30px;max-width:140px;padding:0 6px;border:1px solid var(--ln);border-radius:6px;background:var(--cd);font:inherit;font-size:13px;color:var(--k)}
.acc-row{display:flex;gap:4px;justify-content:flex-end;flex-wrap:wrap}
.acc-pw{display:flex;align-items:center;gap:10px;padding:10px 12px;border:1px solid var(--ln);border-radius:8px;background:var(--cd)}.acc-pw code{flex:1;min-width:0;overflow-wrap:anywhere;font-family:'JetBrains Mono',ui-monospace,monospace;font-size:13px;color:var(--k)}`;
function css() { if (!document.getElementById('acc-css')) { const s = document.createElement('style'); s.id = 'acc-css'; s.textContent = CSS; document.head.append(s); } }
const rerender = () => C().render?.();
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : '');
const STAFF_ROLES = ['agent', 'finance', 'support', 'admin'];

// ---------- server calls ----------
async function call(body) {
  const { data, error } = await sb.functions.invoke('enc-admin-users', { body });
  if (error) {
    let msg = '';
    try { msg = (await error.context?.json?.())?.error || ''; } catch {}
    if (!msg && /Failed to send|FunctionsFetchError|404/.test(String(error.message || error.name))) msg = 'Sign-in management isn’t switched on yet.';
    throw new Error(msg || friendly(error));
  }
  if (data?.error) throw new Error(data.error);
  return data;
}
async function emails() {
  const { data, error } = await sb.rpc('enc_staff_emails');
  if (error) return {};
  return Object.fromEntries((data || []).map((r) => [r.user_id, r]));
}

// A password set by an admin is shown once, for 10 minutes, then forgotten.
function secretBanner() {
  const s = W.accPw && Date.now() - W.accPw.t < 6e5 ? W.accPw : (W.accPw = null);
  if (!s) return '';
  return `<div class="op-ban">${di('lock', 16)}<span style="display:flex;flex-direction:column;gap:8px;flex:1;min-width:0"><b>Login for ${esc(s.name || s.email)}. Copy the password now. It won’t be shown again.</b>
    <span class="acc-pw"><code data-accpw>${esc(s.email)}\n${esc(s.password)}</code><button class="b b-line b-sm" type="button" data-acc="copy">${di('copy', 14)}Copy</button></span>
    <span>They sign in at ${esc(s.where)}. Share it privately, and ask them to change it after they sign in. <button class="b b-ghost b-sm" type="button" data-acc="pwdone">I’ve copied it</button></span></span></div>`;
}
function doneNote(r, name, where) {
  if (r.password) { W.accPw = { email: r.email, password: r.password, name, where, t: Date.now() }; return null; }
  if (r.emailed) return `Done. ${name} gets an email with a link to set their password.`;
  return r.created === false ? `Done. ${name} already had an account, so they sign in with it.` : 'Done.';
}

const howField = `<div class="acc-f w2"><span>How they get in</span><div class="acc-how"><label><input type="radio" name="method" value="invite" checked>Email them a link to set a password</label><label><input type="radio" name="method" value="password">Set a password now and show it to me</label></div></div>`;
const lastIn = (e) => (e?.last_sign_in_at ? `${age(e.last_sign_in_at)} ago` : 'Not yet');
const accessBtns = (uid, name) => `<button class="b b-ghost b-sm" type="button" data-acc="link" data-id="${uid}" data-name="${esc(name)}">Email link</button><button class="b b-ghost b-sm" type="button" data-acc="newpw" data-id="${uid}" data-name="${esc(name)}">New password</button>`;
const removeBtn = (a, attrs) => `<button class="b b-ghost b-sm" type="button" data-acc="${a}" ${attrs} style="color:var(--rd)">${W.accRm === attrs ? 'Click again to remove' : 'Remove'}</button>`;

// ---------- AD10 · Team & roles ----------
async function team() {
  css();
  const st = O.staff, em = await emails(), ad = isAdmin();
  const openN = (u) => O.f.filter((f) => f.assignee === u && ['submitted', 'in_review', 'query'].includes(f.status)).length;
  const admins = st.filter((s) => s.role === 'admin').length;
  const role = (s) => (ad ? `<select class="acc-sel" data-accrole="${s.user_id}" aria-label="Role for ${esc(s.name)}"${s.role === 'admin' && admins <= 1 ? ' title="Encirco needs at least one admin"' : ''}>${STAFF_ROLES.map((r) => `<option value="${r}"${s.role === r ? ' selected' : ''}>${cap(r)}</option>`).join('')}</select>` : esc(s.title || cap(s.role)));
  shell('team', [['Team & roles']], `${head('Team & roles', `${st.length} ${st.length === 1 ? 'person' : 'people'} · ${admins} admin${admins === 1 ? '' : 's'} · ${st.filter((s) => s.on_shift).length} on shift`)}
    ${secretBanner()}
    ${tbl([['Person'], ['Role'], ['Specialty', 'hm'], ['Open cases', 'hm'], ['Last sign-in', 'hm'], ['Status'], ['']], st.map((s) => { const me = s.user_id === O.me.user_id; const k = `data-id="${s.user_id}" data-name="${esc(s.name)}"`; return `<tr>${td(`<span class="op-who"><span class="op-av">${ini(s.name)}</span><span class="acc-who">${esc(s.name)}${me ? ' (you)' : ''}<small>${esc(em[s.user_id]?.email || '')}</small></span></span>`)}${td(role(s))}${td(esc(s.specialty || '—'), 'hm')}${td(String(openN(s.user_id)), 'hm')}${td(lastIn(em[s.user_id]), 'hm')}${td(me ? `<label style="display:inline-flex;align-items:center;gap:8px"><input class="dk-toggle" type="checkbox" data-op="shift"${s.on_shift ? ' checked' : ''} aria-label="On shift">${s.on_shift ? 'On shift' : 'Off'}</label>` : s.on_shift ? pill('g', 'checkc', 'On shift') : pill('', 'clock', 'Off'))}${td(ad && !me ? `<span class="acc-row">${accessBtns(s.user_id, s.name)}${removeBtn('rmstaff', k)}</span>` : '', 'rt')}</tr>`; }), 'No staff yet.')}
    ${ad ? `<div class="op-card"><h2>Add a teammate</h2><p style="margin:0;font-size:13px;color:var(--m)">If they don’t have an Encirco account, this creates one. Admins can do everything, including managing the team, partners, prices and the website. Other roles work on cases.</p>
      <form class="acc-form" data-accform="staff"><label class="acc-f"><span>Full name</span><div class="op-in"><input name="name" required maxlength="80"></div></label><label class="acc-f"><span>Email</span><div class="op-in"><input name="email" type="email" required autocomplete="off"></div></label><label class="acc-f"><span>Role</span><div class="op-in"><select name="role">${STAFF_ROLES.map((r) => `<option value="${r}">${cap(r)}</option>`).join('')}</select></div></label><label class="acc-f"><span>Specialty (optional)</span><div class="op-in"><input name="specialty" maxlength="120"></div></label>${howField}<div class="acc-acts w2"><p class="acc-msg" data-accmsg hidden></p><button class="b b-dark b-sm" type="submit">Add teammate</button></div></form></div>` : ''}
    <div class="op-ban grey">${di('info', 16)}<span>Every change to the team is written to the audit log. Roles are enforced by the database, so a teammate who isn’t an admin can’t change partners, prices or the team even outside this screen.</span></div>`);
}

// ---------- AD20 · People on a partner's page ----------
// Called from f-ops-p.js. members: rows from enc_partner_members.
export async function partnerPeople(p, members) {
  css();
  const ad = isAdmin(), em = await emails();
  const role = (m) => (ad ? `<select class="acc-sel" data-accprole="${m.user_id}" data-pid="${p.id}" aria-label="Role for ${esc(m.name || 'member')}"><option value="owner"${m.role === 'owner' ? ' selected' : ''}>Owner</option><option value="member"${m.role !== 'owner' ? ' selected' : ''}>Member</option></select>` : m.role === 'owner' ? 'Owner' : 'Member');
  return `${secretBanner()}
    <div style="display:flex;align-items:center;gap:8px"><h2 class="op-h2" style="flex:1">People</h2>${ad ? '<button class="b b-line b-sm" type="button" data-acc="toggle" data-t="acc-addp">Add person</button>' : ''}</div>
    ${ad ? `<div class="op-card" id="acc-addp" hidden><form class="acc-form" data-accform="partner" data-pid="${p.id}"><label class="acc-f"><span>Full name</span><div class="op-in"><input name="name" required maxlength="80"></div></label><label class="acc-f"><span>Work email</span><div class="op-in"><input name="email" type="email" required autocomplete="off"${!members.length && p.contact_email ? ` value="${esc(p.contact_email)}"` : ''}></div></label><label class="acc-f"><span>Role</span><div class="op-in"><select name="role"><option value="member">Member</option><option value="owner"${members.length ? '' : ' selected'}>Owner</option></select></div></label>${howField}<div class="acc-acts w2"><p class="acc-msg" data-accmsg hidden></p><button class="b b-line b-sm" type="button" data-acc="toggle" data-t="acc-addp">Cancel</button><button class="b b-blue b-sm" type="submit">Create login</button></div></form><p style="margin:0;font-size:12px;line-height:16px;color:var(--f)">They sign in at encir.co/partners and see only ${esc(p.name)}’s data.${p.status === 'paused' ? ' This partner is paused, so they can read but not change anything until you reactivate it.' : ''}</p></div>` : ''}
    ${tbl([['Person'], ['Role'], ['Last sign-in', 'hm'], ['Added', 'hm'], ['']], members.map((m) => { const k = `data-id="${m.user_id}" data-pid="${p.id}" data-name="${esc(m.name || 'this person')}"`; return `<tr>${td(`<span class="op-who"><span class="op-av">${ini(m.name)}</span><span class="acc-who">${esc(m.name || 'Member')}<small>${esc(m.email || em[m.user_id]?.email || '')}</small></span></span>`)}${td(role(m))}${td(lastIn(em[m.user_id]), 'hm')}${td(short(m.created_at), 'hm')}${td(ad ? `<span class="acc-row">${accessBtns(m.user_id, m.name || 'this person')}${removeBtn('rmmember', k)}</span>` : '', 'rt')}</tr>`; }), ad ? 'No one from this partner can sign in yet. Add a person to create their login.' : 'No one from this partner has portal access yet.')}`;
}

// ---------- AD11 · Plans ----------
// Admins set any customer's plan, with an optional end date. Others can look.
async function plans() {
  css();
  const ad = isAdmin();
  const [r, pl] = await Promise.all([sb.rpc('enc_admin_plans'), sb.from('enc_plans').select('slug, name, price_monthly_ngn').order('sort')]);
  if (r.error) throw r.error;
  const all = r.data || [], list = pl.data || [], pname = (s) => list.find((p) => p.slug === s)?.name || cap(s || 'starter');
  const now = Date.now(), ended = (u) => u.trial_ends_at && new Date(u.trial_ends_at) <= now;
  const eff = (u) => (!u.plan || u.plan === 'starter' || ended(u) ? 'starter' : u.plan);
  const fl = W.accPf || 'all', q = (W.accPq || '').toLowerCase();
  let rows = all;
  if (fl !== 'all') rows = rows.filter((u) => eff(u) === fl);
  if (q) rows = rows.filter((u) => `${u.full_name} ${u.email} ${u.workspace_name}`.toLowerCase().includes(q));
  const dIn = (t) => (t ? new Date(new Date(t).getTime() + 36e5).toISOString().slice(0, 10) : '');
  const state = (u) => {
    if (eff(u) === 'starter') return ended(u) ? pill('', 'clock', `${pname(u.plan)} ended ${short(u.trial_ends_at)}`) : pill('', 'checkc', 'Starter');
    if (u.trial_ends_at) { const d = Math.max(1, Math.ceil((new Date(u.trial_ends_at) - now) / 864e5)); return pill('a', 'clock', `Ends in ${d} day${d === 1 ? '' : 's'}`); }
    return pill('g', 'checkc', 'No end date');
  };
  const control = (u) => (ad ? `<form class="acc-plan" data-planform="${u.user_id}" data-name="${esc(u.workspace_name || u.full_name || u.email)}"><select class="acc-sel" name="plan" aria-label="Plan for ${esc(u.email)}">${list.map((p) => `<option value="${p.slug}"${(u.plan || 'starter') === p.slug ? ' selected' : ''}>${esc(p.name)}</option>`).join('')}</select><input class="acc-sel" type="date" name="until" value="${dIn(u.trial_ends_at && !ended(u) ? u.trial_ends_at : '')}" min="${new Date(now + 864e5).toISOString().slice(0, 10)}" aria-label="Ends on (optional)" title="Ends on (leave empty for no end date)"><button class="b b-line b-sm" type="submit">Save</button></form>` : esc(pname(eff(u))));
  const counts = Object.fromEntries(list.map((p) => [p.slug, all.filter((u) => eff(u) === p.slug).length]));
  shell('plans', [['Plans']], `${head('Plans', `${all.length} customer${all.length === 1 ? '' : 's'} · ${list.filter((p) => p.slug !== 'starter').map((p) => `${counts[p.slug] || 0} on ${p.name}`).join(' · ')}`)}
    <div class="op-bar">${[['all', 'All'], ...list.map((p) => [p.slug, p.name])].map(([k, t]) => `<button class="op-chip" type="button" data-acc="pf" data-v="${k}" aria-pressed="${fl === k}">${esc(t)}</button>`).join('')}<label class="op-search">${di('search', 14)}<input data-accpq value="${esc(W.accPq || '')}" placeholder="Name, email or workspace…" aria-label="Search customers"></label></div>
    ${tbl([['Customer'], [ad ? 'Plan and end date' : 'Plan'], ['Now'], ['Joined', 'hm']], rows.slice(0, 300).map((u) => `<tr>${td(`<a class="op-n" href="${B()}customer/${u.user_id}/" data-link><b>${esc(u.workspace_name || u.full_name || u.email)}</b><small>${esc(u.email)}</small></a>`)}${td(control(u))}${td(state(u))}${td(short(u.created_at), 'hm')}</tr>`), q || fl !== 'all' ? 'No customers match.' : 'No customers yet.')}
    <div class="op-ban grey">${di('info', 16)}<span>${ad ? 'Leave the end date empty to give the plan with no end. With an end date, the customer goes back to Starter after that day. ' : 'Only admins can change plans. '}Changing a plan here doesn’t charge the customer. Every change is written to the audit log, and the database refuses plan changes from anyone who isn’t an admin.</span></div>`);
}

// ---------- events ----------
const onA = () => /\/dashboard\/ops\/(team|partners|plans)\b/.test(location.pathname);
const err = (fm, e) => { const m = $('[data-accmsg]', fm); if (m) { m.textContent = e.message || friendly(e); m.hidden = false; } else C().toast(e.message || friendly(e)); };

document.addEventListener('submit', async (e) => {
  const fm = e.target; if (!fm.matches?.('form[data-planform]')) return;
  e.preventDefault(); e.stopImmediatePropagation();
  const fd = new FormData(fm), btn = $('button[type=submit]', fm), plan = fd.get('plan'), day = fd.get('until');
  const until = day && plan !== 'starter' ? `${day}T23:59:59+01:00` : null;
  btn.disabled = true;
  const { error } = await sb.rpc('enc_admin_set_plan', { p_user: fm.dataset.planform, p_plan: plan, p_until: until });
  btn.disabled = false;
  if (error) return C().toast(/function .*does not exist|Could not find the function/i.test(error.message || '') ? 'Plan changes aren’t switched on yet.' : friendly(error));
  C().toast(`${fm.dataset.name} is on ${$('select option:checked', fm)?.textContent || cap(plan)}${until ? ` until ${new Date(until).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}` : ''}.`);
  rerender();
}, true);

document.addEventListener('submit', async (e) => {
  const fm = e.target; if (!fm.matches?.('form[data-accform]')) return;
  e.preventDefault(); e.stopImmediatePropagation();
  const fd = new FormData(fm), btn = $('button[type=submit]', fm), k = fm.dataset.accform;
  const m = $('[data-accmsg]', fm); if (m) m.hidden = true;
  btn.disabled = true;
  const name = String(fd.get('name') || '').trim();
  try {
    const body = k === 'staff'
      ? { action: 'add_person', kind: 'staff', email: fd.get('email'), name, staff_role: fd.get('role'), specialty: fd.get('specialty') || '', method: fd.get('method') }
      : { action: 'add_person', kind: 'partner', partner_id: fm.dataset.pid, email: fd.get('email'), name, partner_role: fd.get('role'), method: fd.get('method') };
    const r = await call(body);
    const note = doneNote(r, name, k === 'staff' ? 'encir.co/login' : 'encir.co/partners');
    if (note) C().toast(note);
    O.loaded = 0; rerender();
  } catch (er) { btn.disabled = false; err(fm, er); }
}, true);

document.addEventListener('click', async (e) => {
  const pq = e.target.closest?.('[data-plansq]'); if (pq) { W.accPq = pq.dataset.plansq; W.accPf = 'all'; }
  if (!onA()) return;
  const b = e.target.closest('[data-acc]'); if (!b) return;
  const a = b.dataset.acc;
  if (a === 'toggle') { const el = document.getElementById(b.dataset.t); if (el) { el.hidden = !el.hidden; if (!el.hidden) $('input', el)?.focus(); } return; }
  if (a === 'copy') { const t = $('[data-accpw]')?.textContent || ''; try { await navigator.clipboard.writeText(t); C().toast('Copied.'); } catch { C().toast('Select the text and copy it.'); } return; }
  if (a === 'pwdone') { W.accPw = null; return rerender(); }
  if (a === 'pf') { W.accPf = b.dataset.v; return rerender(); }
  const name = b.dataset.name || 'them';
  if (a === 'link' || a === 'newpw') {
    if (a === 'newpw' && W.accNew !== b.dataset.id) { W.accNew = b.dataset.id; b.textContent = 'Click again: replaces their password'; return; }
    W.accNew = null; b.disabled = true;
    try {
      const r = await call({ action: 'send_access', user_id: b.dataset.id, method: a === 'newpw' ? 'password' : 'reset' });
      const note = doneNote(r, name, /partners/.test(location.pathname) ? 'encir.co/partners' : 'encir.co/login');
      if (note) C().toast(note); else rerender();
    } catch (er) { C().toast(er.message || friendly(er)); }
    b.disabled = false; if (a === 'newpw') b.textContent = 'New password';
    return;
  }
  if (a === 'rmstaff' || a === 'rmmember') {
    const key = a === 'rmstaff' ? `data-id="${b.dataset.id}" data-name="${esc(name)}"` : `data-id="${b.dataset.id}" data-pid="${b.dataset.pid}" data-name="${esc(name)}"`;
    if (W.accRm !== key) { W.accRm = key; b.textContent = 'Click again to remove'; return; }
    W.accRm = null; b.disabled = true;
    try {
      if (a === 'rmstaff') { const { error } = await sb.rpc('enc_admin_remove_staff', { p_user: b.dataset.id }); if (error) throw error; C().toast(`${name} is off the team. Their account still exists, without staff access.`); }
      else {
        const { data, error } = await sb.from('enc_partner_members').delete().eq('partner_id', b.dataset.pid).eq('user_id', b.dataset.id).select('user_id');
        if (error) throw error; if (!data?.length) throw new Error('Only admins can remove people.');
        await audit(`Removed ${name}’s partner portal access`, null, 'Access');
        C().toast(`${name} can no longer open this partner’s portal.`);
      }
      O.loaded = 0; rerender();
    } catch (er) { b.disabled = false; b.textContent = 'Remove'; C().toast(friendly(er)); }
  }
});

document.addEventListener('change', async (e) => {
  if (!onA()) return;
  const t = e.target;
  if (t.matches('select[data-accrole]')) {
    const was = O.staff.find((s) => s.user_id === t.dataset.accrole)?.role; t.disabled = true;
    const { error } = await sb.rpc('enc_admin_set_staff_role', { p_user: t.dataset.accrole, p_role: t.value });
    t.disabled = false;
    if (error) { if (was) t.value = was; return C().toast(friendly(error)); }
    C().toast(`Role changed to ${cap(t.value)}.`); O.loaded = 0; rerender();
  }
  if (t.matches('select[data-accprole]')) {
    t.disabled = true;
    const { data, error } = await sb.from('enc_partner_members').update({ role: t.value }).eq('partner_id', t.dataset.pid).eq('user_id', t.dataset.accprole).select('name');
    t.disabled = false;
    if (error || !data?.length) { t.value = t.value === 'owner' ? 'member' : 'owner'; return C().toast(error ? friendly(error) : 'Only admins can change roles.'); }
    await audit(`${data[0].name || 'Partner member'} is now ${t.value === 'owner' ? 'an owner' : 'a member'}`, null, 'Access');
    C().toast('Role changed.');
  }
});

// Replaces the read-only Team screen in f-ops.js (its route sits later in the list).
FLOW_ROUTES.unshift([/^\/dashboard\/ops\/team\/?$/, () => view('team', team), 'more']);
FLOW_ROUTES.unshift([/^\/dashboard\/ops\/plans\/?$/, () => view('plans', plans), 'more']);

// Search on the Plans screen keeps focus while it filters.
let pqT;
document.addEventListener('input', (e) => {
  if (!e.target.matches?.('input[data-accpq]')) return;
  clearTimeout(pqT); W.accPq = e.target.value;
  pqT = setTimeout(() => { rerender(); requestAnimationFrame(() => { const i = $('input[data-accpq]'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }); }, 250);
});
