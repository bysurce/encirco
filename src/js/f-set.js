// Flow 09 · Settings (Figma ST1…ST9) with its own settings sidebar on desktop and a section list on the phone.
// Real today: workspace name/URL, default business, profile, invoice details, billing history, export, sign-out.
// Saved for later and labelled as such: team invitations, approval rules, Autopilot choices.
import { kit, FLOW_ROUTES, fHref } from './flows.js';
import { facts, shortCo, rcTxt } from './f-biz.js';
import { themeSeg } from './sb.js';

const { di, esc, sb, friendly, money, ph, W } = kit;
const C = () => kit.C;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const B = () => C().BASE;
const short = (d) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const ago = (d) => { const s = (Date.now() - new Date(d)) / 1000; return s < 90 ? 'Just now' : s < 5400 ? `${Math.round(s / 60)} min ago` : s < 129600 ? `${Math.round(s / 3600)}h ago` : `${Math.round(s / 86400)} days ago`; };
const desk = () => matchMedia('(min-width: 900px)').matches;

const CSS = `.st{display:flex;flex-direction:column;gap:12px;width:640px;max-width:calc(100% - 32px);margin:0 auto;padding:32px 0 60px}.st.w820{width:820px}.st.w760{width:760px}.st.w700{width:700px}
@media (min-width:900px){.ap-main>.st{max-width:calc(100% - 64px)!important;margin:0 auto!important}.ap-main>.st{width:640px!important}.ap-main>.st.w820{width:820px!important}.ap-main>.st.w760{width:760px!important}.ap-main>.st.w700{width:700px!important}}
.st-h{display:flex;align-items:flex-start;gap:12px;margin-bottom:8px}.st-h .t{display:flex;flex-direction:column;gap:4px;flex:1;min-width:0}
.st-h h1{margin:0;font-size:20px;line-height:28px;font-weight:600;color:var(--k)}.st-h p{margin:0;font-size:14px;line-height:20px;color:var(--m)}
.st-sec{display:flex;flex-direction:column;gap:2px;padding-top:10px}.st-sec b{font-size:15px;line-height:22px;font-weight:500;color:var(--k)}.st-sec small{font-size:13px;line-height:18px;color:var(--m)}
.st-card{border:1px solid var(--ln);border-radius:12px;background:var(--cd);overflow:hidden}
.st-row{display:flex;align-items:center;gap:16px;min-height:35px;padding:14px 16px;border-top:1px solid var(--ln2)}.st-card>.st-row:first-child{border-top:0}
.st-row .t{display:flex;flex-direction:column;gap:2px;flex:1;min-width:0}.st-row .t b{font-size:14px;line-height:20px;font-weight:500;color:var(--k)}.st-row .t small{font-size:13px;line-height:18px;color:var(--m)}
.st-row .r{display:flex;align-items:center;gap:8px;flex:none}.st-row .v{font-size:14px;color:var(--k);text-align:right}.st-row .v .dk-i{color:var(--ic)}
.st-in{display:flex;align-items:center;width:220px;height:34px;padding:0 12px;border:1px solid var(--ln);border-radius:8px;background:var(--cd);box-sizing:border-box}
.st-in input,.st-in select{flex:1;min-width:0;height:100%;border:0;outline:0;background:none;font:inherit;font-size:14px;color:var(--k);appearance:none}.st-in.sm{width:150px}.st-in.lg{width:240px}.st-in .pre{font-size:13px;color:var(--f);white-space:nowrap}
.st-in .dk-i{flex:none;color:var(--ic);pointer-events:none}.st-in:focus-within{border-color:var(--bl)}.st-mono{font-family:'JetBrains Mono',ui-monospace,monospace;font-size:13px}
.st-add{display:flex;padding:12px 16px;border-top:1px solid var(--ln2)}
.st-note{display:flex;gap:10px;align-items:flex-start;padding:12px 14px;border:1px solid var(--blln);border-radius:10px;background:var(--blbg);font-size:13px;line-height:18px;color:var(--k)}.st-note>.dk-i{flex:none;margin-top:1px;color:var(--bl)}
.st-tbl{border:1px solid var(--ln);border-radius:10px;background:var(--cd);overflow-x:auto}.st-tbl table{width:100%;border-collapse:collapse;font-size:14px;line-height:20px}
.st-tbl th{height:36px;padding:0 16px;border-bottom:1px solid var(--ln2);background:var(--mu2);font-size:13px;font-weight:500;color:var(--m);text-align:left;white-space:nowrap}
.st-tbl td{height:56px;padding:0 16px;border-top:1px solid var(--ln2);color:var(--m);white-space:nowrap}.st-tbl tbody tr:first-child td{border-top:0}.st-tbl td.k{color:var(--k)}.st-tbl .dk-i.ok{color:var(--gr)}.st-tbl .no{color:var(--f)}
.st-p{display:flex;align-items:center;gap:10px}.st-av{display:grid;place-items:center;flex:none;width:30px;height:30px;border-radius:15px;background:var(--mu);font-size:13px;font-weight:500;color:var(--k2)}
.st-p span{display:flex;flex-direction:column}.st-p b{font-size:14px;font-weight:500;color:var(--k)}.st-p small{font-size:12px;color:var(--f)}
.st-plans{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;align-items:start}
.st-plan{display:flex;flex-direction:column;gap:10px;padding:16px;border:1px solid var(--ln);border-radius:12px;background:var(--cd)}.st-plan.on{border-color:var(--bl);background:var(--blbg)}
.st-plan .h{display:flex;align-items:center;justify-content:space-between;gap:8px}.st-plan .h b{font-size:15px;font-weight:500;color:var(--k)}.st-plan .p{font-size:18px;color:var(--k)}.st-plan .p small{font-size:13px;color:var(--m)}
.st-plan ul{display:flex;flex-direction:column;gap:6px;margin:0;padding:0;list-style:none}.st-plan li{display:flex;gap:6px;font-size:13px;line-height:18px;color:var(--m)}.st-plan li .dk-i{flex:none;margin-top:1px;color:var(--gr)}.st-plan .b{align-self:flex-start}
.st-chat{display:flex;flex-direction:column;gap:8px;padding:16px;background:var(--mu2)}.st-chat p{max-width:380px;margin:0;padding:10px 12px;border-radius:10px;background:var(--cd);font-size:13px;line-height:18px;color:var(--k)}.st-chat p.me{align-self:flex-end;background:var(--grbg);font-weight:500}
.st-log{display:flex;flex-direction:column;gap:6px;padding:14px 16px;background:var(--mu2);font-family:'JetBrains Mono',ui-monospace,monospace;font-size:12px;color:var(--m)}
.st-nav .st-back{display:flex;align-items:center;gap:8px;height:32px;padding:0 10px;border-radius:6px;font-size:15px;color:var(--m);text-decoration:none}.st-nav .st-back:hover{background:var(--hv)}
.st-nav .st-q{display:flex;align-items:center;gap:8px;height:30px;margin:2px 0;padding:0 10px;border:1px solid var(--ln);border-radius:6px;background:var(--cd);color:var(--f)}.st-nav .st-q input{flex:1;min-width:0;border:0;outline:0;background:none;font:inherit;font-size:14px;color:var(--k)}
.st-nav .dk-nav a.sub{height:30px;padding-left:24px}.st-nav .dk-nav a.org{font-weight:400}
.st-ov{position:fixed;inset:0;z-index:70;display:grid;place-items:center;grid-template-columns:minmax(0,1fr);padding:16px;background:#00000052}
.st-dlg{display:flex;flex-direction:column;gap:16px;width:min(540px,100%);box-sizing:border-box;max-height:calc(100vh - 32px);overflow:auto;padding:24px;border:1px solid var(--ln);border-radius:16px;background:var(--pg)}
.st-dlg>*{flex:none}.st-dlg .h{display:flex;align-items:center;justify-content:space-between}.st-dlg h2{margin:0;font-size:18px;line-height:26px;font-weight:400;color:var(--k)}.st-dlg .h button{border:0;background:none;padding:2px;color:var(--ic);cursor:pointer}
.st-chips{display:flex;flex-wrap:wrap;align-items:center;gap:6px;min-height:42px;padding:8px 10px;border:1px solid var(--bl);border-radius:8px;background:var(--cd);box-sizing:border-box}
.st-chips span{display:inline-flex;align-items:center;gap:4px;height:24px;padding:0 4px 0 8px;border-radius:12px;background:var(--mu);font-size:13px;color:var(--k)}.st-chips span button{display:grid;border:0;background:none;padding:0;color:var(--ic);cursor:pointer}
.st-chips input{flex:1;min-width:140px;border:0;outline:0;background:none;font:inherit;font-size:14px;color:var(--k)}
.st-opt{display:flex;align-items:center;gap:12px;padding:10px 12px;border:1px solid var(--ln);border-radius:10px;background:var(--cd);cursor:pointer}.st-opt:has(input:checked){border-color:var(--bl);background:var(--blbg)}
.st-opt .t{display:flex;flex-direction:column;gap:1px;flex:1}.st-opt b{font-size:14px;font-weight:500;color:var(--k)}.st-opt small{font-size:13px;color:var(--m)}.st-opt input{width:16px;height:16px;margin:0;accent-color:var(--bl)}
.st-ft{display:flex;align-items:center;justify-content:flex-end;gap:8px}
.st-list{display:flex;flex-direction:column;border:1px solid var(--ln);border-radius:12px;background:var(--cd);overflow:hidden}.st-list a,.st-list button{display:flex;align-items:center;gap:12px;min-height:52px;padding:0 16px;border:0;border-top:1px solid var(--ln2);background:none;font:inherit;font-size:15px;color:var(--k);text-align:left;text-decoration:none;cursor:pointer}
.st-list>:first-child{border-top:0}.st-thm{display:flex;align-items:center;gap:12px;min-height:52px;padding:0 12px 0 16px;border-top:1px solid var(--ln2);font-size:15px;color:var(--k)}.st-thm>span{flex:1}.st-thm .dk-i{color:var(--k2)}.st-list .dk-i{color:var(--k2)}.st-list>a>span,.st-list>button>span{flex:1}
@media (max-width:899px){.st,.st.w820,.st.w760,.st.w700{width:auto;max-width:none;margin:0 16px;padding:12px 0 120px}.st-row{flex-wrap:wrap}.st-row .r,.st-in,.st-in.lg{flex:1 1 100%;width:100%}.st-row .r.tg{flex:none;width:auto}
.st-plans{grid-template-columns:1fr}.st-tbl .hm{display:none}.st-p b,.st-p small{max-width:170px;overflow:hidden;text-overflow:ellipsis}.st-tbl td,.st-tbl th{padding:0 10px}}`;
function css() { if (!document.getElementById('st-css')) { const s = document.createElement('style'); s.id = 'st-css'; s.textContent = CSS; document.head.append(s); } }

