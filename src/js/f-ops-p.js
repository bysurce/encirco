// Flow 10 · Admin console, partners & platform (Figma AD18 Partner handoffs, AD19 Website & CMS, AD20 Partners & API).
// Reads real rows only (tables from supabase/migrations/20261216120000_ops_partners.sql). People and logins on a
// partner's page come from f-access.js. Website edits go to the real content tables; saves that the database refuses keep the user's input.
import { FLOW_ROUTES } from './flows.js';
import { opsKit } from './f-ops.js';
import { partnerPeople } from './f-access.js';

const { O, B, $, $$, C, W, sb, esc, di, money, friendly, shell, view, head, kpi, tbl, td, audit, isAdmin, hasRole, short, age, N, big, ini } = opsKit;

const CSS = `.opp .op-h h1{font-size:22px;line-height:28px;letter-spacing:-.22px}.opp .op-h p{font-size:13px;line-height:18px}.opp .op-h{align-items:center}
.opp .op-kpi{gap:4px}.opp .op-kpi span{line-height:18px}.opp .op-kpi b{font-size:22px;line-height:28px;letter-spacing:-.22px}.opp .op-kpi small{font-size:13px;line-height:18px}
.opp .op-tbl{border-radius:12px}.opp .op-tbl th{height:auto;padding:9px 14px;font-size:13px;line-height:18px}.opp .op-tbl td{height:auto;padding:10px 14px;font-size:13px;line-height:18px}.opp .op-tbl td.k{font-weight:500}.opp .op-tbl tr.on td{background:var(--blbg)}
.opp .op-tbl tr[data-oppedit]{cursor:pointer}.opp .op-tbl tr[data-oppedit]:hover td{background:var(--mu2)}
.opp-pl{display:inline-flex;align-items:center;height:22px;padding:0 7px;border-radius:6px;font-size:12px;line-height:18px;font-weight:500;letter-spacing:-.012px;white-space:nowrap;background:var(--mu);color:var(--m)}
.opp-pl.g{background:var(--grbg2);color:var(--gr)}.opp-pl.b{background:var(--blpl);color:var(--bl)}.opp-pl.a{background:var(--ambg);color:var(--am)}.opp-pl.r{background:var(--rdbg);color:var(--rd)}
.opp-row{display:grid;grid-template-columns:minmax(0,1fr) 400px;gap:16px;align-items:start}.opp-row.cms{grid-template-columns:minmax(0,1fr) 360px}.opp-col{display:flex;flex-direction:column;gap:16px;min-width:0}
.opp-det{display:flex;flex-direction:column;gap:12px;padding:18px;border:1px solid var(--ln);border-radius:12px;background:var(--cd)}
.opp-dh{display:flex;align-items:center;gap:10px}.opp-dh>span:nth-child(2){display:flex;flex-direction:column;gap:1px;flex:1;min-width:0}.opp-dh b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:14px;line-height:20px;font-weight:500;letter-spacing:-.028px;color:var(--k)}.opp-dh small{font-size:13px;line-height:18px;color:var(--m)}
.opp-lg{display:grid;place-items:center;flex:none;width:36px;height:36px;border-radius:9px;background:var(--mu);overflow:hidden;font-size:13px;font-weight:500;color:var(--k)}.opp-lg img{width:100%;height:100%;object-fit:cover}
.opp-ev{display:flex;gap:10px;align-items:flex-start}.opp-ev>.dk-i{margin-top:1px;color:var(--gr)}.opp-ev.x>.dk-i{color:var(--f)}.opp-ev span{display:flex;flex-direction:column;gap:1px;min-width:0}.opp-ev b{font-size:13px;line-height:18px;font-weight:500;color:var(--k)}.opp-ev small{font-size:12px;line-height:18px;color:var(--f);overflow-wrap:anywhere}
.opp-ft{display:flex;gap:8px}.opp-ft .b{flex:1}
.opp-ch{display:flex;align-items:center;gap:8px}.opp-ch h2{flex:1;margin:0;font-size:16px;line-height:24px;font-weight:400;letter-spacing:-.08px;color:var(--k)}
.opp-card{gap:10px}.opp-card.s8{gap:8px}
.opp-ann{display:flex;align-items:center;justify-content:center;gap:8px;min-height:36px;padding:9px 14px;border-radius:8px;background:#071731;box-sizing:border-box;color:#fff;font-size:12px;line-height:18px;font-weight:500;text-align:center}.opp-ann i{flex:none;padding:1px 6px;border-radius:5px;background:#0061fe;font-style:normal;font-size:11px;line-height:16px;letter-spacing:.22px}
.opp-ann{background:#0d0d0d}.opp-ann i{background:#e8f1ff;color:#0a3a8c}.opp-ann u{text-decoration:none;color:#7fb0ff}.opp-ann.light{background:#f5f8ff;color:#111}.opp-ann.light u{color:#0061fe}.opp-ann.blue u{color:#fff}.opp-ktag{display:inline-flex;height:20px;align-items:center;padding:0 6px;border-radius:6px;font-size:12px;font-weight:500}.opp-ktag.blue{background:#e8f1ff;color:#0a3a8c}.opp-ktag.green{background:#e7f7ea;color:#1d6b34}.opp-ktag.purple{background:#f1ecfd;color:#3d2a80}.opp-ktag.orange{background:#fde3cf;color:#8a3d0a}.opp-ktag.grey{background:#eeeeec;color:#444}
.opp-ann.blue{background:#0061fe}.opp-ann.blue i{background:#fff;color:#0061fe}.opp-ann.off{opacity:.45}.opp-ann.none{background:var(--mu2);color:var(--m);font-weight:400}.opp-ann.none i{display:none}
.opp-fields{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}.opp-f{display:flex;flex-direction:column;gap:4px;min-width:0}.opp-f>span{font-size:13px;line-height:18px;font-weight:500;color:var(--m)}
.opp .op-in{min-height:34px;padding:0 10px}.opp .op-in input,.opp .op-in select,.opp .op-in textarea{font-size:13px}.opp .op-in.ro{color:var(--k);font-size:13px;line-height:18px;padding:7px 10px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.opp-kvr{display:flex;align-items:center;gap:8px;min-height:30px;font-size:13px;line-height:18px;color:var(--m)}.opp-kvr>span:first-child{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis}.opp-kvr.k>span:first-child{color:var(--k)}
.opp-v{display:inline-flex;align-items:center;max-width:180px;height:30px;padding:0 8px;border:1px solid var(--ln);border-radius:6px;background:var(--cd);box-sizing:border-box;font:inherit;font-size:13px;font-weight:500;color:var(--k);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}input.opp-v{width:120px;text-align:right;outline:0}input.opp-v.w{width:180px;text-align:left}input.opp-v:focus{border-color:var(--bl)}
.opp-acc{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;align-items:start}.opp-acc div{display:flex;flex-direction:column;gap:4px;padding:16px;border:1px solid var(--ln);border-radius:12px;background:var(--mu2)}.opp-acc b{font-size:13px;line-height:18px;font-weight:500;color:var(--k)}.opp-acc small{max-width:260px;font-size:12px;line-height:18px;color:var(--m)}
.opp-msg{margin:0;font-size:12px;line-height:16px;color:var(--rd)}.opp-msg small{display:block;color:var(--f)}.opp-msg.ok{color:var(--gr)}
.opp-form{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px;align-items:end}.opp-form .w2{grid-column:1/-1}.opp-acts{display:flex;gap:8px;justify-content:flex-end;align-items:center;flex-wrap:wrap}.opp-acts .opp-msg{flex:1;min-width:200px}
.opp-chk{display:inline-flex;align-items:center;gap:8px;font-size:13px;color:var(--k)}
.opp-key{display:flex;align-items:center;gap:10px;padding:10px 12px;border:1px solid var(--ln);border-radius:8px;background:var(--cd)}.opp-key code{flex:1;min-width:0;overflow-wrap:anywhere;font-family:'JetBrains Mono',ui-monospace,monospace;font-size:12px;color:var(--k)}
.opp-late{display:flex;flex-direction:column;gap:6px}
.pe-bar{display:flex;flex-wrap:wrap;gap:4px;padding:6px;border:1px solid var(--ln);border-bottom:0;border-radius:10px 10px 0 0;background:var(--mu2)}.pe-b{height:28px;padding:0 9px;border:1px solid transparent;border-radius:6px;background:none;font:inherit;font-size:12px;font-weight:500;color:var(--k);cursor:pointer}.pe-b:hover{background:var(--cd);border-color:var(--ln)}
.pe-body,.pe-html{min-height:320px;max-height:640px;overflow:auto;padding:16px 18px;border:1px solid var(--ln);border-radius:0 0 10px 10px;background:var(--cd);font-size:15px;line-height:1.6;color:var(--k);outline:0}.pe-html{width:100%;box-sizing:border-box;font-family:'JetBrains Mono',ui-monospace,monospace;font-size:12px;resize:vertical}
.pe-body:focus{border-color:var(--bl)}.opp .pe-body.w-prose{max-width:none;width:100%;box-sizing:border-box}.opp .pe-body h2{font-size:21px;line-height:28px;font-weight:600;margin:20px 0 6px;letter-spacing:-.2px}.opp .pe-body h3{font-size:16px;line-height:24px;font-weight:500;margin:14px 0 4px}.opp .pe-body ul:not(.checks){list-style:disc}.pe-body p{margin:0 0 10px}.pe-body ul,.pe-body ol{margin:0 0 10px;padding-left:22px}.opp .pe-body ul.checks{list-style:none;padding-left:0}.pe-body aside.callout{display:block;margin:10px 0;padding:12px 14px;border-radius:10px;background:var(--blbg)}.pe-body blockquote{margin:10px 0;padding-left:12px;border-left:3px solid var(--ln);color:var(--m)}.pe-body p.note{font-size:12px;color:var(--m)}.pe-body a{color:var(--bl)}.pe-body img{max-width:100%;border-radius:8px}
@media (max-width:899px){.opp-cov{grid-template-columns:1fr!important}}.opp-late a{font-size:13px;color:var(--bl)}
@media (prefers-color-scheme:dark){body.app .opp-ann:not(.blue):not(.none):not(.light){background:#0c1b3a}}
@media (max-width:899px){.opp-row,.opp-row.cms,.opp-fields,.opp-acc{grid-template-columns:1fr}.opp-det{padding:16px}}`;
function css() { if (!document.getElementById('op-css-p')) { const s = document.createElement('style'); s.id = 'op-css-p'; s.textContent = CSS; document.head.append(s); } }

// ---------- Helpers ----------
const P = { cms: {}, ho: [], partners: [] };
const sp = (c, t) => `<span class="opp-pl ${c}">${esc(t)}</span>`;
const when = (d) => (d ? new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).replace(',', '') : '—');
const hm = (d) => new Date(d).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();
const pl = (n, w) => `${N(n)} ${w}${n === 1 ? '' : 's'}`;
const safeImg = (u) => (u && /^(https:\/\/|\/(?!\/))/.test(u) ? u : '');
const KIND = { bank: 'Bank', reseller: 'Reseller', developer: 'Developer' };
// The banks a customer can pick for their business account (same keys as the registration form).
const BANKS = [['gtbank', 'GTBank'], ['moniepoint', 'Moniepoint'], ['sterling', 'Sterling'], ['uba', 'UBA'], ['premiumtrust', 'PremiumTrust']];
const bankChecks = (on = []) => `<div style="display:flex;flex-wrap:wrap;gap:8px 16px">${BANKS.map(([k, t]) => `<label class="opp-chk"><input type="checkbox" name="banks" value="${k}"${on.includes(k) ? ' checked' : ''}>${t}</label>`).join('')}</div>`;
const HKIND = { bank_account: 'Business account', referral: 'Referral', api: 'API' };
const HSTAT = { sent: 'Sent', opened: 'Opened', in_progress: 'In progress', needs_info: 'Needs info', done: 'Done', declined: 'Declined' };
const MSG = { cms: 'Couldn’t save, editing the website from here needs the database update that’s waiting for approval.', partners: 'Couldn’t save, partners, handoffs and API keys need the database update that’s waiting for approval.' };
// A read that may hit a table that doesn't exist yet: never throws, returns rows or the error.
async function q(p) { try { const { data, error } = await p; return { rows: error ? [] : data || [], err: error || null }; } catch (err) { return { rows: [], err }; } }
const local = (m) => Object.assign(new Error(m), { local: true });
// Updates blocked by row security return no error and no rows, so ask for the row back and treat "none" as refused.
async function must(p) { const { data, error } = await p; if (error) throw error; if (Array.isArray(data) && !data.length) throw new Error('Nothing was saved, the database refused the change.'); return data; }
const missing = (err) => /PGRST205|42P01/.test(err?.code || '') || /could not find the table|does not exist|relationship/i.test(err?.message || '');
const noTables = (err) => (!err ? '' : `<div class="op-ban grey">${di('info', 16)}<span>${missing(err) ? 'Partner data isn’t set up in the database yet. This screen fills in by itself once the database update waiting for approval is applied.' : `Couldn’t load partner data: ${esc(friendly(err))}`}</span></div>`);
const msgEl = (fm) => $('[data-oppmsg]', fm);
function showErr(fm, err, area) {
  const el = msgEl(fm); if (!el) return C().toast(err.local ? err.message : MSG[area]);
  el.className = 'opp-msg'; el.hidden = false;
  el.innerHTML = err.local ? esc(err.message) : `${esc(MSG[area])}<small>${esc(friendly(err))}</small>`;
}
const rerender = () => C().render?.();

