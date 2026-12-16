// Flow 03 · Business name (Figma B1–B7). Form path; the AI path (AI-B1…B7) lives in f-ai.js.
import { kit, registerFlow } from './flows.js';

const { di, money, dmy, dlong, uid, title, top, ph, field, inp, sel, foot, stepHref, msg, saveDraft, loadFiling, paint, precheck, STATES, LAGOS_LGAS, ACTIVITIES, W, esc, sb, friendly, spin, clock, payMethods, ensureDraft, poll } = kit;
const C = () => kit.C;
const $ = (s, el = document) => el.querySelector(s);
const SLUG = 'business-name';

const CATS = { logistics: 'Transport & logistics', food: 'Food & drink', retail: 'Retail & trade', fashion: 'Fashion & textiles', services: 'Professional services', tech: 'Technology', property: 'Property & construction', agro: 'Agriculture', health: 'Health', manufacturing: 'Manufacturing', energy: 'Energy' };
const TYPE = { sole: 'Sole proprietorship', partnership: 'Partnership' };
const bnName = (st) => (st.d.reserved_name || st.d.names?.[0] || '').toUpperCase();
const pname = (p) => (p.name || '').trim();
const initial = (s) => (s.trim()[0] || '?').toUpperCase();
const shortDate = (d) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

function people(st) {
  const d = st.d;
  if (!d.proprietors?.length) {
    const D = C().D;
    d.proprietors = [{ id: uid(), me: true, name: D.profile.full_name || '', email: D.user.email || '', phone: D.profile.phone || '' }];
  }
  return d.proprietors;
}
const docOf = (st, p, kind) => st.docs.filter((x) => x.person === p.id && x.kind === kind).pop();
const personDone = (st, p) => pname(p) && p.dob && /^\d{11}$/.test(p.nin || '') && p.occupation && docOf(st, p, 'id') && docOf(st, p, 'signature');
const residenceDone = (p) => p.residence?.same || (p.residence?.street && p.residence?.state);

// ---------- B1 · Business name ----------
function nameView(st) {
  const d = st.d;
  const n = d.names?.[0] || '';
  const ok = d.prechecked && d.precheck_for === n;
  const bad = d.precheck_err;
  const type = d.bn_type || 'sole';
  const rows = ok ? d.prechecked : null;
  return { html: `<div class="wz-head"><h1>Name your business</h1><p>Business names don’t need “Limited”. They must not mislead or include restricted words like “Federal”.</p></div>
  <div class="dk-card">
    ${field('Proposed business name', `<div class="dk-in${bad ? ' bad' : ''}"${ok ? ' style="border-color:var(--bl)"' : ''}><input name="n1" value="${esc(n)}" placeholder="e.g. Kola Logistics" maxlength="120" autocomplete="off" required autofocus aria-describedby="bn1h" data-bnname>${ok ? di('checkc', 16, 'dk-green') : ''}</div>`,
      bad ? `<p class="dk-err" id="bn1h">${esc(bad)}</p>` : ok ? `<p class="dk-ok" id="bn1h">Passed Encirco’s checks · reserved for 60 days once the name desk confirms it</p>` : '<p class="dk-hint" id="bn1h">Use the name exactly as it should appear on your certificate.</p>')}
    <div class="dk-seg" role="radiogroup" aria-label="Type of business">${Object.entries({ sole: 'Sole proprietor', partnership: 'Partnership' }).map(([k, t]) => `<button type="button" role="radio" data-bn="type" data-t="${k}" aria-selected="${type === k}" aria-checked="${type === k}">${t}</button>`).join('')}</div>
    <input type="hidden" name="bn_type" value="${type}">
  </div>
  ${rows ? `<div class="dk-card muted" style="gap:4px"><div class="nc-rows">${rows.map(([t, r, s]) => `<div class="nc-row">${di(s === 'ok' ? 'checkc' : s === 'wait' ? 'clock' : 'alert', 18, s)}<span>${esc(t)}</span><small>${esc(r)}</small></div>`).join('')}</div></div>`
    : `<div class="dk-co">${di('spark', 16)}<span class="t"><b>Tip from Encirco</b><p>Names that say what you do (e.g. “Logistics”, “Bakehouse”) are approved faster than invented words.</p></span></div>`}
  <div class="wz-foot"><span class="sp"></span><span class="msg" data-wmsg role="alert"></span><button class="b b-dark" type="submit" data-bnsub>${ok ? 'Continue' : 'Check name'}</button></div>` };
}
async function checkName(st, fd, form) {
  const n = (fd.get('n1') || '').trim().replace(/\s+/g, ' ');
  if (n.length < 2) return msg('Enter the business name.', form);
  st.d.names = [n]; st.d.bn_type = fd.get('bn_type') || 'sole';
  const btn = $('[data-bnsub]', form); btn.disabled = true; btn.textContent = 'Checking…';
  const steps = ['Exact match', 'Similar names', 'Restricted words'];
  const box = document.createElement('div');
  box.className = 'dk-card muted'; box.style.gap = '4px';
  box.innerHTML = `<div class="nc-rows">${steps.map((t, i) => `<div class="nc-row${i ? ' todo' : ''}" data-ck="${i}">${i ? di('clock', 18, 'wait') : spin(18)}<span>${t}</span><small>${i ? 'Queued' : 'Checking…'}</small></div>`).join('')}</div>`;
  $('.dk-co, .dk-card.muted', form)?.replaceWith(box);
  const r = precheck(n);
  const mine = C().D.filings.filter((x) => x.id !== st.f.id).some((x) => (x.title || '').toLowerCase().includes(n.toLowerCase()));
  const limited = /\b(limited|ltd|plc|incorporated|inc)\b\.?$/i.test(n);
  const out = [
    ['Exact match', mine ? 'You’ve already filed this name' : 'No clash with your filings', mine ? 'bad' : 'ok'],
    ['Similar names', 'The name desk searches the CAC register after payment', 'wait'],
    ['Restricted words', r.consent.length ? `Needs consent (“${title(r.consent[0])}”)` : 'None', r.consent.length ? 'bad' : 'ok'],
  ];
  for (let i = 0; i < out.length; i++) {
    await new Promise((res) => setTimeout(res, 380));
    const row = $(`[data-ck="${i}"]`, box); if (!row) break;
    row.className = 'nc-row'; row.innerHTML = `${di(out[i][2] === 'ok' ? 'checkc' : out[i][2] === 'wait' ? 'clock' : 'alert', 18, out[i][2])}<span>${out[i][0]}</span><small>${esc(out[i][1])}</small>`;
    const nx = $(`[data-ck="${i + 1}"]`, box); if (nx) { nx.className = 'nc-row'; nx.innerHTML = `${spin(18)}<span>${steps[i + 1]}</span><small>Checking…</small>`; }
  }
  const err = limited ? 'Business names can’t end in “Limited”, “Ltd” or “PLC”. For that, register a company.'
    : !r.format ? 'Use letters, numbers and & . , ( ) - only.'
      : r.consent.length ? `“${title(r.consent[0])}” needs consent from a regulator before CAC accepts it. Try another word.`
        : mine ? 'You already have a filing with this name.' : '';
  st.d.precheck_err = err || null;
  st.d.prechecked = err ? null : out;
  st.d.precheck_for = err ? null : n;
  try { await ensureDraft(st); await saveDraft(st); } catch (e) { btn.disabled = false; btn.textContent = 'Check name'; return msg(friendly(e), form); }
  paint('name');
}

