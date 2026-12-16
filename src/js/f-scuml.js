// Flow 04 · SCUML registration (Figma S1–S8) and its AI path (AI-S1…AI-S7).
// SCUML is free at the EFCC; Encirco charges its service fee. Encirco staff submit on the SCUML portal and record the
// reference (registry_ref) and registration number (rc_number) on the filing; this module shows that real state.
import { kit, registerFlow } from './flows.js';
import { ai } from './f-ai.js';

const { di, money, dmy, dlong, uid, title, top, ph, field, inp, sel, foot, stepHref, msg, saveDraft, loadFiling, paint, W, esc, sb, friendly, spin, clock, payMethods, ensureDraft, openSheet, closeSheet } = kit;
const C = () => kit.C;
const $ = (s, el = document) => el.querySelector(s);
const SLUG = 'scuml';

// DNFBP sectors under the Money Laundering (Prevention and Prohibition) Act 2022
const SECTORS = [
  ['real_estate', 'Real estate agency', 'Real estate agencies', 'a real estate agency', /real estate|property|estate agen|realtor|land/i],
  ['hotels', 'Hotels & hospitality', 'Hotels and hospitality businesses', 'a hotel and hospitality business', /hotel|hospitality|guest ?house|shortlet/i],
  ['cars', 'Car dealership', 'Car dealerships', 'a car dealership', /car|auto|vehicle|motor/i],
  ['jewellery', 'Jewellery & precious stones', 'Dealers in jewellery and precious stones', 'a dealer in jewellery and precious stones', /jewel|gold|precious|gem/i],
  ['professional', 'Law, accounting & audit', 'Law, accounting and audit firms', 'a professional services firm', /law|legal|account|audit/i],
  ['ngo', 'NGOs & charities', 'NGOs and charities', 'a non-governmental organisation', /ngo|charit|non-?profit|foundation/i],
  ['supermarket', 'Supermarkets', 'Supermarkets', 'a supermarket', /supermarket|mart\b|grocer/i],
  ['clearing', 'Clearing & forwarding', 'Clearing and forwarding agents', 'a clearing and forwarding agent', /clearing|forward|customs|freight/i],
  ['mortgage', 'Mortgage & finance', 'Mortgage and finance businesses', 'a mortgage and finance business', /mortgage|finance|lending|loan/i],
  ['consultancy', 'Consultancy', 'Consultancies', 'a consultancy', /consult/i],
];
const sec = (k) => SECTORS.find(([x]) => x === k);
const DOCS = [['cert_inc', 'Certificate of incorporation'], ['memart', 'MEMART'], ['status_report', 'CAC status report (Form CAC 1.1)'], ['tin', 'TIN certificate'], ['utility', 'Utility bill (last 3 months)']];
const price = (st) => st.f.filing_prices?.total_ngn || kit.priceOf(SLUG).total_ngn || 26875;
const bizName = (st) => st.d.info?.name || st.f.businesses?.name || C().D.biz?.name || 'your business';
const shortBiz = (st) => title(bizName(st)).replace(/ Limited$/i, ' Ltd');
const docOf = (st, k, person = '') => st.docs.filter((x) => x.kind === k && (x.person || '') === person).pop();
const okId = (v) => /^\d{11}$/.test(v || '');