// ---------- AD18 · Partner handoffs ----------
const HSEL = 'id, ref, partner_id, business_id, filing_id, kind, status, summary, data, due_at, created_at, updated_at, partner:enc_partners(id, name, kind, logo_url, contact_email, sla_hours), business:enc_businesses(name)';
const hDone = (h) => ['done', 'declined'].includes(h.status);
const hLate = (h) => !hDone(h) && (h.due_at ? Date.now() > new Date(h.due_at) : (Date.now() - new Date(h.created_at)) / 36e5 > (h.partner?.sla_hours || 48));
const hOpened = (h) => (h.ev || []).find((e) => e.actor_kind === 'partner');
const hPill = (h) => (h.status === 'done' ? sp('g', 'Done') : h.status === 'declined' ? sp('r', 'Declined') : h.status === 'needs_info' ? sp('a', 'Needs info') : h.status === 'sent' ? (hLate(h) ? sp('r', 'Not opened') : sp('', 'Sent')) : hLate(h) ? sp('a', 'Late') : sp('b', HSTAT[h.status] || 'In progress'));
const hCust = (h) => h.business?.name || h.data?.customer || 'Customer';
const logo = (p) => { const u = safeImg(p?.logo_url); return `<span class="opp-lg">${u ? `<img src="${esc(u)}" alt="">` : ini(p?.name)}</span>`; };

