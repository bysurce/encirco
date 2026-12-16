// Flow 10 · Admin console (Figma AD1–AD11, AD13, AD14, AD21) for Encirco staff, at /dashboard/ops/.
// Everything reads and writes real rows through staff policies. Things the console can't do yet (government portal
// submission, NIMC face match, AI drafting, refund payouts) are done by the agent and recorded here, never faked.
import { kit, FLOW_ROUTES } from './flows.js';
import { shortCo, rcTxt } from './f-biz.js';

const { di, esc, sb, friendly, money, ph, W } = kit;
const C = () => kit.C;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const B = () => `${C().BASE}ops/`;
const iso = (d) => new Date(d).toISOString().slice(0, 10);
const today = () => iso(new Date(Date.now() - new Date().getTimezoneOffset() * 6e4));
const short = (d) => (d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
const dt = (d) => new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit' });
const age = (d) => { const h = (Date.now() - new Date(d)) / 36e5; return h < 1 ? `${Math.max(1, Math.round(h * 60))}m` : h < 48 ? `${Math.round(h)}h` : `${Math.round(h / 24)}d`; };
const days = (d) => Math.max(0, Math.floor((Date.now() - new Date(d)) / 864e5));
const ref = (f) => `ENC-${f.id.slice(0, 6).toUpperCase()}`;
const ini = (s) => esc(String(s || '?').split(/[\s@.]+/).filter(Boolean).map((x) => x[0]).slice(0, 2).join('').toUpperCase());
const N = (n) => Number(n || 0).toLocaleString('en-NG');
const big = (n) => (n >= 1e6 ? `₦${(n / 1e6).toFixed(2)}M` : n >= 1e4 ? `₦${Math.round(n / 1e3)}k` : money(n));

const CSS = `.op{display:flex;flex-direction:column;gap:20px;width:1116px;max-width:calc(100% - 32px);margin:0 auto;padding:28px 0 64px}
@media (min-width:900px){.ap-main>.op{width:1116px!important;max-width:calc(100% - 64px)!important;margin:0 auto!important}.ap-main>.op.case{width:1116px!important}}
.op-h{display:flex;align-items:flex-start;gap:8px}.op-h .t{display:flex;flex-direction:column;gap:4px;flex:1;min-width:0}.op-h h1{margin:0;font-size:20px;line-height:28px;font-weight:600;color:var(--k)}.op-h p{margin:0;font-size:14px;line-height:20px;color:var(--m)}
.op-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px}.op-kpi{display:flex;flex-direction:column;gap:6px;padding:16px;border:1px solid var(--ln);border-radius:12px;background:var(--cd)}
.op-kpi span{font-size:13px;color:var(--m)}.op-kpi b{font-size:20px;line-height:28px;font-weight:600;color:var(--k)}.op-kpi small{font-size:12px;color:var(--f)}.op-kpi small.a{color:var(--am)}.op-kpi small.r{color:var(--rd)}.op-kpi small.g{color:var(--gr)}
.op-card{display:flex;flex-direction:column;gap:12px;padding:16px;border:1px solid var(--ln);border-radius:12px;background:var(--cd)}.op-card h2{margin:0;font-size:15px;line-height:22px;font-weight:500;color:var(--k)}
.op-row2{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,1fr);gap:16px;align-items:start}
.op-h2{margin:0;font-size:16px;line-height:24px;font-weight:400;color:var(--k)}
.op-tbl{border:1px solid var(--ln);border-radius:10px;background:var(--cd);overflow-x:auto}.op-tbl table{width:100%;border-collapse:collapse;font-size:14px;line-height:20px}
.op-tbl th{height:36px;padding:0 14px;border-bottom:1px solid var(--ln2);background:var(--mu2);font-size:13px;font-weight:500;color:var(--m);text-align:left;white-space:nowrap}
.op-tbl td{height:52px;padding:6px 14px;border-top:1px solid var(--ln2);color:var(--m);white-space:nowrap}.op-tbl tbody tr:first-child td{border-top:0}.op-tbl td.k{color:var(--k)}.op-tbl tr[data-href]{cursor:pointer}.op-tbl tr[data-href]:hover td{background:var(--mu2)}.op-tbl tr.hl td{background:var(--blbg)}
.op-tbl .rt{text-align:right}.op-tbl .mono{font-family:'JetBrains Mono',ui-monospace,monospace;font-size:12px;color:var(--k)}.op-empty{margin:0;padding:28px 16px;text-align:center;font-size:14px;color:var(--m)}
.op-n{display:flex;flex-direction:column;min-width:0}.op-n b{max-width:280px;overflow:hidden;text-overflow:ellipsis;font-size:14px;font-weight:500;color:var(--k)}.op-n small{font-size:12px;color:var(--f)}
.op-who{display:inline-flex;align-items:center;gap:8px;font-size:13px;color:var(--k)}.op-av{display:grid;place-items:center;flex:none;width:22px;height:22px;border-radius:11px;background:var(--mu);font-size:11px;font-weight:500;color:var(--k2)}.op-av.l{width:30px;height:30px;border-radius:15px;font-size:12px}
.op-tabs{display:flex;gap:4px;padding-bottom:1px;border-bottom:1px solid var(--ln);overflow-x:auto}.op-tabs a{display:inline-flex;align-items:center;gap:6px;height:30px;padding:0 12px;border-radius:6px;font-size:14px;color:var(--m);text-decoration:none;white-space:nowrap}.op-tabs a[aria-current=page]{background:var(--mu);color:var(--k)}.op-tabs a span{color:var(--f)}
.op-bar{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.op-chip{display:inline-flex;align-items:center;height:30px;padding:0 12px;border:1px solid var(--ln);border-radius:15px;background:var(--cd);font:inherit;font-size:13px;font-weight:500;color:var(--k);text-decoration:none;cursor:pointer;white-space:nowrap}.op-chip[aria-pressed=true]{background:var(--dark);border-color:var(--dark);color:var(--onDark)}
.op-search{display:flex;align-items:center;gap:8px;width:250px;height:34px;margin-left:auto;padding:0 12px;border:1px solid var(--ln);border-radius:8px;background:var(--cd);color:var(--f)}.op-search input{flex:1;min-width:0;border:0;outline:0;background:none;font:inherit;font-size:14px;color:var(--k)}
.op-svc{display:flex;flex-direction:column}.op-svc div{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:9px 0;border-top:1px solid var(--ln2)}.op-svc div:first-child{border-top:0}.op-svc span{display:flex;flex-direction:column;font-size:14px;color:var(--k)}.op-svc small{font-size:12px;color:var(--am)}.op-svc b{font-size:14px;font-weight:500;color:var(--k)}
.op-chart{display:flex;align-items:flex-end;gap:6px;height:150px;padding-top:8px}.op-chart div{display:flex;align-items:flex-end;gap:2px;flex:1;height:100%}.op-chart i{flex:1;border-radius:3px 3px 0 0;background:var(--ln3);min-height:2px}.op-chart i.a{background:var(--bl)}.op-legend{font-size:12px;color:var(--m)}.op-legend i{display:inline-block;width:8px;height:8px;margin:0 4px 0 10px;border-radius:2px;background:var(--ln3)}.op-legend i.a{background:var(--bl)}
.op-case{display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:24px;align-items:start}.op-side{display:flex;flex-direction:column;gap:16px}
.op-checks{display:flex;flex-direction:column;gap:2px;padding:14px 16px;border:1px solid var(--blln);border-radius:12px;background:var(--blbg)}.op-checks b{margin-bottom:6px;font-size:14px;font-weight:500;color:var(--k)}
.op-checks div{display:flex;align-items:center;gap:10px;padding:5px 0;font-size:14px;color:var(--k)}.op-checks div span{flex:1}.op-checks div small{font-size:13px;color:var(--m)}.op-checks div.x small{color:var(--rd)}.op-checks .dk-i{flex:none;color:var(--bl)}.op-checks div.x .dk-i{color:var(--rd)}
.op-kv{display:flex;justify-content:space-between;gap:12px;font-size:13px;line-height:18px}.op-kv span:first-child{color:var(--m)}.op-kv span:last-child{color:var(--k);text-align:right;overflow-wrap:anywhere}
.op-note{display:flex;flex-direction:column;gap:4px;padding:10px 12px;border-radius:8px;background:var(--mu2)}.op-note small{font-size:12px;color:var(--f)}.op-note p{margin:0;font-size:13px;line-height:18px;color:var(--k);white-space:pre-wrap}
.op-in{display:flex;align-items:center;gap:8px;min-height:36px;padding:0 12px;border:1px solid var(--ln);border-radius:8px;background:var(--cd);box-sizing:border-box}.op-in input,.op-in select,.op-in textarea{flex:1;min-width:0;border:0;outline:0;background:none;font:inherit;font-size:14px;color:var(--k)}.op-in textarea{padding:8px 0;resize:vertical}
.op-form{display:flex;flex-direction:column;gap:8px}.op-form label{font-size:13px;color:var(--m)}
.op-tl{display:flex;flex-direction:column;gap:10px}.op-tl div{display:flex;gap:10px;font-size:13px;line-height:18px}.op-tl small{flex:none;width:92px;color:var(--f)}.op-tl span{color:var(--k)}.op-tl em{display:block;font-style:normal;color:var(--m)}
.op-ban{display:flex;gap:10px;align-items:flex-start;padding:12px 14px;border:1px solid var(--blln);border-radius:10px;background:var(--blbg);font-size:13px;line-height:18px;color:var(--k)}.op-ban>.dk-i{flex:none;margin-top:1px;color:var(--bl)}.op-ban.grey{border-color:transparent;background:var(--mu2);color:var(--m)}
.op-kyc{display:grid;grid-template-columns:300px minmax(0,1fr);gap:20px;align-items:start}.op-q{display:flex;flex-direction:column;gap:6px}.op-q a{display:flex;align-items:center;gap:10px;padding:12px;border:1px solid var(--ln);border-radius:10px;background:var(--cd);color:inherit;text-decoration:none}.op-q a[aria-current=page]{background:var(--hv)}
.op-q span{display:flex;flex-direction:column;min-width:0}.op-q b{font-size:14px;font-weight:500;color:var(--k)}.op-q small{font-size:12px;color:var(--f)}.op-q small.a{color:var(--am)}
.op-ph{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px}.op-ph figure{display:flex;flex-direction:column;gap:4px;margin:0}.op-ph .im{display:grid;place-items:center;aspect-ratio:4/3;border-radius:10px;background:var(--mu);overflow:hidden;font-size:13px;color:var(--f)}.op-ph img{width:100%;height:100%;object-fit:contain;background:#fff}.op-ph b{font-size:14px;font-weight:500;color:var(--k)}.op-ph small{font-size:12px;color:var(--f)}
.op-names{display:grid;grid-template-columns:minmax(0,1fr) 440px;gap:20px;align-items:start}.op-nq{display:flex;flex-direction:column;border:1px solid var(--ln);border-radius:12px;background:var(--cd);overflow:hidden}
.op-nq a{display:flex;align-items:center;gap:12px;padding:12px 14px;border-top:1px solid var(--ln2);color:inherit;text-decoration:none}.op-nq a:first-child{border-top:0}.op-nq a[aria-current=page]{background:var(--blbg)}
.op-t{display:grid;place-items:center;flex:none;width:48px;height:28px;border-radius:6px;background:var(--mu);font-size:13px;font-weight:600;color:var(--k)}.op-t.u{background:var(--rd);color:#fff}
.op-nq span.n{display:flex;flex-direction:column;flex:1;min-width:0}.op-nq b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px;font-weight:500;color:var(--k)}.op-nq small{font-size:12px;color:var(--f)}
.op-opts{display:flex;flex-direction:column;gap:6px}.op-opts label{display:flex;align-items:center;gap:10px;padding:10px 12px;border:1px solid var(--ln);border-radius:8px;font-size:14px;color:var(--k);cursor:pointer}.op-opts label:has(input:checked){border-color:var(--bl);background:var(--blbg)}.op-opts input{accent-color:var(--bl)}
.op-nav .op-ws{display:flex;align-items:center;gap:10px;padding:6px 6px 10px}.op-nav .op-logo{display:grid;place-items:center;width:26px;height:26px;border-radius:7px;background:#262626;color:#fff}.op-nav .op-ws>span:nth-child(2){display:flex;flex-direction:column;flex:1}.op-nav .op-ws b{font-size:14px;font-weight:500;color:var(--k)}.op-nav .op-ws small{font-size:12px;color:var(--f)}
.op-nav .dk-nav a .c{margin-left:auto;font-size:13px;color:var(--f)}.op-nav .dk-nav a.off{color:var(--f)}.op-nav .dk-nav a.off .dk-i{color:var(--f)}
.op-me{display:flex;align-items:center;gap:10px;margin:8px 9px;padding:10px;border:1px solid var(--ln);border-radius:10px;background:var(--cd)}.op-me>span:nth-child(2){display:flex;flex-direction:column;flex:1;min-width:0}.op-me b{font-size:14px;font-weight:500;color:var(--k)}.op-me small{font-size:12px;color:var(--gr)}.op-me small.off{color:var(--f)}
@media (max-width:899px){.op{width:auto;max-width:none;margin:0 16px;padding:12px 0 120px}.op-row2,.op-case,.op-kyc,.op-names{grid-template-columns:1fr}.op-tbl .hm{display:none}.op-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}.op-search{width:100%;margin:0}.op-h{flex-wrap:wrap}.op-h .t{flex-basis:100%}}`;
function css() { if (!document.getElementById('op-css')) { const s = document.createElement('style'); s.id = 'op-css'; s.textContent = CSS; document.head.append(s); } }

// ---------- Data ----------
const O = { me: null, staff: [], f: [], loaded: 0, checked: false };
const FSEL = 'id, owner_id, business_id, filing_slug, status, payment_status, payment_method, amount_ngn, paid_at, submitted_at, created_at, updated_at, registry_ref, rc_number, query_text, assignee, title, mode, data, businesses:enc_businesses(name, rc_number, kind, status)';
async function load(force) {
  if (O.loaded && !force && Date.now() - O.loaded < 30000) return O;
  const [s, f] = await Promise.all([sb.from('enc_staff').select('*').order('name'), sb.from('enc_filings').select(FSEL).neq('status', 'draft').order('updated_at', { ascending: false }).limit(2000)]);
  if (s.error) throw s.error; if (f.error) throw f.error;
  O.staff = s.data || []; O.me = O.staff.find((x) => x.user_id === C().D.user.id) || null; O.f = f.data || []; O.loaded = Date.now(); O.checked = true;
  return O;
}
const price = (slug) => C().D.prices?.find((p) => p.slug === slug) || {};
const svc = (f) => ({ company: 'Incorporation', 'business-name': 'Business name', scuml: 'SCUML', trademark: 'Trademark', 'annual-returns': 'Annual returns', 'change-of-directors': 'Change of directors', 'change-of-address': 'Change of address', 'share-capital': 'Share capital' }[f.filing_slug] || price(f.filing_slug).service || f.filing_slug);
const agency = (f) => ({ scuml: 'EFCC', trademark: 'Trademarks Registry' }[f.filing_slug] || 'CAC');
const sla = (slug) => { const t = price(slug).typical_time || ''; const n = Number((t.match(/(\d+)\s*(?:days|day)/) || t.match(/–(\d+)/) || [])[1]) || 5; return /month/.test(t) ? n * 30 : n; };
const start = (f) => f.paid_at || f.submitted_at || f.created_at;
const open = (f) => ['submitted', 'in_review', 'query'].includes(f.status);
const late = (f) => open(f) && days(start(f)) > sla(f.filing_slug);
const cust = (f) => shortCo((f.businesses?.status !== 'registered' && f.data?.reserved_name) || f.businesses?.name || f.data?.reserved_name || f.title || 'Customer');
const staffName = (id) => O.staff.find((s) => s.user_id === id)?.name || '';
const who = (id) => { const n = staffName(id); return `<span class="op-who"><span class="op-av">${n ? ini(n) : 'U'}</span>${esc(n || 'Unassigned')}</span>`; };
const isAdmin = () => O.me?.role === 'admin';
async function audit(action, f, r) { try { await sb.from('enc_audit').insert({ actor_kind: 'staff', actor_name: O.me?.name || null, action, filing_id: f?.id || null, ref: r || (f ? ref(f) : null) }); } catch {} }
async function event(f, kind, title, detail) { const { error } = await sb.from('enc_filing_events').insert({ filing_id: f.id, kind, title, detail: detail || null, actor: O.me?.name || 'Encirco' }); if (error) throw error; }
async function upd(f, patch, action) { const { data, error } = await sb.from('enc_filings').update(patch).eq('id', f.id).select(FSEL).single(); if (error) throw error; Object.assign(f, data); if (action) await audit(action, f); return f; }

// ---------- Chrome ----------
const NAV = [
  [null, [['', 'Overview', 'home']]],
  ['Operations', [['queue', 'Filings queue', 'list', (o) => o.f.filter((f) => f.status === 'submitted' || f.status === 'in_review').length], ['workbench', 'Filing workbench', 'edit'], ['names', 'Name desk', 'clock', () => W.opNames], ['queries', 'Queries', 'alert', (o) => o.f.filter((f) => f.status === 'query').length], ['kyc', 'KYC reviews', 'shield', () => W.opKyc]]],
  ['Customers', [['customers', 'Customers', 'users'], ['insights', 'CX insights', 'bulb', null, 1], ['inbox', 'Inbox', 'message', null, 1]]],
  ['Communications', [['emails', 'Emails', 'message', null, 1], ['automations', 'Automations', 'refresh', null, 1]]],
  ['Partners', [['handoffs', 'Partner handoffs', 'arrowne', null, 1], ['partners', 'Partners & API', 'link', null, 1]]],
  ['Platform', [['cms', 'Website & CMS', 'globe', null, 1], ['payments', 'Payments', 'card', (o) => o.f.filter((f) => f.payment_status === 'awaiting').length], ['pricing', 'Services & pricing', 'gear'], ['team', 'Team & roles', 'users'], ['audit', 'Audit log', 'clock']]],
];
function nav(cur) {
  const el = $('[data-dside]'); if (!el) return;
  const item = ([k, t, i, cnt, soon]) => { const n = cnt ? cnt(O) : 0; return `<a class="${soon ? 'off' : ''}" href="${B()}${k ? k + '/' : ''}" data-link${k === cur ? ' aria-current="page"' : ''}>${di(i, 16)}<span>${t}</span>${n ? `<span class="c">${n}</span>` : soon ? '<span class="c">Soon</span>' : ''}</a>`; };
  el.innerHTML = `<div class="dk-side-top op-nav"><div class="op-ws"><span class="op-logo">${di('shield', 14)}</span><span><b>Encirco Ops</b><small>Internal</small></span><span class="pl p">${esc(O.me?.role === 'admin' ? 'Admin' : O.me?.role ? O.me.role[0].toUpperCase() + O.me.role.slice(1) : 'Staff')}</span></div>
    <label class="st-q" style="display:flex;align-items:center;gap:8px;height:34px;padding:0 10px;border:1px solid var(--ln);border-radius:6px;background:var(--cd);color:var(--f)">${di('search', 14)}<input data-opq style="flex:1;min-width:0;border:0;outline:0;background:none;font:inherit;font-size:14px;color:var(--k)" placeholder="Search RC, ref, email…" aria-label="Search the console"></label>
    ${NAV.map(([h, xs]) => `${h ? `<div class="dk-label"><span>${h}</span></div>` : '<div style="height:8px"></div>'}<nav class="dk-nav">${xs.map(item).join('')}</nav>`).join('')}</div>
    <div class="op-me"><span class="op-av l">${ini(O.me?.name)}</span><span><b>${esc(O.me?.name || '')}</b><small class="${O.me?.on_shift ? '' : 'off'}">${esc(O.me?.title || O.me?.role || '')} · ${O.me?.on_shift ? 'on shift' : 'off shift'}</small></span><a class="dk-icb" href="${C().BASE}" data-link aria-label="Back to the customer app">${di('arrowl', 16)}</a></div>`;
}
function shell(cur, crumbs, html, wide) {
  const c = [['Ops', crumbs.length ? B() : ''], ...crumbs].map(([t, h], i) => (i ? '<i>/</i>' : '') + (h ? `<a href="${h}" data-link>${esc(t)}</a>` : `<b>${esc(t)}</b>`)).join('');
  C().view.innerHTML = `<header class="dk-top"><div class="dk-crumb">${c}</div><span class="sp"></span><span style="font-size:13px;color:var(--f)">WAT ${new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Lagos' })}</span></header>${ph(crumbs.at(-1)?.[0] || 'Ops', crumbs.length > 1 ? crumbs.at(-2)[1] : B())}<div class="op${wide ? ' ' + wide : ''}">${html}</div>`;
  nav(cur);
}
function view(cur, paint) {
  css();
  queueMicrotask(async () => {
    try { await load(); } catch (err) { return shell(cur, [['Error']], `<p>${esc(friendly(err))}</p>`); }
    if (!O.me) { C().view.innerHTML = `<div class="trk"><h1>Staff only</h1><p>This console is for the Encirco operations team. <a href="${C().BASE}" data-link>Back to your dashboard</a>.</p></div>`; return; }
    try { await paint(); } catch (err) { shell(cur, [['Error']], `<div class="op-ban grey">${esc(friendly(err))}</div>`); }
  });
  return '<p class="ap-loading" style="padding:32px">Loading…</p>';
}
const head = (t, sub, right = '') => `<div class="op-h"><div class="t"><h1>${t}</h1>${sub ? `<p>${sub}</p>` : ''}</div>${right}</div>`;
const kpi = (k, v, s, c = '') => `<div class="op-kpi"><span>${k}</span><b>${v}</b><small class="${c}">${s}</small></div>`;
const tbl = (cols, rows, empty) => (rows.length ? `<div class="op-tbl"><table><thead><tr>${cols.map(([h, c]) => `<th${c ? ` class="${c}"` : ''}>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>` : `<div class="op-tbl"><p class="op-empty">${empty}</p></div>`);
const td = (v, c) => `<td${c ? ` class="${c}"` : ''}>${v}</td>`;
const pill = (cls, icon, t) => `<span class="pl ${cls}">${di(icon, 14)}${esc(t)}</span>`;
const stPill = (f) => (f.status === 'query' ? pill('p', 'alert', 'Query') : f.status === 'approved' ? pill('g', 'checkc', 'Approved') : f.status === 'rejected' ? pill('r', 'close', 'Rejected') : f.payment_status !== 'paid' ? pill('a', 'clock', 'Awaiting payment') : f.status === 'in_review' ? pill('b', 'clock', `With ${agency(f)}`) : pill('', 'checkc', 'Ready'));
const slaTxt = (f) => (open(f) ? `<span style="color:${late(f) ? 'var(--rd)' : 'var(--k)'}">Day ${days(start(f)) + 1} of ${sla(f.filing_slug)}</span>` : '—');
const nameCell = (f) => `<div class="op-n"><b>${esc(cust(f))}</b><small>${esc(f.businesses?.rc_number ? rcTxt(f.businesses.rc_number) : f.rc_number ? rcTxt(f.rc_number) : f.filing_slug === 'business-name' ? 'BN pending' : 'RC pending')}</small></div>`;

// ---------- AD1 · Overview ----------
function overview() {
  const fs = O.f, t = today();
  const op = fs.filter(open), gov = fs.filter((f) => f.status === 'in_review'), q = fs.filter((f) => f.status === 'query');
  const paidToday = fs.filter((f) => f.payment_status === 'paid' && f.paid_at && iso(f.paid_at) === t);
  const coll = paidToday.reduce((s, f) => s + (f.amount_ngn || 0), 0);
  const govFee = paidToday.reduce((s, f) => s + Math.min(f.amount_ngn || 0, price(f.filing_slug).gov_fee_ngn || 0), 0);
  const byAg = ['CAC', 'EFCC', 'Trademarks Registry'].map((a) => [a, gov.filter((f) => agency(f) === a).length]).filter(([, n]) => n);
  const d14 = [...Array(14)].map((_, i) => iso(Date.now() - (13 - i) * 864e5));
  const sub = d14.map((d) => fs.filter((f) => f.submitted_at && iso(f.submitted_at) === d).length), app = d14.map((d) => fs.filter((f) => f.status === 'approved' && iso(f.updated_at) === d).length);
  const mx = Math.max(1, ...sub, ...app);
  const slugs = [...new Set(op.map((f) => f.filing_slug))].sort((a, b) => op.filter((f) => f.filing_slug === b).length - op.filter((f) => f.filing_slug === a).length);
  const need = [...q.map((f) => [f, `Query: ${f.query_text || 'waiting on customer'}`]), ...fs.filter((f) => f.payment_status === 'awaiting').map((f) => [f, `Payment to confirm · ${money(f.amount_ngn || 0)} by ${f.payment_method || 'transfer'}`]), ...op.filter((f) => late(f) && f.status !== 'query').map((f) => [f, `Over SLA · day ${days(start(f)) + 1} of ${sla(f.filing_slug)}`]), ...op.filter((f) => !f.assignee && f.payment_status === 'paid' && f.status === 'submitted').map((f) => [f, 'Paid and unassigned'])];
  const seen = new Set(); const needU = need.filter(([f]) => (seen.has(f.id) ? false : seen.add(f.id))).slice(0, 8);
  const hr = new Date().toLocaleString('en-GB', { hour: 'numeric', hour12: false, timeZone: 'Africa/Lagos' });
  shell('', [['Overview']], `${head(`Good ${hr < 12 ? 'morning' : hr < 17 ? 'afternoon' : 'evening'}, ${esc((O.me.name || '').split(' ')[0])}`, `${new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' })} · ${op.length} filing${op.length === 1 ? '' : 's'} open across CAC, EFCC and the Trademarks Registry`)}
    <div class="op-kpis">${kpi('Filings open', N(op.length), `+${fs.filter((f) => f.submitted_at && iso(f.submitted_at) === t).length} today`)}${kpi('Waiting on government', N(gov.length), byAg.map(([a, n]) => `${a === 'Trademarks Registry' ? 'TMR' : a} ${n}`).join(' · ') || 'None')}${kpi('Open queries', N(q.length), q.length ? `${q.filter((f) => days(f.updated_at) >= 2).length} older than 2 days` : 'None open', q.length ? 'a' : '')}${kpi('SLA breaches', N(op.filter(late).length), 'Past the quoted turnaround', op.some(late) ? 'r' : '')}${kpi('Collected today', big(coll), `Fees ${big(coll - govFee)} · Govt ${big(govFee)}`, 'g')}</div>
    <div class="op-row2"><div class="op-card"><h2>Filings submitted vs approved · last 14 days</h2><span class="op-legend"><i></i>Submitted<i class="a"></i>Approved</span><div class="op-chart" role="img" aria-label="Bar chart">${d14.map((d, i) => `<div title="${short(d)}: ${sub[i]} submitted, ${app[i]} approved"><i style="height:${(sub[i] / mx) * 100}%"></i><i class="a" style="height:${(app[i] / mx) * 100}%"></i></div>`).join('')}</div></div>
      <div class="op-card"><h2>Queue by service</h2><div class="op-svc">${slugs.map((s) => { const xs = op.filter((f) => f.filing_slug === s), r = xs.filter(late).length; return `<div><span>${esc(svc({ filing_slug: s }))}${r ? `<small>${r} over SLA</small>` : ''}</span><b>${xs.length}</b></div>`; }).join('') || '<p class="op-empty" style="padding:12px 0">Nothing open.</p>'}</div></div></div>
    <div class="ph-only"><div class="op-bar">${NAV.flatMap(([, xs]) => xs).filter(([k, , , , so]) => k && !so).map(([k, t]) => `<a class="op-chip" href="${B()}${k}/" data-link>${t}</a>`).join('')}</div></div>
    <h2 class="op-h2">Needs a person now</h2>
    ${tbl([['Case'], ['Why'], ['Age', 'hm'], ['Owner', 'hm'], ['']], needU.map(([f, why]) => `<tr data-href="${B()}case/${f.id}/">${td(`<div class="op-n"><b>${ref(f)} · ${esc(cust(f))}</b><small>${esc(svc(f))}</small></div>`)}${td(esc(why))}${td(age(f.updated_at), 'hm')}${td(who(f.assignee), 'hm')}${td(`<a class="b b-line b-sm" href="${B()}case/${f.id}/" data-link>Open</a>`, 'rt')}</tr>`), 'Nothing needs a person right now.')}`);
}

// ---------- AD2 · Filings queue (and AD13 workbench) ----------
const QT = [['ready', 'Ready to submit', (f) => f.status === 'submitted' && f.payment_status === 'paid'], ['waiting', 'Waiting on customer', (f) => (f.status === 'submitted' && f.payment_status !== 'paid') || f.status === 'query'], ['submitted', 'With the registry', (f) => f.status === 'in_review'], ['approved', 'Approved this week', (f) => f.status === 'approved' && days(f.updated_at) < 7]];
function queue(tab = 'ready', mine) {
  const T = QT.find((x) => x[0] === tab) || QT[0];
  const flt = W.opSvc || '', q = (W.opF || '').toLowerCase();
  let rows = O.f.filter(mine ? (f) => f.assignee === O.me.user_id && open(f) : T[2]);
  if (flt) rows = rows.filter((f) => f.filing_slug === flt);
  if (q) rows = rows.filter((f) => `${ref(f)} ${cust(f)} ${f.businesses?.rc_number || ''} ${f.registry_ref || ''}`.toLowerCase().includes(q));
  rows.sort((a, b) => Number(late(b)) - Number(late(a)) || new Date(start(a)) - new Date(start(b)));
  const unassigned = O.f.filter((f) => QT[0][2](f) && !f.assignee).length;
  const svcs = [...new Set(O.f.map((f) => f.filing_slug))];
  shell(mine ? 'workbench' : 'queue', [[mine ? 'Filing workbench' : 'Filings queue']], `${head(mine ? 'Filing workbench' : 'Filings queue', mine ? 'Open cases assigned to you, oldest first.' : 'Every filing in progress. Sorted by SLA risk.', mine ? '' : `<button class="b b-line b-sm" type="button" data-op="csv">${di('download', 14)}Export CSV</button>${unassigned ? `<button class="b b-blue b-sm" type="button" data-op="assignall">Assign ${unassigned} to me</button>` : ''}`)}
    ${mine ? '' : `<nav class="op-tabs">${QT.map(([k, t, fn]) => `<a href="${B()}queue/${k === 'ready' ? '' : k + '/'}" data-link${k === T[0] ? ' aria-current="page"' : ''}>${t}<span>${O.f.filter(fn).length}</span></a>`).join('')}</nav>`}
    <div class="op-bar"><button class="op-chip" type="button" data-op="svc" data-v="" aria-pressed="${!flt}">All services</button>${svcs.map((s) => `<button class="op-chip" type="button" data-op="svc" data-v="${s}" aria-pressed="${flt === s}">${esc(svc({ filing_slug: s }))}</button>`).join('')}<label class="op-search">${di('search', 14)}<input data-opf value="${esc(W.opF || '')}" placeholder="Filter by customer, ref…" aria-label="Filter"></label></div>
    ${tbl([['Ref'], ['Customer'], ['Service', 'hm'], ['Status'], ['Agent', 'hm'], ['SLA', 'hm'], ['Fee', 'hm rt']], rows.map((f) => `<tr data-href="${B()}case/${f.id}/"${late(f) ? ' class="hl"' : ''}>${td(ref(f), 'mono')}${td(nameCell(f))}${td(esc(svc(f)), 'hm')}${td(stPill(f))}${td(who(f.assignee), 'hm')}${td(slaTxt(f), 'hm')}${td(f.amount_ngn != null ? money(f.amount_ngn) : '—', 'hm rt')}</tr>`), mine ? 'No open cases are assigned to you. Pick some from the queue.' : 'Nothing here.')}`);
}

// ---------- AD3 · Case review ----------
async function caseView(id) {
  const f = O.f.find((x) => x.id === id) || (await sb.from('enc_filings').select(FSEL).eq('id', id).maybeSingle()).data;
  if (!f) return shell('queue', [['Filings queue', `${B()}queue/`], ['Not found']], '<p>Case not found.</p>');
  if (!O.f.includes(f)) O.f.push(f);
  const [docs, ev, notes, prof] = await Promise.all([sb.from('enc_documents').select('*').eq('filing_id', f.id).order('created_at'), sb.from('enc_filing_events').select('*').eq('filing_id', f.id).order('created_at', { ascending: false }).limit(40), sb.from('enc_staff_notes').select('*').eq('filing_id', f.id).order('created_at', { ascending: false }), sb.from('enc_profiles').select('full_name, phone, plan').eq('id', f.owner_id).maybeSingle()]);
  const D_ = docs.data || [], d = f.data || {}, p = prof.data || {};
  const dirs = d.directors || d.proprietors || [];
  const people = dirs.map((x) => ({ id: x.id, name: `${x.first || ''} ${x.last || ''}`.trim() || x.name || 'Person' }));
  const checks = [
    [f.payment_status === 'paid', 'Payment received', f.payment_status === 'paid' ? `${money(f.amount_ngn || 0)} · ${f.payment_method || 'paid'}` : f.payment_status === 'awaiting' ? `Customer says paid by ${f.payment_method || 'transfer'} — confirm` : 'Not paid'],
    ...(['company', 'business-name'].includes(f.filing_slug) ? [[!!d.reserved_name, 'Name reserved', d.reserved_name || 'No reserved name yet']] : []),
    ...(people.length ? [[people.every((x) => ['nin', 'signature', 'photo'].every((k) => D_.some((doc) => doc.person === x.id && doc.kind === k))), 'Every person has NIN, signature and photo', `${people.filter((x) => ['nin', 'signature', 'photo'].every((k) => D_.some((doc) => doc.person === x.id && doc.kind === k))).length} of ${people.length} complete`],
      [D_.filter((x) => ['nin', 'signature', 'photo', 'id'].includes(x.kind)).every((x) => x.verified) && D_.length > 0, 'Identity documents verified', `${D_.filter((x) => x.verified).length} of ${D_.length} verified`]] : []),
    [!late(f), 'Within SLA', open(f) ? `Day ${days(start(f)) + 1} of ${sla(f.filing_slug)}` : 'Closed'],
  ];
  const bad = checks.filter((c) => !c[0]).length;
  const st = f.status;
  const acts = [];
  if (f.payment_status === 'awaiting' || f.payment_status === 'unpaid') acts.push(`<button class="b b-blue" type="button" data-op="paid" style="width:100%">Confirm payment received</button>`);
  if (st === 'submitted' && f.payment_status === 'paid') acts.push(`<form class="op-form" data-opform="filed"><label>Registry reference (optional)</label><div class="op-in"><input name="ref" maxlength="60" placeholder="e.g. CAC-ONL-77120"></div><button class="b b-blue" type="submit" style="width:100%">Mark filed with ${agency(f)}</button></form>`);
  if (st === 'in_review' || st === 'submitted') acts.push(`<details><summary class="b b-line" style="width:100%;justify-content:center;list-style:none">Raise a query</summary><form class="op-form" data-opform="query" style="margin-top:8px"><div class="op-in"><textarea name="q" rows="3" maxlength="2000" placeholder="What the customer needs to fix or send" required></textarea></div><button class="b b-dark b-sm" type="submit">Send query to customer</button></form></details>`);
  if (st === 'in_review') acts.push(`<details><summary class="b b-line" style="width:100%;justify-content:center;list-style:none">Approve</summary><form class="op-form" data-opform="approve" style="margin-top:8px">${['company', 'business-name'].includes(f.filing_slug) ? `<label>${f.filing_slug === 'company' ? 'RC number' : 'BN number'}</label><div class="op-in"><input name="rc" maxlength="30" required placeholder="${f.filing_slug === 'company' ? '7741029' : 'BN 3618842'}"></div>` : ''}<label>Certificate or acknowledgement (PDF or image)</label><div class="op-in" style="padding:6px 12px"><input type="file" name="cert" accept="application/pdf,image/png,image/jpeg,image/webp"></div><button class="b b-dark b-sm" type="submit">Approve and notify customer</button></form></details>`);
  if (st === 'query') acts.push(`<button class="b b-line" type="button" data-op="resume" style="width:100%">Customer fixed it · back to review</button>`);
  if (open(f)) acts.push(`<button class="b b-ghost b-sm" type="button" data-op="reject" style="color:var(--rd)">${W.opRej === f.id ? 'Click again to reject' : 'Reject'}</button>`);
  shell('queue', [['Filings queue', `${B()}queue/`], [ref(f)]], `<div class="op-case"><div style="display:flex;flex-direction:column;gap:16px;min-width:0">
      ${head(`${esc(cust(f))} · ${esc(svc(f))}`, `${ref(f)}${f.businesses?.rc_number ? ` · ${esc(rcTxt(f.businesses.rc_number))}` : ''} · submitted ${f.submitted_at ? `${days(f.submitted_at)} day${days(f.submitted_at) === 1 ? '' : 's'} ago` : '—'}${f.registry_ref ? ` · ${esc(agency(f))} ref ${esc(f.registry_ref)}` : ''}`, bad ? pill('r', 'alert', `${bad} issue${bad === 1 ? '' : 's'}`) : pill('g', 'checkc', 'All clear'))}
      ${f.query_text && st === 'query' ? `<div class="op-ban">${di('alert', 16)}<span><b>Open query:</b> ${esc(f.query_text)}</span></div>` : ''}
      <div class="op-checks"><b>Pre-check · ${checks.length} checks, ${bad} issue${bad === 1 ? '' : 's'}</b>${checks.map(([ok, t, s]) => `<div class="${ok ? '' : 'x'}">${di(ok ? 'checkc' : 'alert', 18)}<span>${esc(t)}</span><small>${esc(s)}</small></div>`).join('')}</div>
      <h2 class="op-h2">Documents</h2>
      ${tbl([['Document'], ['Person', 'hm'], ['Check'], ['']], D_.map((x) => `<tr>${td(`<div class="op-n"><b>${esc(x.name)}</b><small>${esc(x.kind || x.folder)} · ${x.verified ? 'From Encirco' : 'Uploaded by customer'}</small></div>`)}${td(esc(people.find((p_) => p_.id === x.person)?.name || '—'), 'hm')}${td(x.verified ? pill('g', 'checkc', 'Verified') : pill('a', 'eye', 'To check'))}${td(`${x.path ? `<button class="b b-ghost b-sm" type="button" data-op="view" data-path="${esc(x.path)}">View</button>` : ''}${x.verified ? '' : `<button class="b b-line b-sm" type="button" data-op="verify" data-id="${x.id}">Verify</button>`}`, 'rt')}</tr>`), 'No documents on this filing.')}
      <h2 class="op-h2">Filing details</h2><div class="op-card">${[['Service', svc(f)], ['Name', d.reserved_name || d.names?.join(' / ') || d.name || cust(f)], ['People', people.map((x) => x.name).join(', ') || '—'], ['Address', d.address ? [d.address.street, d.address.city, d.address.state].filter(Boolean).join(', ') || (d.address.mode === 'virtual' ? 'Encirco virtual office' : '—') : '—'], ['Share capital', d.share_capital ? `₦${N(String(d.share_capital).replace(/\D/g, ''))}` : '—'], ['Mode', f.mode === 'ai' ? 'Started with Encirco AI' : 'Form']].map(([k, v]) => `<div class="op-kv"><span>${k}</span><span>${esc(v)}</span></div>`).join('')}</div>
      <h2 class="op-h2">Timeline</h2><div class="op-card op-tl">${(ev.data || []).map((e) => `<div><small>${dt(e.created_at)}</small><span>${esc(e.title)}${e.detail ? `<em>${esc(e.detail)}</em>` : ''}${e.actor ? `<em>by ${esc(e.actor)}</em>` : ''}</span></div>`).join('') || '<p class="op-empty" style="padding:8px 0">No events yet.</p>'}</div>
    </div>
    <aside class="op-side"><div class="op-card"><h2>Actions</h2>${acts.join('') || '<p style="margin:0;font-size:13px;color:var(--m)">Nothing to do — this case is closed.</p>'}
      <div class="op-in"><select data-op="assign" aria-label="Assign to">${['', ...O.staff.map((s) => s.user_id)].map((u) => `<option value="${u}"${u === (f.assignee || '') ? ' selected' : ''}>${u ? esc(staffName(u)) : 'Unassigned'}</option>`).join('')}</select>${di('down', 14)}</div></div>
      <div class="op-card">${[['Customer', cust(f)], ['Contact', [p.full_name, p.phone].filter(Boolean).join(' · ') || '—'], ['Plan', p.plan ? p.plan[0].toUpperCase() + p.plan.slice(1) : '—'], ['Paid', f.payment_status === 'paid' ? `${money(f.amount_ngn || 0)} · ${f.payment_method || ''}` : f.payment_status], ['Agent', staffName(f.assignee) || 'Unassigned'], ['SLA', open(f) ? `Day ${days(start(f)) + 1} of ${sla(f.filing_slug)}` : '—']].map(([k, v]) => `<div class="op-kv"><span>${k}</span><span>${esc(v)}</span></div>`).join('')}<a class="b b-ghost b-sm" href="${B()}customer/${f.owner_id}/" data-link style="align-self:flex-start">Customer 360</a></div>
      <div class="op-card"><h2>Internal notes</h2>${(notes.data || []).map((n) => `<div class="op-note"><small>${esc(staffName(n.author) || 'Staff')} · ${age(n.created_at)}</small><p>${esc(n.body)}</p></div>`).join('')}<form class="op-form" data-opform="note"><div class="op-in"><textarea name="body" rows="2" maxlength="2000" placeholder="Add a note… only staff see these"></textarea></div><button class="b b-line b-sm" type="submit" style="align-self:flex-start">Add note</button></form></div>
    </aside></div>`, 'case');
  W.opCase = f;
}

// ---------- AD4 · Queries ----------
function queries() {
  const rows = O.f.filter((f) => f.status === 'query').sort((a, b) => new Date(a.updated_at) - new Date(b.updated_at));
  const answered = O.f.filter((f) => f.status === 'in_review' && f.query_text);
  shell('queries', [['Queries']], `${head('Queries', 'Questions raised by CAC, EFCC and the Trademarks Registry, and what the customer needs to fix. Customers answer from their filing; it comes back to review.')}
    <nav class="op-tabs"><a href="${B()}queries/" data-link aria-current="page">Open<span>${rows.length}</span></a></nav>
    ${tbl([['Case'], ['Query'], ['Raised', 'hm'], ['Agent', 'hm'], ['']], rows.map((f) => `<tr data-href="${B()}case/${f.id}/">${td(`<div class="op-n"><b>${ref(f)}</b><small>${esc(cust(f))} · ${esc(agency(f))}</small></div>`)}${td(`<span style="white-space:normal">${esc(f.query_text || '—')}</span>`)}${td(`<span style="color:${days(f.updated_at) >= 5 ? 'var(--rd)' : days(f.updated_at) >= 2 ? 'var(--am)' : 'inherit'}">${age(f.updated_at)} ago</span>`, 'hm')}${td(who(f.assignee), 'hm')}${td(`<a class="b b-line b-sm" href="${B()}case/${f.id}/" data-link>Open</a>`, 'rt')}</tr>`), 'No open queries.')}
    ${answered.length ? `<div class="op-ban grey">${di('info', 16)}<span>${answered.length} case${answered.length === 1 ? ' has' : 's have'} an answered query back in review.</span></div>` : ''}`);
}

// ---------- AD5 · KYC review ----------
async function kyc(docId) {
  const { data, error } = await sb.from('enc_documents').select('*').in('kind', ['nin', 'photo', 'signature', 'id']).eq('verified', false).order('created_at').limit(300);
  if (error) throw error;
  const byP = new Map();
  for (const x of (data || []).filter((d) => d.filing_id)) { const k = `${x.filing_id}:${x.person}`; if (!byP.has(k)) byP.set(k, []); byP.get(k).push(x); }
  const groups = [...byP.values()]; W.opKyc = groups.length;
  const cur = groups.find((g) => g.some((x) => x.id === docId)) || groups[0];
  const fOf = (g) => O.f.find((f) => f.id === g[0].filing_id);
  const pName = (g) => { const f = fOf(g); const ds = f?.data?.directors || f?.data?.proprietors || []; const p = ds.find((x) => x.id === g[0].person); return p ? `${p.first || ''} ${p.last || ''}`.trim() || p.name : g[0].person || 'Person'; };
  let panel = '<div class="op-card"><p class="op-empty">Nothing waiting for review.</p></div>';
  if (cur) {
    const f = fOf(cur), nm = pName(cur);
    const urls = await Promise.all(cur.map((x) => (x.path ? sb.storage.from('enc-vault').createSignedUrl(x.path, 600).then((r) => r.data?.signedUrl).catch(() => null) : null)));
    panel = `<div class="op-card">${head(esc(nm), `${f ? `${esc(cust(f))} · ${ref(f)}` : 'Filing'}`, pill('a', 'eye', `${cur.length} to check`))}
      <div class="op-ph">${cur.map((x, i) => `<figure><div class="im">${urls[i] && /^image\//.test(x.mime || '') ? `<img src="${esc(urls[i])}" alt="${esc(x.kind)}">` : urls[i] ? `<a href="${esc(urls[i])}" target="_blank" rel="noopener">Open PDF</a>` : 'No file'}</div><b>${esc({ nin: 'NIN slip or card', photo: 'Passport photo', signature: 'Signature', id: 'ID document' }[x.kind] || x.kind)}</b><small>${esc(x.name)} · ${short(x.created_at)}</small></figure>`).join('')}</div>
      <div class="op-ban grey">${di('info', 16)}<span>NIN isn’t checked against NIMC automatically yet. Compare the name and photo by eye; ask for a new upload if anything is unclear.</span></div>
      <div class="op-bar" style="justify-content:flex-end"><button class="b b-line b-sm" type="button" data-op="kycask" data-ids="${cur.map((x) => x.id).join(',')}" data-name="${esc(nm)}">Ask for new documents</button><button class="b b-blue b-sm" type="button" data-op="kycok" data-ids="${cur.map((x) => x.id).join(',')}" data-name="${esc(nm)}">Approve</button></div></div>`;
  }
  shell('kyc', [['KYC reviews'], ...(cur ? [[pName(cur)]] : [])], `<div class="op-kyc"><div class="op-q"><h2 class="op-h2">${groups.length} waiting</h2>${groups.map((g) => { const f = fOf(g); return `<a href="${B()}kyc/${g[0].id}/" data-link${g === cur ? ' aria-current="page"' : ''}><span class="op-av l">${ini(pName(g))}</span><span><b>${esc(pName(g))}</b><small>${f ? esc(cust(f)) : ''} · ${g.length} document${g.length === 1 ? '' : 's'}</small></span></a>`; }).join('') || '<p class="op-empty">All clear.</p>'}</div><div>${panel}</div></div>`, 'case');
}

// ---------- AD6 · Customers & AD7/AD14 · Customer 360 ----------
async function customers() {
  const { data, error } = await sb.rpc('enc_admin_customers'); if (error) throw error;
  const bz = (await sb.from('enc_businesses').select('id, owner_id, name, kind, status, rc_number')).data || [];
  O.cust = data || []; O.biz = bz;
  const fl = W.opCf || 'all', q = (W.opCq || '').toLowerCase();
  const health = (u) => { const fs = O.f.filter((f) => f.owner_id === u.user_id); return fs.some((f) => f.status === 'query') ? ['p', 'Query open'] : fs.some((f) => f.payment_status === 'awaiting') ? ['a', 'Payment to confirm'] : fs.some(late) ? ['r', 'Over SLA'] : ['g', 'Good']; };
  let rows = O.cust;
  if (fl === 'growth' || fl === 'firms') rows = rows.filter((u) => u.plan === fl);
  if (fl === 'risk') rows = rows.filter((u) => health(u)[0] !== 'g');
  if (q) rows = rows.filter((u) => `${u.full_name} ${u.email} ${u.workspace_name} ${bz.filter((b) => b.owner_id === u.user_id).map((b) => `${b.name} ${b.rc_number}`).join(' ')}`.toLowerCase().includes(q));
  shell('customers', [['Customers']], `${head('Customers', `${N(O.cust.length)} workspaces · ${N(bz.length)} businesses`, `<button class="b b-line b-sm" type="button" data-op="ccsv">${di('download', 14)}Export</button>`)}
    <div class="op-bar">${[['all', 'All'], ['growth', 'Growth'], ['firms', 'Firms'], ['risk', 'Needs attention']].map(([k, t]) => `<button class="op-chip" type="button" data-op="cf" data-v="${k}" aria-pressed="${fl === k}">${t}</button>`).join('')}<label class="op-search">${di('search', 14)}<input data-opcq value="${esc(W.opCq || '')}" placeholder="Name, email, RC or BN…" aria-label="Search customers"></label></div>
    ${tbl([['Workspace'], ['Businesses', 'hm'], ['Plan', 'hm'], ['Open filings', 'hm'], ['Paid to date', 'hm'], ['Health'], ['Joined', 'hm']], rows.slice(0, 300).map((u) => { const fs = O.f.filter((f) => f.owner_id === u.user_id), h = health(u); return `<tr data-href="${B()}customer/${u.user_id}/">${td(`<div class="op-n"><b>${esc(u.workspace_name || u.full_name || u.email)}</b><small>${esc(u.email)}</small></div>`)}${td(bz.filter((b) => b.owner_id === u.user_id).length, 'hm')}${td(esc((u.plan || 'starter')[0].toUpperCase() + (u.plan || 'starter').slice(1)), 'hm')}${td(fs.filter(open).length, 'hm')}${td(money(fs.filter((f) => f.payment_status === 'paid').reduce((s, f) => s + (f.amount_ngn || 0), 0)), 'hm')}${td(pill(h[0], h[0] === 'g' ? 'checkc' : 'alert', h[1]))}${td(new Date(u.created_at).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }), 'hm')}</tr>`; }), 'No customers match.')}`);
}
async function customer(uid, tab = 'businesses') {
  if (!O.cust) { const { data } = await sb.rpc('enc_admin_customers'); O.cust = data || []; O.biz = (await sb.from('enc_businesses').select('id, owner_id, name, kind, status, rc_number')).data || []; }
  const u = O.cust.find((x) => x.user_id === uid);
  if (!u) return shell('customers', [['Customers', `${B()}customers/`], ['Not found']], '<p>Customer not found.</p>');
  const bz = O.biz.filter((b) => b.owner_id === uid), fs = O.f.filter((f) => f.owner_id === uid), paid = fs.filter((f) => f.payment_status === 'paid');
  const tot = paid.reduce((s, f) => s + (f.amount_ngn || 0), 0), gov = paid.reduce((s, f) => s + Math.min(f.amount_ngn || 0, price(f.filing_slug).gov_fee_ngn || 0), 0);
  const tabs = [['businesses', 'Businesses', bz.length], ['filings', 'Filings', fs.length], ['payments', 'Payments', paid.length]];
  const body = tab === 'filings' ? tbl([['Ref'], ['Service'], ['Status'], ['Updated', 'hm']], fs.map((f) => `<tr data-href="${B()}case/${f.id}/">${td(ref(f), 'mono')}${td(esc(svc(f)))}${td(stPill(f))}${td(short(f.updated_at), 'hm')}</tr>`), 'No filings.')
    : tab === 'payments' ? tbl([['Date'], ['For'], ['Method', 'hm'], ['Amount', 'rt']], paid.map((f) => `<tr data-href="${B()}case/${f.id}/">${td(short(f.paid_at))}${td(`${esc(svc(f))} · ${ref(f)}`)}${td(esc(f.payment_method || '—'), 'hm')}${td(money(f.amount_ngn || 0), 'rt')}</tr>`), 'No payments.')
      : tbl([['Business'], ['Type', 'hm'], ['Status'], ['Open filings', 'hm']], bz.map((b) => `<tr>${td(`<div class="op-n"><b>${esc(shortCo(b.name))}</b><small>${esc(b.rc_number ? rcTxt(b.rc_number) : 'Not registered yet')}</small></div>`)}${td(b.kind === 'company' ? 'Private company' : 'Business name', 'hm')}${td(b.status === 'registered' ? pill('g', 'checkc', 'Registered') : pill('b', 'clock', 'Registering'))}${td(fs.filter((f) => f.business_id === b.id && open(f)).length, 'hm')}</tr>`), 'No businesses.');
  shell('customers', [['Customers', `${B()}customers/`], [u.workspace_name || u.full_name || u.email]], `${head(esc(u.workspace_name || u.full_name || u.email), `Owner ${esc(u.full_name || '—')} · ${esc(u.email)}${u.phone ? ` · ${esc(u.phone)}` : ''} · ${esc((u.plan || 'starter')[0].toUpperCase() + (u.plan || 'starter').slice(1))} plan since ${new Date(u.created_at).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })}`, `<a class="b b-line b-sm" href="mailto:${esc(u.email)}">${di('message', 14)}Email</a>`)}
    <div class="op-kpis">${kpi('Businesses', bz.length, `${bz.filter((b) => b.kind === 'company').length} Ltd · ${bz.filter((b) => b.kind !== 'company').length} business name`)}${kpi('Filings', fs.length, `${fs.filter(open).length} open · ${fs.filter((f) => f.status === 'approved').length} done`)}${kpi('Lifetime spend', money(tot), `Fees ${big(tot - gov)} · Govt ${big(gov)}`)}${kpi('Last activity', fs[0] ? short(fs[0].updated_at) : '—', fs[0] ? `${esc(svc(fs[0]))} · ${fs[0].status}` : 'No filings yet')}</div>
    <nav class="op-tabs">${tabs.map(([k, t, n]) => `<a href="${B()}customer/${uid}/${k === 'businesses' ? '' : k + '/'}" data-link${k === tab ? ' aria-current="page"' : ''}>${t}<span>${n}</span></a>`).join('')}</nav>${body}`);
}

// ---------- AD8 · Payments ----------
function payments(tab = 'confirm') {
  const t = today(), fs = O.f;
  const paidT = fs.filter((f) => f.payment_status === 'paid' && f.paid_at && iso(f.paid_at) === t);
  const aw = fs.filter((f) => f.payment_status === 'awaiting'), ref_ = fs.filter((f) => f.payment_status === 'refunded'), paid = fs.filter((f) => f.payment_status === 'paid');
  const gov = paid.filter((f) => f.status !== 'approved' && f.status !== 'rejected').reduce((s, f) => s + Math.min(f.amount_ngn || 0, price(f.filing_slug).gov_fee_ngn || 0), 0);
  const rows = tab === 'paid' ? paid : tab === 'refunded' ? ref_ : aw;
  const canRefund = ['admin', 'finance'].includes(O.me.role);
  shell('payments', [['Payments']], `${head('Payments', 'Filing payments customers have made or told us about. No payment provider is connected yet, so finance confirms each transfer here.')}
    <div class="op-kpis">${kpi('Collected today', big(paidT.reduce((s, f) => s + (f.amount_ngn || 0), 0)), `${paidT.length} payment${paidT.length === 1 ? '' : 's'}`)}${kpi('Government fees held', big(gov), 'For filings not yet approved')}${kpi('To confirm', aw.length, aw.length ? money(aw.reduce((s, f) => s + (f.amount_ngn || 0), 0)) : 'None waiting', aw.length ? 'a' : '')}${kpi('Refunded', ref_.length, ref_.length ? money(ref_.reduce((s, f) => s + (f.amount_ngn || 0), 0)) : 'None')}</div>
    <nav class="op-tabs">${[['confirm', 'To confirm', aw.length], ['paid', 'Paid', paid.length], ['refunded', 'Refunded', ref_.length]].map(([k, tt, n]) => `<a href="${B()}payments/${k === 'confirm' ? '' : k + '/'}" data-link${k === tab ? ' aria-current="page"' : ''}>${tt}<span>${n}</span></a>`).join('')}</nav>
    ${tbl([['Ref'], ['Customer'], ['For', 'hm'], ['Method', 'hm'], ['Amount'], ['When', 'hm'], ['']], rows.map((f) => `<tr>${td(ref(f), 'mono')}${td(nameCell(f))}${td(esc(svc(f)), 'hm')}${td(esc(f.payment_method || '—'), 'hm')}${td(money(f.amount_ngn || 0))}${td(f.paid_at ? short(f.paid_at) : age(f.updated_at) + ' ago', 'hm')}${td(tab === 'confirm' ? `<button class="b b-blue b-sm" type="button" data-op="confirm" data-id="${f.id}">Confirm received</button>` : tab === 'paid' && canRefund && f.status !== 'approved' ? `<button class="b b-ghost b-sm" type="button" data-op="refund" data-id="${f.id}">${W.opRef === f.id ? 'Click again to mark refunded' : 'Mark refunded'}</button>` : `<a class="b b-ghost b-sm" href="${B()}case/${f.id}/" data-link>Open</a>`, 'rt')}</tr>`), tab === 'confirm' ? 'No payments waiting for confirmation.' : 'Nothing here.')}
    <div class="op-ban grey">${di('info', 16)}<span>Government fees already paid to an agency can’t be refunded. “Mark refunded” records a refund you’ve paid out from the bank; it doesn’t move money. Only finance and admins can mark refunds.</span></div>`);
}

// ---------- AD9 · Services & pricing ----------
async function pricing() {
  const { data, error } = await sb.from('enc_filing_prices').select('*').order('sort'); if (error) throw error;
  const formula = ['annual-returns', 'share-capital', 'trademark'];
  const ad = isAdmin();
  shell('pricing', [['Services & pricing']], `${head('Services & pricing', 'What customers see at checkout. Changing a fee rewrites that service’s receipt lines as service fee, government fee and VAT.')}
    ${tbl([['Service'], ['Govt fee'], ['Encirco fee'], ['VAT', 'hm'], ['Customer pays'], ['SLA', 'hm'], ['Live'], ['']], (data || []).map((p) => `<tr data-slug="${p.slug}">${td(`<div class="op-n"><b>${esc(p.service)}</b><small>${esc(p.slug)}${formula.includes(p.slug) ? ' · priced by formula' : ''}</small></div>`)}${td(ad && !formula.includes(p.slug) ? `<div class="op-in" style="width:110px"><span>₦</span><input name="gov" inputmode="numeric" value="${p.gov_fee_ngn}" aria-label="Government fee"></div>` : money(p.gov_fee_ngn))}${td(ad && !formula.includes(p.slug) ? `<div class="op-in" style="width:110px"><span>₦</span><input name="fee" inputmode="numeric" value="${p.encirco_fee_ngn}" aria-label="Encirco fee"></div>` : money(p.encirco_fee_ngn))}${td(money(p.vat_ngn), 'hm')}${td(`<b style="font-weight:500;color:var(--k)">${formula.includes(p.slug) ? 'From ' : ''}${money(p.total_ngn)}</b>`)}${td(ad ? `<div class="op-in" style="width:110px"><input name="time" value="${esc(p.typical_time)}" aria-label="Turnaround"></div>` : esc(p.typical_time), 'hm')}${td(`<input class="dk-toggle" type="checkbox" name="live"${p.published ? ' checked' : ''}${ad ? '' : ' disabled'} aria-label="Live">`)}${td(ad ? `<button class="b b-line b-sm" type="button" data-op="price" data-slug="${p.slug}">Save</button>` : '', 'rt')}</tr>`), 'No services.')}
    <div class="op-ban">${di('info', 16)}<span>${ad ? 'VAT is 7.5% of the Encirco fee and is worked out when you save. Annual returns, share capital and trademarks are priced by formula, so only their turnaround and live status change here.' : 'Only admins can change prices.'}</span></div>`);
}

// ---------- AD10 · Team ----------
function team() {
  const st = O.staff;
  const openN = (u) => O.f.filter((f) => f.assignee === u && open(f)).length;
  const turn = (u) => { const xs = O.f.filter((f) => f.assignee === u && f.status === 'approved' && f.submitted_at); return xs.length ? `${(xs.reduce((s, f) => s + (new Date(f.updated_at) - new Date(f.submitted_at)) / 864e5, 0) / xs.length).toFixed(1)} days` : '—'; };
  shell('team', [['Team & roles']], `${head('Team', `${st.length} people · ${st.filter((s) => s.on_shift).length} on shift · ${st.length ? Math.round(O.f.filter(open).length / st.length) : 0} open cases each on average`)}
    ${tbl([['Agent'], ['Role'], ['Specialty', 'hm'], ['Open cases'], ['Avg turnaround', 'hm'], ['Status']], st.map((s) => `<tr>${td(`<span class="op-who"><span class="op-av">${ini(s.name)}</span>${esc(s.name)}${s.user_id === O.me.user_id ? ' (you)' : ''}</span>`)}${td(esc(s.title || s.role[0].toUpperCase() + s.role.slice(1)))}${td(esc(s.specialty || '—'), 'hm')}${td(`<b style="font-weight:500;color:var(--k)">${openN(s.user_id)}</b>`)}${td(turn(s.user_id), 'hm')}${td(s.user_id === O.me.user_id ? `<label style="display:inline-flex;align-items:center;gap:8px"><input class="dk-toggle" type="checkbox" data-op="shift"${s.on_shift ? ' checked' : ''} aria-label="On shift">${s.on_shift ? 'On shift' : 'Off'}</label>` : s.on_shift ? pill('g', 'checkc', 'On shift') : pill('', 'clock', 'Off'))}</tr>`), 'No staff yet.')}
    ${isAdmin() ? `<div class="op-card"><h2>Add a teammate</h2><p style="margin:0;font-size:13px;color:var(--m)">They need an Encirco account first. Adding them gives access to every customer’s filings and documents.</p><form class="op-bar" data-opform="staff" style="align-items:stretch"><div class="op-in" style="flex:1 1 200px"><input name="email" type="email" required placeholder="Email they sign in with"></div><div class="op-in" style="flex:1 1 160px"><input name="name" required maxlength="80" placeholder="Full name"></div><div class="op-in" style="flex:0 1 140px"><select name="role">${['agent', 'finance', 'support', 'admin'].map((r) => `<option value="${r}">${r[0].toUpperCase() + r.slice(1)}</option>`).join('')}</select></div><div class="op-in" style="flex:1 1 160px"><input name="specialty" maxlength="120" placeholder="Specialty (optional)"></div><button class="b b-dark b-sm" type="submit">Add</button></form></div>` : ''}
    <div class="op-ban grey">${di('info', 16)}<span>Every staff action on a case is written to the audit log. Customers’ documents are visible to all staff; per-case access limits are on the roadmap.</span></div>`);
}

// ---------- AD11 · Audit log ----------
async function auditView() {
  const kind = W.opAk || '', q = (W.opAq || '').toLowerCase();
  let qy = sb.from('enc_audit').select('*').order('at', { ascending: false }).limit(300);
  if (kind) qy = qy.eq('actor_kind', kind);
  const { data, error } = await qy; if (error) throw error;
  const rows = (data || []).filter((a) => !q || `${a.action} ${a.actor_name} ${a.ref}`.toLowerCase().includes(q));
  O.auditRows = rows;
  shell('audit', [['Audit log']], `${head('Audit log', 'Staff actions in this console, and every status and payment change on a filing.', `<button class="b b-line b-sm" type="button" data-op="acsv">${di('download', 14)}Export</button>`)}
    <div class="op-bar">${[['', 'All actors'], ['staff', 'Staff'], ['customer', 'Customers'], ['system', 'System']].map(([k, t]) => `<button class="op-chip" type="button" data-op="ak" data-v="${k}" aria-pressed="${kind === k}">${t}</button>`).join('')}<label class="op-search">${di('search', 14)}<input data-opaq value="${esc(W.opAq || '')}" placeholder="Search by case, person, action…" aria-label="Search the audit log"></label></div>
    ${tbl([['Time'], ['Actor'], ['Action'], ['Case', 'hm']], rows.map((a) => `<tr${a.filing_id ? ` data-href="${B()}case/${a.filing_id}/"` : ''}>${td(dt(a.at), 'mono')}${td(`<span class="op-who"><span class="op-av">${a.actor_kind === 'system' ? 'S' : ini(a.actor_name)}</span>${esc(a.actor_name || (a.actor_kind === 'system' ? 'System' : a.actor_kind === 'customer' ? 'Customer' : 'Staff'))}</span>`)}${td(`<span style="white-space:normal">${esc(a.action)}</span>`)}${td(esc(a.ref || '—'), 'hm mono')}</tr>`), 'Nothing logged yet.')}`);
}

// ---------- AD21 · Name desk ----------
async function names(id) {
  const { data, error } = await sb.from('enc_name_checks').select('*').in('status', ['queued', 'checking']).order('timer_started_at'); if (error) throw error;
  const xs = data || []; W.opNames = xs.length;
  const left = (c) => Math.max(0, 300 - Math.floor((Date.now() - new Date(c.timer_started_at || c.created_at)) / 1000));
  const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const cur = xs.find((c) => c.id === id) || xs[0];
  const fOf = (c) => O.f.find((f) => f.id === c.filing_id);
  const RESTRICT = /\b(federal|national|nigeria|government|state|bank|insurance|holding|group|pay|payments|microfinance|pharma|chartered|cooperative|trust)\b/i;
  const today_ = O.f.length ? null : null; void today_;
  let panel = '<div class="op-card"><p class="op-empty">No names waiting. Paid requests appear here with a 5-minute timer.</p></div>';
  if (cur) {
    const flags = cur.names.map((n) => [n, n.match(RESTRICT)?.[0]]);
    panel = `<div class="op-card"><div class="op-h"><div class="t"><h1 style="font-size:16px;font-weight:500">${esc(cur.names[0])} ${esc(cur.suffix)}</h1><p>${fOf(cur) ? `${ref(fOf(cur))} · ${esc(svc(fOf(cur)))}` : 'Name check'} · attempt ${cur.attempts}</p></div><span class="op-t${left(cur) < 60 ? ' u' : ''}" data-opt="${cur.id}">${mmss(left(cur))}</span></div>
      ${flags.some(([, w]) => w) ? `<div class="op-ban">${di('alert', 16)}<span>${flags.filter(([, w]) => w).map(([n, w]) => `“${esc(w)}” in ${esc(n)} may need consent or be restricted`).join('; ')}.</span></div>` : ''}
      <div class="op-bar"><a class="b b-line b-sm" href="https://search.cac.gov.ng/home" target="_blank" rel="noopener">${di('external', 14)}Search the CAC register</a><button class="b b-ghost b-sm" type="button" data-op="checking" data-id="${cur.id}"${cur.status === 'checking' ? ' disabled' : ''}>${cur.status === 'checking' ? `Checking · ${esc(cur.agent_name || '')}` : 'I’m checking this'}</button></div>
      <form class="op-form" data-opform="reserve" data-id="${cur.id}"><label>Available — reserve</label><div class="op-opts">${cur.names.map((n, i) => `<label><input type="radio" name="name" value="${esc(n)} ${esc(cur.suffix)}"${i ? '' : ' checked'}>${esc(n)} ${esc(cur.suffix)}</label>`).join('')}</div><div class="op-in"><input name="no" maxlength="40" placeholder="CAC reservation number"></div><button class="b b-line" type="submit">Reserve name</button></form>
      <form class="op-form" data-opform="nquery" data-id="${cur.id}"><label>Not available — reason</label><div class="op-in"><select name="why"><option>Too similar to an existing name</option><option>Contains a restricted word</option><option>Needs consent from a regulator</option><option>Offensive or misleading</option></select>${di('down', 14)}</div><div class="op-in"><input name="detail" maxlength="400" placeholder="Details, e.g. the existing name and RC"></div><label>Suggestions to send (up to 3)</label><div class="op-in"><input name="s1" maxlength="160"></div><div class="op-in"><input name="s2" maxlength="160"></div><div class="op-in"><input name="s3" maxlength="160"></div><button class="b b-dark" type="submit">Query and stop timer</button><small style="font-size:12px;color:var(--f)">The customer sees the reason and suggestions on their filing.</small></form></div>`;
  }
  shell('names', [['Name desk']], `${head('Name desk', 'Only paid requests land here — the 5-minute timer starts when payment clears. You confirm or query.')}
    <div class="op-names"><div class="op-nq">${xs.map((c) => { const f = fOf(c); return `<a href="${B()}names/${c.id}/" data-link${c === cur ? ' aria-current="page"' : ''}><span class="op-t${left(c) < 60 ? ' u' : ''}" data-opt="${c.id}">${mmss(left(c))}</span><span class="n"><b>${esc(c.names.join('  ·  alt: '))}</b><small>${f ? esc(cust(f)) : 'Customer'} · ${c.status === 'checking' ? `checking · ${esc(c.agent_name || '')}` : 'queued'}</small></span>${pill('g', 'checkc', 'Paid')}</a>`; }).join('') || '<p class="op-empty">Queue empty.</p>'}</div>${panel}</div>`, 'case');
  O.nameRows = xs;
  clearInterval(W.opTick);
  W.opTick = setInterval(() => { if (!/\/ops\/names/.test(location.pathname)) return clearInterval(W.opTick); for (const el of $$('[data-opt]')) { const c = O.nameRows.find((x) => x.id === el.dataset.opt); if (c) { const l = left(c); el.textContent = mmss(l); el.classList.toggle('u', l < 60); } } }, 1000);
}

// ---------- Not built yet (Flow 10, second part) ----------
const SOON = { insights: ['CX insights', 'Trends in what customers ask, where they drop off and how they rate us.'], inbox: ['Inbox', 'Customer messages from email and the AI thread in one place.'], emails: ['Emails', 'Every email Encirco sends, with templates and delivery status.'], automations: ['Automations', 'Rules that move cases, send reminders and assign agents.'], handoffs: ['Partner handoffs', 'Cases passed to banks, lawyers and accountants, and their status.'], partners: ['Partners & API', 'Partner accounts, API keys and usage.'], cms: ['Website & CMS', 'Edit encir.co pages, posts and announcement bars.'] };
function soon(k) { const [t, s] = SOON[k]; shell(k, [[t]], `${head(t, s)}<div class="op-ban">${di('clock', 16)}<span>This part of the console is being built next. Everything above it in the sidebar works today.</span></div>`); }

// ---------- Routes ----------
FLOW_ROUTES.unshift(
  [/^\/dashboard\/ops\/?$/, () => view('', overview), 'more'],
  [/^\/dashboard\/ops\/queue\/?$/, () => view('queue', () => queue('ready')), 'more'],
  [/^\/dashboard\/ops\/queue\/(waiting|submitted|approved)\/?$/, (t) => view('queue', () => queue(t)), 'more'],
  [/^\/dashboard\/ops\/workbench\/?$/, () => view('workbench', () => queue('ready', true)), 'more'],
  [/^\/dashboard\/ops\/case\/([0-9a-f-]{36})\/?$/, (id) => view('queue', () => caseView(id)), 'more'],
  [/^\/dashboard\/ops\/queries\/?$/, () => view('queries', queries), 'more'],
  [/^\/dashboard\/ops\/kyc\/?$/, () => view('kyc', () => kyc()), 'more'],
  [/^\/dashboard\/ops\/kyc\/([0-9a-f-]{36})\/?$/, (id) => view('kyc', () => kyc(id)), 'more'],
  [/^\/dashboard\/ops\/customers\/?$/, () => view('customers', customers), 'more'],
  [/^\/dashboard\/ops\/customer\/([0-9a-f-]{36})\/?$/, (id) => view('customers', () => customer(id)), 'more'],
  [/^\/dashboard\/ops\/customer\/([0-9a-f-]{36})\/(filings|payments)\/?$/, (id, t) => view('customers', () => customer(id, t)), 'more'],
  [/^\/dashboard\/ops\/payments\/?$/, () => view('payments', () => payments('confirm')), 'more'],
  [/^\/dashboard\/ops\/payments\/(paid|refunded)\/?$/, (t) => view('payments', () => payments(t)), 'more'],
  [/^\/dashboard\/ops\/pricing\/?$/, () => view('pricing', pricing), 'more'],
  [/^\/dashboard\/ops\/team\/?$/, () => view('team', team), 'more'],
  [/^\/dashboard\/ops\/audit\/?$/, () => view('audit', auditView), 'more'],
  [/^\/dashboard\/ops\/names\/?$/, () => view('names', () => names()), 'more'],
  [/^\/dashboard\/ops\/names\/([0-9a-f-]{36})\/?$/, (id) => view('names', () => names(id)), 'more'],
  [/^\/dashboard\/ops\/(insights|inbox|emails|automations|handoffs|partners|cms)\/?$/, (k) => view(k, () => soon(k)), 'more'],
);

// ---------- Events ----------
const onO = () => /\/dashboard\/ops\b/.test(location.pathname);
const rerender = () => C().render?.();
const csv = (name, rows) => { const s = rows.map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n'); const u = URL.createObjectURL(new Blob([s], { type: 'text/csv' })); const a = document.createElement('a'); a.href = u; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 3000); };
document.addEventListener('click', async (e) => {
  if (!onO()) return;
  const tr = e.target.closest('.op-tbl tr[data-href]');
  if (tr && !e.target.closest('a,button,input,select,label')) return C().go(tr.dataset.href);
  const b = e.target.closest('[data-op]'); if (!b || b.tagName === 'SELECT' || b.type === 'checkbox') return;
  const a = b.dataset.op, f = W.opCase;
  const run = async (fn, ok) => { b.disabled = true; try { await fn(); if (ok) C().toast(ok); O.loaded = 0; rerender(); } catch (err) { b.disabled = false; C().toast(friendly(err)); } };
  if (a === 'svc') { W.opSvc = b.dataset.v; return rerender(); }
  if (a === 'cf') { W.opCf = b.dataset.v; return rerender(); }
  if (a === 'ak') { W.opAk = b.dataset.v; return rerender(); }
  if (a === 'csv') return csv(`encirco-queue-${today()}.csv`, [['Ref', 'Customer', 'Service', 'Status', 'Payment', 'Amount', 'Agent', 'Submitted'], ...O.f.filter(open).map((x) => [ref(x), cust(x), svc(x), x.status, x.payment_status, x.amount_ngn, staffName(x.assignee), x.submitted_at])]);
  if (a === 'ccsv') return csv(`encirco-customers-${today()}.csv`, [['Workspace', 'Name', 'Email', 'Phone', 'Plan', 'Joined'], ...(O.cust || []).map((u) => [u.workspace_name, u.full_name, u.email, u.phone, u.plan, u.created_at])]);
  if (a === 'acsv') return csv(`encirco-audit-${today()}.csv`, [['Time', 'Actor', 'Kind', 'Action', 'Ref'], ...(O.auditRows || []).map((x) => [x.at, x.actor_name, x.actor_kind, x.action, x.ref])]);
  if (a === 'assignall') return run(async () => { const xs = O.f.filter((x) => QT[0][2](x) && !x.assignee); for (const x of xs) await upd(x, { assignee: O.me.user_id }, `Assigned to ${O.me.name}`); }, 'Assigned to you.');
  if (a === 'paid' && f) return run(async () => { await upd(f, { payment_status: 'paid', paid_at: new Date().toISOString() }, `Confirmed payment ${money(f.amount_ngn || 0)}`); }, 'Payment confirmed.');
  if (a === 'confirm') { const x = O.f.find((y) => y.id === b.dataset.id); return run(() => upd(x, { payment_status: 'paid', paid_at: new Date().toISOString() }, `Confirmed payment ${money(x.amount_ngn || 0)}`), 'Payment confirmed.'); }
  if (a === 'refund') { const x = O.f.find((y) => y.id === b.dataset.id); if (W.opRef !== x.id) { W.opRef = x.id; return rerender(); } W.opRef = null; return run(async () => { await upd(x, { payment_status: 'refunded' }, `Marked refunded ${money(x.amount_ngn || 0)}`); await event(x, 'payment', 'Refund sent', `${money(x.amount_ngn || 0)} refunded by Encirco`); }, 'Marked refunded.'); }
  if (a === 'resume' && f) return run(async () => { await upd(f, { status: 'in_review' }, 'Query resolved · back to review'); await event(f, 'review', 'Back in review', 'Your filing agent is checking your answer.'); }, 'Back in review.');
  if (a === 'reject' && f) { if (W.opRej !== f.id) { W.opRej = f.id; return rerender(); } W.opRej = null; return run(async () => { await upd(f, { status: 'rejected' }, 'Rejected'); await event(f, 'rejected', `${agency(f)} didn’t accept this filing`, 'Your filing agent will explain what to do next.'); }, 'Rejected.'); }
  if (a === 'verify') return run(async () => { const { error } = await sb.from('enc_documents').update({ verified: true }).eq('id', b.dataset.id); if (error) throw error; await audit('Verified a document', f); }, 'Verified.');
  if (a === 'view') { const w = window.open('', '_blank'); try { const { data, error } = await sb.storage.from('enc-vault').createSignedUrl(b.dataset.path, 300); if (error) throw error; w.location = data.signedUrl; } catch (err) { w?.close(); C().toast(friendly(err)); } return; }
  if (a === 'kycok' || a === 'kycask') {
    const ids = b.dataset.ids.split(','), nm = b.dataset.name;
    return run(async () => {
      const { data: docs } = await sb.from('enc_documents').select('id, filing_id, kind').in('id', ids);
      const fl = O.f.find((x) => x.id === docs?.[0]?.filing_id);
      if (a === 'kycok') { const { error } = await sb.from('enc_documents').update({ verified: true }).in('id', ids); if (error) throw error; await audit(`Approved KYC · ${nm}`, fl); }
      else if (fl) { await upd(fl, { status: 'query', query_text: `Please upload clearer identity documents for ${nm} (${docs.map((x) => x.kind).join(', ')}).` }, `KYC · asked for new documents for ${nm}`); await event(fl, 'query', 'Your filing agent needs something', `Please upload clearer identity documents for ${nm}.`); }
    }, a === 'kycok' ? 'Approved.' : 'Customer asked for new documents.');
  }
  if (a === 'checking') return run(async () => { const { error } = await sb.from('enc_name_checks').update({ status: 'checking', agent: O.me.user_id, agent_name: O.me.name }).eq('id', b.dataset.id); if (error) throw error; });
  if (a === 'price') {
    const r = b.closest('tr'), v = (n) => r.querySelector(`[name=${n}]`);
    return run(async () => { const { error } = await sb.rpc('enc_admin_set_price', { p_slug: b.dataset.slug, p_gov: Number(String(v('gov')?.value ?? '').replace(/\D/g, '')) || 0, p_fee: Number(String(v('fee')?.value ?? '').replace(/\D/g, '')) || 0, p_time: v('time')?.value || '', p_live: !!v('live')?.checked }); if (error) throw error; }, 'Price saved.');
  }
});
document.addEventListener('change', async (e) => {
  if (!onO()) return;
  const t = e.target;
  if (t.matches('select[data-op=assign]') && W.opCase) { try { await upd(W.opCase, { assignee: t.value || null }, t.value ? `Assigned to ${staffName(t.value)}` : 'Unassigned'); C().toast('Assigned.'); rerender(); } catch (err) { C().toast(friendly(err)); } }
  if (t.matches('[data-op=shift]')) { const { error } = await sb.from('enc_staff').update({ on_shift: t.checked }).eq('user_id', O.me.user_id); if (error) return C().toast(friendly(error)); O.me.on_shift = t.checked; rerender(); }
});
let qT;
document.addEventListener('input', (e) => {
  const t = e.target; if (!onO()) return;
  const key = t.matches('[data-opf]') ? 'opF' : t.matches('[data-opcq]') ? 'opCq' : t.matches('[data-opaq]') ? 'opAq' : null;
  if (!key) return;
  W[key] = t.value; clearTimeout(qT);
  qT = setTimeout(() => { const sel = `[data-${key.replace('op', 'op').toLowerCase()}]`; rerender(); setTimeout(() => { const i = $(sel); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 30); }, 250);
});
document.addEventListener('keydown', (e) => {
  if (e.target.matches?.('[data-opq]') && e.key === 'Enter') {
    const q = e.target.value.trim().toLowerCase(); if (!q) return;
    const hit = O.f.find((f) => ref(f).toLowerCase() === q || ref(f).toLowerCase().includes(q) || (f.businesses?.rc_number || '').toLowerCase().includes(q.replace(/^rc\s*/, '')) || cust(f).toLowerCase().includes(q));
    if (hit) return C().go(`${B()}case/${hit.id}/`);
    W.opCq = e.target.value; C().go(`${B()}customers/`);
  }
});
document.addEventListener('submit', async (e) => {
  const fm = e.target; if (!fm.matches('[data-opform]')) return;
  e.preventDefault();
  const k = fm.dataset.opform, fd = new FormData(fm), f = W.opCase, btn = $('button[type=submit]', fm);
  if (btn) btn.disabled = true;
  try {
    if (k === 'filed') { await upd(f, { status: 'in_review', registry_ref: String(fd.get('ref') || '').trim() || null }, `Filed with ${agency(f)}`); await event(f, 'submitted', `Filed with ${agency(f)}`, fd.get('ref') ? `Reference ${fd.get('ref')}` : null); C().toast(`Marked filed with ${agency(f)}.`); }
    if (k === 'query') { const q = String(fd.get('q') || '').trim(); if (q.length < 3) throw new Error('Write the query.'); await upd(f, { status: 'query', query_text: q }, 'Raised a query'); await event(f, 'query', 'Your filing agent needs something', q); C().toast('Query sent to the customer.'); }
    if (k === 'approve') {
      const rc = String(fd.get('rc') || '').trim(), file = fd.get('cert');
      if (['company', 'business-name'].includes(f.filing_slug) && !rc) throw new Error('Enter the registration number.');
      if (file && file.size) {
        if (file.size > 10485760 || !/^(application\/pdf|image\/(png|jpeg|webp))$/.test(file.type)) throw new Error('Upload a PDF, JPG or PNG under 10 MB.');
        const path = `${f.owner_id}/filings/${f.id}/cert-${Date.now()}.${{ 'application/pdf': 'pdf', 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }[file.type]}`;
        const up = await sb.storage.from('enc-vault').upload(path, file, { contentType: file.type }); if (up.error) throw up.error;
        const nm = { company: 'Certificate of incorporation', 'business-name': 'Certificate of registration', scuml: 'SCUML certificate', trademark: 'Trademark acknowledgement', 'annual-returns': 'Annual returns receipt' }[f.filing_slug] || `${svc(f)} certificate`;
        const { error } = await sb.from('enc_documents').insert({ owner_id: f.owner_id, business_id: f.business_id, filing_id: f.id, folder: 'Certificates', name: `${nm}.${path.split('.').pop()}`, path, size_bytes: file.size, mime: file.type, kind: 'cert', verified: true });
        if (error) throw error;
      }
      await upd(f, { status: 'approved', rc_number: rc || f.rc_number || null }, `Approved${rc ? ` · ${rcTxt(rc)}` : ''}`);
      await event(f, 'approved', `${agency(f)} approved your filing`, rc ? `Registration number ${rcTxt(rc)}` : null);
      C().toast('Approved. The customer can see it now.');
    }
    if (k === 'note') { const body = String(fd.get('body') || '').trim(); if (!body) throw new Error('Write a note.'); const { error } = await sb.from('enc_staff_notes').insert({ filing_id: f.id, body }); if (error) throw error; }
    if (k === 'staff') { const { error } = await sb.rpc('enc_admin_add_staff', { p_email: fd.get('email'), p_name: fd.get('name'), p_role: fd.get('role'), p_title: '', p_specialty: fd.get('specialty') || '' }); if (error) throw error; C().toast('Added to the team.'); }
    if (k === 'reserve') { const n = String(fd.get('name')); const { error } = await sb.from('enc_name_checks').update({ status: 'reserved', reserved_name: n, reservation_no: String(fd.get('no') || '').trim() || null, agent: O.me.user_id, agent_name: O.me.name }).eq('id', fm.dataset.id); if (error) throw error; await audit(`Reserved name ${n}`, O.f.find((x) => x.id === O.nameRows?.find((c) => c.id === fm.dataset.id)?.filing_id)); C().toast('Name reserved.'); }
    if (k === 'nquery') { const sug = ['s1', 's2', 's3'].map((x) => String(fd.get(x) || '').trim().toUpperCase()).filter(Boolean); const reason = [fd.get('why'), String(fd.get('detail') || '').trim()].filter(Boolean).join('. '); const { error } = await sb.from('enc_name_checks').update({ status: 'queried', reason, suggestions: sug, agent: O.me.user_id, agent_name: O.me.name }).eq('id', fm.dataset.id); if (error) throw error; await audit('Queried a name', O.f.find((x) => x.id === O.nameRows?.find((c) => c.id === fm.dataset.id)?.filing_id)); C().toast('Query sent.'); }
    O.loaded = 0; rerender();
  } catch (err) { if (btn) btn.disabled = false; C().toast(friendly(err)); }
});