// ---------- Data ----------
const S = { data: {}, row: false, inv: [], plans: [], invset: null, nextInv: 1, loaded: false };
async function load(force) {
  if (S.loaded && !force) return S;
  const [a, b, c, d, e] = await Promise.all([
    sb.from('enc_settings').select('data').maybeSingle(),
    sb.from('enc_invites').select('*').order('created_at', { ascending: false }),
    sb.from('enc_plans').select('slug, name, price_monthly_ngn, features').order('sort'),
    sb.from('enc_invoice_settings').select('*').maybeSingle(),
    sb.from('enc_invoices').select('seq').order('seq', { ascending: false }).limit(1),
  ]);
  const err = [a, b, c, d, e].find((r) => r.error)?.error; if (err) throw err;
  S.data = a.data?.data || {}; S.row = !!a.data; S.inv = b.data || []; S.plans = c.data || []; S.invset = d.data || null; S.nextInv = (e.data?.[0]?.seq || 0) + 1; S.loaded = true;
  return S;
}
const get = (k, dflt) => k.split('.').reduce((o, x) => (o == null ? undefined : o[x]), S.data) ?? dflt;
function put(k, v) { const ks = k.split('.'); let o = S.data; ks.slice(0, -1).forEach((x) => { o = o[x] = o[x] && typeof o[x] === 'object' ? o[x] : {}; }); o[ks.at(-1)] = v; clearTimeout(W.stT); W.stT = setTimeout(saveData, 350); }
async function saveData() {
  const q = S.row ? sb.from('enc_settings').update({ data: S.data, updated_at: new Date().toISOString() }).eq('owner_id', C().D.user.id) : sb.from('enc_settings').insert({ data: S.data });
  const { error } = await q; if (error) return C().toast(friendly(error));
  S.row = true; C().toast('Saved.');
}