// Pre-fill from the business profile and the company filing Encirco did for it (if any)
function ensure(st) {
  if (st.d.prefilled || st.pre) return;
  st.pre = true;
  const bizId = st.f.business_id || C().D.biz?.id;
  sb.from('enc_filings').select('data, rc_number, status, business_id').eq('filing_slug', 'company').order('updated_at', { ascending: false }).limit(10).then(({ data }) => {
    const rows = (data || []).filter((r) => !bizId || r.business_id === bizId);
    prefill(st, rows.find((r) => r.status === 'approved') || rows[0]);
    if (W.cur !== st) return;
    if (/\/dashboard\/t\//.test(location.pathname)) ai.paint(); else if (['name', 'info', 'owners'].includes(st.step) && !document.activeElement?.matches?.('input, textarea, select')) paint(st.step);
  });
}
function prefill(st, co) {
  const d = st.d;
  if (d.prefilled) return;
  const D = C().D;
  const biz = D.businesses?.find((b) => b.id === st.f.business_id) || D.biz;
  const cd = co?.data || {};
  const a = cd.address || {};
  d.info = d.info || {
    name: (cd.reserved_name || biz?.name || '').toUpperCase(),
    rc: co?.rc_number || biz?.rc_number || '',
    tin: '', incorporated: '', turnover: '',
    address: a.mode === 'virtual' ? '' : [a.street, a.city, a.lga, a.state].filter(Boolean).join(', '),
    source: co ? 'filing' : biz ? 'profile' : '',
  };
  if (!d.sectors?.length && biz?.industry) { const m = SECTORS.find(([, , , , r]) => r.test(biz.industry)); if (m) d.sectors = [m[0]]; }
  if (!d.owners?.length) {
    const tot = Number(cd.shares) || 0;
    if (cd.directors?.length) {
      d.owners = cd.directors.map((x) => { const sh = (cd.shareholders || []).find((s) => s.dir === x.id); return { id: uid(), name: `${x.first || ''} ${x.last || ''}`.trim(), role: 'Director', pct: sh && tot ? Math.round((sh.shares / tot) * 100) : 0, nin: x.nin || '', bvn: cd.bank?.bvn?.[x.id] || '' }; });
      for (const s of cd.shareholders || []) if (!s.dir && tot && s.shares / tot >= 0.05) d.owners.push({ id: uid(), name: s.name, role: 'Beneficial owner', pct: Math.round((s.shares / tot) * 100), nin: '', bvn: '' });
    } else d.owners = [{ id: uid(), name: D.profile.full_name || '', role: 'Director', pct: 100, nin: '', bvn: '' }];
  }
  d.prefilled = true;
}

// ---------- S1 · Eligibility ----------
function eligView(st) {
  ensure(st);
  const d = st.d; const sel_ = d.sectors || [];
  const s1 = sec(sel_[0]);
  return { html: `<div class="wz-head"><h1>Does your business need SCUML?</h1><p>SCUML applies to designated non-financial businesses and professions (DNFBPs). Pick what ${esc(shortBiz(st))} does.</p></div>
  <div class="sc-chips" role="group" aria-label="What the business does" style="display:flex;flex-wrap:wrap;gap:8px;max-width:556px">${SECTORS.map(([k, t]) => `<button type="button" class="sc-chip" data-sc="sector" data-k="${k}" aria-pressed="${sel_.includes(k)}" style="display:inline-flex;align-items:center;gap:6px;height:34px;padding:0 12px;border-radius:17px;font:inherit;font-size:14px;cursor:pointer;${sel_.includes(k) ? 'background:var(--blbg);border:1px solid var(--bl);color:var(--bl)' : 'background:var(--cd);border:1px solid var(--ln);color:var(--k)'}">${sel_.includes(k) ? di('check', 14) : ''}${t}</button>`).join('')}</div>
  ${s1 ? `<div class="sc-res" style="display:flex;flex-direction:column;gap:8px;padding:18px 20px;border-radius:12px;background:var(--ambg)"><b style="display:flex;align-items:center;gap:10px;font-size:16px;line-height:24px;font-weight:500">${di('alert', 18, 'dk-amber')}SCUML registration is required</b><p style="margin:0;font-size:15px;line-height:22px;color:var(--m)">${esc(s1[2])} are DNFBPs under the Money Laundering (Prevention and Prohibition) Act 2022. Banks may freeze accounts without a SCUML certificate.</p></div>`
    : `<div class="dk-co">${di('info', 16)}<span class="t"><b>Not sure?</b><p>If none of these describe your business, you probably don’t need SCUML. Ask Encirco and a compliance officer will confirm.</p></span></div>`}
  <div class="wz-foot"><span class="sp"></span><span class="msg" data-wmsg role="alert"></span><button class="b b-blue" type="submit"${s1 ? '' : ' disabled'}>${st.isNew ? 'Start registration' : 'Continue'}</button></div>` };
}

// ---------- S2 · Business info ----------
function infoView(st) {
  ensure(st);
  const i = st.d.info || {};
  const src = i.source === 'filing' ? `Imported from your Encirco incorporation${i.rc ? ` · ${esc(/^rc/i.test(i.rc) ? i.rc : 'RC ' + i.rc)}` : ''}` : i.source === 'profile' ? 'Pre-filled from your business profile' : '';
  return { html: `<div class="wz-head"><h1>Business information</h1><p>We pre-filled what we could. Check it matches your documents.</p></div>
  ${src ? `<div class="dk-co">${di('refresh', 16)}<span class="t"><b>${src}</b><p>Last updated ${dmy(st.f.updated_at || new Date())}, ${clock(st.f.updated_at || new Date())}</p></span></div>` : ''}
  <div class="dk-card">
    ${field('Registered name', inp('name', i.name, 'required maxlength="200" autocomplete="organization"'))}
    <div class="dk-row2">${field('RC number', `<div class="dk-in mono"><input name="rc" value="${esc(i.rc || '')}" required maxlength="14" placeholder="RC 1234567" autocomplete="off"></div>`)}${field('TIN', `<div class="dk-in mono"><input name="tin" value="${esc(i.tin || '')}" required maxlength="16" placeholder="1234567-0001" autocomplete="off"></div>`)}</div>
    ${field('Business sector', sel('sector', i.sector || st.d.sectors?.[0], SECTORS.map(([k, t]) => [k, t])))}
    <div class="dk-row2">${field('Date of incorporation', `<div class="dk-in">${di('calendar', 16)}<input type="date" name="incorporated" value="${esc(i.incorporated || '')}" required></div>`)}${field('Annual turnover (estimate)', `<div class="dk-in"><span class="pre">₦</span><input name="turnover" inputmode="numeric" value="${esc(i.turnover ? kit.fmtNum(i.turnover) : '')}" required data-num></div>`)}</div>
    ${field('Business address', inp('address', i.address, 'required maxlength="200" autocomplete="street-address"'))}
  </div>
  ${foot(st)}` };
}
function infoCollect(st, fd) {
  const v = (k) => (fd.get(k) || '').trim();
  const i = { ...(st.d.info || {}), name: v('name').toUpperCase(), rc: v('rc'), tin: v('tin'), sector: v('sector') || st.d.info?.sector || st.d.sectors?.[0], incorporated: v('incorporated'), turnover: kit.num(v('turnover')), address: v('address') };
  if (!i.name) return msg('Enter the registered name.');
  if (!/^(rc|bn)?\s?\d{3,10}$/i.test(i.rc)) return msg('Enter the RC number, e.g. RC 1234567.');
  if (!/^\d{6,10}-?\d{0,4}$/.test(i.tin)) return msg('Enter the TIN, e.g. 1234567-0001.');
  if (!i.incorporated) return msg('Enter the date of incorporation.');
  if (!i.turnover) return msg('Enter an estimate of annual turnover.');
  if (i.address.length < 8) return msg('Enter the business address.');
  st.d.info = i;
  if (!st.d.sectors?.includes(i.sector)) st.d.sectors = [i.sector, ...(st.d.sectors || [])];
  return true;
}

// ---------- S3 · Documents ----------
function docRow(st, k, label) {
  const doc = docOf(st, k);
  const head = `<b style="font-size:13px;line-height:18px;font-weight:500">${label}</b>`;
  if (doc) return `${head}<div class="up-row"${doc.rejected ? ' style="border-color:var(--rdln)"' : ''}><span class="dk-tile"${doc.rejected ? ' style="background:var(--rdbg)"' : ''}>${di('file', 18)}</span><span class="t"><b>${esc(doc.name)}</b><small${doc.rejected ? ' class="dk-red"' : ''}>${doc.rejected ? 'File is unreadable — try a clearer scan' : `${doc.size_bytes ? `${Math.max(1, Math.round(doc.size_bytes / 1024))} KB · ` : ''}${doc.verified ? 'Verified by Encirco' : 'Uploaded · Encirco checks it'}`}</small></span>${doc.verified ? di('checkc', 18, 'dk-green') : ''}<button class="dk-icb" type="button" data-sc="deldoc" data-doc="${doc.id}" aria-label="Remove ${esc(doc.name)}">${di('trash', 18)}</button></div>`;
  return `${head}<label class="up-row drop"><span class="dk-tile">${di('upload', 18)}</span><span class="t"><b>Upload ${label.split(' (')[0].replace(/^(\w)/, (m) => m.toLowerCase()).replace(/^cAC/, 'CAC').replace(/^mEMART/, 'MEMART').replace(/^tIN/, 'TIN')}</b><small>PDF, JPG or PNG · up to 10 MB</small></span><span class="b b-line b-sm">Browse</span><input type="file" accept="application/pdf,image/png,image/jpeg,image/webp" data-scup="${k}" aria-label="Upload ${esc(label)}"></label>`;
}
function docsView(st) {
  return { html: `<div class="wz-head"><h1>Upload company documents</h1><p>Clear scans or PDFs. Encirco checks each one before it goes to the EFCC.</p></div>
  <div class="dk-card" style="gap:12px">${DOCS.map(([k, t]) => docRow(st, k, t)).join('')}</div>
  ${foot(st)}` };
}
function docsCollect(st) {
  const miss = DOCS.filter(([k]) => !docOf(st, k));
  if (miss.length) return msg(`Upload the ${miss[0][1].split(' (')[0].replace(/^(\w)/, (m) => m.toLowerCase()).replace(/^cAC/, 'CAC').replace(/^mEMART/, 'MEMART').replace(/^tIN/, 'TIN')}${miss.length > 1 ? ` and ${miss.length - 1} more` : ''}.`);
  return true;
}

// ---------- S4 · Directors & beneficial owners ----------
function ownerCard(st, o) {
  const k = (f) => `o_${o.id}_${f}`;
  const fresh = !o.name;
  return `<div class="dk-card" style="gap:12px">
    <div style="display:flex;align-items:center;gap:12px"><span class="dk-av g">${esc((o.name || '?').trim()[0]?.toUpperCase() || '?')}</span><span style="display:flex;flex-direction:column;gap:1px;flex:1;min-width:0"><b style="font-size:15px;line-height:22px;font-weight:500">${esc(o.name || 'New person')}</b><small style="font-size:14px;line-height:20px;color:var(--m)">${o.role === 'Director' ? `Director${o.pct ? ` · ${o.pct}% owner` : ''}` : `Beneficial owner · ${o.pct || 0}%`}</small></span><button class="dk-icb" type="button" data-sc="delo" data-id="${o.id}" aria-label="${o.edit ? 'Done editing' : 'Edit'} ${esc(o.name || 'this person')}">${di('more', 18)}</button></div>
    ${fresh || o.edit ? `<div class="dk-row2">${field('Full name', inp(k('name'), o.name, 'required maxlength="120" autocomplete="off"'))}${field('Role', sel(k('role'), o.role || 'Beneficial owner', ['Director', 'Beneficial owner']))}</div>${fresh ? '' : `<button class="b b-ghost b-sm" type="button" data-sc="remo" data-id="${o.id}" style="align-self:flex-start;color:var(--rd)">Remove ${esc(o.name)}</button>`}` : ''}
    <div class="dk-row2">${field('BVN', `<div class="dk-in mono"><input name="${k('bvn')}" value="${esc(o.bvn || '')}" inputmode="numeric" maxlength="11" pattern="[0-9]{11}" placeholder="11-digit BVN" autocomplete="off">${okId(o.bvn) ? di('checkc', 16, 'dk-green') : ''}</div>`)}${field('NIN', `<div class="dk-in mono"><input name="${k('nin')}" value="${esc(o.nin || '')}" inputmode="numeric" maxlength="11" pattern="[0-9]{11}" placeholder="11-digit NIN" autocomplete="off">${okId(o.nin) ? di('checkc', 16, 'dk-green') : ''}</div>`)}</div>
    <div style="display:flex;align-items:center;gap:10px"><span style="flex:1;height:6px;border-radius:3px;background:var(--mu);overflow:hidden"><i style="display:block;height:100%;width:${Math.min(100, o.pct || 0)}%;background:var(--bl);border-radius:3px"></i></span><label style="display:inline-flex;align-items:center;font-size:14px;line-height:20px;color:var(--m)"><input name="${k('pct')}" value="${o.pct || 0}" inputmode="numeric" maxlength="3" data-scpct aria-label="Ownership percent for ${esc(o.name || 'this person')}" style="width:${String(o.pct || 0).length}ch;padding:0;border:0;background:none;font:inherit;color:inherit;text-align:right;outline-offset:2px">% ownership</label></div>
  </div>`;
}
function ownersView(st) {
  ensure(st);
  return { g16: true, html: `<div class="wz-head"><h1>Directors and beneficial owners</h1><p>List everyone who controls 5% or more. Encirco verifies each BVN and NIN.</p></div>
  ${(st.d.owners || []).map((o) => ownerCard(st, o)).join('')}
  <button class="pp-add h44" type="button" data-sc="addo" style="justify-content:center">${di('plus', 16)}Add person</button>
  ${foot(st)}` };
}
function looseOwners(st, form) {
  if (!form) return;
  const fd = new FormData(form);
  for (const o of st.d.owners || []) for (const f of ['name', 'role', 'bvn', 'nin', 'pct']) { const v = fd.get(`o_${o.id}_${f}`); if (v != null) o[f] = f === 'pct' ? Math.max(0, Math.min(100, Number(String(v).replace(/\D/g, '')) || 0)) : String(v).trim(); }
}
function ownersCollect(st) {
  looseOwners(st, $('[data-wform]'));
  const os = st.d.owners || [];
  if (!os.some((o) => o.role === 'Director')) return msg('Add at least one director.');
  for (const o of os) {
    if (!o.name) return msg('Enter each person’s full name.');
    if (!okId(o.bvn)) return msg(`${o.name}’s BVN has 11 digits.`);
    if (!okId(o.nin)) return msg(`${o.name}’s NIN has 11 digits.`);
    if (o.role !== 'Director' && o.pct < 5) return msg(`${o.name} owns under 5% — remove them or fix the percentage.`);
  }
  const sum = os.reduce((s, o) => s + (o.pct || 0), 0);
  if (sum > 100) return msg(`Ownership adds up to ${sum}%. It can’t be more than 100%.`);
  os.forEach((o) => { o.edit = false; });
  return true;
}

// ---------- S5 · Review & declare ----------
function reviewView(st) {
  const d = st.d, i = d.info || {};
  const os = d.owners || [];
  const done = DOCS.filter(([k]) => docOf(st, k));
  const dir = os.find((o) => o.role === 'Director');
  const card = (h, step, rows) => `<div class="rv-card"><div class="h"><span>${h}</span><a href="${stepHref(st, step)}" data-link>Edit</a></div>${rows.map(([k, v]) => `<div class="dk-kv"><span>${k}</span><span>${esc(v || '—')}</span></div>`).join('')}</div>`;
  const missing = [];
  if (!i.tin) missing.push(['info', 'Business info']);
  if (done.length < DOCS.length) missing.push(['documents', 'Documents']);
  if (!os.length || os.some((o) => !okId(o.bvn) || !okId(o.nin))) missing.push(['owners', 'Directors & owners']);
  return { html: `<div class="wz-head"><h1>Review and declaration</h1><p>The EFCC requires a signed declaration from a director.</p></div>
  ${missing.length ? `<div class="dk-co amber">${di('alert', 16)}<span class="t"><b>A few things are missing</b><p>${missing.map(([k, n]) => `<a href="${stepHref(st, k)}" data-link>${n}</a>`).join(' · ')}</p></span></div>` : ''}
  ${card('Business', 'info', [['Name', i.name], ['Sector', sec(i.sector || d.sectors?.[0])?.[1]], ['RC / TIN', [i.rc && (/^rc/i.test(i.rc) ? i.rc : 'RC ' + i.rc), i.tin].filter(Boolean).join(' · ')]])}
  ${card('People', 'owners', [['Directors', os.filter((o) => o.role === 'Director').map((o) => o.name).join(', ')], ['Beneficial owners', os.filter((o) => o.pct).map((o) => `${o.name} ${o.pct}%`).join(' · ')]])}
  ${card('Documents', 'documents', [['Uploaded', `${done.length} of ${DOCS.length}${done.length && done.every(([k]) => docOf(st, k).verified) ? ' · all verified by Encirco' : ' · Encirco checks them before filing'}`]])}
  <div class="dk-card muted" style="gap:10px"><b style="font-size:15px;line-height:22px;font-weight:500">Declaration</b><p style="margin:0;font-size:14px;line-height:20px;color:var(--m)">I declare that the information provided is true, and that ${esc(title(i.name || bizName(st)))} will keep records, report suspicious transactions and comply with the Money Laundering (Prevention and Prohibition) Act 2022.</p>
    <label class="dk-check"><input type="checkbox" name="declare"${d.signed ? ' checked' : ''}${missing.length ? ' disabled' : ''}>I agree · signed as ${esc(dir?.name || C().D.profile.full_name || 'a director')}, Director</label></div>
  ${foot(st, 'Continue to payment', { blue: true, disabled: missing.length > 0 })}` };
}
function reviewCollect(st, fd) {
  if (fd.get('declare') !== 'on') return msg('Tick the declaration to continue.');
  const dir = (st.d.owners || []).find((o) => o.role === 'Director');
  st.d.signed = { name: dir?.name || C().D.profile.full_name, at: new Date().toISOString() };
  return true;
}

// ---------- S6 · Payment ----------
function paymentView(st) {
  const ps = st.f.payment_status;
  return { html: `<div class="wz-head"><h1>Payment</h1><p>SCUML registration is free from the EFCC. You only pay Encirco’s service fee.</p></div>
  ${ps === 'unpaid' ? payMethods(st, true) : `<div class="pm-list"><div class="pm"><span class="dk-tile">${di(ps === 'paid' ? 'checkc' : 'clock', 18)}</span><span class="t"><b>${ps === 'paid' ? `Paid ${money(st.f.amount_ngn || price(st))}` : `Payment requested · ${money(st.f.amount_ngn || price(st))}`}</b><small>${ps === 'paid' ? 'Confirmed' : `By ${esc(st.f.payment_method || 'transfer')} · Encirco confirms it by email`}</small></span></div></div>`}
  ${!st.d.signed ? `<div class="dk-co amber">${di('alert', 16)}<span class="t"><b>Sign the declaration first</b><p><a href="${stepHref(st, 'review')}" data-link>Go to Review</a> and tick the declaration.</p></span></div>` : ''}
  ${ps === 'unpaid' ? '<p class="dk-hint">Card and transfer payments aren’t automatic yet: we send a secure link or account details, then confirm when it lands.</p>' : ''}
  <div class="wz-foot"><a class="b b-line" href="${stepHref(st, 'review')}" data-link>${di('arrowl', 16)}Back</a><span class="sp"></span><span class="msg" data-wmsg role="alert"></span><button class="b b-blue" type="submit" data-w-sub="pay"${st.d.signed ? '' : ' disabled'}>${ps === 'unpaid' ? `Pay ${money(price(st))}` : 'Submit to Encirco'}</button></div>` };
}
async function submitAndPay(st, method) {
  if (st.f.payment_status === 'unpaid') {
    st.d.pay_method = method || 'transfer'; await saveDraft(st);
    const { error } = await sb.rpc('enc_request_payment', { p_filing: st.f.id, p_method: st.d.pay_method }); if (error) throw error;
  }
  const { error } = await sb.rpc('enc_submit_filing', { p_filing: st.f.id }); if (error) throw error;
  W.cur = await loadFiling(st.f.id, true);
  const row = C().D.filings.find((x) => x.id === st.f.id); if (row) row.status = 'submitted';
}

// ---------- S7 tracking · S8 certificate ----------
const visitChecklist = (st) => [['cac', 'Printed CAC certificate and MEMART'], ['clients', `List of ${new Date().getFullYear()} clients you served`], ['policy', 'Your AML policy (ask Encirco for a template)'], ['officer', 'Name of your compliance officer']];
function after(st) {
  const f = st.f;
  const name = shortBiz(st);
  const crumbs = top([['Filings', C().BASE + 'filings/'], [`SCUML · ${name}`]], f.status === 'approved' ? '' : `<a class="dk-ask" href="${C().BASE}ask/" data-link>${di('spark', 15)}Ask Encirco</a>`);
  if (f.status === 'approved') return crumbs + ph('SCUML', C().BASE + 'filings/') + certificate(st);
  const paid = f.payment_status === 'paid';
  const ev = (k) => st.ev.filter((e) => e.kind === k).pop();
  const atEFCC = f.status === 'in_review' || !!f.registry_ref;
  const allV = DOCS.every(([k]) => docOf(st, k)?.verified);
  const rows = [
    ...(paid ? [] : [['now', 'Payment requested', `Waiting for your ${f.payment_method || ''} payment to land`]]),
    [atEFCC ? 'done' : paid ? 'now' : 'todo', 'Submitted to SCUML portal', ev('filed')?.created_at ? `${dmy(ev('filed').created_at)}, ${clock(ev('filed').created_at)}` : atEFCC ? 'Filed by Encirco' : 'Within 1 working day of payment'],
    [allV ? 'done' : atEFCC ? 'now' : 'todo', 'Documents verified', allV ? 'Encirco compliance desk' : 'Encirco checks each document first'],
    [f.status === 'query' ? 'bad' : atEFCC ? 'now' : 'todo', f.status === 'query' ? 'EFCC asked a question' : 'Verification visit', f.status === 'query' ? 'Needs your answer below' : 'An officer may visit your office — we’ll warn you 24 hrs before'],
    ['todo', 'Certificate issued', 'Usually within 10 working days'],
    ['todo', 'Annual AML returns', 'We’ll remind you every quarter'],
  ];
  const ic = { done: 'checkc', now: 'spinner', todo: 'checkc', bad: 'alert' };
  const pill = f.status === 'query' ? `<span class="pl a">${di('alert', 14)}Needs you</span>` : atEFCC ? `<span class="pl b">${di('clock', 14)}With EFCC</span>` : `<span class="pl b">${di('clock', 14)}With Encirco</span>`;
  return `${crumbs}${ph('SCUML', C().BASE + 'filings/')}<div class="trk">${pill}<h1>${f.status === 'query' ? 'The EFCC has a question' : atEFCC ? 'Your SCUML application is under review' : 'Your SCUML application is with Encirco'}</h1>
    <p>${f.registry_ref ? `Reference ${esc(f.registry_ref)}` : `Ref ENC-${f.id.slice(0, 8).toUpperCase()}`} · Typical review time 5–10 working days</p>
    <div class="dk-card">${rows.map(([s, t, sub]) => `<div class="tl-r ${s}">${s === 'now' ? spin(18) : di(ic[s], 18)}<span class="t"><b>${esc(t)}</b><small>${esc(sub)}</small></span></div>`).join('')}</div>
    ${f.status === 'query' ? `<form class="dk-card" data-answer style="gap:12px;padding:16px 20px"><b class="dk-h2">${di('message', 16)} ${esc(f.query_text || 'The EFCC asked for more information')}</b><div class="dk-in"><textarea name="answer" rows="3" maxlength="2000" required placeholder="Your answer"></textarea></div><div class="wz-foot" style="padding:0"><span class="sp"></span><span class="msg" data-wmsg role="alert"></span><button class="b b-dark" type="submit">Send to Encirco</button></div></form>` : ''}
    <div class="dk-co">${di('info', 16)}<span class="t"><b>Prepare for a possible visit</b><p>Keep your CAC documents and a list of clients you served this year at your office. Ask Encirco for the full checklist.</p></span></div></div>`;
}
function certificate(st) {
  const f = st.f, i = st.d.info || {};
  const when = st.ev.filter((e) => e.kind === 'approved').pop()?.created_at || f.updated_at;
  const docs = st.docs.filter((x) => x.folder === 'Certificates' || /cert|ack/i.test(x.kind || '') && !DOCS.some(([k]) => k === x.kind));
  const s = sec(i.sector || st.d.sectors?.[0]);
  const no = f.rc_number || '';
  const short = (d) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  return `<div class="cert-wrap"><div class="cert-l"><span class="pl g">${di('checkc', 14)}SCUML registered</span><h1${shortBiz(st).length <= 18 ? ' style="white-space:nowrap"' : ''}>${esc(shortBiz(st).replace(/ Ltd$/, ''))} is SCUML-registered</h1><p style="margin:0">${no ? `Registration no. ${esc(no)} · ` : ''}Issued ${short(when)}</p>
    <div class="dk-card">${docs.length ? docs.map((x) => `<button class="cert-file" type="button" data-w="opendoc" data-path="${esc(x.path || '')}">${di('file', 18)}<span>${esc(x.name)}</span>${di('download', 18)}</button>`).join('')
      : ['SCUML certificate.pdf', 'Acknowledgement letter.pdf'].map((n) => `<div class="cert-file" style="color:var(--m)">${di('file', 18)}<span>${n}</span><small style="font-size:12px">Arriving soon</small></div>`).join('')}</div>
    <div class="dk-co">${di('building', 16)}<span class="t"><b>Share with your bank</b><p>Send the certificate to your bank’s compliance team to lift any restrictions.</p></span></div></div>
  <div class="cert" aria-label="Certificate summary" style="min-height:600px;box-shadow:0 10px 30px rgba(0,0,0,.08)"><span class="a" style="line-height:16px">ECONOMIC AND FINANCIAL CRIMES COMMISSION</span><span class="b" style="line-height:16px">Special Control Unit against Money Laundering</span><span class="c" style="font-size:24px;line-height:28px">Certificate of Registration</span><p class="d">Designated Non-Financial Business</p><span class="gap" style="height:20px"></span><p class="d">This is to certify that</p><span class="e" style="line-height:24px">${esc((i.name || bizName(st)).toUpperCase())}</span><p class="f">has been registered with the Special Control Unit against Money Laundering as ${esc(s?.[3] || 'a designated non-financial business')}.</p><span class="gap2" style="height:30px"></span>${no ? `<span class="g">${esc(no)}</span>` : ''}<p class="h">Abuja, ${dlong(when)}</p></div></div>`;
}

// ---------- Flow definition ----------
registerFlow({
  slug: SLUG, name: 'SCUML registration', crumb: (st) => `SCUML · ${shortBiz(st)}`, suffix: '', help: 'A compliance officer replies in ~5 min',
  steps: [['name', 'Eligibility'], ['info', 'Business info'], ['documents', 'Documents'], ['owners', 'Directors & owners'], ['review', 'Review & declare'], ['payment', 'Payment']],
  views: { name: eligView, info: infoView, documents: docsView, owners: ownersView, review: reviewView, payment: paymentView },
  collect: { info: infoCollect, documents: docsCollect, owners: ownersCollect, review: reviewCollect },
  state(st, k) {
    const d = st.d;
    switch (k) {
      case 'name': return d.sectors?.length ? 'done' : '';
      case 'info': return d.info?.tin && d.info?.incorporated ? 'done' : '';
      case 'documents': return DOCS.every(([x]) => docOf(st, x)) ? 'done' : DOCS.some(([x]) => docOf(st, x)?.rejected) ? 'warn' : '';
      case 'owners': return d.owners?.length && d.owners.every((o) => okId(o.bvn) && okId(o.nin)) ? 'done' : '';
      case 'review': return d.signed ? 'done' : '';
      case 'payment': return st.f.payment_status !== 'unpaid' ? 'done' : '';
      default: return '';
    }
  },
  async submit(st, fd, form) {
    if (st.step === 'name') {
      if (!st.d.sectors?.length) { msg('Pick what the business does.', form); return true; }
      const btn = $('button[type=submit]', form); btn.disabled = true;
      try { await ensureDraft(st); await saveDraft(st); } catch (err) { btn.disabled = false; msg(friendly(err), form); return true; }
      C().go(stepHref(st, 'info')); return true;
    }
    if (st.step === 'payment') {
      const btn = $('[data-w-sub=pay]', form); btn.disabled = true;
      const m = new FormData(form).get('pay');
      if (st.f.payment_status === 'unpaid' && !m) { btn.disabled = false; msg('Choose how to pay.', form); return true; }
      try { await submitAndPay(st, m); } catch (err) { btn.disabled = false; msg(friendly(err), form); return true; }
      paint(); C().drawSide?.(); C().toast('Submitted. Encirco files on the SCUML portal once payment clears.');
      return true;
    }
    return false;
  },
  sumBtn(st, total) {
    if (st.f.payment_status !== 'unpaid') return undefined;
    if (st.step === 'review') return `<button class="b b-blue b-full" type="button" data-w="paynow">Continue to payment</button>`;
    if (st.step === 'payment') return `<button class="b b-blue b-full" type="button" data-w="paynow"${st.d.signed ? '' : ' disabled'}>Pay ${money(total)}</button>`;
    return `<button class="b b-soft b-full" type="button" data-w="paynow" style="color:var(--m)"${st.isNew ? ' disabled' : ''}>Pay ${money(total)}</button>`;
  },
  after,
});

// ---------- Uploads (form and AI) ----------
async function uploadDoc(st, file, kind) {
  if (file.size > 10485760) throw new Error('That file is over 10 MB.');
  const ext = { 'application/pdf': 'pdf', 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }[file.type]; if (!ext) throw new Error('Upload a PDF, JPG or PNG.');
  const path = `${C().D.user.id}/filings/${st.f.id}/${kind}-${Date.now()}.${ext}`;
  const up = await sb.storage.from('enc-vault').upload(path, file, { contentType: file.type }); if (up.error) throw up.error;
  const { data, error } = await sb.from('enc_documents').insert({ filing_id: st.f.id, business_id: st.f.business_id, folder: 'Company documents', name: file.name.slice(0, 200), path, size_bytes: file.size, mime: file.type, kind }).select('id, name, kind, person, size_bytes, mime, path, verified, folder, created_at').single();
  if (error) throw error;
  st.docs.push(data);
}

// ---------- Events (form) ----------
const on = () => W.cur?.f?.filing_slug === SLUG;
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-sc]');
  if (!b || !on()) return;
  const st = W.cur, a = b.dataset.sc, form = $('[data-wform]');
  if (a === 'sector') {
    const k = b.dataset.k; const s = st.d.sectors || [];
    st.d.sectors = s.includes(k) ? s.filter((x) => x !== k) : [k, ...s];
    if (st.d.info) st.d.info.sector = st.d.sectors[0] || st.d.info.sector;
    return ai && /\/dashboard\/t\//.test(location.pathname) ? (saveDraft(st).catch(() => {}), ai.paint()) : paint('name');
  }
  if (a === 'addo') { looseOwners(st, form); (st.d.owners = st.d.owners || []).push({ id: uid(), name: '', role: 'Beneficial owner', pct: 0, nin: '', bvn: '', edit: true }); paint('owners'); return $(`[name="o_${st.d.owners.at(-1).id}_name"]`)?.focus(); }
  if (a === 'delo') {
    looseOwners(st, form);
    const o = st.d.owners.find((x) => x.id === b.dataset.id);
    if (o && !o.name) { st.d.owners = st.d.owners.filter((x) => x !== o); return paint('owners'); }
    if (o) { o.edit = !o.edit; return paint('owners'); }
  }
  if (a === 'remo') { looseOwners(st, form); st.d.owners = st.d.owners.filter((x) => x.id !== b.dataset.id); try { await saveDraft(st); } catch {} return paint('owners'); }
  if (a === 'deldoc') {
    const doc = st.docs.find((x) => x.id === b.dataset.doc); if (!doc) return;
    const { error } = await sb.from('enc_documents').delete().eq('id', doc.id); if (error) return C().toast(friendly(error));
    if (doc.path) await sb.storage.from('enc-vault').remove([doc.path]);
    st.docs = st.docs.filter((x) => x !== doc);
    return /\/dashboard\/t\//.test(location.pathname) ? ai.paint() : paint('documents');
  }
});
document.addEventListener('input', (e) => { if (e.target.matches('[data-scpct]')) { e.target.value = e.target.value.replace(/\D/g, ''); e.target.style.width = `${Math.max(1, e.target.value.length)}ch`; } });
document.addEventListener('change', async (e) => {
  const t = e.target;
  if (!t.matches('[data-scup]') || !on()) return;
  const file = t.files[0]; if (!file) return;
  const st = W.cur; const row = t.closest('.up-row');
  row.innerHTML = `<span class="dk-tile">${spin(18)}</span><span class="t"><b>${esc(file.name)}</b><small>Uploading…</small></span>`;
  try { await uploadDoc(st, file, t.dataset.scup); await saveDraft(st).catch(() => {}); return /\/dashboard\/t\//.test(location.pathname) ? ai.paint() : paint('documents'); }
  catch (err) { row.innerHTML = `<span class="dk-tile">${di('alert', 18)}</span><span class="t"><b>${esc(file.name)}</b><small class="dk-red">${esc(friendly(err))}</small></span>`; }
});

// ======================= AI path (AI-S1…AI-S7) =======================
const { user, trace, say, card, when, stepIcon } = ai;
const docsDone = (st) => DOCS.every(([k]) => docOf(st, k));
const ownersDone = (st) => st.d.ai_owners_ok && (st.d.owners || []).every((o) => okId(o.bvn) && okId(o.nin));
ai.PLANS[SLUG] = (st) => {
  ensure(st);
  const d = st.d, f = st.f;
  const s1 = sec(d.sectors?.[0]);
  const info = d.info?.rc && d.info?.tin ? 'done' : d.ai_plan_ok ? 'now' : 'now';
  return [
    ['Confirm SCUML is required', 'Confirm SCUML is required', s1 ? 'done' : 'now', s1?.[1]],
    ['Pull company details from CAC', 'Pull company details', s1 ? info : '', info === 'now' && s1 ? 'Now' : ''],
    ['Check documents', `Check ${DOCS.length} documents`, info !== 'done' ? '' : docsDone(st) ? 'done' : 'warn'],
    ['Confirm beneficial owners', 'Confirm beneficial owners', !docsDone(st) || info !== 'done' ? '' : ownersDone(st) ? 'done' : 'warn'],
    [`Approve and pay ${money(price(st))}`, `Approve and pay ${money(price(st))}`, f.status !== 'draft' ? 'done' : ownersDone(st) ? 'warn' : ''],
    ['Submit to EFCC and track', 'Submit to EFCC and track', f.status === 'approved' ? 'done' : f.status === 'query' ? 'warn' : f.status !== 'draft' ? 'now' : ''],
  ];
};
function aiFeed(st, plan) {
  const d = st.d, f = st.f, i = d.info || {};
  const out = [user(d.prompt || `Register ${shortBiz(st)} for SCUML.`)];
  const s1 = sec(d.sectors?.[0]);
  // AI-S1 · Do I need it?
  if (!s1) {
    out.push(trace('bulb', 'Checking whether SCUML applies'));
    out.push(say(`SCUML applies to designated non-financial businesses. What does ${esc(shortBiz(st))} do?`));
    out.push(card('Pick your sector', 'Under the Money Laundering (Prevention and Prohibition) Act 2022.', `<div class="th-chips">${SECTORS.map(([k, t]) => `<button class="b b-line b-sm" type="button" data-sc="sector" data-k="${k}">${t}</button>`).join('')}</div>`, '', 'ai'));
    return out.join('');
  }
  out.push(trace('bulb', `Checked ${esc(s1[1].toLowerCase())} against the DNFBP list`));
  out.push(say(`Yes. ${esc(shortBiz(st))} is ${esc(s1[3])}, which is a designated non-financial business under the Money Laundering Act 2022. Registration with the EFCC is free; Encirco charges ${money(price(st))} to handle it end to end.`));
  out.push(card(`Plan · ${plan.length} steps`, '', `<ol class="th-steps">${plan.map(([, t, s, sub]) => `<li class="${s || 'todo'}">${stepIcon(s)}<span>${esc(t)}</span>${sub ? `<small>${esc(sub)}</small>` : s === 'now' && !d.ai_plan_ok ? '<small>Now</small>' : ''}</li>`).join('')}</ol>`,
    d.ai_plan_ok ? '' : `<a class="b b-ghost b-sm" href="${C().BASE}f/${f.id}/" data-link>Edit plan</a><span class="sp"></span><button class="b b-dark b-sm" type="button" data-ai="planok">Start</button>`));
  if (!d.ai_plan_ok) return out.join('');
  // Company details (RC/TIN)
  if (!(i.rc && i.tin && i.incorporated && i.address)) {
    out.push(trace('check', i.source === 'filing' ? `Found ${esc(i.name || 'your company')} from your Encirco incorporation` : 'Looked for your company in Encirco'));
    out.push(say(`${i.rc ? 'I have your RC number.' : 'I couldn’t find your RC number.'} A few details the EFCC asks for:`));
    out.push(card('Company details', 'From your CAC documents.', `<form class="th-form" id="sc-info" data-scinfo>
      <label class="dk-field"><span class="lb">Registered name</span><div class="dk-in"><input name="name" value="${esc(i.name || '')}" required maxlength="200"></div></label>
      <div class="dk-row2"><label class="dk-field"><span class="lb">RC number</span><div class="dk-in mono"><input name="rc" value="${esc(i.rc || '')}" required maxlength="14" placeholder="RC 1234567"></div></label><label class="dk-field"><span class="lb">TIN</span><div class="dk-in mono"><input name="tin" value="${esc(i.tin || '')}" required maxlength="16" placeholder="1234567-0001"></div></label></div>
      <div class="dk-row2"><label class="dk-field"><span class="lb">Date of incorporation</span><div class="dk-in"><input type="date" name="incorporated" value="${esc(i.incorporated || '')}" required></div></label><label class="dk-field"><span class="lb">Annual turnover (₦)</span><div class="dk-in"><input name="turnover" inputmode="numeric" value="${esc(i.turnover ? kit.fmtNum(i.turnover) : '')}" required data-num></div></label></div>
      <label class="dk-field"><span class="lb">Business address</span><div class="dk-in"><input name="address" value="${esc(i.address || '')}" required maxlength="200"></div></label></form>`,
    `<span class="sp"></span><button class="b b-dark b-sm" type="submit" form="sc-info">Continue</button>`, 'ai'));
    return out.join('');
  }
  out.push(trace('check', `Using RC ${esc(String(i.rc).replace(/^rc\s?/i, ''))} and TIN ${esc(i.tin)}`));
  // AI-S2 · Document check
  const miss = DOCS.filter(([k]) => !docOf(st, k));
  const bad = DOCS.filter(([k]) => docOf(st, k)?.rejected);
  if (miss.length || bad.length) {
    const have = DOCS.length - miss.length - bad.length;
    out.push(trace('check', `Checked ${DOCS.length} documents`, `<span class="th-g">${di('file', 14)}${have} document${have === 1 ? '' : 's'}</span>`));
    out.push(say(have ? `${have} of ${DOCS.length} documents are in. The EFCC rejects blurry scans, so I’ll stop before submitting if any are unclear:` : 'The EFCC needs these five documents. Clear scans or PDFs:'));
    out.push(card(`${have ? 'Fix' : 'Upload'} ${miss.length + bad.length} document${miss.length + bad.length === 1 ? '' : 's'}`, 'Encirco checks each one before it goes to the EFCC.', `${[...bad, ...miss].map(([k, t]) => docRow(st, k, t)).join('')}`, '', 'ai'));
    return out.join('');
  }
  out.push(trace('check', `All ${DOCS.length} documents uploaded${DOCS.every(([k]) => docOf(st, k).verified) ? ' and verified' : ''}`));
  // AI-S3 · Beneficial owners
  if (!ownersDone(st)) {
    const os = d.owners || [];
    const others = os.filter((o) => o.role !== 'Director' && o.pct >= 5);
    out.push(say(others.length ? `Your records list ${others.map((o) => `${esc(o.name)} with ${o.pct}%`).join(' and ')}. The EFCC needs everyone above 5%. Is this right?` : 'The EFCC needs every director and everyone who owns 5% or more. Is this right?'));
    out.push(card('Confirm beneficial owners', 'From your Encirco records.', `<form id="sc-owners" data-scowners class="th-form">${os.map((o) => `<div class="th-person" style="flex-wrap:wrap"><span class="dk-av">${esc(ai.initials(o.name || '?'))}</span><span class="t"><b>${esc(o.name)}</b><small>${esc(o.role)} · ${o.pct || 0}%${okId(o.bvn) && okId(o.nin) ? '' : ' · BVN and NIN needed'}</small></span>${okId(o.bvn) && okId(o.nin) ? di('checkc', 18, 'dk-green') : `<div class="dk-row2" style="width:100%"><div class="dk-in mono"><input name="o_${o.id}_bvn" value="${esc(o.bvn || '')}" inputmode="numeric" maxlength="11" placeholder="11-digit BVN" aria-label="BVN for ${esc(o.name)}"></div><div class="dk-in mono"><input name="o_${o.id}_nin" value="${esc(o.nin || '')}" inputmode="numeric" maxlength="11" placeholder="11-digit NIN" aria-label="NIN for ${esc(o.name)}"></div></div>`}</div>`).join('')}</form>`,
      `<a class="b b-ghost b-sm" href="${C().BASE}f/${f.id}/owners/" data-link>Add or change people</a><span class="sp"></span><button class="b b-dark b-sm" type="submit" form="sc-owners">Confirm owners</button>`, 'ai'));
    return out.join('');
  }
  out.push(trace('check', 'Beneficial owners confirmed'));
  // AI-S4 · Approve & pay
  const dir = (d.owners || []).find((o) => o.role === 'Director');
  const lines = (f.filing_prices?.lines || []).map(([t, n]) => `<div class="dk-kv"><span>${esc(t)}</span><span>${n === 0 ? 'Free' : money(n)}</span></div>`).join('');
  if (f.status === 'draft') {
    out.push(say(`Everything checks out. Approving signs the AML declaration as ${esc(dir?.name || 'a director')}, Director, and sends the application.`));
    out.push(card('Approve and pay', `Includes signing the AML declaration as ${esc(dir?.name || 'a director')}, Director.`, `${lines}<div class="dk-kv"><span>Pay from</span><span></span></div>${payMethods(st)}<div class="dk-div"></div><div class="dk-kv tot"><span>Total</span><span>${money(price(st))}</span></div>`,
      `<span class="th-wa">${di('message', 14)}or reply YES here</span><span class="sp"></span><button class="b b-ghost b-sm" type="button" data-ai="later">Not now</button><button class="b b-blue b-sm" type="button" data-scai="approve">Approve & pay ${money(price(st))}</button>`, 'pay'));
    return out.join('');
  }
  out.push(card(`Approved by ${esc(C().D.profile.full_name?.split(' ')[0] || 'you')}`, `AML declaration signed as ${esc(d.signed?.name || dir?.name || '')}, Director.`, `<div class="dk-kv"><span>${f.payment_status === 'paid' ? 'Paid' : `Payment requested · ${esc(f.payment_method || '')}`}</span><span>${money(f.amount_ngn || price(st))}</span></div>`, `<span class="sp"></span><button class="b b-soft b-sm" type="button" disabled>Approved ✓</button>`, 'pay'));
  for (const e of st.ev.filter((x) => !['payment'].includes(x.kind))) out.push(trace(e.kind === 'query' ? 'alert' : 'check', esc(e.title) + (e.detail ? ` · ${esc(e.detail)}` : '')));
  if (f.status === 'query') {
    out.push(say(`The EFCC asked: “${esc(f.query_text || 'for more information')}”.`));
    out.push(card('Answer the EFCC', 'Encirco sends it back for you.', `<form id="th-q2" data-aiquery><div class="dk-in"><textarea name="answer" rows="3" maxlength="2000" required placeholder="Your answer"></textarea></div></form>`, `<span class="sp"></span><button class="b b-dark b-sm" type="submit" form="th-q2">Send</button>`, 'ai'));
    return out.join('');
  }
  if (f.status !== 'approved') {
    // AI-S5 · Visit prep
    out.push(trace('spin', f.status === 'in_review' ? 'EFCC compliance desk reviewing…' : 'Encirco is filing on the SCUML portal…'));
    out.push(say('The EFCC may visit your office before issuing the certificate. This is what they usually ask for:', when(f.updated_at)));
    let chk = d.visit_check || {}; try { chk = { ...JSON.parse(localStorage.getItem(`enc-scuml-${f.id}`) || '{}'), ...chk }; } catch {}
    out.push(card('Verification visit checklist', i.address ? `Keep these at ${esc(i.address.split(',').slice(0, 2).join(','))}.` : 'Keep these at your office.', `<div class="th-steps">${visitChecklist(st).map(([k, t]) => `<label class="dk-check" style="padding:4px 0"><input type="checkbox" data-scchk="${k}"${chk[k] ? ' checked' : ''}>${esc(t)}</label>`).join('')}</div>`, '', 'ai'));
    return out.join('');
  }
  // AI-S6 · Certificate issued
  const no = f.rc_number;
  out.push(trace('check', `SCUML certificate issued${no ? ` · ${esc(no)}` : ''}`));
  out.push(say(`${esc(shortBiz(st))} is SCUML-registered. If your bank restricted the account, send them the certificate — their compliance team lifts the restriction.`, when(f.updated_at)));
  const certs = st.docs.filter((x) => x.folder === 'Certificates');
  out.push(certs.length ? certs.map((x) => ai.fileCard(x.name, `${no ? no + ' · ' : ''}saved to Vault`, x.path)).join('') : `<div class="th-file"><span class="dk-tile">${di('file', 18)}</span><span class="t"><b>SCUML certificate.pdf</b><small>${no ? no + ' · ' : ''}arriving in your Vault</small></span></div>`);
  out.push(card('Your SCUML duties', 'What the EFCC expects every year.', `<ol class="th-steps">
    <li class="todo">${stepIcon('')}<span>Name a compliance officer</span><small>${esc(dir?.name || '')}</small></li>
    <li class="todo">${stepIcon('')}<span>Keep records for 5 years</span><small><a href="${C().BASE}vault/" data-link>Vault</a></small></li>
    <li class="todo">${stepIcon('')}<span>Report cash transactions over ₦10M to the NFIU</span><small>Within 7 days</small></li>
    <li class="todo">${stepIcon('')}<span>Quarterly risk assessment</span><small>We’ll remind you</small></li></ol>`, '', 'ai'));
  return out.join('');
}
ai.FEEDS[SLUG] = aiFeed;
ai.PANELS[SLUG] = (st, plan, tab) => {
  const f = st.f;
  const steps = `<ol class="th-steps">${plan.map(([t, , s]) => `<li class="${s || 'todo'}">${stepIcon(s)}<span>${esc(t)}</span></li>`).join('')}</ol>`;
  const docs = `<div class="th-docs">${DOCS.map(([k, t]) => { const x = docOf(st, k); return `<div>${di('file', 16)}<span>${esc(t.split(' (')[0])}</span><small class="${x?.rejected ? 'a' : x ? 'g' : 'a'}">${x?.rejected ? 'Unreadable' : x?.verified ? 'Verified' : x ? 'Uploaded' : 'Missing'}</small></div>`; }).join('')}${st.docs.filter((x) => x.folder === 'Certificates').map((x) => `<div>${di('file', 16)}<span>${esc(x.name)}</span><small class="g">In Vault</small></div>`).join('')}</div>`;
  if (tab === 'docs') return `<h2>Steps</h2>${steps}<h3>Documents</h3>${docs}`;
  if (tab === 'filing' || (tab === 'plan' && f.status !== 'draft' && f.status !== 'approved')) return `<h2>${f.status === 'approved' ? 'SCUML registered' : f.status === 'query' ? 'EFCC query' : f.status === 'draft' ? 'Draft' : 'With EFCC'}</h2><p class="th-mut">${f.registry_ref ? `Reference ${esc(f.registry_ref)} · ` : ''}${f.status === 'draft' ? 'Not submitted yet' : '5–10 working days'}</p>${steps}`;
  if (tab === 'preview') { const i = st.d.info || {}; return `<h2>Application preview</h2><div class="doc-card"><div class="pv" style="max-height:none">${['SCUML REGISTRATION — DESIGNATED NON-FINANCIAL BUSINESS', `Name: ${i.name || '—'}`, `RC: ${i.rc || '—'} · TIN: ${i.tin || '—'}`, `Sector: ${sec(i.sector || st.d.sectors?.[0])?.[1] || '—'}`, `Incorporated: ${i.incorporated ? dlong(i.incorporated) : '—'}`, `Annual turnover: ${i.turnover ? money(i.turnover) : '—'}`, `Address: ${i.address || '—'}`, `Directors and beneficial owners: ${(st.d.owners || []).map((o) => `${o.name} (${o.role}, ${o.pct || 0}%)`).join('; ') || '—'}`, `Declaration: ${st.d.signed ? `signed by ${st.d.signed.name} on ${dmy(st.d.signed.at)}` : 'not signed yet'}`].map((l) => `<p>${esc(l)}</p>`).join('')}</div></div>`; }
  if (f.status === 'approved') return `<h2>Your SCUML duties</h2><p class="th-mut">What the EFCC expects every year.</p>${steps}<h3>Documents</h3>${docs}`;
  return `<h2>Steps</h2>${steps}${!docsDone(st) && st.d.ai_plan_ok ? `<h3>Documents</h3>${docs}` : ''}`;
};

// AI events
const onT = () => on() && /\/dashboard\/t\//.test(location.pathname);
document.addEventListener('submit', async (e) => {
  const f = e.target;
  if (!onT() || !f.matches('[data-scinfo],[data-scowners]')) return;
  e.preventDefault();
  const st = W.cur; const fd = new FormData(f);
  const btn = $(`[form="${f.id}"][type=submit]`);
  if (f.matches('[data-scinfo]')) {
    const r = infoCollect(st, fd);
    if (!r) return C().toast('Check the company details — RC, TIN, date, turnover and address are all needed.');
  } else {
    looseOwners(st, f);
    const bad = (st.d.owners || []).find((o) => !okId(o.bvn) || !okId(o.nin));
    if (bad) return C().toast(`${bad.name}’s BVN and NIN each have 11 digits.`);
    st.d.ai_owners_ok = true;
  }
  if (btn) btn.disabled = true;
  try { await saveDraft(st); } catch (err) { if (btn) btn.disabled = false; return C().toast(friendly(err)); }
  ai.paint();
});
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-scai=approve]');
  if (!b || !onT()) return;
  const st = W.cur; b.disabled = true;
  const dir = (st.d.owners || []).find((o) => o.role === 'Director');
  try {
    st.d.signed = { name: dir?.name || C().D.profile.full_name, at: new Date().toISOString(), via: 'ai-approval' };
    await submitAndPay(st, $('.th-feed [name=pay]:checked')?.value || 'transfer');
    ai.paint(); ai.poll(W.cur); C().toast('Approved. Encirco files on the SCUML portal once payment clears.');
  } catch (err) { b.disabled = false; C().toast(friendly(err)); }
});
document.addEventListener('change', async (e) => {
  const t = e.target;
  if (!t.matches('[data-scchk]') || !onT()) return;
  // the checklist is the customer's own notes; saving needs the filing to be editable, so keep it local when it isn't
  const st = W.cur; st.d.visit_check = { ...(st.d.visit_check || {}), [t.dataset.scchk]: t.checked };
  try { localStorage.setItem(`enc-scuml-${st.f.id}`, JSON.stringify(st.d.visit_check)); } catch {}
});