// ---------- B2 · Nature of business ----------
function natureView(st) {
  const d = st.d;
  const act = ACTIVITIES.find(([t]) => t === d.activity);
  const cat = d.category || act?.[2] || '';
  const acts = ACTIVITIES.filter(([, , c]) => !cat || c === cat);
  return { html: `<div class="wz-head"><h1>What does ${esc(title(d.names?.[0] || 'your business'))} do?</h1><p>Pick the closest category. CAC uses it to classify your business.</p></div>
  <div class="dk-card">
    ${field('Category', sel('category', cat, Object.entries(CATS).filter(([k]) => ACTIVITIES.some(([, , c]) => c === k)), 'Select a category'))}
    ${field('Specific activity', sel('activity', d.activity, acts.map(([t]) => t), 'Select an activity'), `<p class="dk-hint" data-bnisic>${act ? `ISIC ${act[1]} · ${esc(act[3])}` : 'CAC uses the ISIC classification.'}</p>`)}
    ${field('Describe the business', `<div class="dk-in"><textarea name="description" rows="3" maxlength="600" required placeholder="What you sell, to whom and where">${esc(d.description || '')}</textarea></div>`)}
    <div class="dk-row2">
      ${field('Commencement date', `<div class="dk-in">${di('calendar', 16)}<input type="date" name="commencement" value="${esc(d.commencement || '')}" required></div>`)}
      ${field('Business email', inp('email', d.email || '', 'type="email" maxlength="120" placeholder="hello@yourbusiness.ng" required autocomplete="email"'))}
    </div>
  </div>
  ${foot(st)}` };
}
function natureCollect(st, fd) {
  const a = fd.get('activity');
  if (!fd.get('category')) return msg('Pick a category.');
  if (!a) return msg('Pick the specific activity.');
  if ((fd.get('description') || '').trim().length < 10) return msg('Describe the business in a sentence.');
  if (!fd.get('commencement')) return msg('Enter the date the business started, or will start.');
  if (!/^\S+@\S+\.\S+$/.test(fd.get('email') || '')) return msg('Enter the business email.');
  Object.assign(st.d, { category: fd.get('category'), activity: a, description: fd.get('description').trim(), commencement: fd.get('commencement'), email: fd.get('email').trim() });
  return true;
}