// ---------- Chrome ----------
const SECTIONS = [
  ['personal', [['preferences', 'Preferences', 'users'], ['connections', 'Connections', 'link']]],
  ['org', [['general', 'General', 'gear'], ['members', 'Members', 'users'], ['billing', 'Billing', 'card'], ['invoices', 'Invoices', 'invoices'], ['compliance', 'Compliance', 'shield'], ['reminders', 'Reminders', 'clock'], ['api', 'API keys', 'lock']]],
];
const LABEL = Object.fromEntries(SECTIONS.flatMap(([, xs]) => xs.map(([k, t]) => [k, t])));
const ws = () => C().D.profile.workspace_name || shortCo(C().D.biz?.name || C().D.businesses?.[0]?.name || '') || 'Your workspace';
function nav(cur) {
  const el = $('[data-dside]'); if (!el || !desk()) return;
  const q = (W.stq || '').toLowerCase();
  const item = ([k, t, i], sub) => (!q || t.toLowerCase().includes(q) ? `<a class="${sub ? 'sub' : ''}" href="${B()}settings/${k}/" data-link${k === cur ? ' aria-current="page"' : ''}>${di(i, 16)}<span>${t}</span></a>` : '');
  el.innerHTML = `<div class="dk-side-top st-nav"><a class="st-back" href="${B()}" data-link>${di('arrowl', 16)}<span style="flex:1">Back to app</span></a>
    <label class="st-q">${di('search', 14)}<input type="search" data-stq value="${esc(W.stq || '')}" placeholder="Search settings…" aria-label="Search settings"></label>
    <div class="dk-label"><span>Personal</span></div><nav class="dk-nav" aria-label="Personal settings">${SECTIONS[0][1].map((x) => item(x)).join('')}</nav>
    <div class="dk-label"><span>Organization</span></div><nav class="dk-nav" aria-label="Organization settings"><a class="org" href="${B()}settings/general/" data-link${cur === 'general' ? ' aria-current="page"' : ''}><span>${esc(ws())}</span></a>${SECTIONS[1][1].map((x) => item(x, true)).join('')}</nav></div>`;
}
const head = (t, sub, right = '') => `<div class="st-h"><div class="t"><h1>${t}</h1>${sub ? `<p>${sub}</p>` : ''}</div>${right}</div>`;
const sec = (t, sub) => `<div class="st-sec"><b>${t}</b>${sub ? `<small>${sub}</small>` : ''}</div>`;
const row = (t, sub, right, cls = '') => `<div class="st-row"><span class="t"><b>${t}</b>${sub ? `<small>${sub}</small>` : ''}</span><span class="r ${cls}">${right}</span></div>`;
const tog = (k, on, dis) => `<input class="dk-toggle" type="checkbox" data-stk="${k}"${on ? ' checked' : ''}${dis ? ' disabled' : ''} aria-label="Toggle">`;
const selk = (k, opts, v, size = '') => `<label class="st-in ${size}"><select data-stk="${k}">${opts.map(([val, t]) => `<option value="${esc(val)}"${String(val) === String(v) ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>${di('down', 14)}</label>`;
const soon = `<span class="pl">${di('clock', 14)}Arriving soon</span>`;
function shell(key, html) {
  const top = `<header class="dk-top"><div class="dk-crumb"><b>Settings</b><i>/</i><b>${esc(LABEL[key] || 'Settings')}</b></div></header>`;
  C().view.innerHTML = `${top}${ph(LABEL[key] || 'Settings', `${B()}more/`)}${html}`;
  nav(key);
}
function view(key, paint) {
  css();
  queueMicrotask(async () => { try { await load(); paint(); } catch (err) { shell(key, `<div class="st"><p>${esc(friendly(err))}</p></div>`); } });
  return `<header class="dk-top"><div class="dk-crumb"><b>Settings</b><i>/</i><b>${esc(LABEL[key] || '')}</b></div></header><p class="ap-loading" style="padding:32px">Loading…</p>`;
}

// ---------- Phone index (replaces "More") ----------
function indexView() {
  if (desk()) { queueMicrotask(() => C().go(`${B()}settings/general/`)); return '<p class="ap-loading" style="padding:32px">Loading…</p>'; }
  css();
  const D = C().D, p = C().plan(), pf = D.profile;
  const link = ([k, t, i]) => `<a href="${B()}settings/${k}/" data-link>${di(i, 18)}<span>${t}</span>${di('chevron', 16)}</a>`;
  return `${ph('Settings', B())}<div class="st">
    <div class="st-list"><div style="display:flex;align-items:center;gap:12px;padding:14px 16px"><span class="st-av">${esc((pf.full_name || D.user.email || '?').split(/\s+/).map((x) => x[0]).slice(0, 2).join('').toUpperCase())}</span><span style="display:flex;flex-direction:column;flex:1"><b style="font-size:15px;font-weight:500">${esc(pf.full_name || 'Your account')}</b><small style="font-size:13px;color:var(--m)">${esc(D.user.email)}</small></span></div></div>
    <div class="st-note">${di('spark', 16)}<span>${p.trial ? `${esc(p.name)} trial · ${p.days} day${p.days === 1 ? '' : 's'} left` : `You’re on ${esc(p.name)}`}. <a href="${B()}settings/billing/" data-link>Plan and billing</a></span></div>
    ${sec('Personal')}<div class="st-list">${SECTIONS[0][1].map(link).join('')}</div>
    ${sec(esc(ws()))}<div class="st-list">${SECTIONS[1][1].map(link).join('')}</div>
    ${sec('More')}<div class="st-list"><a href="${B()}wallet/" data-link>${di('wallet', 18)}<span>Wallet</span>${di('chevron', 16)}</a><a href="${B()}banks/" data-link>${di('card', 18)}<span>Bank accounts</span>${di('chevron', 16)}</a><div class="st-thm">${di('eye', 18)}<span>Appearance</span>${themeSeg()}</div><a href="/contact/">${di('help', 18)}<span>Help & support</span>${di('chevron', 16)}</a><button type="button" data-act="logout">${di('arrowl', 18)}<span>Log out</span></button></div>
  </div>`;
}

// ---------- ST1 · General ----------
function general() {
  const D = C().D, biz = D.businesses || [];
  const pill = (b) => (b.status === 'registered' ? `<span class="pl g">${di('checkc', 14)}Active</span>` : `<span class="pl b">${di('clock', 14)}Registering</span>`);
  shell('general', `<div class="st">${head('General', 'Your workspace and the businesses in it.')}
    ${sec('Workspace')}<div class="st-card">
      ${row('Workspace name', 'Shown on invites and receipts', `<label class="st-in"><input data-stp="workspace_name" value="${esc(D.profile.workspace_name || '')}" maxlength="80" placeholder="${esc(ws())}" aria-label="Workspace name"></label>`)}
      ${row('Workspace URL', '', `<label class="st-in"><span class="pre st-mono">encir.co/</span><input class="st-mono" data-stp="workspace_slug" value="${esc(D.profile.workspace_slug || '')}" maxlength="40" aria-label="Workspace URL"></label>`)}
      ${row('Default business', 'Used when a task doesn’t name one', biz.length ? selk('default_biz', biz.map((b) => [b.id, shortCo(b.name)]), get('default_biz', D.biz?.id || biz[0].id)) : '<span class="v">No businesses yet</span>')}</div>
    ${sec('Businesses', 'Registered with CAC through Encirco or added by you.')}<div class="st-card">
      ${biz.map((b) => row(esc(shortCo(b.name)), `${b.rc_number ? esc(rcTxt(b.rc_number)) + ' · ' : ''}${b.kind === 'company' ? 'Private company' : 'Business name'}`, `${pill(b)}<a class="b b-ghost b-sm" href="${B()}filings/" data-link data-stbiz="${b.id}">Manage</a>`)).join('')}
      <div class="st-add"><a class="b b-ghost b-sm" href="${B()}new/" data-link>${di('plus', 14)}Add or register a business</a></div></div>
    ${sec('Security')}<div class="st-card">
      ${row('Sign-in', esc(D.user.email), `<span class="pl g">${di('checkc', 14)}Email verified</span>`)}
      ${row('Approve payments with a passkey', 'Face ID, fingerprint or device PIN', soon)}
      ${row('Sign out of other devices', 'Ends every session except this one', `<button class="b b-line b-sm" type="button" data-st="others">Sign out others</button>`)}</div>
    ${sec('Danger zone')}<div class="st-card">
      ${row('Export everything', 'Your filings, invoices, customers and document list as a file. Documents download from Vault.', `<button class="b b-line b-sm" type="button" data-st="export">Export</button>`)}
      ${row('Delete workspace', 'Businesses stay registered with CAC; you lose access to Encirco records', `<a class="b b-sm" style="background:#ef4444;color:#fff" href="/contact/?topic=delete">Request deletion</a>`)}</div>
  </div>`);
}

// ---------- Preferences & connections ----------
function preferences() {
  const D = C().D;
  shell('preferences', `<div class="st">${head('Preferences', 'Your own details. Other people in the workspace see your name.')}
    <div class="st-card">${row('Full name', '', `<label class="st-in"><input data-stp="full_name" value="${esc(D.profile.full_name || '')}" maxlength="120" aria-label="Full name"></label>`)}
      ${row('Phone', 'For your filing agent', `<label class="st-in"><input data-stp="phone" type="tel" value="${esc(D.profile.phone || '')}" maxlength="30" aria-label="Phone"></label>`)}
      ${row('Email', 'You sign in with this address', `<span class="v">${esc(D.user.email)}</span>`)}
      ${row('Appearance', 'Saved on this device. System follows your phone or computer.', themeSeg())}</div>
    <div class="st-ft" style="justify-content:flex-start"><button class="b b-line b-sm" type="button" data-act="logout">Log out</button></div></div>`);
}
function connections() {
  const D = C().D;
  shell('connections', `<div class="st">${head('Connections', 'Accounts linked to Encirco.')}
    <div class="st-card">${row('Email', esc(D.user.email), `<span class="pl g">${di('checkc', 14)}Connected</span>`)}
      ${row('Business bank accounts', 'Moniepoint, GTBank, Sterling, UBA, PremiumTrust', `<a class="b b-ghost b-sm" href="${B()}banks/" data-link>Open</a>`)}
      ${row('Accounting software', 'Sage, QuickBooks and Xero', soon)}</div></div>`);
}

// ---------- ST2 · Members & ST3 · Invite ----------
const ROLES = [['admin', 'Admin', 'Everything except billing and deleting the workspace'], ['approver', 'Approver', 'Approves filings and payments; can’t change settings'], ['accountant', 'Accountant', 'Invoices, VAT, WHT and wallet; read-only filings'], ['member', 'Member', 'Starts tasks and uploads documents'], ['viewer', 'Viewer', 'Read-only, for banks, lawyers and investors']];
const roleName = (r) => ROLES.find((x) => x[0] === r)?.[1] || 'Member';
const bizList = (ids) => { const biz = C().D.businesses || []; return !ids?.length || ids.length >= biz.length ? 'All' : ids.map((id) => shortCo(biz.find((b) => b.id === id)?.name || '')).filter(Boolean).join(', '); };
function members() {
  const D = C().D, pf = D.profile;
  const ini = (s) => esc(String(s || '?').split(/[\s@.]+/).filter(Boolean).map((x) => x[0]).slice(0, 2).join('').toUpperCase());
  shell('members', `<div class="st w820">${head('Members', `1 person${S.inv.length ? ` · ${S.inv.length} invitation${S.inv.length === 1 ? '' : 's'} saved` : ''}`, `<button class="b b-blue b-sm" type="button" data-st="invite">${di('plus', 14)}Invite people</button>`)}
    <div class="st-note">${di('info', 16)}<span>Team access is arriving soon. Invitations are saved now and sent when it opens; until then only you can sign in to this workspace. <a href="${B()}settings/approvals/" data-link>Approval rules</a></span></div>
    <div class="st-tbl"><table><thead><tr><th>Name</th><th>Role</th><th class="hm">Businesses</th><th class="hm">Status</th><th class="hm">Added</th><th></th></tr></thead><tbody>
      <tr><td><div class="st-p"><span class="st-av">${ini(pf.full_name || D.user.email)}</span><span><b>${esc(pf.full_name || D.user.email)}</b><small>${esc(D.user.email)}</small></span></div></td><td>Owner</td><td class="hm">All</td><td class="hm"><span class="pl g">${di('checkc', 14)}Active</span></td><td class="hm">Now</td><td></td></tr>
      ${S.inv.map((x) => `<tr><td><div class="st-p"><span class="st-av">${ini(x.email)}</span><span><b>${esc(x.email)}</b><small>Saved ${esc(ago(x.created_at))}</small></span></div></td><td>${roleName(x.role)}</td><td class="hm">${esc(bizList(x.business_ids))}</td><td class="hm"><span class="pl">${di('clock', 14)}Pending</span></td><td class="hm">—</td><td><button class="b b-ghost b-sm" type="button" data-st="uninvite" data-id="${x.id}">Remove</button></td></tr>`).join('')}
    </tbody></table></div></div>`);
}
function openInvite() {
  const biz = C().D.businesses || [];
  W.stEmails = [];
  const ov = document.createElement('div'); ov.className = 'st-ov'; ov.dataset.stov = '';
  ov.innerHTML = `<form class="st-dlg" role="dialog" aria-modal="true" aria-label="Invite people" data-stinv novalidate>
    <div class="h"><h2>Invite people</h2><button type="button" data-st="close" aria-label="Close">${di('close', 18)}</button></div>
    <div class="st-chips" data-stchips><input type="email" data-stemail placeholder="Email addresses, separated by commas" aria-label="Email addresses"></div>
    <b style="font-size:14px;font-weight:500">Role</b>
    ${ROLES.map(([k, t, d], i) => `<label class="st-opt"><span class="t"><b>${t}</b><small>${d}</small></span><input type="radio" name="role" value="${k}"${i === 2 ? ' checked' : ''}></label>`).join('')}
    <div class="st-row" style="padding:0;border:0"><span class="t"><small style="font-size:14px">Access to</small></span><span class="r">${`<label class="st-in"><select name="biz"><option value="">All ${biz.length} business${biz.length === 1 ? '' : 'es'}</option>${biz.map((b) => `<option value="${b.id}">${esc(shortCo(b.name))}</option>`).join('')}</select>${di('down', 14)}</label>`}</span></div>
    <div class="st-ft"><span class="msg" data-wmsg role="alert" style="margin-right:auto"></span><button class="b b-ghost b-sm" type="button" data-st="close">Cancel</button><button class="b b-blue b-sm" type="submit" data-stsend>Save invitations</button></div></form>`;
  document.body.append(ov); $('[data-stemail]').focus();
}
function chips() {
  const box = $('[data-stchips]'); if (!box) return;
  $$('span', box).forEach((x) => x.remove());
  box.insertAdjacentHTML('afterbegin', W.stEmails.map((e, i) => `<span>${esc(e)}<button type="button" data-st="rmemail" data-i="${i}" aria-label="Remove ${esc(e)}">${di('close', 12)}</button></span>`).join(''));
  const n = W.stEmails.length; $('[data-stsend]').textContent = n ? `Save ${n} invitation${n === 1 ? '' : 's'}` : 'Save invitations';
}
function takeEmails(final) {
  const i = $('[data-stemail]'); if (!i) return;
  const parts = i.value.split(/[,;\s]+/); const rest = final ? '' : parts.pop();
  for (const p of parts) { const e = p.trim().toLowerCase(); if (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e) && !W.stEmails.includes(e)) W.stEmails.push(e); }
  i.value = rest || ''; chips();
}

// ---------- ST4 · Approvals ----------
function approvals() {
  shell('members', `<div class="st w820">${head('Approvals', 'Decide who has to approve filings and payments before Encirco submits anything.')}
    <div class="st-note">${di('info', 16)}<span>These rules take effect when team access opens. Today every filing and payment waits for you.</span></div>
    ${sec('Approval rules')}<div class="st-card">
      ${row(`Payments above ₦${Number(get('rules.pay_limit', 100000)).toLocaleString('en-NG')}`, 'How many people approve', selk('rules.pay', [['1', '1 approver'], ['2', '2 approvers']], get('rules.pay', '2'), 'sm'))}
      ${row('Any CAC filing', 'Who approves before it is submitted', selk('rules.cac', [['director', 'Director'], ['owner', 'Owner'], ['any', 'Any approver']], get('rules.cac', 'director'), 'sm'))}
      ${row('Changes to directors or shares', 'Who signs', selk('rules.change', [['all', 'All directors'], ['one', 'One director']], get('rules.change', 'all'), 'sm'))}
      ${row('Invoices above ₦1,000,000', 'Accountant or Admin approves before sending', selk('rules.inv', [['0', 'No approval'], ['1', '1 approver']], get('rules.inv', '1'), 'sm'))}</div>
    ${sec('Payments')}<div class="st-card">
      ${row('Payment threshold', 'Payments above this need the rules above', `<label class="st-in sm"><span class="pre">₦</span><input inputmode="numeric" data-stk="rules.pay_limit" value="${esc(Number(get('rules.pay_limit', 100000)).toLocaleString('en-NG'))}" aria-label="Payment threshold"></label>`)}</div>
    ${sec('What each role can do')}
    <div class="st-tbl"><table><thead><tr><th>Permission</th><th>Owner</th><th>Admin</th><th>Approver</th><th>Accountant</th><th>Member</th><th>Viewer</th></tr></thead><tbody>
      ${[['Start filings', 1, 1, 0, 0, 1, 0], ['Approve filings & payments', 1, 1, 1, 0, 0, 0], ['Send invoices', 1, 1, 0, 1, 1, 0], ['See wallet & VAT', 1, 1, 1, 1, 0, 0], ['View Vault', 1, 1, 1, 1, 1, 1], ['Billing & members', 1, 0, 0, 0, 0, 0]].map(([t, ...v]) => `<tr><td class="k">${t}</td>${v.map((x) => `<td>${x ? di('checkc', 18, 'ok') : '<span class="no">—</span>'}</td>`).join('')}</tr>`).join('')}
    </tbody></table></div></div>`);
}

// ---------- ST5 · Billing ----------
async function billing() {
  const D = C().D, p = C().plan();
  const paid = (D.filings || []).filter((f) => f.payment_status === 'paid');
  let rows = [];
  if (paid.length) { const { data } = await sb.from('enc_filings').select('id, mode, amount_ngn, paid_at, title, filing_slug, business_id').in('id', paid.map((f) => f.id)).order('paid_at', { ascending: false }); rows = data || []; }
  const feat = { starter: ['Pay per filing', '1 business', 'Vault up to 50 files'], growth: ['Autopilot for annual returns & VAT', 'Up to 5 businesses', 'Unlimited Vault & invoices'], firms: ['For accountants & lawyers', 'Unlimited client businesses', 'Bulk filings and client portal'] };
  const order = ['starter', 'growth', 'firms'];
  const card = (pl) => { const on = pl.slug === p.slug, up = order.indexOf(pl.slug) > order.indexOf(p.slug);
    return `<div class="st-plan${on ? ' on' : ''}"><div class="h"><b>${esc(pl.name)}</b>${on ? `<span class="pl b">${di('checkc', 14)}${p.trial ? `Trial · ${p.days}d left` : 'Current'}</span>` : ''}</div><div class="p">${pl.price_monthly_ngn ? `${money(pl.price_monthly_ngn)}<small>/month</small>` : 'Free'}</div><ul>${(feat[pl.slug] || []).map((x) => `<li>${di('check', 14)}${esc(x)}</li>`).join('')}</ul>
      ${on ? (p.slug === 'starter' ? '' : `<a class="b b-line b-sm" href="/pricing/">Compare plans</a>`) : up ? `<button class="b b-dark b-sm" type="button" data-act="locked">Upgrade</button>` : `<button class="b b-ghost b-sm" type="button" data-act="soon" data-what="Plan changes">Downgrade</button>`}</div>`; };
  const svc = (f) => (D.filings.find((x) => x.id === f.id)?.filing_prices?.service || f.title || f.filing_slug);
  shell('billing', `<div class="st w760">${head('Billing', 'Your plan covers Encirco’s service. Government fees are shown on each filing at cost.')}
    <div class="st-plans">${S.plans.filter((x) => order.includes(x.slug)).map(card).join('')}</div>
    ${sec('Payment')}<div class="st-card">
      ${row('Pay with', 'Card and transfer at checkout on each filing', `<span class="v">Per filing</span>`)}
      ${row('Encirco wallet', 'Fund once, pay filings and plan fees from it', soon)}
      ${row('Billing email', 'Receipts go here', `<label class="st-in lg"><input type="email" data-stk="billing_email" value="${esc(get('billing_email', D.user.email))}" maxlength="160" aria-label="Billing email"></label>`)}</div>
    ${sec('Billing history')}
    <div class="st-tbl">${rows.length ? `<table><thead><tr><th>Date</th><th>Description</th><th>Amount</th><th></th></tr></thead><tbody>${rows.map((f) => `<tr><td class="k">${f.paid_at ? short(f.paid_at) : '—'}</td><td>${esc(svc(f))}${f.business_id ? ` · ${esc(shortCo(D.businesses.find((b) => b.id === f.business_id)?.name || ''))}` : ''}</td><td>${f.amount_ngn != null ? money(f.amount_ngn) : '—'}</td><td style="text-align:right"><a class="b b-ghost b-sm" href="${fHref(f)}" data-link>View</a></td></tr>`).join('')}</tbody></table>` : '<p style="margin:0;padding:28px 16px;text-align:center;font-size:14px;color:var(--m)">No payments yet. Filings you pay for show up here.</p>'}</div></div>`);
}

// ---------- ST6 · Invoices ----------
function invoices() {
  const D = C().D, b = D.biz || D.businesses?.[0], s = S.invset || {};
  const f = b ? facts({ d: { biz: b.id }, f: { business_id: b.id } }) : null;
  if (b && !f && !W.stRetry) W.stRetry = setTimeout(() => { W.stRetry = null; if (/settings\/invoices/.test(location.pathname)) invoices(); }, 700);
  const lock = (v) => `<span class="v">${esc(v || '—')} ${di('lock', 14)}</span>`;
  shell('invoices', `<div class="st w700">${head('Invoices', 'What appears on every invoice and receipt. Statutory details come from your Encirco records so they stay correct.')}
    <div class="st-note">${di('shield', 16)}<span>CAMA 2020 requires your registered name and RC number on invoices and business letters, and directors’ names on business letters. Encirco fills these in from your company records.</span></div>
    ${sec('Statutory details', b ? `${esc(shortCo(b.name))} · locked, from your company records` : 'Add a business to fill these in')}<div class="st-card">
      ${row('Registered name', '', lock(f?.name ? shortCo(f.name) : b?.name))}${row('RC number', '', lock(rcTxt(f?.rc || b?.rc_number)))}${row('Registered office', '', lock(f?.address))}${row('Directors', '', lock((f?.directors || []).map((x) => x.name).join(', ')))}
      ${row('TIN & VAT', '', `<span class="v">${esc([s.tin, s.vat_no].filter(Boolean).join(' · ') || 'Not added')}</span><a class="b b-ghost b-sm" href="${B()}invoices/settings/" data-link>Edit</a>`)}</div>
    ${sec('Numbering & terms')}<div class="st-card">
      ${row('Next invoice number', 'Sequential, never reused', `<span class="v st-mono">INV-${String(S.nextInv).padStart(4, '0')}</span>`)}
      ${row('Default terms', 'Printed on new invoices', `<span class="v" style="max-width:260px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(s.terms || 'None')}</span><a class="b b-ghost b-sm" href="${B()}invoices/settings/" data-link>Edit</a>`)}
      ${row('VAT', 'Shown as a separate line', `<label class="st-in sm"><select data-stvat><option value="0"${s.vat_registered ? '' : ' selected'}>Not registered</option><option value="1"${s.vat_registered ? ' selected' : ''}>7.5% standard</option></select>${di('down', 14)}</label>`)}
      ${row('NRS e-invoicing', 'An IRN and QR code on every invoice through MBS', soon)}</div>
    ${sec('Getting paid')}<div class="st-card">
      ${row('Bank account on invoices', '', `<span class="v">${s.account_no ? `${esc(s.bank || 'Bank')} · ${esc(s.account_no)}` : 'Not added'}</span><a class="b b-ghost b-sm" href="${B()}invoices/settings/" data-link>Edit</a>`)}
      ${row('Card payment link', 'Customers pay by card from the invoice', soon)}
      ${row('Reminder prompts', 'Encirco prompts you 3 days before, on the due date and 7 days late', `<span class="pl g">${di('checkc', 14)}On</span>`)}</div>
    <div><a class="b b-line b-sm" href="${B()}invoices/" data-link>${di('eye', 14)}Open invoices</a></div></div>`);
}

// ---------- ST7 · Compliance (and Reminders) ----------
const OBL = [['ar', 'Annual returns (CAC)', (b) => b.kind === 'company' || b.kind === 'business_name'], ['vat', 'VAT returns (monthly, NRS)', () => true], ['scuml', 'SCUML reporting', () => true], ['tm', 'Trademark watch', (b) => (C().D.filings || []).some((f) => f.business_id === b.id && f.filing_slug === 'trademark')], ['permits', 'Permit & licence renewals', () => true], ['cac', 'CAC register changes', (b) => b.kind === 'company']];
function compliance(focus) {
  const biz = C().D.businesses || [];
  shell(focus ? 'reminders' : 'compliance', `<div class="st w760">${head(focus ? 'Reminders' : 'Compliance', focus ? 'When work starts and who hears about deadlines.' : 'Choose what Autopilot files for each business, and when you hear about it.')}
    <div class="st-note">${di('info', 16)}<span>Autopilot is arriving soon. Your choices are saved and used when it switches on; until then, due dates show in <a href="${B()}vault/expiring/" data-link>Vault › Expiring & renewals</a>.</span></div>
    ${focus ? '' : biz.length ? `<div class="st-tbl"><table><thead><tr><th>Obligation</th>${biz.map((b) => `<th>${esc(shortCo(b.name))}</th>`).join('')}</tr></thead><tbody>${OBL.map(([k, t, ok]) => `<tr><td class="k">${t}</td>${biz.map((b) => `<td>${ok(b) ? tog(`auto.${b.id}.${k}`, get(`auto.${b.id}.${k}`, k !== 'scuml')) : '<span class="no">—</span>'}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : '<div class="st-card"><p style="margin:0;padding:24px 16px;font-size:14px;color:var(--m)">Add a business to choose what Autopilot handles.</p></div>'}
    <div id="when"></div>${sec('When Autopilot starts')}<div class="st-card">
      ${row('Start work', 'Before each deadline', selk('auto_start', [['60', '60 days before'], ['30', '30 days before'], ['14', '14 days before']], get('auto_start', '30')))}
      ${row('Ask for approval', 'Before paying or filing', selk('auto_ask', [['always', 'Always ask'], ['over', 'Only above the payment threshold']], get('auto_ask', 'always')))}</div>
    ${sec('Who hears about it')}<div class="st-card">
      ${row('Deadline reminders', '', selk('notify.deadlines', [['owner', 'Owner'], ['owner_acc', 'Owner + Accountant'], ['all', 'Everyone']], get('notify.deadlines', 'owner_acc')))}
      ${row('CAC or NRS queries', '', selk('notify.queries', [['owner', 'Owner'], ['owner_admins', 'Owner + Admins']], get('notify.queries', 'owner_admins')))}
      ${row('Weekly summary', 'Every Monday 8am by email', soon)}</div></div>`);
  if (focus) $('#when')?.scrollIntoView();
}


// ---------- ST9 · API keys ----------
function api() {
  shell('api', `<div class="st w760">${head('API keys', 'Connect your accounting tools or build on Encirco.', `<a class="b b-blue b-sm" href="/contact/?topic=api">${di('plus', 14)}Request access</a>`)}
    <div class="st-note">${di('info', 16)}<span>The Encirco API and MCP server are in private preview. <a href="/docs/api/">Read the API docs</a> and request access to get keys.</span></div>
    <div class="st-tbl"><table><thead><tr><th>Name</th><th>Key</th><th class="hm">Access</th><th class="hm">Last used</th></tr></thead><tbody><tr><td colspan="4" style="height:72px;text-align:center">No API keys yet.</td></tr></tbody></table></div>
    ${sec('Webhooks', 'We POST a signed event when something changes.')}<div class="st-card">${row('No endpoints yet', 'invoice.paid · filing.completed · cac.query', soon)}</div>
    ${sec('Recent events')}<div class="st-card"><div class="st-log"><span>No events yet.</span></div></div></div>`);
}

// ---------- Routes ----------
const PAGES = { general, preferences, connections, members, approvals, billing, invoices, compliance: () => compliance(false), reminders: () => compliance(true), api };
FLOW_ROUTES.unshift(
  [/^\/dashboard\/more\/?$/, indexView, 'more'],
  [/^\/dashboard\/settings\/?$/, () => { queueMicrotask(() => C().go(`${B()}${desk() ? 'settings/general/' : 'more/'}`)); return ''; }, 'more'],
  [/^\/dashboard\/settings\/([a-z]+)\/?$/, (k) => (PAGES[k] ? view(k === 'approvals' ? 'members' : k, PAGES[k]) : view('general', general)), 'more'],
);

// ---------- Events ----------
const onS = () => /\/dashboard\/(settings|more)\b/.test(location.pathname);
const repaint = () => { const k = location.pathname.match(/settings\/([a-z]+)/)?.[1]; (PAGES[k] || general)(); };
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-st]');
  if (!b) { if (e.target.matches('[data-stov]')) $('[data-stov]')?.remove(); const m = e.target.closest('[data-stbiz]'); if (m) { const D = C().D; D.biz = D.businesses.find((x) => x.id === m.dataset.stbiz) || D.biz; try { localStorage.setItem('enc-biz', D.biz.id); } catch {} } return; }
  const a = b.dataset.st;
  if (a === 'close') return $('[data-stov]')?.remove();
  if (a === 'invite') return openInvite();
  if (a === 'rmemail') { W.stEmails.splice(Number(b.dataset.i), 1); return chips(); }
  if (a === 'uninvite') { b.disabled = true; const { error } = await sb.from('enc_invites').delete().eq('id', b.dataset.id); if (error) { b.disabled = false; return C().toast(friendly(error)); } S.inv = S.inv.filter((x) => x.id !== b.dataset.id); C().toast('Invitation removed.'); return members(); }
  if (a === 'others') { b.disabled = true; const { error } = await sb.auth.signOut({ scope: 'others' }); b.disabled = false; return C().toast(error ? friendly(error) : 'Signed out of your other devices.'); }
  if (a === 'export') {
    b.disabled = true;
    try {
      const T = ['enc_businesses', 'enc_filings', 'enc_invoices', 'enc_customers', 'enc_documents', 'enc_invoice_settings', 'enc_vault_shares'];
      const res = await Promise.all(T.map((t) => sb.from(t).select('*').limit(5000)));
      const out = { exported_at: new Date().toISOString(), account: { email: C().D.user.email, name: C().D.profile.full_name }, settings: S.data };
      T.forEach((t, i) => { if (res[i].error) throw res[i].error; out[t.replace(/^enc_/, '')] = res[i].data; });
      const url = URL.createObjectURL(new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' }));
      const l = document.createElement('a'); l.href = url; l.download = `encirco-export-${new Date().toISOString().slice(0, 10)}.json`; document.body.append(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
      C().toast('Export downloaded.');
    } catch (err) { C().toast(friendly(err)); }
    b.disabled = false;
  }
});
document.addEventListener('change', async (e) => {
  const t = e.target; if (!onS()) return;
  if (t.matches('[data-stk]')) {
    const k = t.dataset.stk;
    const v = t.type === 'checkbox' ? t.checked : k === 'rules.pay_limit' ? Number(String(t.value).replace(/\D/g, '')) || 0 : t.value;
    put(k, v);
    if (k === 'default_biz') { const D = C().D; D.biz = D.businesses.find((x) => x.id === v) || D.biz; try { localStorage.setItem('enc-biz', v); } catch {} }
    if (k.startsWith('rules.')) approvals();
    return;
  }
  if (t.matches('[data-stp]')) {
    const k = t.dataset.stp; let v = t.value.trim();
    if (k === 'workspace_slug') {
      v = v.toLowerCase();
      if (v && !/^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/.test(v)) return C().toast('Use 3–40 lowercase letters, numbers or dashes.');
      if (v) { const { data, error } = await sb.rpc('enc_slug_available', { p_slug: v }); if (error) return C().toast(friendly(error)); if (!data) return C().toast(`encir.co/${v} is taken. Try another.`); }
    }
    const { error } = await sb.from('enc_profiles').update({ [k]: v || null }).eq('id', C().D.user.id);
    if (error) return C().toast(friendly(error));
    C().D.profile[k] = v || null; C().toast('Saved.'); if (k === 'workspace_name') nav(location.pathname.match(/settings\/([a-z]+)/)?.[1]);
    return;
  }
  if (t.matches('[data-stvat]')) {
    const on = t.value === '1';
    const q = S.invset ? sb.from('enc_invoice_settings').update({ vat_registered: on, updated_at: new Date().toISOString() }).eq('owner_id', C().D.user.id) : sb.from('enc_invoice_settings').insert({ vat_registered: on });
    const { data, error } = await q.select('*').single(); if (error) return C().toast(friendly(error));
    S.invset = data; C().toast(on ? 'New invoices will add VAT at 7.5%.' : 'New invoices won’t add VAT.');
  }
});
document.addEventListener('input', (e) => { if (e.target.matches('[data-stq]')) { W.stq = e.target.value; const pos = e.target.selectionStart; nav(location.pathname.match(/settings\/([a-z]+)/)?.[1]); const i = $('[data-stq]'); if (i) { i.focus(); i.setSelectionRange(pos, pos); } } else if (e.target.matches('[data-stemail]') && /[,;\s]/.test(e.target.value)) takeEmails(false); });
document.addEventListener('keydown', (e) => {
  if (e.target.matches?.('[data-stemail]')) { if (e.key === 'Enter') { e.preventDefault(); takeEmails(true); } else if (e.key === 'Backspace' && !e.target.value && W.stEmails.length) { W.stEmails.pop(); chips(); } }
  if (e.key === 'Escape' && $('[data-stov]')) $('[data-stov]').remove();
});
document.addEventListener('submit', async (e) => {
  const fm = e.target; if (!fm.matches('[data-stinv]')) return;
  e.preventDefault(); takeEmails(true);
  const m = $('[data-wmsg]', fm), fd = new FormData(fm);
  if (!W.stEmails.length) { m.textContent = 'Add at least one email address.'; return; }
  const me = C().D.user.email.toLowerCase();
  const list = W.stEmails.filter((x) => x !== me && !S.inv.some((i) => i.email === x));
  if (!list.length) { m.textContent = 'Those people are already listed.'; return; }
  const btn = $('[data-stsend]'); btn.disabled = true;
  const { data, error } = await sb.from('enc_invites').insert(list.map((email) => ({ email, role: fd.get('role'), business_ids: fd.get('biz') ? [fd.get('biz')] : [] }))).select('*');
  if (error) { btn.disabled = false; m.textContent = friendly(error); return; }
  S.inv = [...(data || []), ...S.inv]; $('[data-stov]')?.remove();
  C().toast(`${list.length} invitation${list.length === 1 ? '' : 's'} saved.`); members();
});
// Keep the settings sidebar after anything redraws the app sidebar.
let patched = false;
const patch = () => { if (patched || !kit.C?.drawSide) return; patched = true; const orig = kit.C.drawSide; kit.C.drawSide = () => { orig(); if (/\/dashboard\/settings\//.test(location.pathname)) nav(location.pathname.match(/settings\/([a-z]+)/)?.[1]); }; };
addEventListener('popstate', () => setTimeout(patch));
document.addEventListener('click', () => setTimeout(patch), true);
export { repaint };