async function handoffs(id) {
  const [h, p] = await Promise.all([q(sb.from('enc_handoffs').select(HSEL).order('created_at', { ascending: false }).limit(300)), q(sb.from('enc_partners').select('id, name, kind, status, contact_email, sla_hours').order('name'))]);
  const rows = h.rows; P.ho = rows; P.partners = p.rows;
  if (rows.length) {
    const ev = await q(sb.from('enc_handoff_events').select('*').gte('at', rows.at(-1).created_at).order('at').limit(5000));
    for (const x of rows) x.ev = ev.rows.filter((e) => e.handoff_id === x.id);
  }
  const wk = rows.filter((x) => Date.now() - new Date(x.created_at) < 7 * 864e5);
  const opened = wk.filter((x) => x.status !== 'sent' || hOpened(x));
  const mins = opened.map((x) => hOpened(x)).filter(Boolean).map((e) => (new Date(e.at) - new Date(rows.find((x) => x.id === e.handoff_id).created_at)) / 6e4);
  const avg = mins.length ? mins.reduce((s, m) => s + m, 0) / mins.length : null;
  const done = rows.filter((x) => x.status === 'done'), late = rows.filter(hLate);
  const lateBy = Object.entries(late.reduce((m, x) => ((m[x.partner?.name || 'Partner'] = (m[x.partner?.name || 'Partner'] || 0) + 1), m), {})).sort((a, b) => b[1] - a[1]);
  const slaH = [...new Set(P.partners.map((x) => x.sla_hours || 48))];
  const none = !rows.length;
  const cur = rows.find((x) => x.id === id) || rows[0];
  const right = `<button class="b b-line b-sm" type="button" data-opp="toggle" data-t="opp-late"${late.length ? '' : ' disabled'}>Remind all late</button><button class="b b-blue b-sm" type="button" data-opp="toggle" data-t="opp-newho">New handoff</button>`;
  const lateList = `<div class="op-card" id="opp-late" hidden><div class="opp-ch"><h2>Remind late partners</h2></div><p style="margin:0;font-size:13px;color:var(--m)">Opens an email to each partner in your mail app, listing only their own late requests.</p><div class="opp-late">${Object.values(late.reduce((m, x) => { const k = x.partner_id; (m[k] = m[k] || { p: x.partner, xs: [] }).xs.push(x); return m; }, {})).map(({ p: pt, xs }) => (pt?.contact_email ? `<a href="mailto:${esc(pt.contact_email)}?subject=${encodeURIComponent(`Encirco: ${xs.length} request${xs.length === 1 ? '' : 's'} waiting on you`)}&body=${encodeURIComponent(`Hello,\n\nThese Encirco requests are past the agreed turnaround:\n\n${xs.map((x) => `${x.ref} · ${hCust(x)} · sent ${when(x.created_at)}`).join('\n')}\n\nThank you.`)}">Email ${esc(pt.name)} · ${xs.length} late</a>` : `<span style="font-size:13px;color:var(--m)">${esc(pt?.name || 'Partner')} · ${xs.length} late · no contact email on file</span>`)).join('')}</div></div>`;
  const newForm = `<div class="op-card" id="opp-newho" hidden><div class="opp-ch"><h2>New handoff</h2></div>${P.partners.length ? `<form class="opp-form" data-oppform="newho">
      <label class="opp-f"><span>Partner</span><div class="op-in"><select name="partner" required>${P.partners.filter((x) => x.status !== 'paused').map((x) => `<option value="${x.id}">${esc(x.name)} · ${KIND[x.kind] || x.kind}</option>`).join('')}</select></div></label>
      <label class="opp-f"><span>Customer business</span><div class="op-in"><select name="business" required data-oppbiz><option value="">Loading…</option></select></div></label>
      <label class="opp-f"><span>Type</span><div class="op-in"><select name="kind">${Object.entries(HKIND).map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</select></div></label>
      <label class="opp-f"><span>Due by (optional)</span><div class="op-in"><input type="date" name="due"></div></label>
      <label class="opp-f w2"><span>What the partner needs to do</span><div class="op-in"><input name="summary" maxlength="300" required placeholder="e.g. Open a business current account; KYC pack in the case file"></div></label>
      <div class="opp-acts w2"><p class="opp-msg" data-oppmsg hidden></p><button class="b b-line b-sm" type="button" data-opp="toggle" data-t="opp-newho">Cancel</button><button class="b b-blue b-sm" type="submit">Create handoff</button></div></form>` : '<p class="op-empty" style="padding:8px 0;text-align:left">Add a partner first in Partners &amp; API, handoffs go to a bank, reseller or developer you’ve added.</p>'}</div>`;
  const table = tbl([['Customer'], ['Partner'], ['Sent', 'hm'], ['Opened', 'hm'], ['Status']], rows.map((x) => { const o = hOpened(x); return `<tr data-href="${B()}handoffs/${x.id}/"${x === cur ? ' class="on"' : ''}>${td(esc(hCust(x)), 'k')}${td(esc(x.partner?.name || '—'))}${td(when(x.created_at), 'hm')}${td(o ? (sameDay(o.at, x.created_at) ? hm(o.at) : short(o.at).replace(/ \d{4}$/, '')) : '—', 'hm')}${td(hPill(x))}</tr>`; }), 'No handoffs yet. Bank account requests and referrals you send to partners will appear here.');
  shell('handoffs', [['Partner handoffs']], `${head('Partner handoffs', 'Every request we send to a bank or partner, sent, opened, done.', right)}
    ${noTables(h.err)}${lateList}${newForm}
    <div class="op-kpis">${kpi('Sent this week', none ? '—' : N(wk.length), none ? 'Nothing sent yet' : pl(new Set(wk.map((x) => x.partner_id)).size, 'partner'))}${kpi('Opened', none ? '—' : N(opened.length), none || !wk.length ? '—' : `${Math.round((opened.length / wk.length) * 100)}%${avg != null ? ` · avg ${avg < 90 ? `${Math.round(avg)} min` : `${Math.round(avg / 60)}h`}` : ''}`, opened.length ? 'g' : '')}${kpi('Done', none ? '—' : N(done.length), none ? '—' : done.length && done.every((x) => x.kind === 'bank_account') ? 'Account numbers received' : 'Marked done by the partner', done.length ? 'g' : '')}${kpi(`Late (> ${slaH.length === 1 ? `${slaH[0]}h` : 'SLA'})`, none ? '—' : N(late.length), none ? '—' : lateBy[0] ? `${lateBy[0][1]} at ${esc(lateBy[0][0])}` : 'None late', late.length ? 'r' : '')}</div>
    ${cur ? `<div class="opp-row">${table}${hDetail(cur)}</div>` : table}`, 'opp');
  if (!P.partners.length) return;
  const bz = await q(sb.from('enc_businesses').select('id, name').order('name').limit(1000));
  const sel = $('[data-oppbiz]'); if (sel) sel.innerHTML = `<option value="">Choose a business</option>${bz.rows.map((b) => `<option value="${b.id}">${esc(b.name)}</option>`).join('')}`;
}
function hDetail(x) {
  const p = x.partner || {}, d = x.data || {};
  const evs = [[true, `Handed to ${p.name || 'partner'}`, [when(x.created_at), p.contact_email, d.kyc_pack ? 'KYC pack attached' : ''].filter(Boolean).join(' · ')], ...(x.ev || []).map((e) => [true, e.title, [when(e.at), e.actor_name ? `${e.actor_name}${e.actor_kind === 'partner' ? '' : e.actor_kind === 'system' ? '' : ' (Encirco)'}` : '', e.detail].filter(Boolean).join(' · ')])];
  if (!hDone(x)) evs.push([false, hLate(x) ? 'Waiting on the partner · past the agreed time' : 'Waiting on the partner', x.due_at ? `Due ${when(x.due_at)}` : `Within ${p.sla_hours || 48}h of sending`]);
  return `<div class="opp-det"><div class="opp-dh">${logo(p)}<span><b>${esc(x.ref)} · ${esc(hCust(x))}</b><small>${esc(p.name || 'Partner')} · ${esc(x.summary || HKIND[x.kind] || x.kind)}</small></span>${hPill(x)}</div>
    ${evs.map(([ok, t, s]) => `<div class="opp-ev${ok ? '' : ' x'}">${di(ok ? 'checkc' : 'clock', 15)}<span><b>${esc(t)}</b>${s ? `<small>${esc(s)}</small>` : ''}</span></div>`).join('')}
    <div class="opp-ft">${p.contact_email ? `<a class="b b-line" href="mailto:${esc(p.contact_email)}?subject=${encodeURIComponent(`${x.ref} · ${hCust(x)}`)}">Email partner</a>` : ''}${x.filing_id ? `<a class="b b-line" href="${B()}case/${x.filing_id}/" data-link>Open case</a>` : ''}</div>
    <form class="op-form" data-oppform="hostatus" data-id="${x.id}"><label>Update status</label><div class="op-in"><select name="status">${Object.entries(HSTAT).map(([k, t]) => `<option value="${k}"${k === x.status ? ' selected' : ''}>${t}</option>`).join('')}</select>${di('down', 14)}</div><div class="op-in"><input name="note" maxlength="300" placeholder="Note for the timeline (optional)"></div><p class="opp-msg" data-oppmsg hidden></p><button class="b b-line b-sm" type="submit" style="align-self:flex-start">Save status</button></form></div>`;
}


// Bank marketers apply on encir.co/refer. Approving creates a reseller with a referral code, then emails them a
// set-password link for the Partner portal (enc-admin-users). Declining just marks the application.
function appsCard(rows, rate, ad) {
  const pend = rows.filter((x) => x.status === 'pending');
  if (!rows.length) return `<div class="op-card" id="applications"><div class="opp-ch"><h2>Marketers</h2></div><p style="margin:0;font-size:13px;color:var(--m)">No marketers yet. Bankers and marketers sign up on <a href="/refer/" target="_blank" rel="noopener">encir.co/refer</a>.</p></div>`;
  const st = (x) => (x.status === 'approved' ? sp('g', 'Live') : x.status === 'declined' ? sp('', 'Declined') : sp('b', 'New'));
  const act = (x) => (x.status !== 'pending' || !ad ? '' : `<div style="display:flex;gap:6px;align-items:center;justify-content:flex-end"><div class="op-in" style="width:84px;min-height:30px"><input data-mpct inputmode="decimal" value="${esc(rate)}" placeholder="%" aria-label="Commission % for ${esc(x.full_name)}"></div><button class="b b-blue b-sm" type="button" data-opp="mapprove" data-id="${x.id}">Approve</button><button class="b b-line b-sm" type="button" data-opp="mdecline" data-id="${x.id}">Decline</button></div>`);
  return `<div class="op-card" id="applications"><div class="opp-ch"><h2>Marketers</h2>${pend.length ? sp('b', `${pend.length} to review`) : ''}</div>
    <p style="margin:0;font-size:13px;color:var(--m)">People who signed up on <a href="/refer/" target="_blank" rel="noopener">encir.co/refer</a> are live straight away with their own referral link. Pause anyone from their partner row below.</p>
    ${tbl([['Applicant'], ['Bank or company'], ['Contact', 'hm'], ['A month', 'hm'], ['Joined', 'hm'], ['Status'], ['', 'r']], rows.map((x) => `<tr>${td(`${esc(x.full_name)}${x.role ? `<small style="display:block;color:var(--m)">${esc(x.role)}${x.city ? ` · ${esc(x.city)}` : ''}</small>` : ''}`, 'k')}${td(esc(x.bank))}${td(`${esc(x.email)}<small style="display:block;color:var(--m)">${esc(x.phone)}</small>`, 'hm')}${td(esc(x.volume || '—'), 'hm')}${td(`${age(x.created_at)} ago`, 'hm')}${td(st(x))}${td(act(x), 'r')}</tr>`), '')}</div>`;
}

// ---------- AD20 · Partners & API ----------
async function partners() {
  const [apps, rate] = await Promise.all([q(sb.from('enc_marketer_applications').select('*').order('created_at', { ascending: false }).limit(200)), q(sb.from('enc_site_settings').select('value').eq('key', 'refer_commission_pct'))]);
  const [p, m, h, c, k] = await Promise.all([q(sb.from('enc_partners').select('*').order('kind').order('name')), q(sb.from('enc_partner_members').select('partner_id, user_id, name, role')), q(sb.from('enc_handoffs').select('id, partner_id, status, created_at, due_at, partner:enc_partners(sla_hours)').limit(5000)), q(sb.from('enc_partner_commissions').select('partner_id, business_id, amount_ngn, status').limit(5000)), q(sb.from('enc_api_keys').select('partner_id, env, revoked_at, last_used_at').limit(2000))]);
  const ps = p.rows; P.partners = ps;
  const of = (rows, id) => rows.filter((x) => x.partner_id === id);
  const due = (id) => of(c.rows, id).filter((x) => x.status !== 'paid').reduce((s, x) => s + (x.amount_ngn || 0), 0);
  const keys = (id) => of(k.rows, id).filter((x) => !x.revoked_at);
  const lateN = (id) => of(h.rows, id).filter(hLate).length;
  const by = (kd) => ps.filter((x) => x.kind === kd);
  const none = !ps.length;
  const banks = by('bank'), res = by('reseller'), devs = by('developer');
  const liveKeys = k.rows.filter((x) => !x.revoked_at && x.env === 'live');
  const activity = (x) => {
    if (x.kind === 'bank') { const l = lateN(x.id); return l ? pl(l, 'late request') : `${pl(of(h.rows, x.id).filter((y) => Date.now() - new Date(y.created_at) < 7 * 864e5).length, 'request')} this week`; }
    if (x.kind === 'reseller') { const cl = new Set(of(c.rows, x.id).map((y) => y.business_id).filter(Boolean)).size; return `${pl(cl, 'client')} · ${big(due(x.id))} due`; }
    const ks = keys(x.id), live = ks.filter((y) => y.env === 'live'), last = ks.map((y) => y.last_used_at).filter(Boolean).sort().at(-1);
    return live.length ? (last ? `Last call ${age(last)} ago` : 'No calls yet') : ks.length ? 'Sandbox only' : 'No keys yet';
  };
  const contact = (x) => { const own = of(m.rows, x.id).find((y) => y.role === 'owner'); const who = own?.name || x.contact_email || '—'; return x.kind === 'developer' ? `${who} · ${pl(keys(x.id).length, 'key')}` : `${who} · ${pl(of(m.rows, x.id).length, 'user')}`; };
  const status = (x) => (x.status === 'paused' ? sp('', 'Paused') : x.status === 'invited' ? sp('b', 'Invited') : x.kind === 'bank' && lateN(x.id) ? sp('a', 'Needs nudge') : x.kind === 'developer' && keys(x.id).length ? (keys(x.id).some((y) => y.env === 'live') ? sp('g', 'Live') : sp('', 'Sandbox')) : sp('g', 'Active'));
  const ad = isAdmin();
  const right = `<a class="b b-line b-sm" href="/docs/" target="_blank" rel="noopener">API docs</a>${ad ? '<button class="b b-blue b-sm" type="button" data-opp="toggle" data-t="opp-invite">Invite partner</button>' : ''}`;
  const invite = ad ? `<div class="op-card" id="opp-invite" hidden><div class="opp-ch"><h2>Invite partner</h2></div><p style="margin:0;font-size:13px;color:var(--m)">Adds them here as invited. No email goes out yet, the Partner portal isn’t live, so share access with them yourself.</p><form class="opp-form" data-oppform="partner">
      <label class="opp-f"><span>Type</span><div class="op-in"><select name="kind">${Object.entries(KIND).map(([kk, t]) => `<option value="${kk}">${t}</option>`).join('')}</select></div></label>
      <label class="opp-f"><span>Name</span><div class="op-in"><input name="name" required maxlength="120" placeholder="Organisation name"></div></label>
      <label class="opp-f"><span>Contact email</span><div class="op-in"><input name="email" type="email" maxlength="200" placeholder="Who we deal with"></div></label>
      <label class="opp-f"><span>Turnaround (banks, hours)</span><div class="op-in"><input name="sla" inputmode="numeric" value="48"></div></label>
      <label class="opp-f"><span>Commission % (resellers and banks)</span><div class="op-in"><input name="pct" inputmode="decimal" placeholder="e.g. 20"></div></label>
      <div class="opp-acts w2"><p class="opp-msg" data-oppmsg hidden></p><button class="b b-line b-sm" type="button" data-opp="toggle" data-t="opp-invite">Cancel</button><button class="b b-blue b-sm" type="submit">Add partner</button></div></form></div>` : '';
  const pw = (await q(sb.from('enc_payout_requests').select('id, partner_id, amount_ngn, created_at').eq('status', 'requested').order('created_at'))).rows || [];
  const waitBox = pw.length ? `<div class="op-card" style="margin-bottom:16px"><b>${pl(pw.length, 'payout request')} waiting</b>${pw.map((r) => `<div class="op-kv"><span><a href="${B()}partners/${r.partner_id}/" data-link>${esc(ps.find((y) => y.id === r.partner_id)?.name || 'Partner')}</a> · asked ${short(r.created_at)}</span><span>${money(r.amount_ngn)}</span></div>`).join('')}</div>` : '';
  const assignCard = assignments(ps, ad);
  shell('partners', [['Partners & API']], `${head('Partners &amp; API', 'Banks, resellers and developers with access to the Partner portal.', right)}${waitBox}${assignCard}
    ${noTables(p.err)}${invite}${appsCard(apps.rows, Number(String(rate.rows[0]?.value || '').replace('%', '')) || '', ad)}
    <div class="op-kpis">${kpi('Banks', none ? '—' : N(banks.length), none ? 'None yet' : banks.some((x) => x.status !== 'active') ? `${banks.filter((x) => x.status !== 'active').length} not active` : banks.length ? 'All active' : 'None yet', !none && banks.length && banks.every((x) => x.status === 'active') ? 'g' : '')}${kpi('Resellers', none ? '—' : N(res.length), none || !res.length ? 'None yet' : `${big(res.reduce((s, x) => s + due(x.id), 0))} commission due`)}${kpi('Developers', none ? '—' : N(devs.length), none || !devs.length ? 'None yet' : pl(liveKeys.length, 'live API key'))}${kpi('Portal logins today', '—', 'Not tracked yet')}</div>
    ${tbl([['Partner'], ['Type', 'hm'], ['Contact', 'hm'], ['Activity'], ['Access', 'hm'], ['Status']], ps.map((x) => `<tr data-href="${B()}partners/${x.id}/">${td(esc(x.name), 'k')}${td(KIND[x.kind] || esc(x.kind), 'hm')}${td(esc(contact(x)), 'hm')}${td(esc(activity(x)))}${td(x.kind === 'developer' ? 'API' : 'Portal', 'hm')}${td(status(x))}</tr>`), 'No partners yet. Banks, resellers and developers you add will appear here.')}
    <div class="opp-acc"><div><b>Bank access</b><small>Request inbox, KYC pack download, mark done, account number</small></div><div><b>Reseller access</b><small>Clients, orders, commission &amp; payouts</small></div><div><b>Developer access</b><small>API keys, MCP server, webhooks, logs, usage</small></div></div>`, 'opp');
}

// Bank assignments: each bank's business account requests go to exactly one partner (a bank partner, or a marketer
// from that bank), and only to someone whose KYC Encirco has checked. They see those customers' full details.
function assignments(ps, ad) {
  const elig = ps.filter((x) => ['bank', 'reseller'].includes(x.kind) && x.status !== 'paused');
  const ok = elig.filter((x) => x.kyc_checked_at), wait = elig.filter((x) => !x.kyc_checked_at);
  const owner = (k) => ps.find((x) => (x.banks || []).includes(k));
  const rows = BANKS.map(([k, t]) => {
    const o = owner(k);
    const sel = ad ? `<div class="op-in" style="min-height:32px;max-width:320px"><select data-opp="assign" data-bank="${k}" aria-label="Partner for ${t}"><option value="">Not assigned</option>${ok.map((x) => `<option value="${x.id}"${o?.id === x.id ? ' selected' : ''}>${esc(x.name)} · ${KIND[x.kind]}</option>`).join('')}${wait.length ? `<optgroup label="KYC not checked yet">${wait.map((x) => `<option disabled>${esc(x.name)}</option>`).join('')}</optgroup>` : ''}</select></div>` : esc(o?.name || 'Not assigned');
    return `<tr>${td(esc(t), 'k')}${td(sel)}${td(o ? `<a href="${B()}partners/${o.id}/" data-link>${esc(o.contact_email || 'Open')}</a>` : '<span style="color:var(--m)">Requests for this bank email the team instead</span>', 'hm')}</tr>`;
  });
  return `<div class="opp-ch" style="margin-top:4px"><h2 class="op-h2" style="flex:1">Bank assignments</h2></div>
    <p style="margin:-4px 0 10px;font-size:13px;color:var(--m)">When a customer picks a bank for their business account, the request goes to the partner assigned here, with the customer’s NIN, BVN, contact details and documents. One partner per bank. Check a partner’s KYC on their page first; only checked partners can be picked.</p>
    ${tbl([['Bank'], ['Assigned to'], ['Contact', 'hm']], rows, '')}`;
}

// Payout requests from a partner: pay by transfer, then approve here (or decline with a reason).
const PST = { requested: ['o', 'Waiting'], paid: ['g', 'Paid'], declined: ['', 'Declined'] };
function payoutCard(rows) {
  if (!rows.length) return '';
  const can = isAdmin() || (O.me?.role === 'finance');
  return `<div class="opp-ch"><h2 class="op-h2" style="flex:1">Payout requests</h2></div><div class="op-tbl"><table><thead><tr><th>Asked</th><th class="rt">Amount</th><th>Pay to</th><th>Status</th><th></th></tr></thead><tbody>
    ${rows.map((r) => { const [c, t] = PST[r.status] || ['', r.status]; return `<tr><td>${short(r.created_at)}</td><td class="rt">${money(r.amount_ngn)}</td><td>${esc(r.account_name || '')}<br><small>${esc(r.bank || '')} · ${esc(r.account_number || '')}</small></td><td>${sp(c, t)}${r.note ? `<br><small>${esc(r.note)}</small>` : ''}</td><td class="rt">${r.status === 'requested' && can ? `<button class="b b-blue b-sm" type="button" data-opp="payout" data-id="${r.id}" data-ok="1">Mark paid</button> <button class="b b-line b-sm" type="button" data-opp="payout" data-id="${r.id}" data-ok="0">Decline</button>` : r.decided_at ? short(r.decided_at) : ''}</td></tr>`; }).join('')}
  </tbody></table></div>`;
}
async function partner(id) {
  const p = await q(sb.from('enc_partners').select('*').eq('id', id).maybeSingle());
  const x = p.err ? null : p.rows && !Array.isArray(p.rows) ? p.rows : null;
  if (!x) return shell('partners', [['Partners & API', `${B()}partners/`], ['Not found']], `${noTables(p.err)}<div class="op-tbl"><p class="op-empty">Partner not found.</p></div>`, 'opp');
  const [m, k, w, c, h] = await Promise.all([q(sb.from('enc_partner_members').select('*').eq('partner_id', id).order('created_at')), q(sb.from('enc_api_keys').select('id, name, prefix, env, scopes, last_used_at, created_at, revoked_at').eq('partner_id', id).order('created_at', { ascending: false })), q(sb.from('enc_webhooks').select('*').eq('partner_id', id).order('created_at')), q(sb.from('enc_partner_commissions').select('*').eq('partner_id', id).order('created_at', { ascending: false }).limit(200)), q(sb.from('enc_handoffs').select(HSEL).eq('partner_id', id).order('created_at', { ascending: false }).limit(200))]);
  const po = await q(sb.from('enc_payout_requests').select('*').eq('partner_id', id).order('created_at', { ascending: false }).limit(50));
  const dl = w.rows.length ? await q(sb.from('enc_webhook_deliveries').select('*').in('webhook_id', w.rows.map((y) => y.id)).order('at', { ascending: false }).limit(20)) : { rows: [] };
  if (!P.partners.some((y) => y.id === x.id)) P.partners = [...P.partners, x];
  const ad = isAdmin(), ks = k.rows, live = ks.filter((y) => !y.revoked_at);
  const dueC = c.rows.filter((y) => y.status !== 'paid').reduce((s, y) => s + (y.amount_ngn || 0), 0);
  const nk = W.oppKey && W.oppKey.pid === id && Date.now() - W.oppKey.t < 6e5 ? W.oppKey : null; if (!nk) W.oppKey = null;
  const st = x.status === 'paused' ? sp('', 'Paused') : x.status === 'invited' ? sp('b', 'Invited') : sp('g', 'Active');
  const url = (u) => esc(String(u || '').replace(/^https?:\/\//, ''));
  shell('partners', [['Partners & API', `${B()}partners/`], [x.name]], `${head(esc(x.name), `${KIND[x.kind] || esc(x.kind)}${x.contact_email ? ` · ${esc(x.contact_email)}` : ''} · added ${short(x.created_at)}${x.kind === 'reseller' && x.commission_pct != null ? ` · ${esc(x.commission_pct)}% commission` : ''}${x.kind === 'bank' ? ` · ${N(x.sla_hours || 48)}h turnaround` : ''}`, `${st}<a class="b b-line b-sm" href="/partners/?view_as=${esc(x.id)}" target="_blank" rel="noopener" title="Opens their portal read-only in a new tab">View as partner</a>${ad ? `<button class="b b-line b-sm" type="button" data-opp="pstatus" data-id="${x.id}" data-v="${x.status === 'paused' ? 'active' : 'paused'}">${x.status === 'paused' ? 'Reactivate' : 'Pause access'}</button>` : ''}`)}
    <p class="opp-msg" data-oppmsg-page hidden></p>
    <div class="op-kpis">${kpi('Handoffs', N(h.rows.length), h.rows.length ? `${h.rows.filter((y) => !hDone(y)).length} open · ${h.rows.filter(hLate).length} late` : 'None yet', h.rows.some(hLate) ? 'r' : '')}${kpi('Commission due', c.rows.length ? money(dueC) : '—', c.rows.length ? `${pl(c.rows.length, 'line')}` : 'None yet')}${kpi('API keys', ks.length ? N(live.length) : '—', ks.length ? `${live.filter((y) => y.env === 'live').length} live · ${live.filter((y) => y.env === 'test').length} test` : 'None yet')}${kpi('Webhooks', w.rows.length ? N(w.rows.filter((y) => y.active).length) : '—', dl.rows[0] ? `Last delivery ${age(dl.rows[0].at)} ago` : 'No deliveries yet')}</div>
    ${await partnerPeople(x, m.rows)}
    ${payoutCard(po.rows || [])}
    <div class="opp-ch"><h2 class="op-h2" style="flex:1">API keys</h2>${ad ? '<button class="b b-line b-sm" type="button" data-opp="toggle" data-t="opp-newkey">Generate key</button>' : ''}</div>
    ${nk ? `<div class="op-ban">${di('lock', 16)}<span style="display:flex;flex-direction:column;gap:8px;flex:1;min-width:0"><b>Copy “${esc(nk.name)}” now, it won’t be shown again.</b><span class="opp-key"><code data-oppkey>${esc(nk.key)}</code><button class="b b-line b-sm" type="button" data-opp="copy">${di('copy', 14)}Copy</button></span><span>Only its prefix and a fingerprint are stored. <button class="b b-ghost b-sm" type="button" data-opp="keydone">I’ve copied it</button></span></span></div>` : ''}
    ${ad ? `<div class="op-card" id="opp-newkey" hidden><form class="opp-form" data-oppform="key" data-id="${x.id}"><label class="opp-f"><span>Key name</span><div class="op-in"><input name="name" required maxlength="80" placeholder="e.g. Production server"></div></label><label class="opp-f"><span>Environment</span><div class="op-in"><select name="env"><option value="test">Test (sandbox)</option><option value="live">Live</option></select></div></label><div class="opp-acts w2"><p class="opp-msg" data-oppmsg hidden></p><button class="b b-line b-sm" type="button" data-opp="toggle" data-t="opp-newkey">Cancel</button><button class="b b-blue b-sm" type="submit">Generate key</button></div></form></div>` : ''}
    ${tbl([['Name'], ['Key'], ['Env', 'hm'], ['Last used', 'hm'], ['Created', 'hm'], ['Status'], ['']], ks.map((y) => `<tr>${td(esc(y.name), 'k')}${td(`${esc(y.prefix)}…`, 'mono')}${td(y.env === 'live' ? sp('g', 'Live') : sp('', 'Test'), 'hm')}${td(y.last_used_at ? `${age(y.last_used_at)} ago` : 'Never', 'hm')}${td(short(y.created_at), 'hm')}${td(y.revoked_at ? sp('r', 'Revoked') : sp('g', 'Active'))}${td(ad && !y.revoked_at ? `<button class="b b-ghost b-sm" type="button" data-opp="revoke" data-id="${y.id}" style="color:var(--rd)">${W.oppRev === y.id ? 'Click again to revoke' : 'Revoke'}</button>` : '', 'rt')}</tr>`), 'No API keys yet.')}
    <h2 class="op-h2">Webhooks</h2>
    ${tbl([['Endpoint'], ['Events', 'hm'], ['Last delivery', 'hm'], ['Status']], w.rows.map((y) => { const d = dl.rows.find((z) => z.webhook_id === y.id); return `<tr>${td(url(y.url), 'mono')}${td(esc((y.events || []).join(', ') || 'All'), 'hm')}${td(d ? `${esc(d.status_code ?? '—')} · ${age(d.at)} ago` : '—', 'hm')}${td(y.active ? sp('g', 'Active') : sp('', 'Off'))}</tr>`; }), 'No webhooks. The partner adds these from the Partner portal.')}
    ${dl.rows.length ? `<h2 class="op-h2">Recent deliveries</h2>${tbl([['Event'], ['Endpoint', 'hm'], ['Response'], ['Time', 'hm'], ['When', 'hm']], dl.rows.map((d) => `<tr>${td(esc(d.event), 'mono')}${td(url(w.rows.find((y) => y.id === d.webhook_id)?.url), 'hm')}${td(d.status_code >= 200 && d.status_code < 300 ? sp('g', String(d.status_code)) : sp('r', String(d.status_code ?? 'No response')))}${td(d.duration_ms != null ? `${N(d.duration_ms)} ms` : '—', 'hm')}${td(when(d.at), 'hm')}</tr>`), '')}` : ''}
    ${x.kind === 'reseller' || c.rows.length ? `<h2 class="op-h2">Commission</h2>${tbl([['For'], ['Amount'], ['Status'], ['Date', 'hm']], c.rows.map((y) => `<tr>${td(esc(y.description || '—'))}${td(money(y.amount_ngn || 0))}${td(y.status === 'paid' ? sp('g', 'Paid') : y.status === 'approved' ? sp('b', 'Approved') : sp('a', 'Pending'))}${td(short(y.paid_at || y.created_at), 'hm')}</tr>`), 'No commission yet.')}` : ''}
    ${['bank', 'reseller'].includes(x.kind) ? `<h2 class="op-h2">Bank access</h2><div class="op-card"><div class="op-kv"><span>KYC</span><span>${x.kyc_checked_at ? `${sp('g', 'Checked')} ${short(x.kyc_checked_at)}` : sp('a', 'Not checked')}</span></div><div class="op-kv"><span>Banks assigned</span><span>${esc((x.banks || []).map((b) => BANKS.find(([k2]) => k2 === b)?.[1] || b).join(', ') || 'None')}</span></div>
      <p style="margin:0;font-size:12px;color:var(--m)">Once KYC is checked, assign a bank from <a href="${B()}partners/" data-link>Bank assignments</a>. They then see those customers’ NIN, BVN, contact details and documents in their portal. Undoing KYC removes their banks.</p>
      ${ad ? `<div class="opp-acts">${x.kyc_checked_at ? `<button class="b b-line b-sm" type="button" data-opp="kyc" data-id="${x.id}" data-ok="0">Undo KYC</button>` : `<button class="b b-blue b-sm" type="button" data-opp="kyc" data-id="${x.id}" data-ok="1">Mark KYC checked</button>`}</div>` : ''}
      <form class="opp-form" data-oppform="banks" data-id="${x.id}"><label class="opp-f"><span>Commission % on customers they refer or file for</span><div class="op-in"><input name="pct" inputmode="decimal" value="${x.commission_pct ?? ''}" placeholder="e.g. 20"></div></label>${ad ? '<div class="opp-acts w2"><p class="opp-msg" data-oppmsg hidden></p><button class="b b-blue b-sm" type="submit">Save commission</button></div>' : ''}</form></div>` : ''}
    ${x.kind === 'bank' || h.rows.length ? `<h2 class="op-h2">Handoffs</h2>${tbl([['Ref'], ['Customer'], ['Sent', 'hm'], ['Status']], h.rows.map((y) => `<tr data-href="${B()}handoffs/${y.id}/">${td(esc(y.ref), 'mono')}${td(esc(hCust(y)), 'k')}${td(when(y.created_at), 'hm')}${td(hPill(y))}</tr>`), 'No handoffs to this partner yet.')}` : ''}`, 'opp');
}

// ---------- AD19 · Website & CMS ----------
const ANN = ['announcement_on', 'announcement_tag', 'announcement_text', 'announcement_text_short', 'announcement_link', 'announcement_link_label', 'announcement_style'];
const TONES = [['blue', 'Blue'], ['green', 'Green'], ['purple', 'Purple'], ['orange', 'Orange'], ['grey', 'Grey']];
const COLS = [['product', 'Product'], ['compliance', 'Compliance'], ['resources', 'Resources'], ['company', 'Company']];
const human = (k) => k.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase()).replace(/\burl\b/i, 'URL');
async function cms(tab = 'posts') {
  const [s, pl_, po, fq, rv, ft] = await Promise.all([q(sb.from('enc_site_settings').select('key, value, updated_at').order('key')), q(sb.from('enc_plans').select('*').order('sort')), q(sb.from('enc_posts').select('*').order('published_at', { ascending: false, nullsFirst: true })), q(sb.from('enc_faqs').select('*').order('page').order('sort')), q(sb.from('enc_reviews').select('*').order('sort')), q(sb.from('enc_footer_links').select('*').order('col').order('sort'))]);
  P.cms = { settings: s.rows, plans: pl_.rows, posts: po.rows, faqs: fq.rows, reviews: rv.rows, footer: ft.rows };
  const ad = hasRole('content'), S = Object.fromEntries(s.rows.map((r) => [r.key, r.value]));
  const annSet = ANN.some((k) => k in S), on = ['true', 'on'].includes(S.announcement_on), style = ['blue', 'light'].includes(S.announcement_style) ? S.announcement_style : 'navy';
  const inp = (name, v, ph_ = '', extra = '') => (ad ? `<div class="op-in"><input name="${name}" value="${esc(v)}" placeholder="${esc(ph_)}" data-orig="${esc(v)}"${extra}></div>` : `<div class="op-in ro">${esc(v || '—')}</div>`);
  const dirtyPill = '<span class="opp-pl a" data-oppdirty hidden>Unpublished</span>';
  const annCard = `<form class="op-card opp-card" data-oppform="ann"><div class="opp-ch"><h2>Announcement bar</h2>${dirtyPill}${ad ? `<input class="dk-toggle" type="checkbox" name="on" aria-label="Show the announcement bar"${on ? ' checked' : ''}>` : sp(on ? 'g' : '', on ? 'On' : 'Off')}</div>
      <div class="opp-ann ${S.announcement_text ? `${style}${on ? '' : ' off'}` : 'none'}" data-oppann>${S.announcement_tag ? `<i>${esc(S.announcement_tag)}</i>` : ''}<span data-oppanntxt>${esc(S.announcement_text || 'No announcement set here yet.')}</span>${S.announcement_link_label ? `<u>${esc(S.announcement_link_label)} →</u>` : ''}</div>
      <div class="opp-fields"><label class="opp-f"><span>Tag</span>${inp('tag', S.announcement_tag || '', 'New', ' maxlength="20"')}</label><label class="opp-f"><span>Message</span>${inp('text', S.announcement_text || '', 'What’s new, in one line', ' maxlength="140"')}</label><label class="opp-f"><span>Message on phones</span>${inp('short', S.announcement_text_short || '', 'A shorter version', ' maxlength="60"')}</label><label class="opp-f"><span>Link text</span>${inp('label', S.announcement_link_label || '', 'See Scale', ' maxlength="40"')}</label><label class="opp-f"><span>Link</span>${inp('link', S.announcement_link || '', '/pricing/#plans', ' maxlength="200"')}</label><label class="opp-f"><span>Style</span>${ad ? `<div class="op-in"><select name="style" data-orig="${style}"><option value="navy"${style === 'navy' ? ' selected' : ''}>Navy</option><option value="blue"${style === 'blue' ? ' selected' : ''}>Blue</option><option value="light"${style === 'light' ? ' selected' : ''}>Light</option></select>${di('down', 14)}</div>` : `<div class="op-in ro">${{ blue: 'Blue', light: 'Light' }[style] || 'Navy'}</div>`}</label></div>
      ${annSet ? '' : '<p class="dk-hint">The bar on encir.co today is part of the site template. What you publish here is stored in site settings; the site starts showing it once it reads the bar from settings.</p>'}<p class="opp-msg" data-oppmsg hidden></p></form>`;
  const tabs = [['posts', 'Posts', po.rows.length], ['faqs', 'FAQs', fq.rows.length], ['reviews', 'Reviews', rv.rows.length], ['footer', 'Footer links', ft.rows.length]];
  const T = tabs.find((t) => t[0] === tab) ? tab : 'posts';
  const status = (r) => (r.published ? sp('g', 'Live') : sp('', 'Draft'));
  const tagPill = (r) => (r.tag ? `<span class="opp-ktag ${esc(r.tag_tone || 'blue')}">${esc(r.tag)}</span>` : '—');
  const body = T === 'footer' ? tbl([['Link'], ['Column'], ['Tag'], ['Order', 'hm'], ['Status']], ft.rows.map((r) => `<tr${ad ? ` data-oppedit="footer" data-id="${r.id}"` : ''}>${td(`${esc(r.label)}<br><small style="color:var(--t3)">${esc(r.href)}</small>`, 'k')}${td(esc((COLS.find((c) => c[0] === r.col) || [, r.col])[1]))}${td(tagPill(r))}${td(N(r.sort), 'hm')}${td(status(r))}</tr>`), ft.err ? 'Footer links couldn’t be read.' : 'No footer links yet.')
    : T === 'faqs' ? tbl([['Question'], ['Page'], ['Order', 'hm'], ['Status']], fq.rows.map((r) => `<tr${ad ? ` data-oppedit="faq" data-id="${r.id}"` : ''}>${td(`<span style="white-space:normal">${esc(r.question)}</span>`, 'k')}${td(`/${r.page === 'home' ? '' : esc(r.page) + '/'}`)}${td(N(r.sort), 'hm')}${td(status(r))}</tr>`), 'No FAQs yet.')
    : T === 'reviews' ? tbl([['Review'], ['By'], ['Rating', 'hm'], ['Status']], rv.rows.map((r) => `<tr${ad ? ` data-oppedit="review" data-id="${r.id}"` : ''}>${td(`<span style="white-space:normal">${esc(String(r.quote || '').slice(0, 90))}${String(r.quote || '').length > 90 ? '…' : ''}</span>`, 'k')}${td(`${esc(r.author_name)}${r.author_detail ? ` · ${esc(r.author_detail)}` : ''}`)}${td(r.rating ? `${N(r.rating)} / 5` : '—', 'hm')}${td(status(r))}</tr>`), 'No reviews on the site yet. Reviews you add show on the home page.')
      : tbl([['Article'], ['Section', 'hm'], ['Published', 'hm'], ['Status']], po.rows.map((r) => `<tr${ad ? ` data-oppedit="post" data-id="${esc(r.slug)}"` : ''}>${td(`${esc(r.title)}<br><small style="color:var(--m)">/blog/${esc(r.slug)}/</small>`, 'k')}${td(esc(PCATS.find(([k]) => k === r.category)?.[1] || r.category), 'hm')}${td(r.published_at ? short(r.published_at) : 'Not yet', 'hm')}${td(r.featured && r.published ? `${status(r)} ${sp('b', 'Featured')}` : status(r))}</tr>`), 'No posts yet.');
  const plans = pl_.rows.flatMap((r) => (r.price_monthly_ngn != null || r.price_yearly_ngn != null ? [[`m:${r.slug}`, `${r.name} / month`, r.price_monthly_ngn], [`y:${r.slug}`, `${r.name} / month, yearly`, r.price_yearly_ngn]].filter((z) => z[2] != null) : [[`l:${r.slug}`, r.name, r.price_label || '']]));
  const plansCard = `<form class="op-card opp-card s8" data-oppform="plans"><div class="opp-ch"><h2>Plan prices</h2>${dirtyPill}</div>
      ${plans.map(([n, t, v]) => `<div class="opp-kvr"><span>${esc(t)}</span>${ad ? `<input class="opp-v" name="${esc(n)}" value="${esc(n[0] === 'l' ? v : N(v))}" data-orig="${esc(n[0] === 'l' ? v : N(v))}" ${n[0] === 'l' ? 'maxlength="30"' : 'inputmode="numeric"'} aria-label="${esc(t)}">` : `<span class="opp-v">${esc(n[0] === 'l' ? v || '—' : money(v))}</span>`}</div>`).join('') || '<p class="op-empty" style="padding:8px 0">No plans published.</p>'}<p class="opp-msg" data-oppmsg hidden></p></form>`;
  const sets = s.rows.filter((r) => !ANN.includes(r.key));
  const setCard = `<form class="op-card opp-card s8" data-oppform="settings"><div class="opp-ch"><h2>Site settings</h2>${dirtyPill}</div>
      ${sets.map((r) => `<div class="opp-kvr k"><span title="${esc(r.key)}">${esc(human(r.key))}</span>${ad ? `<input class="opp-v w" name="${esc(r.key)}" value="${esc(r.value)}" data-orig="${esc(r.value)}" aria-label="${esc(human(r.key))}">` : `<span class="opp-v" title="${esc(r.value)}">${esc(r.value || '—')}</span>`}</div>`).join('') || '<p class="op-empty" style="padding:8px 0">No settings.</p>'}<p class="opp-msg" data-oppmsg hidden></p></form>`;
  const right = `<a class="b b-line b-sm" href="/" target="_blank" rel="noopener">Preview site</a>${ad ? '<button class="b b-blue b-sm" type="button" data-opp="publish">Publish changes</button>' : ''}`;
  shell('cms', [['Website & CMS']], `${head('Website &amp; CMS', 'Edit encir.co without a developer. Changes go live when you publish.', right)}
    ${ad ? '' : `<div class="op-ban grey">${di('lock', 16)}<span>Only admins can edit the website. You can see what’s live.</span></div>`}
    <div class="opp-row cms"><div class="opp-col">${annCard}
      <div class="opp-ch"><nav class="op-tabs" style="flex:1">${tabs.map(([k, t, n]) => `<a href="${B()}cms/${k === 'posts' ? '' : k + '/'}" data-link${k === T ? ' aria-current="page"' : ''}>${t}<span>${n}</span></a>`).join('')}</nav>${ad ? `<button class="b b-line b-sm" type="button" data-opp="new" data-k="${{ posts: 'post', faqs: 'faq', reviews: 'review', footer: 'footer' }[T]}">${di('plus', 14)}${{ posts: 'New post', faqs: 'New FAQ', reviews: 'New review', footer: 'New link' }[T]}</button>` : ''}</div>
      <div data-oppeditor></div>${body}
      ${po.err || fq.err || rv.err ? `<div class="op-ban grey">${di('info', 16)}<span>Some content couldn’t be read: ${esc(friendly(po.err || fq.err || rv.err))}</span></div>` : '<p class="dk-hint">Drafts and hidden rows show here once the database update waiting for approval lets staff read them; until then you see what’s live.</p>'}</div>
    <div class="opp-col">${plansCard}${setCard}</div></div>`, 'opp');
}
// ---------- Blog posts: full editor ----------
const PCATS = [['guides', 'Guides'], ['compliance', 'Compliance library'], ['tax', 'Tax'], ['trademarks', 'Trademarks'], ['startups', 'Startups'], ['banking', 'Banking'], ['product', 'Product'], ['changelog', 'Changelog']];
const slugify = (t) => String(t || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 90);
const TB = [['h2', 'Heading'], ['h3', 'Subheading'], ['p', 'Paragraph'], ['bold', 'B'], ['italic', 'I'], ['link', 'Link'], ['ul', '• List'], ['ol', '1. List'], ['checks', '✓ Checklist'], ['callout', 'Callout'], ['quote', 'Quote'], ['note', 'Small print'], ['clear', 'Clear format']];
function postFields(r, nw, { f, inp, ta, sel }) {
  const cover = r.cover_url ? `<img src="${esc(r.cover_url)}" alt="" style="width:100%;max-height:220px;object-fit:cover;border-radius:10px;display:block">` : '<div style="height:120px;border-radius:10px;background:var(--mu2);display:grid;place-items:center;color:var(--m);font-size:13px">No cover yet</div>';
  return `${f('Title', inp('title', r.title, ' required maxlength="200" data-ptitle'), 1)}
    ${f('Address', `<div class="op-in"><span style="color:var(--m);font-size:13px;white-space:nowrap">encir.co/blog/</span><input name="slug" value="${esc(r.slug || '')}" maxlength="90" pattern="[a-z0-9-]+" ${nw ? 'data-pslug required placeholder="filled from the title"' : 'readonly title="The address can’t change once a post exists, so links keep working."'}></div>`)}
    ${f('Section', sel('category', PCATS, r.category || 'guides'))}
    ${f('Author', inp('author_name', r.author_name || 'Encirco', ' required maxlength="80"'))}
    ${f('Author role (optional)', inp('author_role', r.author_role, ' maxlength="80" placeholder="Compliance library"'))}
    ${f('Summary (shown under the title and on cards)', ta('excerpt', r.excerpt, 2, ' required maxlength="400"'), 1)}
    ${f('Search engine title (optional, up to 60 characters)', inp('seo_title', r.seo_title, ' maxlength="70" placeholder="Defaults to the title. Lead with what people search for."'), 1)}
    ${f('Search engine description (optional, 140 to 155 characters)', ta('seo_description', r.seo_description, 2, ' maxlength="300" placeholder="Defaults to the summary"'), 1)}
    ${f('Search keywords (comma separated)', inp('keywords', r.keywords, ' maxlength="300" placeholder="register a business in Nigeria, CAC registration"'), 1)}
    <div class="opp-f w2"><span>Cover image</span><div style="display:grid;grid-template-columns:minmax(0,260px) 1fr;gap:12px;align-items:start" class="opp-cov"><div data-pcover>${cover}</div><div style="display:flex;flex-direction:column;gap:8px">
      <label class="b b-line b-sm" style="cursor:pointer;align-self:flex-start">Upload image<input type="file" accept="image/jpeg,image/png,image/webp" data-pupload hidden></label>
      <div class="op-in"><input name="cover_url" value="${esc(r.cover_url || '')}" placeholder="Or paste an image link" maxlength="500"></div>
      <div class="op-in"><input name="cover_credit" value="${esc(r.cover_credit || '')}" placeholder="Photo credit, e.g. DC Studio (shown as “Photo by … on Freepik”; start with pexels: for Pexels)" maxlength="80"></div>
      <small style="color:var(--m);font-size:12px">Landscape works best, at least 1600 px wide. Large images are resized before upload.</small></div></div></div>
    <div class="opp-f w2"><span>Article</span>
      <div class="pe-bar" role="toolbar" aria-label="Formatting">${TB.map(([k, t]) => `<button type="button" class="pe-b" data-pfmt="${k}">${t}</button>`).join('')}<span style="flex:1"></span><button type="button" class="pe-b" data-pfmt="html">Edit HTML</button></div>
      <div class="pe-body w-prose" contenteditable="true" data-pbody>${r.body_html || '<p>Start writing…</p>'}</div>
      <textarea class="pe-html" data-phtml hidden spellcheck="false"></textarea>
      <small style="color:var(--m);font-size:12px">Paste from Google Docs or Word and the formatting carries over. Use Heading for sections; keep paragraphs short.</small></div>
    ${f('Read time (minutes)', inp('read_minutes', r.read_minutes || '', ' inputmode="numeric" placeholder="Worked out for you"'))}
    ${f('Publish date', inp('published_at', r.published_at || '', ' type="date"'))}
    ${nw ? '' : `<div class="w2"><button class="b b-ghost b-sm" type="button" data-opp="pdel" data-id="${esc(r.slug)}" style="color:var(--rd)">Delete this post</button></div>`}`;
}
// Keeps the editor's HTML tidy: no scripts, inline styles or stray attributes from pasted documents.
function cleanBody(html) {
  const d = document.createElement('div'); d.innerHTML = html;
  d.querySelectorAll('script,style,meta,link,iframe,object,embed,form,input,button').forEach((n) => n.remove());
  d.querySelectorAll('*').forEach((n) => {
    for (const a of [...n.attributes]) { const k = a.name.toLowerCase(); const keep = (k === 'href' && n.tagName === 'A') || ((k === 'src' || k === 'alt') && n.tagName === 'IMG') || (k === 'class' && /^(checks|callout|note)$/.test(a.value)); if (!keep || /^\s*javascript:/i.test(a.value)) n.removeAttribute(a.name); }
    if (n.tagName === 'A') { n.setAttribute('href', n.getAttribute('href') || '#'); if (/^https?:/.test(n.getAttribute('href')) && !/encir\.co/.test(n.getAttribute('href'))) n.setAttribute('rel', 'noopener'); }
    if (['SPAN', 'FONT'].includes(n.tagName) && !n.attributes.length) n.replaceWith(...n.childNodes);
    if (n.tagName === 'B') { const s2 = document.createElement('strong'); s2.append(...n.childNodes); n.replaceWith(s2); }
    if (n.tagName === 'I') { const s2 = document.createElement('em'); s2.append(...n.childNodes); n.replaceWith(s2); }
  });
  d.querySelectorAll('div:not(:has(*))').forEach((n) => { const p2 = document.createElement('p'); p2.append(...n.childNodes); n.replaceWith(p2); });
  d.querySelectorAll('p,li,h2,h3').forEach((n) => { if (!n.textContent.trim() && !n.querySelector('img')) n.remove(); });
  return d.innerHTML.replace(/&nbsp;/g, ' ').trim();
}
function bindPostEditor(fm) {
  const body = $('[data-pbody]', fm), raw = $('[data-phtml]', fm);
  const t = fm.querySelector('[data-ptitle]'), sl = fm.querySelector('[data-pslug]');
  if (t && sl) { let touched = false; sl.addEventListener('input', () => { touched = true; }); t.addEventListener('input', () => { if (!touched) sl.value = slugify(t.value); }); }
  body.addEventListener('focus', () => { if (body.innerHTML === '<p>Start writing…</p>') body.innerHTML = '<p><br></p>'; }, { once: true });
  const wrapBlock = (tag, cls) => {
    const sel = getSelection(); if (!sel.rangeCount || !body.contains(sel.anchorNode)) return;
    let blk = sel.anchorNode.nodeType === 1 ? sel.anchorNode : sel.anchorNode.parentElement;
    while (blk && blk.parentElement !== body) blk = blk.parentElement;
    if (!blk) return;
    if (tag === 'ul') { const ul = document.createElement('ul'); if (cls) ul.className = cls; const lines = blk.tagName === 'UL' || blk.tagName === 'OL' ? [...blk.children].map((li) => li.innerHTML) : [blk.innerHTML]; ul.innerHTML = lines.map((x) => `<li>${x}</li>`).join(''); blk.replaceWith(ul); return; }
    const el = document.createElement(tag); if (cls) el.className = cls; el.innerHTML = blk.tagName === 'UL' || blk.tagName === 'OL' ? [...blk.children].map((li) => li.innerHTML).join('<br>') : blk.innerHTML; blk.replaceWith(el);
  };
  $$('[data-pfmt]', fm).forEach((b) => b.addEventListener('mousedown', (e) => e.preventDefault()));
  $$('[data-pfmt]', fm).forEach((b) => b.addEventListener('click', () => {
    const k = b.dataset.pfmt;
    if (k === 'html') { const on = raw.hidden; if (on) { raw.value = cleanBody(body.innerHTML); raw.style.height = Math.max(260, body.offsetHeight) + 'px'; } else body.innerHTML = raw.value; raw.hidden = !on; body.hidden = on; b.textContent = on ? 'Back to editor' : 'Edit HTML'; return; }
    if (!raw.hidden) return;
    body.focus();
    if (k === 'bold' || k === 'italic') return document.execCommand(k);
    if (k === 'link') { const u = prompt('Link address (https://… or /page/)'); if (u) document.execCommand('createLink', false, u.trim()); return; }
    if (k === 'clear') return document.execCommand('removeFormat');
    if (k === 'ol') return document.execCommand('insertOrderedList');
    if (k === 'ul') return wrapBlock('ul');
    if (k === 'checks') return wrapBlock('ul', 'checks');
    if (k === 'callout') return wrapBlock('aside', 'callout');
    if (k === 'note') return wrapBlock('p', 'note');
    if (k === 'quote') return wrapBlock('blockquote');
    wrapBlock(k);
  }));
  const up = $('[data-pupload]', fm);
  up?.addEventListener('change', async () => {
    const file = up.files?.[0]; if (!file) return;
    const box = $('[data-pcover]', fm); box.style.opacity = '.5';
    try {
      const bm = await createImageBitmap(file); const W = Math.min(1600, bm.width), H = Math.round(bm.height * W / bm.width);
      const c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').drawImage(bm, 0, 0, W, H);
      const blob = await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.86));
      const name = `covers/${slugify(fm.slug?.value || fm.title?.value || 'post') || 'post'}-${Date.now().toString(36)}.jpg`;
      const { error } = await sb.storage.from('enc-blog').upload(name, blob, { contentType: 'image/jpeg', upsert: false, cacheControl: '31536000' }); if (error) throw error;
      fm.cover_url.value = sb.storage.from('enc-blog').getPublicUrl(name).data.publicUrl;
      box.innerHTML = `<img src="${esc(fm.cover_url.value)}" alt="" style="width:100%;max-height:220px;object-fit:cover;border-radius:10px;display:block">`;
      fm.dataset.dirty = '1';
    } catch (err) { C().toast(`Couldn’t upload the image: ${friendly(err)}`); } finally { box.style.opacity = ''; up.value = ''; }
  });
}
function editor(kind, r) {
  const nw = !r; r = r || {};
  const tog = (name, v, t) => `<label class="opp-chk"><input class="dk-toggle" type="checkbox" name="${name}"${v ? ' checked' : ''}>${t}</label>`;
  const f = (t, h, w2) => `<label class="opp-f${w2 ? ' w2' : ''}"><span>${t}</span>${h}</label>`;
  const inp = (name, v, extra = '') => `<div class="op-in"><input name="${name}" value="${esc(v ?? '')}"${extra}></div>`;
  const ta = (name, v, rows = 3, extra = '') => `<div class="op-in"><textarea name="${name}" rows="${rows}"${extra}>${esc(v ?? '')}</textarea></div>`;
  const pages = [...new Set(['home', 'pricing', ...(P.cms.faqs || []).map((x) => x.page)])];
  const sel = (name, opts, v) => `<div class="op-in"><select name="${name}">${opts.map(([k, t]) => `<option value="${k}"${k === v ? ' selected' : ''}>${t}</option>`).join('')}</select></div>`;
  const fields = kind === 'footer' ? `${f('Link text', inp('label', r.label, ' required maxlength="60"'))}${f('Goes to', inp('href', r.href, ' required maxlength="300" placeholder="/pricing/ or https://…"'))}${f('Column', sel('col', COLS, r.col || 'product'))}${f('Order', inp('sort', r.sort ?? ((P.cms.footer || []).filter((x) => x.col === (r.col || 'product')).length + 1), ' inputmode="numeric"'))}${f('Tag (optional)', inp('tag', r.tag, ' maxlength="20" placeholder="New, Hiring, Soon"'))}${f('Tag colour', sel('tag_tone', TONES, r.tag_tone || 'blue'))}`
    : kind === 'faq' ? `${f('Question', inp('question', r.question, ' required maxlength="300"'), 1)}${f('Answer', ta('answer', r.answer, 4, ' required maxlength="3000"'), 1)}${f('Page', `<div class="op-in"><select name="page">${pages.map((pg) => `<option value="${esc(pg)}"${pg === (r.page || 'home') ? ' selected' : ''}>${esc(human(pg))}</option>`).join('')}</select></div>`)}${f('Order', inp('sort', r.sort ?? ((P.cms.faqs || []).length + 1), ' inputmode="numeric"'))}`
    : kind === 'review' ? `${f('Review', ta('quote', r.quote, 3, ' required maxlength="1000"'), 1)}${f('Name', inp('author_name', r.author_name, ' required maxlength="120"'))}${f('Business or role', inp('author_detail', r.author_detail, ' maxlength="160"'))}${f('Rating (1–5)', inp('rating', r.rating ?? 5, ' inputmode="numeric"'))}${f('Order', inp('sort', r.sort ?? ((P.cms.reviews || []).length + 1), ' inputmode="numeric"'))}`
      : postFields(r, nw, { f, inp, ta, sel });
  const flags = `${tog('published', nw ? kind === 'footer' : r.published, 'Live on encir.co')}${kind === 'post' ? tog('featured', r.featured, 'Featured') : ''}`;
  return `<form class="op-card opp-card" data-oppform="${kind}" data-id="${esc(nw ? '' : kind === 'post' ? r.slug : r.id)}" data-dirty="1"><div class="opp-ch"><h2>${nw ? ({ faq: 'New FAQ', review: 'New review', footer: 'New footer link', post: 'New post' }[kind]) : ({ faq: 'Edit FAQ', review: 'Edit review', footer: 'Edit footer link' }[kind] || 'Edit post')}</h2><span class="opp-pl a" data-oppdirty>Unpublished</span></div>
    <div class="opp-form">${fields}<div class="w2" style="display:flex;gap:16px;flex-wrap:wrap">${flags}</div><div class="opp-acts w2"><p class="opp-msg" data-oppmsg hidden></p><button class="b b-line b-sm" type="button" data-opp="close">Cancel</button><button class="b b-blue b-sm" type="submit">${nw ? 'Add' : 'Save'}</button></div></div></form>`;
}