// ---------- B3 · Proprietors ----------
function upRow(st, p, kind, label) {
  const doc = docOf(st, p, kind);
  if (doc) return `<div class="up-row"><span class="dk-tile">${di('file', 18)}</span><span class="t"><b>${esc(doc.name)}</b><small>${doc.size_bytes ? `${Math.max(1, Math.round(doc.size_bytes / 1024))} KB · ` : ''}${doc.verified ? 'Verified by Encirco' : 'Uploaded · Encirco verifies it'}</small></span>${di('checkc', 18, 'dk-green')}<button class="dk-icb" type="button" data-bn="deldoc" data-doc="${doc.id}" aria-label="Remove ${esc(doc.name)}">${di('trash', 18)}</button></div>`;
  return `<label class="up-row drop"><span class="dk-tile">${di('upload', 18)}</span><span class="t"><b>${label}</b><small>PDF, JPG or PNG · up to 10 MB</small></span><span class="b b-line b-sm">Browse</span><input type="file" accept="application/pdf,image/png,image/jpeg,image/webp" data-bnup="${kind}" data-person="${p.id}" aria-label="${label} for ${esc(pname(p) || 'this person')}"></label>`;
}
function personCard(st, p, i) {
  const idv = docOf(st, p, 'id');
  const pill = idv?.verified ? `<span class="pl g">${di('checkc', 14)}NIN verified</span>` : /^\d{11}$/.test(p.nin || '') ? `<span class="pl b">${di('check', 14)}NIN added</span>` : `<span class="pl a">${di('alert', 14)}NIN needed</span>`;
  const k = (f) => `p_${p.id}_${f}`;
  const partner = st.d.bn_type === 'partnership';
  return `<div class="dk-card" style="gap:12px">
    <div class="bn-h" style="display:flex;align-items:center;gap:12px"><span class="dk-av g">${esc(initial(pname(p) || 'P'))}</span><span style="display:flex;flex-direction:column;gap:1px;flex:1;min-width:0"><b style="font-size:15px;line-height:22px;font-weight:500">${esc(pname(p) || 'New partner')}</b><small style="font-size:14px;line-height:20px;color:var(--m)">${partner ? (i ? 'Partner' : 'Managing partner') : 'Proprietor'}${p.email ? ` · ${esc(p.email)}` : ''}</small></span>${pill}${!p.me ? `<button class="dk-icb" type="button" data-bn="delp" data-id="${p.id}" aria-label="Remove ${esc(pname(p) || 'partner')}">${di('trash', 18)}</button>` : ''}</div>
    ${p.me ? '' : `<div class="dk-row2">${field('Full name', inp(k('name'), p.name, 'maxlength="120" required autocomplete="off"'))}${field('Email', inp(k('email'), p.email, 'type="email" maxlength="120" autocomplete="off"'))}</div>`}
    <div class="dk-row2">
      ${field('Date of birth', `<div class="dk-in">${di('calendar', 16)}<input type="date" name="${k('dob')}" value="${esc(p.dob || '')}" max="${new Date(Date.now() - 568024668000).toISOString().slice(0, 10)}" required></div>`)}
      ${field('Occupation', inp(k('occupation'), p.occupation, 'maxlength="80" required placeholder="e.g. Logistics manager"'))}
    </div>
    ${field('NIN', `<div class="dk-in mono"><input name="${k('nin')}" value="${esc(p.nin || '')}" inputmode="numeric" maxlength="11" pattern="[0-9]{11}" placeholder="11-digit NIN" autocomplete="off" required>${/^\d{11}$/.test(p.nin || '') ? di('checkc', 16, 'dk-green') : ''}</div>`)}
    ${upRow(st, p, 'id', 'Upload NIN slip or passport')}
    ${upRow(st, p, 'signature', 'Upload signature')}
  </div>`;
}
function proprietorsView(st) {
  const ps = people(st);
  const partner = st.d.bn_type === 'partnership';
  return { g16: true, html: `<div class="wz-head"><h1>${partner ? 'Partners' : 'Proprietor'}</h1><p>The person who owns the business. Partnerships can add up to 20 partners.</p></div>
  ${ps.map((p, i) => personCard(st, p, i)).join('')}
  ${partner && ps.length < 20 ? `<button class="b b-line" type="button" data-bn="addp" style="align-self:flex-start">${di('plus', 16)}Add a partner</button>` : ''}
  ${!partner ? `<p class="dk-hint">Adding a partner? <button type="button" class="dk-link" data-bn="type" data-t="partnership" style="background:none;border:0;padding:0;color:var(--bl);font:inherit;cursor:pointer">Switch to a partnership</button></p>` : ''}
  ${foot(st)}` };
}
function loosePeople(st, form) {
  const fd = new FormData(form);
  for (const p of people(st)) for (const f of ['name', 'email', 'dob', 'occupation', 'nin']) { const v = fd.get(`p_${p.id}_${f}`); if (v != null) p[f] = String(v).trim(); }
}
function proprietorsCollect(st, fd) {
  const form = $('[data-wform]');
  loosePeople(st, form);
  const ps = people(st);
  if (st.d.bn_type === 'partnership' && ps.length < 2) return msg('A partnership needs at least two partners.');
  for (const p of ps) {
    const who = pname(p) || 'each partner';
    if (!pname(p)) return msg('Enter each partner’s full name.');
    if (!p.dob) return msg(`Enter ${who}’s date of birth.`);
    if (!p.occupation) return msg(`Enter ${who}’s occupation.`);
    if (!/^\d{11}$/.test(p.nin || '')) return msg(`${who}’s NIN has 11 digits.`);
    if (!docOf(st, p, 'id')) return msg(`Upload ${who}’s NIN slip or passport.`);
    if (!docOf(st, p, 'signature')) return msg(`Upload ${who}’s signature.`);
  }
  return true;
}