// "Register for SCUML" in Ask starts this flow as a task (window capture runs before f-ai's parser)
window.addEventListener('submit', async (e) => {
  const f = e.target;
  if (!f.matches?.('[data-compose]')) return;
  const q = (f.elements.q?.value || '').replace(/\s+/g, ' ').trim();
  if (!/\bscuml\b|money laundering|special control unit/i.test(q)) return;
  e.preventDefault(); e.stopImmediatePropagation();
  const btn = f.querySelector('button[type=submit]'); if (btn) btn.disabled = true;
  try {
    const D = C().D;
    const m = SECTORS.find(([, , , , r]) => r.test(q)) || (D.biz?.industry && SECTORS.find(([, , , , r]) => r.test(D.biz.industry)));
    const data = { prompt: q, sectors: m ? [m[0]] : [] };
    const { data: row, error } = await sb.from('enc_filings').insert({ filing_slug: SLUG, status: 'draft', mode: 'ai', step: 'name', data, business_id: D.biz?.id || null, title: `SCUML for ${title(D.biz?.name || 'your business')}` })
      .select('id, business_id, filing_slug, status, notes, title, mode, step, payment_status, created_at, updated_at, filing_prices:enc_filing_prices(service,total_ngn,gov_fee_ngn,encirco_fee_ngn,vat_ngn,typical_time), businesses:enc_businesses(name)').single();
    if (error) throw error;
    D.filings.unshift(row);
    C().go(`${C().BASE}t/${row.id}/`);
  } catch (err) { if (btn) btn.disabled = false; C().toast(friendly(err)); }
}, true);