// ---------- Saving ----------
const int = (v) => { const n = Number(String(v ?? '').replace(/[^\d]/g, '')); return Number.isFinite(n) ? n : 0; };
const changed = (fm) => $$('input[name][data-orig],select[name][data-orig]', fm).filter((i) => i.value !== i.dataset.orig);
async function save(fm) {
  const k = fm.dataset.oppform, fd = new FormData(fm), id = fm.dataset.id, now = new Date().toISOString();
  if (k === 'ann') {
    const text = String(fd.get('text') || '').trim();
    if (fd.get('on') && !text) throw local('Write the message before turning the bar on.');
    const g = (n) => String(fd.get(n) || '').trim();
    const rows = [['announcement_on', fd.get('on') ? 'true' : 'false'], ['announcement_tag', g('tag')], ['announcement_text', text], ['announcement_text_short', g('short')], ['announcement_link', g('link')], ['announcement_link_label', g('label')], ['announcement_style', String(fd.get('style') || 'navy')]].map(([key, value]) => ({ key, value, updated_at: now }));
    await must(sb.from('enc_site_settings').upsert(rows, { onConflict: 'key' }).select('key'));
    return audit(`Website · announcement bar ${fd.get('on') ? 'on' : 'off'}${text ? `: ${text.slice(0, 60)}` : ''}`, null, 'CMS');
  }
  if (k === 'settings') {
    const ch = changed(fm); if (!ch.length) return;
    await must(sb.from('enc_site_settings').upsert(ch.map((i) => ({ key: i.name, value: i.value.trim(), updated_at: now })), { onConflict: 'key' }).select('key'));
    return audit(`Website · changed ${ch.map((i) => i.name).join(', ')}`, null, 'CMS');
  }
  if (k === 'plans') {
    const by = {}; for (const i of changed(fm)) { const [t, slug] = i.name.split(':'); (by[slug] = by[slug] || {})[{ m: 'price_monthly_ngn', y: 'price_yearly_ngn', l: 'price_label' }[t]] = t === 'l' ? i.value.trim() : int(i.value); }
    for (const [slug, patch] of Object.entries(by)) { if (Object.entries(patch).some(([c, v]) => c !== 'price_label' && !(v > 0))) throw local('Enter prices as whole naira amounts.'); await must(sb.from('enc_plans').update(patch).eq('slug', slug).select('slug')); }
    if (Object.keys(by).length) return audit(`Website · plan prices changed (${Object.keys(by).join(', ')})`, null, 'CMS');
    return;
  }
  const pub = !!fd.get('published');
  if (k === 'footer') {
    const row = { label: String(fd.get('label') || '').trim(), href: String(fd.get('href') || '').trim(), col: String(fd.get('col') || 'product'), sort: int(fd.get('sort')), tag: String(fd.get('tag') || '').trim() || null, tag_tone: String(fd.get('tag_tone') || 'blue'), published: pub, updated_at: now };
    if (!row.label || !row.href) throw local('Add the link text and where it goes.');
    if (!/^(\/|https?:\/\/|mailto:)/.test(row.href)) throw local('Links start with /, https:// or mailto:.');
    if (id) await must(sb.from('enc_footer_links').update(row).eq('id', id).select('id')); else await must(sb.from('enc_footer_links').insert(row).select('id'));
    return audit(`Website · ${id ? 'edited' : 'added'} footer link “${row.label}”${row.tag ? ` with tag ${row.tag}` : ''}${pub ? '' : ' (hidden)'}`, null, 'CMS');
  }
  if (k === 'faq') {
    const row = { question: String(fd.get('question') || '').trim(), answer: String(fd.get('answer') || '').trim(), page: String(fd.get('page') || 'home'), sort: int(fd.get('sort')), published: pub };
    if (!row.question || !row.answer) throw local('Write the question and the answer.');
    if (id) await must(sb.from('enc_faqs').update(row).eq('id', id).select('id')); else await must(sb.from('enc_faqs').insert(row).select('id'));
    return audit(`Website · ${id ? 'edited' : 'added'} FAQ “${row.question.slice(0, 60)}”${pub ? '' : ' (hidden)'}`, null, 'CMS');
  }
  if (k === 'review') {
    const row = { quote: String(fd.get('quote') || '').trim(), author_name: String(fd.get('author_name') || '').trim(), author_detail: String(fd.get('author_detail') || '').trim() || null, rating: Math.min(5, Math.max(1, int(fd.get('rating')) || 5)), sort: int(fd.get('sort')), published: pub };
    if (!row.quote || !row.author_name) throw local('Add the review and who wrote it.');
    if (id) await must(sb.from('enc_reviews').update(row).eq('id', id).select('id')); else await must(sb.from('enc_reviews').insert(row).select('id'));
    return audit(`Website · ${id ? 'edited' : 'added'} review by ${row.author_name}${pub ? '' : ' (hidden)'}`, null, 'CMS');
  }
  if (k === 'post') {
    const raw = $('[data-phtml]', fm), body = $('[data-pbody]', fm);
    const html = cleanBody(raw && !raw.hidden ? raw.value : body?.innerHTML || '');
    const words = (html.replace(/<[^>]+>/g, ' ').match(/\S+/g) || []).length;
    const slug = id || slugify(fd.get('slug') || fd.get('title'));
    const row = {
      title: String(fd.get('title') || '').trim(), excerpt: String(fd.get('excerpt') || '').trim(), category: String(fd.get('category') || 'guides'),
      author_name: String(fd.get('author_name') || '').trim() || 'Encirco', author_role: String(fd.get('author_role') || '').trim() || null,
      seo_description: String(fd.get('seo_description') || '').trim() || null, seo_title: String(fd.get('seo_title') || '').trim() || null, keywords: String(fd.get('keywords') || '').trim() || null, cover_url: String(fd.get('cover_url') || '').trim() || null, cover_credit: String(fd.get('cover_credit') || '').trim() || null,
      body_html: html && html !== '<p>Start writing…</p>' ? html : null, read_minutes: Number(fd.get('read_minutes')) || Math.max(1, Math.round(words / 220)),
      featured: !!fd.get('featured'), published: pub, published_at: String(fd.get('published_at') || '') || null,
    };
    if (!row.title) throw local('The post needs a title.');
    if (!row.excerpt) throw local('Add a summary. It shows under the title and on the blog cards.');
    if (!/^[a-z0-9-]+$/.test(slug)) throw local('The address can only use lowercase letters, numbers and dashes.');
    if (pub && !row.body_html) throw local('Write the article before putting it live.');
    if (pub && !row.published_at) row.published_at = now.slice(0, 10);
    if (row.cover_url && !/^(https:\/\/|\/)/.test(row.cover_url)) throw local('The cover link must start with https:// or /.');
    if (row.featured) await sb.from('enc_posts').update({ featured: false }).neq('slug', slug);
    if (id) await must(sb.from('enc_posts').update(row).eq('slug', id).select('slug'));
    else {
      if ((P.cms.posts || []).some((x) => x.slug === slug)) throw local('There’s already a post at that address. Change the address.');
      await must(sb.from('enc_posts').insert({ slug, ...row }).select('slug'));
    }
    return audit(`Website · ${id ? 'edited' : 'new'} post “${row.title.slice(0, 60)}”${pub ? '' : ' (not live)'}`, null, 'CMS');
  }
  if (k === 'newho') {
    const pt = P.partners.find((x) => x.id === fd.get('partner')); if (!pt) throw local('Choose a partner.');
    if (!fd.get('business')) throw local('Choose the customer’s business.');
    const summary = String(fd.get('summary') || '').trim(); if (!summary) throw local('Say what the partner needs to do.');
    const due = fd.get('due') ? new Date(`${fd.get('due')}T17:00:00+01:00`).toISOString() : null;
    const [h] = await must(sb.from('enc_handoffs').insert({ partner_id: pt.id, business_id: fd.get('business'), kind: fd.get('kind') || 'bank_account', summary, due_at: due }).select('id, ref'));
    const { error } = await sb.from('enc_handoff_events').insert({ handoff_id: h.id, actor_kind: 'staff', actor_name: O.me?.name || null, title: `Created for ${pt.name}`, detail: summary }); if (error) throw error;
    await audit(`Handoff ${h.ref} created for ${pt.name}`, null, h.ref);
    W.oppGo = `${B()}handoffs/${h.id}/`; return;
  }
  if (k === 'hostatus') {
    const h = P.ho.find((x) => x.id === id); const st = String(fd.get('status')); const note = String(fd.get('note') || '').trim();
    if (st === h.status && !note) throw local('Change the status or add a note.');
    if (st !== h.status) await must(sb.from('enc_handoffs').update({ status: st, updated_at: now }).eq('id', id).select('id'));
    const { error } = await sb.from('enc_handoff_events').insert({ handoff_id: id, actor_kind: 'staff', actor_name: O.me?.name || null, title: st !== h.status ? `Status: ${HSTAT[st]}` : 'Note', detail: note || null }); if (error) throw error;
    return audit(`Handoff ${h.ref} · ${st !== h.status ? HSTAT[st] : 'note added'}`, null, h.ref);
  }
  if (k === 'partner') {
    const name = String(fd.get('name') || '').trim(); if (!name) throw local('Add the partner’s name.');
    const kind = String(fd.get('kind')); const slug = `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'partner'}-${crypto.getRandomValues(new Uint16Array(1))[0].toString(36)}`;
    const pct = String(fd.get('pct') || '').trim();
    const row = { kind, name, slug, status: 'invited', contact_email: String(fd.get('email') || '').trim() || null, sla_hours: kind === 'bank' ? int(fd.get('sla')) || 48 : null, commission_pct: ['reseller', 'bank'].includes(kind) && pct ? Number(pct) : null, };
    if (row.commission_pct != null && !(row.commission_pct >= 0 && row.commission_pct <= 100)) throw local('Commission is a percentage from 0 to 100.');
    const [p] = await must(sb.from('enc_partners').insert(row).select('id'));
    await audit(`Partner added · ${name} (${KIND[kind]})`, null, 'Partners');
    W.oppGo = `${B()}partners/${p.id}/`; return;
  }
  if (k === 'banks') {
    const pct = String(fd.get('pct') || '').trim();
    const patch = { commission_pct: pct ? Number(pct) : null };
    if (patch.commission_pct != null && !(patch.commission_pct >= 0 && patch.commission_pct <= 100)) throw local('Commission is a percentage from 0 to 100.');
    await must(sb.from('enc_partners').update(patch).eq('id', id).select('id'));
    return audit(`Commission for ${P.partners.find((y) => y.id === id)?.name || 'partner'}: ${pct || 'none'}%`, null, 'Partners');
  }
  if (k === 'key') {
    const name = String(fd.get('name') || '').trim(); if (!name) throw local('Name the key so you know where it’s used.');
    const env = fd.get('env') === 'live' ? 'live' : 'test';
    const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
    const key = `enc_${env}_${hex(crypto.getRandomValues(new Uint8Array(24)))}`;
    const prefix = key.slice(0, `enc_${env}_`.length + 6);
    const key_hash = hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key)));
    await must(sb.from('enc_api_keys').insert({ partner_id: id, name, prefix, key_hash, env }).select('id'));
    W.oppKey = { pid: id, key, name, t: Date.now() };
    return audit(`API key ${prefix}… created (${env}) for ${P.partners.find((x) => x.id === id)?.name || 'partner'}`, null, 'Partners');
  }
}
const AREA = { ann: 'cms', settings: 'cms', plans: 'cms', faq: 'cms', review: 'cms', post: 'cms' };
async function submitForms(forms, btn) {
  let ok = 0, bad = 0;
  if (btn) btn.disabled = true;
  for (const fm of forms) {
    const sb_ = $('button[type=submit]', fm); if (sb_) sb_.disabled = true;
    const m = msgEl(fm); if (m) m.hidden = true;
    try { await save(fm); ok++; delete fm.dataset.dirty; } catch (err) { bad++; showErr(fm, err, AREA[fm.dataset.oppform] || 'partners'); } finally { if (sb_) sb_.disabled = false; }
  }
  if (btn) btn.disabled = false;
  if (!bad && ok) {
    C().toast(forms.some((f) => AREA[f.dataset.oppform]) ? 'Published. encir.co shows it on the next page load.' : 'Saved.');
    O.loaded = 0;
    if (W.oppGo) { const g = W.oppGo; W.oppGo = null; return C().go(g); }
    rerender();
  }
}