// ---------- B4 · Address ----------
const lga = (name, v) => `<div class="dk-in"><input name="${name}" value="${esc(v || '')}" list="bn-lgas" maxlength="60" required autocomplete="off">${di('updown', 14)}</div>`;
function addrFields(pre, a, dis) {
  return `${field('Street address', inp(`${pre}street`, a.street, `maxlength="160" required autocomplete="off"${dis ? ' disabled' : ''}`))}
    <div class="dk-row2">${field('LGA', lga(`${pre}lga`, a.lga).replace('required', dis ? 'required disabled' : 'required'))}${field('State', sel(`${pre}state`, a.state || 'Lagos', STATES).replace('<select', dis ? '<select disabled' : '<select'))}</div>`;
}
function addressView(st) {
  const a = st.d.address || {};
  const ps = people(st);
  return { g16: true, html: `<div class="wz-head"><h1>Business address</h1><p>Where the business operates. We also need the ${ps.length > 1 ? 'partners’' : 'proprietor’s'} home address.</p></div>
  <datalist id="bn-lgas">${LAGOS_LGAS.map((x) => `<option value="${esc(x)}">`).join('')}</datalist>
  <div class="dk-card"><b class="dk-h2">Principal place of business</b>${addrFields('b_', a)}</div>
  ${ps.map((p) => { const r = p.residence || {}; const same = !!r.same; return `<div class="dk-card"><b class="dk-h2">${ps.length > 1 ? `${esc(pname(p))}’s residential address` : 'Proprietor’s residential address'}</b>
    <label class="dk-check"><input type="checkbox" name="r_${p.id}_same" data-bnsame="${p.id}"${same ? ' checked' : ''}>Same as business address</label>
    <div data-bnres="${p.id}">${addrFields(`r_${p.id}_`, same ? a : r, same)}</div></div>`; }).join('')}
  ${foot(st)}` };
}
function addressCollect(st, fd) {
  const a = { street: (fd.get('b_street') || '').trim(), lga: (fd.get('b_lga') || '').trim(), state: fd.get('b_state') };
  if (!a.street || !a.lga || !a.state) return msg('Fill in the business street, LGA and state.');
  st.d.address = a;
  for (const p of people(st)) {
    if (fd.get(`r_${p.id}_same`) === 'on') { p.residence = { same: true }; continue; }
    const r = { street: (fd.get(`r_${p.id}_street`) || '').trim(), lga: (fd.get(`r_${p.id}_lga`) || '').trim(), state: fd.get(`r_${p.id}_state`) };
    if (!r.street || !r.lga || !r.state) return msg(`Fill in ${people(st).length > 1 ? pname(p) + '’s' : 'the proprietor’s'} home street, LGA and state.`);
    p.residence = r;
  }
  return true;
}
const addrLine = (a) => [a?.street, a?.lga, a?.state].filter(Boolean).join(', ');
const resLine = (st, p) => addrLine(p.residence?.same ? st.d.address : p.residence);

// ---------- B5 · Review ----------
function reviewView(st) {
  const d = st.d; const ps = people(st);
  const missing = [];
  if (!(d.prechecked && d.precheck_for === d.names?.[0])) missing.push(['name', 'Business name']);
  if (!d.activity || !d.commencement) missing.push(['nature', 'Nature of business']);
  if (!ps.every((p) => personDone(st, p))) missing.push(['proprietors', ps.length > 1 ? 'Partners' : 'Proprietor']);
  if (!d.address?.street || !ps.every(residenceDone)) missing.push(['address', 'Address']);
  const card = (h, step, rows) => `<div class="rv-card"><div class="h"><span>${h}</span><a href="${stepHref(st, step)}" data-link>Edit</a></div>${rows.map(([k, v]) => `<div class="dk-kv"><span>${k}</span><span>${esc(v || '—')}</span></div>`).join('')}</div>`;
  return { html: `<div class="wz-head"><h1>Review your registration</h1><p>Everything here goes on your certificate exactly as written.</p></div>
  ${missing.length ? `<div class="dk-co amber">${di('alert', 16)}<span class="t"><b>A few things are missing</b><p>${missing.map(([k, n]) => `<a href="${stepHref(st, k)}" data-link>${n}</a>`).join(' · ')}</p></span></div>` : ''}
  ${card('Business', 'name', [['Name', bnName(st)], ['Type', TYPE[d.bn_type || 'sole']], ['Activity', d.activity], ['Commencement', d.commencement ? dlong(d.commencement) : '']])}
  ${ps.map((p, i) => card(ps.length > 1 ? (i ? 'Partner' : 'Managing partner') : 'Proprietor', 'proprietors', [['Name', pname(p)], ['NIN', p.nin], ['Residence', resLine(st, p)]])).join('')}
  ${card('Address', 'address', [['Business', addrLine(d.address)]])}
  <label class="dk-check"><input type="checkbox" name="confirm"${d.signed ? ' checked' : ''}${missing.length ? ' disabled' : ''}>I confirm these details are correct</label>
  ${foot(st, 'Continue to payment', { blue: true, disabled: missing.length > 0 })}` };
}
function reviewCollect(st, fd) {
  if (fd.get('confirm') !== 'on') return msg('Tick the box to confirm the details.');
  st.d.signed = { name: C().D.profile.full_name || pname(people(st)[0]), at: new Date().toISOString() };
  return true;
}

// ---------- B6 · Payment ----------
function paymentView(st) {
  const ps = st.f.payment_status;
  const total = st.f.filing_prices?.total_ngn || kit.priceOf(SLUG).total_ngn || 16125;
  return { html: `<div class="wz-head"><h1>Payment</h1><p>Pay once. We submit to CAC within the hour.</p></div>
  ${ps === 'unpaid' ? payMethods(st, true) : `<div class="pm-list"><div class="pm"><span class="dk-tile">${di(ps === 'paid' ? 'checkc' : 'clock', 18)}</span><span class="t"><b>${ps === 'paid' ? `Paid ${money(st.f.amount_ngn || total)}` : `Payment requested · ${money(st.f.amount_ngn || total)}`}</b><small>${ps === 'paid' ? 'Confirmed' : `By ${esc(st.f.payment_method || 'transfer')} · Encirco confirms it by email`}</small></span></div></div>`}
  ${!st.d.signed ? `<div class="dk-co amber">${di('alert', 16)}<span class="t"><b>Confirm your details first</b><p><a href="${stepHref(st, 'review')}" data-link>Go to Review</a> and tick the confirmation.</p></span></div>` : ''}
  ${ps === 'unpaid' ? `<p class="dk-hint">Card and transfer payments aren’t automatic yet: we send a secure link or account details, then confirm when it lands. Full refund if you cancel before we file.</p>` : ''}
  <div class="wz-foot"><a class="b b-line" href="${stepHref(st, 'review')}" data-link>${di('arrowl', 16)}Back</a><span class="sp"></span><span class="msg" data-wmsg role="alert"></span><button class="b b-blue" type="submit" data-w-sub="pay"${st.d.signed ? '' : ' disabled'}>${ps === 'unpaid' ? `Pay ${money(total)}` : 'Submit to Encirco'}</button></div>` };
}
async function pay(st, fd, form) {
  const btn = $('[data-w-sub=pay]', form); btn.disabled = true;
  try {
    if (st.f.payment_status === 'unpaid') {
      const m = fd.get('pay'); if (!m) { btn.disabled = false; return msg('Choose how to pay.', form); }
      st.d.pay_method = m; await saveDraft(st);
      const { error } = await sb.rpc('enc_request_payment', { p_filing: st.f.id, p_method: m }); if (error) throw error;
    }
    if (!st.nc || st.nc.status === 'queried') { const { error } = await sb.rpc('enc_request_name_check', { p_filing: st.f.id, p_names: st.d.names }); if (error) throw error; }
    const { error } = await sb.rpc('enc_submit_filing', { p_filing: st.f.id }); if (error) throw error;
    await loadFiling(st.f.id, true);
  } catch (err) { btn.disabled = false; return msg(friendly(err), form); }
  W.cur = W.cache.get(st.f.id);
  paint(); if (W.cur.nc) poll(W.cur);
  C().toast('Submitted. The name desk starts as soon as payment clears.');
}