// ---------- Routes ----------
const pv = (cur, fn) => () => { css(); return view(cur, fn); };
FLOW_ROUTES.unshift(
  [/^\/dashboard\/ops\/handoffs\/?$/, pv('handoffs', () => handoffs()), 'more'],
  [/^\/dashboard\/ops\/handoffs\/([0-9a-f-]{36})\/?$/, (id) => pv('handoffs', () => handoffs(id))(), 'more'],
  [/^\/dashboard\/ops\/partners\/?$/, pv('partners', partners), 'more'],
  [/^\/dashboard\/ops\/partners\/([0-9a-f-]{36})\/?$/, (id) => pv('partners', () => partner(id))(), 'more'],
  [/^\/dashboard\/ops\/cms\/?$/, pv('cms', () => cms('posts')), 'more'],
  [/^\/dashboard\/ops\/cms\/(faqs|reviews|footer)\/?$/, (t) => pv('cms', () => cms(t))(), 'more'],
);

// ---------- Events ----------
const onP = () => /\/dashboard\/ops\/(handoffs|partners|cms)\b/.test(location.pathname);
function markDirty(fm) { if (!fm || !['ann', 'settings', 'plans'].includes(fm.dataset.oppform)) return; fm.dataset.dirty = '1'; const p = $('[data-oppdirty]', fm); if (p) p.hidden = !changed(fm).length && fm.dataset.oppform !== 'ann'; }
document.addEventListener('click', async (e) => {
  if (!onP()) return;
  const row = e.target.closest('tr[data-oppedit]');
  if (row && !e.target.closest('a,button,input,select,label')) { const kd = row.dataset.oppedit, r = (P.cms[{ faq: 'faqs', review: 'reviews', post: 'posts', footer: 'footer' }[kd]] || []).find((x) => String(kd === 'post' ? x.slug : x.id) === row.dataset.id); const slot = $('[data-oppeditor]'); if (slot && r) { slot.innerHTML = editor(kd, r); if (kd === 'post') bindPostEditor($('form', slot)); slot.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); $('input,textarea', slot)?.focus(); } return; }
  const b = e.target.closest('[data-opp]'); if (!b) return;
  const a = b.dataset.opp;
  if (a === 'toggle') { const el = document.getElementById(b.dataset.t); if (el) { el.hidden = !el.hidden; if (!el.hidden) $('input:not([type=hidden]),select', el)?.focus(); } return; }
  if (a === 'new') { const slot = $('[data-oppeditor]'); if (slot) { slot.innerHTML = editor(b.dataset.k, null); if (b.dataset.k === 'post') bindPostEditor($('form', slot)); $('input,textarea', slot)?.focus(); } return; }
  if (a === 'pdel') {
    if (W.oppDel !== b.dataset.id) { W.oppDel = b.dataset.id; b.textContent = 'Click again to delete for good'; return; }
    W.oppDel = null; b.disabled = true;
    try { await must(sb.from('enc_posts').delete().eq('slug', b.dataset.id).select('slug')); await audit(`Website · deleted post /blog/${b.dataset.id}/`, null, 'CMS'); C().toast('Post deleted.'); rerender(); } catch (err) { b.disabled = false; C().toast(friendly(err)); }
    return;
  }
  if (a === 'close') { const slot = $('[data-oppeditor]'); if (slot) slot.innerHTML = ''; return; }
  if (a === 'publish') { const forms = $$('form[data-oppform][data-dirty]'); if (!forms.length) return C().toast('Nothing to publish, no changes yet.'); return submitForms(forms, b); }
  if (a === 'copy') { const k = $('[data-oppkey]')?.textContent || ''; try { await navigator.clipboard.writeText(k); C().toast('Key copied.'); } catch { C().toast('Select the key and copy it.'); } return; }
  if (a === 'keydone') { W.oppKey = null; return rerender(); }
  const pageMsg = (err) => { const el = $('[data-oppmsg-page]'); if (el) { el.hidden = false; el.innerHTML = `${esc(MSG.partners)}<small>${esc(friendly(err))}</small>`; } else C().toast(MSG.partners); };
  if (a === 'kyc') {
    b.disabled = true;
    try {
      const { error } = await sb.rpc('enc_partner_kyc', { p_partner: b.dataset.id, p_ok: b.dataset.ok === '1' }); if (error) throw error;
      const nm = P.partners.find((y) => y.id === b.dataset.id)?.name || 'partner';
      await audit(b.dataset.ok === '1' ? `KYC checked for ${nm}` : `KYC undone for ${nm} (banks removed)`, null, 'Partners');
      C().toast(b.dataset.ok === '1' ? 'KYC marked as checked. You can assign them a bank now.' : 'KYC undone. Their banks were removed.'); rerender();
    } catch (err) { b.disabled = false; C().toast(friendly(err)); }
    return;
  }
  if (a === 'revoke') {
    if (W.oppRev !== b.dataset.id) { W.oppRev = b.dataset.id; b.textContent = 'Click again to revoke'; return; }
    W.oppRev = null; b.disabled = true;
    try { const [kk] = await must(sb.from('enc_api_keys').update({ revoked_at: new Date().toISOString() }).eq('id', b.dataset.id).select('prefix')); await audit(`API key ${kk.prefix}… revoked`, null, 'Partners'); C().toast('Key revoked.'); rerender(); } catch (err) { b.disabled = false; b.textContent = 'Revoke'; pageMsg(err); }
    return;
  }
  if (a === 'mapprove' || a === 'mdecline') {
    const row = b.closest('tr');
    if (a === 'mdecline') {
      if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Decline?'; return; }
      b.disabled = true;
      try { const [x] = await must(sb.from('enc_marketer_applications').update({ status: 'declined', reviewed_at: new Date().toISOString(), reviewed_by: O.me?.user_id || null }).eq('id', b.dataset.id).select('full_name')); await audit(`Marketer application declined · ${x.full_name}`, null, 'Partners'); C().toast('Application declined.'); rerender(); } catch (err) { b.disabled = false; C().toast(friendly(err)); }
      return;
    }
    const pct = Number(String($('[data-mpct]', row)?.value || '').replace('%', '').trim());
    if (!(pct > 0 && pct <= 50)) return C().toast('Set their commission first, between 0.1% and 50%.');
    b.disabled = true; b.textContent = 'Approving…';
    try {
      const { data, error } = await sb.rpc('enc_marketer_approve', { p_app: b.dataset.id, p_pct: pct });
      if (error) throw error;
      const r = await sb.functions.invoke('enc-admin-users', { body: { action: 'add_person', kind: 'partner', email: data.email, name: data.name, method: 'invite', partner_id: data.partner_id, partner_role: 'owner' } });
      await audit(`Marketer approved · ${data.name} at ${pct}% · encir.co/r/${data.code}`, null, 'Partners');
      if (r.error || r.data?.error) C().toast(`Approved, but the sign-in email didn’t go out (${r.data?.error || friendly(r.error)}). Give them access from the partner page.`);
      else C().toast(`Approved. ${data.name} gets an email to set their Partner portal password. Their link: encir.co/r/${data.code}`);
      rerender();
    } catch (err) { b.disabled = false; b.textContent = 'Approve'; C().toast(friendly(err)); }
    return;
  }
  if (a === 'payout') {
    const ok = b.dataset.ok === '1';
    let note = null;
    if (!ok) { note = prompt('Why are you declining this payout? The partner sees this.'); if (note === null) return; }
    b.disabled = true;
    try {
      const { error } = await sb.rpc('enc_decide_payout', { p_request: b.dataset.id, p_approve: ok, p_note: note });
      if (error) throw error;
      await audit(`Payout ${ok ? 'marked paid' : 'declined'}`, null, 'Partners');
      C().toast(ok ? 'Payout marked paid. The partner gets an email.' : 'Payout declined. The commission is available to them again.');
      rerender();
    } catch (err) { b.disabled = false; C().toast(friendly(err)); }
    return;
  }
  if (a === 'pstatus') {
    b.disabled = true;
    try { const [p] = await must(sb.from('enc_partners').update({ status: b.dataset.v }).eq('id', b.dataset.id).select('name')); await audit(`Partner ${p.name} ${b.dataset.v === 'paused' ? 'paused' : 'reactivated'}`, null, 'Partners'); C().toast(b.dataset.v === 'paused' ? 'Access paused.' : 'Reactivated.'); rerender(); } catch (err) { b.disabled = false; pageMsg(err); }
  }
});
document.addEventListener('input', (e) => {
  if (!onP()) return;
  const fm = e.target.closest('form[data-oppform]'); if (!fm) return;
  markDirty(fm);
  if (fm.dataset.oppform === 'ann') {
    const fd = new FormData(fm), box = $('[data-oppann]', fm), txt = String(fd.get('text') || '').trim();
    if (box) { box.className = `opp-ann ${txt ? `${['blue', 'light'].includes(fd.get('style')) ? fd.get('style') : 'navy'}${fd.get('on') ? '' : ' off'}` : 'none'}`; $('[data-oppanntxt]', box).textContent = txt || 'No announcement set here yet.'; }
  }
});
// Bank assignments: picking a partner for a bank saves straight away.
document.addEventListener('change', async (e) => {
  const sel = e.target.closest?.('select[data-opp="assign"]'); if (!sel || !onP()) return;
  const bank = sel.dataset.bank, pid = sel.value || null, t = BANKS.find(([k]) => k === bank)?.[1] || bank;
  sel.disabled = true;
  try {
    const { error } = await sb.rpc('enc_assign_bank', { p_bank: bank, p_partner: pid }); if (error) throw error;
    const nm = pid ? P.partners.find((y) => y.id === pid)?.name || 'partner' : null;
    await audit(nm ? `${t} assigned to ${nm}` : `${t} unassigned`, null, 'Partners');
    C().toast(nm ? `${t} requests now go to ${nm}.` : `${t} is unassigned. Its requests email the team.`); rerender();
  } catch (err) { sel.disabled = false; C().toast(friendly(err)); rerender(); }
});
document.addEventListener('change', (e) => { if (onP() && e.target.closest('form[data-oppform]')) e.target.dispatchEvent(new Event('input', { bubbles: true })); });
document.addEventListener('submit', (e) => {
  const fm = e.target; if (!fm.matches?.('form[data-oppform]')) return;
  e.preventDefault();
  submitForms([fm]);
});
// Keep an unsaved edit from being lost by accident.
window.addEventListener('beforeunload', (e) => { if (onP() && $$('form[data-oppform][data-dirty]').length) { e.preventDefault(); e.returnValue = ''; } });