// ---------- After submission: tracking + B7 certificate ----------
function after(st) {
  const f = st.f, d = st.d, nc = st.nc;
  const name = title(bnName(st));
  const crumbs = top([['Filings', C().BASE + 'filings/'], [name]], f.status === 'approved' ? '' : `<a class="dk-ask" href="${C().BASE}ask/" data-link>${di('spark', 15)}Ask Encirco</a>`);
  if (f.status === 'approved') return crumbs + ph(name, C().BASE + 'filings/') + certificate(st, name);
  const paid = f.payment_status === 'paid';
  const ns = nc?.status;
  const atCAC = ['in_review', 'query'].includes(f.status) || f.registry_ref;
  const rows = [
    [paid ? 'done' : 'now', 'Payment received', paid ? `${money(f.amount_ngn)} · ${f.payment_method || ''}${f.paid_at ? ' · ' + clock(f.paid_at) : ''}` : `Waiting for your ${f.payment_method || ''} payment to land`],
    [ns === 'reserved' ? 'done' : ns === 'queried' ? 'bad' : ['queued', 'checking'].includes(ns) ? 'now' : 'todo', ns === 'queried' ? 'Name not available' : 'Name confirmed with CAC', ns === 'reserved' ? `${nc.reserved_name}${nc.reservation_no ? ' · ' + nc.reservation_no : ''}` : ns === 'queried' ? 'Pick another name below — retries are free' : ['queued', 'checking'].includes(ns) ? 'The Encirco name desk is checking it now' : 'Starts when payment clears'],
    [atCAC ? 'done' : ns === 'reserved' ? 'now' : 'todo', 'Submitted to CAC', f.registry_ref ? `Reference ${f.registry_ref}` : 'Within 1 hour of the name being confirmed'],
    [f.status === 'query' ? 'bad' : f.status === 'in_review' ? 'now' : 'todo', f.status === 'query' ? 'CAC raised a query' : 'CAC review', f.status === 'query' ? 'Needs your answer below' : 'Usually 1–3 days'],
    ['todo', 'Certificate issued', 'Saved to your Vault'],
  ];
  const ic = { done: 'checkc', now: 'spinner', todo: 'checkc', bad: 'alert' };
  const needs = f.status === 'query' || ns === 'queried';
  const pill = needs ? `<span class="pl a">${di('alert', 14)}Needs you</span>` : atCAC ? `<span class="pl b">${di('clock', 14)}With CAC</span>` : `<span class="pl b">${di('clock', 14)}With Encirco</span>`;
  const retry = ns === 'queried' ? `<form class="dk-card" data-bnretry style="gap:12px;padding:16px 20px"><b class="dk-h2">${di('message', 16)} ${esc(nc.reason || 'CAC won’t accept this name.')}</b>
    ${nc.suggestions?.length ? `<div class="nc-chips">${nc.suggestions.map((s) => `<button class="nc-chip ai" type="button" data-bn="sug" data-n="${esc(s)}">${di('spark', 14)}${esc(s)}</button>`).join('')}</div>` : ''}
    <div class="dk-in"><input name="n1" maxlength="120" required placeholder="Another business name" aria-label="Another business name"></div>
    <div class="wz-foot" style="padding:0"><span class="sp"></span><span class="msg" data-wmsg role="alert"></span><button class="b b-blue" type="submit">Check this name</button></div></form>` : '';
  const query = f.status === 'query' ? `<form class="dk-card" data-answer style="gap:12px;padding:16px 20px"><b class="dk-h2">${di('message', 16)} ${esc(f.query_text || 'CAC asked for a change')}</b><div class="dk-in"><textarea name="answer" rows="3" maxlength="2000" required placeholder="Your answer or the corrected wording"></textarea></div><div class="wz-foot" style="padding:0"><span class="sp"></span><span class="msg" data-wmsg role="alert"></span><button class="b b-dark" type="submit">Resubmit to CAC</button></div></form>` : '';
  return `${crumbs}${ph(name, C().BASE + 'filings/')}<div class="trk">${pill}<h1>${f.status === 'query' ? 'CAC has a question' : ns === 'queried' ? 'Pick another name' : atCAC ? `${esc(name)} is with CAC` : 'Your business name is with Encirco'}</h1>
    <p>Submitted ${f.submitted_at ? `${dmy(f.submitted_at)}, ${clock(f.submitted_at)}` : ''}${f.registry_ref ? ` · Reference ${esc(f.registry_ref)}` : ` · Ref ENC-${f.id.slice(0, 8).toUpperCase()}`} · usually registered in 1–3 days</p>
    <div class="dk-card">${rows.map(([s, t, sub]) => `<div class="tl-r ${s}">${s === 'now' ? spin(18) : di(ic[s], 18)}<span class="t"><b>${esc(t)}</b><small>${esc(sub)}</small></span></div>`).join('')}</div>
    ${retry}${query}
    <div class="dk-co green">${di('message', 16)}<span class="t"><b>We’ll update this page the moment CAC approves</b><p>${C().D.profile.phone ? esc(C().D.profile.phone) + ' · ' : ''}You can close this page.</p></span></div></div>`;
}
function certificate(st, name) {
  const f = st.f;
  const when = st.ev.filter((e) => e.kind === 'approved').pop()?.created_at || f.updated_at;
  const next = new Date(when); next.setFullYear(next.getFullYear() + 1);
  const docs = st.docs.filter((x) => x.folder === 'Certificates' || /cert|status|bn1|application/i.test(x.kind || x.name));
  const expect = ['Certificate of registration.pdf', 'Application form (BN 1).pdf', 'CAC status report.pdf'];
  const bn = f.rc_number ? (/^bn/i.test(f.rc_number) ? f.rc_number : `BN ${f.rc_number}`) : '';
  return `<div class="cert-wrap"><div class="cert-l"><span class="pl g">${di('checkc', 14)}Registered</span><h1>${esc(name)} is registered</h1><p style="margin:0">${bn ? `${esc(bn)} · ` : ''}Registered ${shortDate(when)}</p>
    <div class="dk-card">${docs.length ? docs.map((x) => `<button class="cert-file" type="button" data-w="opendoc" data-path="${esc(x.path || '')}">${di('file', 18)}<span>${esc(x.name)}</span>${di('download', 18)}</button>`).join('')
      : expect.map((n) => `<div class="cert-file" style="color:var(--m)">${di('file', 18)}<span>${n}</span><small style="font-size:12px">Arriving soon</small></div>`).join('')}</div>
    <div class="dk-co">${di('calendar', 16)}<span class="t"><b>Annual returns are due every year</b><p>Business names file from the second year. We’ll remind you — next filing ${shortDate(next)}.</p></span></div></div>
  <div class="cert" aria-label="Certificate summary" style="min-height:600px;box-shadow:0 10px 30px rgba(0,0,0,.08)"><span class="a" style="line-height:16px">CORPORATE AFFAIRS COMMISSION</span><span class="b" style="line-height:16px">Companies and Allied Matters Act 2020 · Part E</span><span class="c" style="font-size:24px;line-height:28px">Certificate of Registration of Business Name</span><p class="d">${TYPE[st.d.bn_type || 'sole']}</p><span class="gap" style="height:20px"></span><p class="d">This is to certify that</p><span class="e" style="line-height:24px">${esc(bnName(st))}</span><p class="f">has this day been registered as a business name under the Companies and Allied Matters Act 2020.</p><span class="gap2" style="height:30px"></span>${bn ? `<span class="g">${esc(bn)}</span>` : ''}<p class="h">Abuja, ${dlong(when)}</p></div></div>`;
}

// ---------- Flow definition ----------
registerFlow({
  slug: SLUG, name: 'Business name', crumb: 'New business name', suffix: '',
  steps: [['name', 'Business name'], ['nature', 'Nature of business'], ['proprietors', 'Proprietors'], ['address', 'Address'], ['review', 'Review'], ['payment', 'Payment']],
  views: { name: nameView, nature: natureView, proprietors: proprietorsView, address: addressView, review: reviewView, payment: paymentView },
  collect: {
    name(st, fd) { st.d.bn_type = fd.get('bn_type') || 'sole'; return true; },
    nature: natureCollect, proprietors: proprietorsCollect, address: addressCollect, review: reviewCollect,
  },
  state(st, k) {
    const d = st.d, ps = d.proprietors || [];
    switch (k) {
      case 'name': return d.prechecked && d.precheck_for === d.names?.[0] ? 'done' : d.precheck_err ? 'warn' : '';
      case 'nature': return d.activity && d.description && d.commencement ? 'done' : '';
      case 'proprietors': return ps.length && ps.every((p) => personDone(st, p)) ? 'done' : '';
      case 'address': return d.address?.street && ps.length && ps.every(residenceDone) ? 'done' : '';
      case 'review': return d.signed ? 'done' : '';
      case 'payment': return st.f.payment_status !== 'unpaid' ? 'done' : '';
      default: return '';
    }
  },
  async submit(st, fd, form) {
    if (st.step === 'name') {
      const n = (fd.get('n1') || '').trim().replace(/\s+/g, ' ');
      if (!(st.d.prechecked && st.d.precheck_for === n)) { await checkName(st, fd, form); return true; }
      return false;
    }
    if (st.step === 'payment') { await pay(st, fd, form); return true; }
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

// ---------- Events ----------
const bnOn = () => W.cur?.f?.filing_slug === SLUG;
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-bn]');
  if (!b || !bnOn()) return;
  const st = W.cur; const a = b.dataset.bn; const form = $('[data-wform]');
  if (a === 'type') {
    st.d.bn_type = b.dataset.t;
    if (st.step === 'name') { const n1 = $('[name=n1]')?.value; if (n1 != null) st.d.names = [n1.trim()]; return paint('name'); }
    if (form) loosePeople(st, form);
    if (!st.isNew) { try { await saveDraft(st); } catch (err) { return C().toast(friendly(err)); } }
    return paint(st.step);
  }
  if (a === 'addp') { loosePeople(st, form); people(st).push({ id: uid(), name: '', email: '' }); paint('proprietors'); return $(`[name="p_${st.d.proprietors.at(-1).id}_name"]`)?.focus(); }
  if (a === 'delp') {
    loosePeople(st, form);
    st.d.proprietors = people(st).filter((p) => p.id !== b.dataset.id);
    try { await saveDraft(st); } catch (err) { C().toast(friendly(err)); }
    return paint('proprietors');
  }
  if (a === 'deldoc') {
    const doc = st.docs.find((x) => x.id === b.dataset.doc); if (!doc) return;
    loosePeople(st, form);
    const { error } = await sb.from('enc_documents').delete().eq('id', doc.id); if (error) return C().toast(friendly(error));
    if (doc.path) await sb.storage.from('enc-vault').remove([doc.path]);
    st.docs = st.docs.filter((x) => x !== doc);
    return paint('proprietors');
  }
  if (a === 'sug') { const i = $('[data-bnretry] [name=n1]'); if (i) { i.value = b.dataset.n; i.focus(); } }
});
document.addEventListener('change', async (e) => {
  const t = e.target;
  if (!bnOn()) return;
  const st = W.cur;
  if (t.matches('[data-bnup]')) {
    const file = t.files[0]; if (!file) return;
    const form = $('[data-wform]'); loosePeople(st, form);
    const row = t.closest('.up-row');
    row.innerHTML = `<span class="dk-tile">${spin(18)}</span><span class="t"><b>${esc(file.name)}</b><small>Uploading…</small></span>`;
    try {
      if (file.size > 10485760) throw new Error('That file is over 10 MB.');
      const ext = { 'application/pdf': 'pdf', 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }[file.type]; if (!ext) throw new Error('Upload a PDF, JPG or PNG.');
      const path = `${C().D.user.id}/filings/${st.f.id}/${t.dataset.bnup}-${t.dataset.person}-${Date.now()}.${ext}`;
      const up = await sb.storage.from('enc-vault').upload(path, file, { contentType: file.type }); if (up.error) throw up.error;
      const { data, error } = await sb.from('enc_documents').insert({ filing_id: st.f.id, business_id: st.f.business_id, folder: 'Directors & IDs', name: file.name.slice(0, 200), path, size_bytes: file.size, mime: file.type, kind: t.dataset.bnup, person: t.dataset.person }).select('id, name, kind, person, size_bytes, mime, path, verified, folder, created_at').single();
      if (error) throw error;
      st.docs.push(data);
      await saveDraft(st).catch(() => {});
      paint('proprietors');
    } catch (err) { row.innerHTML = `<span class="dk-tile">${di('alert', 18)}</span><span class="t"><b>${esc(file.name)}</b><small class="dk-red">${esc(friendly(err))}</small></span>`; }
    return;
  }
  if (t.matches('[data-bnsame]')) {
    const box = $(`[data-bnres="${t.dataset.bnsame}"]`);
    box.querySelectorAll('input, select').forEach((el) => { el.disabled = t.checked; });
    if (t.checked) for (const f of ['street', 'lga', 'state']) { const src = $(`[name=b_${f}]`), dst = $(`[name=r_${t.dataset.bnsame}_${f}]`); if (src && dst) dst.value = src.value; }
    return;
  }
  if (t.name === 'category' && st.step === 'nature') {
    const s = $('[name=activity]');
    const opts = ACTIVITIES.filter(([, , c]) => c === t.value).map(([x]) => x);
    s.innerHTML = `<option value="" disabled selected>Select an activity</option>${opts.map((x) => `<option>${esc(x)}</option>`).join('')}`;
    $('[data-bnisic]').textContent = 'CAC uses the ISIC classification.';
    return;
  }
  if (t.name === 'activity' && st.step === 'nature') {
    const a = ACTIVITIES.find(([x]) => x === t.value);
    if (a) $('[data-bnisic]').textContent = `ISIC ${a[1]} · ${a[3]}`;
  }
});
document.addEventListener('input', (e) => {
  if (!e.target.matches('[data-bnname]') || !bnOn()) return;
  const b = $('[data-bnsub]');
  if (b) b.textContent = e.target.value.trim().replace(/\s+/g, ' ') === W.cur.d.precheck_for ? 'Continue' : 'Check name';
});
document.addEventListener('submit', async (e) => {
  const f = e.target;
  if (!f.matches('[data-bnretry]') || !bnOn()) return;
  e.preventDefault();
  const st = W.cur; const n = new FormData(f).get('n1').trim();
  const r = precheck(n);
  if (n.length < 2) return msg('Enter a name.', f);
  if (!r.format || r.consent.length) return msg(r.consent.length ? `“${title(r.consent[0])}” needs a regulator’s consent.` : 'Use letters, numbers and & . , ( ) - only.', f);
  const btn = $('button[type=submit]', f); btn.disabled = true;
  try {
    const { error } = await sb.rpc('enc_request_name_check', { p_filing: st.f.id, p_names: [n] }); if (error) throw error;
    await loadFiling(st.f.id, true);
  } catch (err) { btn.disabled = false; return msg(friendly(err), f); }
  W.cur = W.cache.get(st.f.id); paint(); poll(W.cur);
});
