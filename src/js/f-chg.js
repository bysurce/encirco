// Flow 06 · New filing catalog (Figma A1) and post-incorporation changes: change of directors (A6–A7, AI-A4/A5),
// increase of share capital (A8, AI-A6) and change of registered address (A9, AI-A7).
// Encirco drafts the resolution; the customer signs it here (or uploads a signed copy), approves and pays, and Encirco files.
import { kit, registerFlow, FLOW_ROUTES, wantsAnswer } from './flows.js';
import { C, $, onT, repaint, facts, bizOf, shortCo, rcTxt, pctOf, num, fmt, dateIn, companyField, me, resolutionDoc, signCard, isSigned, signedCopy, payCard, submitAndPay, vat, rvCard, tracker, donePage, paidTxt, doneAt, startTask, sb, esc, di, money, dmy, dlong, title, sel, W, saveDraft, paint, friendly, ai } from './f-biz.js';

const { field, inp, foot, stepHref, msg, ensureDraft, payMethods, STATES, uid } = kit;
const today = () => new Date().toISOString().slice(0, 10);
const plus = (d, n) => new Date(new Date(d).getTime() + n * 864e5);
const short = (d) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const coName = (st, f) => shortCo(f?.name || bizOf(st)?.name || 'your company');
const crumbCo = (st) => coName(st, facts(st)).replace(/ Ltd$/, '');
const firstName = () => C().D.profile.full_name?.split(' ')[0] || 'you';
const priceRow = (slug) => kit.priceOf(slug);
const setPrice = (st, slug, pr) => { st.f.filing_prices = { ...(st.f.filing_prices || priceRow(slug)), lines: pr.lines, total_ngn: pr.total }; };
const fixedPrice = (st, slug) => { const p = st.f.filing_prices || priceRow(slug); return { lines: p.lines || [], total: p.total_ngn || 0 }; };

// ---------- A1 · New filing catalog ----------
const CATALOG = [
  ['Start a business', [['company', 'Private company (LTD)', 'building', 'CAC'], ['business-name', 'Business name', 'users', 'CAC'], [null, 'Incorporated trustees', 'users', 'CAC · 3–6 weeks']]],
  ['Stay compliant', [['annual-returns', 'Annual returns', 'calendar', 'CAC'], ['scuml', 'SCUML', 'shield', 'EFCC'], [null, 'TIN & VAT registration', 'invoices', 'FIRS · same day']]],
  ['Make changes', [['change-of-directors', 'Change of directors', 'users', 'CAC'], ['share-capital', 'Increase share capital', 'wallet', 'CAC'], ['change-of-address', 'Change of registered address', 'home', 'CAC']]],
  ['Protect your brand', [['trademark', 'Trademark', 'spark', 'Registry'], [null, 'Patent', 'bulb', 'Registry · 6–12 months'], [null, 'Industrial design', 'eye', 'Registry · 3–6 months']]],
];
function catalog() {
  const tile = ([slug, name, icon, agency]) => {
    const p = slug ? priceRow(slug) : null;
    const live = slug && flowsHas(slug);
    const sub = live ? `${agency} · ${p?.typical_time || ''}${p?.total_ngn != null ? ` · ${slug === 'annual-returns' || slug === 'share-capital' ? 'from ' : ''}${money(p.total_ngn)}` : ''}` : `${agency} · ask for a quote`;
    const href = live ? `${C().BASE}new/${slug}/` : '/contact/';
    return `<a class="ct-tile" href="${href}"${live ? ' data-link' : ''} data-q="${esc(`${name} ${agency}`.toLowerCase())}" style="display:flex;align-items:center;gap:12px;padding:16px;border:1px solid var(--ln);border-radius:12px;background:var(--cd);color:inherit;text-decoration:none;min-width:0"><span class="dk-tile">${kit.di(icon, 18)}</span><span style="display:flex;flex-direction:column;gap:2px;min-width:0"><b style="font-size:15px;line-height:22px;font-weight:500">${esc(name)}</b><small style="font-size:14px;line-height:20px;color:var(--m)">${esc(sub)}</small></span></a>`;
  };
  return `${kit.top([['Filings', C().BASE + 'filings/'], ['New filing']])}${kit.ph('New filing', C().BASE + 'filings/')}
  <div class="ct" style="display:flex;flex-direction:column;gap:22px;width:960px;max-width:calc(100% - 32px);margin:0 auto;padding:40px 0 64px"><h1 style="margin:0;font-size:26px;line-height:34px;font-weight:500">What do you want to file?</h1>
    <div class="dk-in">${di('search', 16)}<input type="search" data-ctq placeholder="Search filings, e.g. “annual returns”, “change director”" aria-label="Search filings" autocomplete="off"></div>
    ${CATALOG.map(([h, items]) => `<section data-ctg style="display:flex;flex-direction:column;gap:10px"><h2 style="margin:0;font-size:14px;line-height:20px;font-weight:400;color:var(--f)">${h}</h2><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px">${items.map(tile).join('')}</div></section>`).join('')}
    <p data-ctnone hidden class="dk-hint">Nothing matches. <a href="${C().BASE}ask/" data-link>Ask Encirco</a> and we’ll tell you what to file.</p></div>`;
}
const flowsHas = (slug) => !!registered[slug] || ['company', 'business-name', 'scuml', 'trademark', 'annual-returns'].includes(slug);
const registered = {};
FLOW_ROUTES.find(([re]) => re.test('/dashboard/new/'))[1] = catalog;
document.addEventListener('input', (e) => {
  if (!e.target.matches('[data-ctq]')) return;
  const q = e.target.value.trim().toLowerCase();
  let any = false;
  document.querySelectorAll('[data-ctg]').forEach((g) => { let n = 0; g.querySelectorAll('.ct-tile').forEach((t) => { const ok = !q || t.dataset.q.includes(q) || q.split(/\s+/).every((w) => t.dataset.q.includes(w.replace(/s$/, ''))); t.style.display = ok ? '' : 'none'; if (ok) n++; }); g.style.display = n ? '' : 'none'; if (n) any = true; });
  const none = $('[data-ctnone]'); if (none) none.hidden = any;
});

// ---------- shared bits ----------
const sumBtn = (st, total) => {
  if (st.f.payment_status !== 'unpaid') return undefined;
  if (st.step === 'payment') return `<button class="b b-blue b-full" type="button" data-w="paynow">Pay ${money(total)}</button>`;
  return `<button class="b b-soft b-full" type="button" data-w="paynow" style="color:var(--m)"${st.isNew ? ' disabled' : ''}>Pay ${money(total)}</button>`;
};
async function startDraft(st, form, ttl, next) {
  const btn = $('button[type=submit]', form); if (btn) btn.disabled = true;
  try {
    await ensureDraft(st); await saveDraft(st);
    await sb.from('enc_filings').update({ title: ttl, business_id: st.d.biz || bizOf(st)?.id || null }).eq('id', st.f.id); st.f.title = ttl;
    const row = C().D.filings.find((x) => x.id === st.f.id); if (row) row.title = ttl;
  } catch (err) { if (btn) btn.disabled = false; msg(friendly(err), form); return; }
  C().go(stepHref(st, next));
}
async function payStep(st, fd, form, people, toast) {
  if (people && !isSigned(st, people)) { msg('Sign the resolution first.', form); return true; }
  const btn = $('[data-w-sub=pay]', form); btn.disabled = true;
  const m = fd.get('pay');
  if (st.f.payment_status === 'unpaid' && !m) { btn.disabled = false; msg('Choose how to pay.', form); return true; }
  try { await submitAndPay(st, m); } catch (err) { btn.disabled = false; msg(friendly(err), form); return true; }
  paint(); C().drawSide?.(); C().toast(toast);
  return true;
}
const payFoot = (st, back, total, disabled) => `<div class="wz-foot"><a class="b b-line" href="${stepHref(st, back)}" data-link>${di('arrowl', 16)}Back</a><span class="sp"></span><span class="msg" data-wmsg role="alert"></span><button class="b b-blue" type="submit" data-w-sub="pay"${disabled ? ' disabled' : ''}>${st.f.payment_status === 'unpaid' ? `Pay ${money(total)}` : 'Submit to Encirco'}</button></div>`;
const sinceTxt = (d) => (d.since ? `${d.role || 'Director'} since ${new Date(d.since).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })}` : d.role || 'Director');
const seg = (k, act, a, b) => `<span style="display:inline-flex;gap:2px;padding:2px;border-radius:8px;background:var(--mu)">${[['keep', a], ['remove', b]].map(([v, t]) => `<button type="button" data-cd="act" data-k="${esc(k)}" data-v="${v}" aria-pressed="${act === v}" style="height:24px;padding:0 10px;border:0;border-radius:6px;font:inherit;font-size:13px;font-weight:500;cursor:pointer;background:${act === v ? 'var(--cd)' : 'none'};color:${act === v ? (v === 'remove' ? 'var(--rd)' : 'var(--k)') : 'var(--m)'}">${t}</button>`).join('')}</span>`;
const avatar = (n, c = 'var(--gr)') => `<span style="display:grid;place-items:center;flex:none;width:28px;height:28px;border-radius:14px;background:${c};color:#fff;font-size:14px;font-weight:500">${esc((n || '?').trim()[0]?.toUpperCase() || '?')}</span>`;
function doneOrTrack(st, o) { return st.f.status === 'approved' ? donePage(st, { name: o.name, crumb: o.crumb, head: o.head, text: o.text, rows: [['Reference', st.f.registry_ref, true], ['Filed', `${short(doneAt(st))}`], ['Paid', paidTxt(st.f)]] }) : tracker(st, { name: o.name, crumb: o.crumb, what: o.what }); }

// ======================= Change of directors =======================
const CD = 'change-of-directors';
function cdInit(st) {
  const f = facts(st);
  if (f && !st.d.cur_init) { st.d.current = f.directors.map((x) => ({ name: x.name, role: x.role, since: x.since, action: 'keep' })); st.d.cur_init = true; }
  st.d.appoint = st.d.appoint || [];
  st.d.effective = st.d.effective || today();
  return f;
}
const apName = (a) => `${a.first || ''} ${a.last || ''}`.trim();
const removed = (st) => (st.d.current || []).filter((x) => x.action === 'remove');
const cdPeople = (st) => [...(st.d.current || []).filter((x) => x.action !== 'remove').map((x) => ({ name: x.name, role: x.role || 'Director' })), ...st.d.appoint.filter(apName).map((a) => ({ name: apName(a), role: 'Director (appointed)' }))];
function cdKeep(st) {
  const fm = $('[data-wform=new]'); if (fm) { const fd = new FormData(fm); for (const a of st.d.appoint) for (const k of ['first', 'last', 'dob', 'gender', 'nin', 'address', 'email']) { const v = fd.get(`a_${a.id}_${k}`); if (v != null) a[k] = String(v).trim(); } }
  const f0 = $('[data-wform=name] [name=effective]'); if (f0?.value) st.d.effective = f0.value;
  const fa = $('#cd-ai'); if (fa) { const fd = new FormData(fa); const first = String(fd.get('first') || '').trim(), last = String(fd.get('last') || '').trim(); if (fd.get('effective')) st.d.effective = fd.get('effective'); if (first || last) { const ap = st.d.appoint[0] || { id: uid() }; Object.assign(ap, { first, last, nin: String(fd.get('nin') || '').trim() }); st.d.appoint = [ap, ...st.d.appoint.slice(1)]; } }
}
function cdChangeView(st) {
  const f = cdInit(st);
  const eff = st.d.effective;
  return { html: `<div class="wz-head"><h1>What’s changing?</h1><p>Add, remove or replace directors. CAC must be notified within 14 days of the change.</p></div>
  ${(C().D.businesses || []).length > 1 ? field('Company', companyField(st, f)) : ''}
  <div class="dk-card" style="gap:10px"><b style="font-size:15px;line-height:22px;font-weight:500">Current directors</b>${!f ? '<p class="ap-loading">Loading directors…</p>' : (st.d.current || []).map((x) => `<div style="display:flex;align-items:center;gap:12px">${avatar(x.name)}<span style="display:flex;flex-direction:column;gap:1px;flex:1;min-width:0"><span style="font-size:15px;line-height:22px">${esc(x.name)}</span><small style="font-size:14px;line-height:20px;color:var(--m)">${esc(sinceTxt(x))}</small></span>${seg(x.name, x.action, 'Keep', 'Remove')}</div>`).join('') || '<p class="dk-hint" style="margin:0">We don’t have your directors on record yet, appoint below, and tell us who’s leaving in the resolution step.</p>'}</div>
  ${st.d.appoint.filter(apName).map((a) => `<div class="dk-card" style="flex-direction:row;align-items:center;gap:12px">${avatar(apName(a), 'var(--bl)')}<span style="flex:1;font-size:15px;line-height:22px">${esc(apName(a))}<small style="display:block;font-size:14px;color:var(--m)">New director</small></span><a class="b b-ghost b-sm" href="${stepHref(st, 'new')}" data-link>Edit</a></div>`).join('')}
  <button class="pp-add h44" type="button" data-cd="addnew" style="justify-content:center"${st.isNew ? ' disabled title="Continue first"' : ''}>${di('plus', 16)}Appoint a new director</button>
  ${field('Effective date', dateIn('effective', eff, 'required'), `<p class="dk-hint">File by ${short(plus(eff, 14))} to avoid a late penalty</p>`)}
  <div class="wz-foot"><span class="sp"></span><span class="msg" data-wmsg role="alert"></span><button class="b b-dark" type="submit">Continue</button></div>` };
}
function cdNewView(st) {
  cdInit(st);
  if (!st.d.appoint.length) st.d.appoint.push({ id: uid() });
  const k = (a, f) => `a_${a.id}_${f}`;
  return { g16: true, html: `<div class="wz-head"><h1>New director</h1><p>CAC needs the new director’s details and NIN. Encirco verifies the NIN before filing.${removed(st).length ? ' Leave this blank if you’re only removing a director.' : ''}</p></div>
  ${st.d.appoint.map((a, i) => `<div class="dk-card"><div style="display:flex;align-items:center;gap:10px"><b style="flex:1;font-size:15px;line-height:22px;font-weight:500">${esc(apName(a) || `Director ${i + 1}`)}</b>${st.d.appoint.length > 1 || removed(st).length ? `<button class="b b-ghost b-sm" type="button" data-cd="delap" data-id="${a.id}" style="color:var(--rd)">Remove</button>` : ''}</div>
    <div class="dk-row2">${field('First name', inp(k(a, 'first'), a.first, 'required maxlength="60" autocomplete="off"'))}${field('Surname', inp(k(a, 'last'), a.last, 'required maxlength="60" autocomplete="off"'))}</div>
    <div class="dk-row2">${field('Date of birth', dateIn(k(a, 'dob'), a.dob, `required max="${new Date(Date.now() - 18 * 365.25 * 864e5).toISOString().slice(0, 10)}"`))}${field('Gender', sel(k(a, 'gender'), a.gender, ['Female', 'Male']))}</div>
    <div class="dk-row2">${field('NIN', `<div class="dk-in mono"><input name="${k(a, 'nin')}" value="${esc(a.nin || '')}" inputmode="numeric" maxlength="11" placeholder="11 digits" autocomplete="off"></div>`)}${field('Email', inp(k(a, 'email'), a.email, 'type="email" maxlength="120" autocomplete="off"'))}</div>
    ${field('Residential address', inp(k(a, 'address'), a.address, 'required maxlength="200" autocomplete="off"'))}</div>`).join('')}
  <button class="pp-add h44" type="button" data-cd="addap" style="justify-content:center">${di('plus', 16)}Add another director</button>
  ${foot(st)}` };
}
function cdNewCollect(st) {
  cdKeep(st);
  st.d.appoint = st.d.appoint.filter((a) => a.first || a.last || a.nin || a.email);
  for (const a of st.d.appoint) {
    if (!a.first || !a.last) return msg('Enter each new director’s first name and surname.');
    if (!a.dob || !a.gender || !a.address) return msg(`Add ${a.first}’s date of birth, gender and address.`);
    if (!/^\d{11}$/.test(a.nin || '')) return msg(`${a.first}’s NIN has 11 digits.`);
  }
  if (!st.d.appoint.length && !removed(st).length) return msg('Remove a director or appoint a new one.');
  return true;
}
function cdResParas(st, f) {
  const eff = dlong(st.d.effective || today());
  return [`Passed at a meeting of the Board held on ${eff}.`, ...removed(st).map((x) => `RESOLVED THAT the resignation of ${x.name} as a director of the company be and is hereby accepted with effect from ${eff}.`), ...st.d.appoint.filter(apName).map((a, i) => `RESOLVED ${removed(st).length || i ? 'FURTHER ' : ''}THAT ${apName(a)} be and is hereby appointed a director of the company with effect from ${removed(st).length || i ? 'the same date' : eff}.`)];
}
function cdResView(st) {
  const f = cdInit(st);
  return { html: `<div class="wz-head"><h1>Board resolution</h1><p>CAC needs a signed resolution approving the change. Encirco drafted one, review it and sign.</p></div>
  ${resolutionDoc(f, 'Resolution of the Board of Directors', cdResParas(st, f))}
  ${signCard(st, cdPeople(st))}
  ${foot(st, 'Continue', { disabled: !isSigned(st, cdPeople(st)) })}` };
}
function cdReview(st) {
  const f = cdInit(st), pr = fixedPrice(st, CD), people = cdPeople(st);
  const others = people.filter((p) => p !== me(people) && !(st.d.sign || {})[p.name]);
  return { html: `<div class="wz-head"><h1>Review and pay</h1><p>Encirco files the change with CAC once payment clears.</p></div>
  ${rvCard('Change', stepHref(st, 'name'), [['Company', `${coName(st, f)}${f?.rc ? ` · ${rcTxt(f.rc)}` : ''}`], ['Removing', removed(st).map((x) => x.name).join(', ') || 'No one'], ['Appointing', st.d.appoint.map(apName).join(', ') || 'No one'], ['Effective', dlong(st.d.effective || today())]])}
  ${rvCard('Resolution', stepHref(st, 'resolution'), [['Signed by you', isSigned(st, people) ? 'Yes' : 'Not yet'], ['Other signatures', others.length ? signedCopy(st) ? 'On the uploaded copy' : `Encirco collects them from ${others.map((p) => p.name.split(' ')[0]).join(' and ')} before filing` : 'None needed']])}
  ${payCard(st, pr.total)}
  ${payFoot(st, 'resolution', pr.total, !isSigned(st, people))}` };
}
registerFlow({
  slug: CD, name: 'Change of directors', crumb: (st) => `Change of directors · ${crumbCo(st)}`, suffix: '',
  steps: [['name', 'Change'], ['new', 'New director'], ['resolution', 'Board resolution'], ['payment', 'Review & pay']],
  views: { name: cdChangeView, new: cdNewView, resolution: cdResView, payment: cdReview },
  collect: { new: cdNewCollect, resolution: (st) => (isSigned(st, cdPeople(st)) ? true : msg('Sign the resolution to continue.')) },
  state(st, k) {
    st.bz = { keep: cdKeep, people: cdPeople, reset: (s) => { s.d.cur_init = false; } };
    switch (k) {
      case 'name': return removed(st).length || st.d.appoint?.some(apName) ? 'done' : '';
      case 'new': return st.d.appoint?.length && st.d.appoint.every((a) => /^\d{11}$/.test(a.nin || '')) ? 'done' : '';
      case 'resolution': return st.d.cur_init && isSigned(st, cdPeople(st)) ? 'done' : '';
      case 'payment': return st.f.payment_status !== 'unpaid' ? 'done' : '';
      default: return '';
    }
  },
  async submit(st, fd, form) {
    if (st.step === 'name') {
      cdKeep(st); st.d.effective = fd.get('effective') || today(); st.d.biz = fd.get('biz') || st.d.biz || bizOf(st)?.id;
      await startDraft(st, form, `Change of directors · ${crumbCo(st)}`, 'new');
      return true;
    }
    if (st.step === 'payment') return payStep(st, fd, form, cdPeople(st), 'Submitted. Encirco files the change with CAC once payment clears.');
    return false;
  },
  sumBtn, after: (st) => doneOrTrack(st, { name: 'Change of directors', crumb: `Change of directors · ${crumbCo(st)}`, head: 'Directors updated', what: `Updating directors at ${coName(st, facts(st))}`, text: `CAC updated the register${st.d.appoint?.length ? `: ${st.d.appoint.map(apName).join(' and ')} appointed` : ''}${removed(st).length ? `${st.d.appoint?.length ? ',' : ':'} ${removed(st).map((x) => x.name).join(' and ')} removed` : ''}.` }),
});
registered[CD] = true;

// ======================= Increase share capital =======================
const SC = 'share-capital';
function scInit(st) {
  const f = facts(st);
  if (f && !st.d.sc_init) { st.d.current_capital = st.d.current_capital || f.capital || 1000000; st.d.before = f.shareholders.length ? f.shareholders : [{ name: C().D.profile.full_name || 'You', shares: f.shares || st.d.current_capital }]; st.d.sc_init = true; }
  st.d.class = st.d.class || 'Ordinary'; st.d.nominal = st.d.nominal || 1;
  st.d.allot = st.d.allot || {};
  return f;
}
const inc = (st) => Math.max(0, num(st.d.new_capital) - num(st.d.current_capital));
const newShares = (st) => Math.floor(inc(st) / (Number(st.d.nominal) || 1));
const stamp = (st) => Math.round(inc(st) * 0.0075);
function scPrice(st) { const s = stamp(st); return { lines: [['CAC filing fee', 10000], ['Stamp duty (0.75% of increase)', s || '—'], ['Encirco service fee', 15000], ['VAT (7.5%)', 1875]], total: 10000 + s + 15000 + 1875 }; }
function scKeep(st) {
  const f0 = $('[data-wform=name]'); if (f0) { const fd = new FormData(f0); for (const k of ['current_capital', 'new_capital', 'class', 'nominal']) { const v = fd.get(k); if (v != null) st.d[k] = k === 'class' ? v : k === 'nominal' ? Number(String(v).replace(/[^\d.]/g, '')) || 1 : num(v); } }
  const f1 = $('[data-wform=allot]'); if (f1) { for (const i of f1.querySelectorAll('[data-scal]')) st.d.allot[i.dataset.scal] = num(i.value); for (const i of f1.querySelectorAll('[data-scnew]')) { const old = i.dataset.scnew; const nm = i.value.trim(); if (nm !== old) { const v = st.d.allot[old] || 0; delete st.d.allot[old]; st.d.newpeople = (st.d.newpeople || []).map((x) => (x === old ? nm : x)); if (nm) st.d.allot[nm] = v; } } }
}
const capTable = (st) => {
  const before = st.d.before || [];
  const all = [...before.map((b) => b.name), ...(st.d.newpeople || []).filter((n) => !before.some((b) => b.name === n))];
  const tb = before.reduce((s, x) => s + x.shares, 0);
  const rows = all.map((n) => { const b = before.find((x) => x.name === n)?.shares || 0; return { name: n, before: b, add: num(st.d.allot[n]), after: b + num(st.d.allot[n]) }; });
  const ta = rows.reduce((s, x) => s + x.after, 0);
  return { rows: rows.map((r) => ({ ...r, pb: pctOf(r.before, tb), pa: pctOf(r.after, ta) })), allotted: rows.reduce((s, x) => s + x.add, 0) };
};
function scCapView(st) {
  const f = scInit(st);
  const cur = num(st.d.current_capital), nw = num(st.d.new_capital) || cur * 5;
  const w = nw > 0 ? Math.min(100, (cur / Math.max(nw, cur)) * 100) : 100;
  return { html: `<div class="wz-head"><h1>Increase share capital</h1><p>Raise your issued share capital before bringing in an investor or bidding for larger contracts.</p></div>
  ${(C().D.businesses || []).length > 1 ? field('Company', companyField(st, f)) : ''}
  <div class="dk-card">
    <div class="dk-row2">${field('Current share capital', `<div class="dk-in"><span class="pre">₦</span><input name="current_capital" inputmode="numeric" value="${esc(cur ? fmt(cur) : '')}" required data-num data-sc2></div>`)}${field('New share capital', `<div class="dk-in" style="border-color:var(--bl)"><span class="pre">₦</span><input name="new_capital" inputmode="numeric" value="${esc(st.d.new_capital ? fmt(st.d.new_capital) : '')}" placeholder="${esc(fmt(nw))}" required data-num data-sc2></div>`)}</div>
    <div style="display:flex;flex-direction:column;gap:8px" data-scbar>${scBar(cur, num(st.d.new_capital))}</div>
    <div class="dk-row2">${field('Share class', sel('class', st.d.class, ['Ordinary', 'Preference']))}${field('Nominal value per share', `<div class="dk-in"><span class="pre">₦</span><input name="nominal" inputmode="decimal" value="${esc(Number(st.d.nominal || 1).toFixed(2))}" required data-sc2></div>`)}</div>
  </div>
  <div class="dk-co" data-scstamp>${stampCo(num(st.d.new_capital) - cur)}</div>
  <div class="wz-foot"><span class="sp"></span><span class="msg" data-wmsg role="alert"></span><button class="b b-dark" type="submit">Continue</button></div>` };
}
const mil = (n) => (n >= 1e6 ? `₦${+(n / 1e6).toFixed(2)}m` : money(n));
function scBar(cur, nw) {
  const tot = Math.max(cur, nw || cur) || 1;
  return `<span style="display:flex;height:10px;border-radius:5px;overflow:hidden;background:var(--mu)"><i style="width:${(cur / tot) * 100}%;background:var(--ic)"></i><i style="width:${(Math.max(0, (nw || 0) - cur) / tot) * 100}%;background:var(--bl)"></i></span><span style="display:flex;gap:16px;font-size:14px;line-height:20px;color:var(--m)"><span style="display:inline-flex;align-items:center;gap:6px"><i style="width:10px;height:10px;border-radius:2px;background:var(--ic)"></i>Existing ${mil(cur)}</span>${nw > cur ? `<span style="display:inline-flex;align-items:center;gap:6px"><i style="width:10px;height:10px;border-radius:2px;background:var(--bl)"></i>New ${mil(nw - cur)}</span>` : ''}</span>`;
}
const stampCo = (d) => `${di('invoices', 16)}<span class="t"><b>Stamp duty is calculated for you</b><p>${d > 0 ? `0.75% of the ${money(d)} increase = ${money(Math.round(d * 0.0075))}, paid to FIRS before CAC registers the change.` : 'Stamp duty is 0.75% of the increase, paid to FIRS before CAC registers the change.'}</p></span>`;
function scCapCollect(st) {
  scKeep(st);
  if (!num(st.d.current_capital)) return msg('Enter the current share capital.');
  if (num(st.d.new_capital) <= num(st.d.current_capital)) return msg('The new share capital must be higher than the current one.');
  if (!(Number(st.d.nominal) > 0)) return msg('Enter the nominal value per share.');
  return true;
}
function scAllotView(st) {
  scInit(st);
  const { rows, allotted } = capTable(st), ns = newShares(st);
  const left = ns - allotted;
  return { html: `<div class="wz-head"><h1>Allotment</h1><p>${fmt(ns)} new ${esc(st.d.class.toLowerCase())} shares of ₦${Number(st.d.nominal).toFixed(2)} each. Allot them now, or leave some unissued for later.</p></div>
  <div class="dk-card" style="padding:0;gap:0;overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:14px;line-height:20px"><thead><tr style="background:var(--mu2);color:var(--m)">${['Shareholder', 'Before', 'New shares', 'After'].map((h, i) => `<th style="text-align:${i ? 'right' : 'left'};font-weight:500;padding:10px 14px">${h}</th>`).join('')}</tr></thead><tbody>
    ${rows.map((r) => { const isNew = (st.d.newpeople || []).includes(r.name) && !(st.d.before || []).some((b) => b.name === r.name); return `<tr style="border-top:1px solid var(--ln2)"><td style="padding:8px 14px">${isNew ? `<div class="dk-in" style="height:32px"><input value="${esc(r.name)}" data-scnew="${esc(r.name)}" placeholder="Full name" aria-label="New shareholder name" maxlength="120"></div>` : esc(r.name)}</td><td style="padding:8px 14px;text-align:right;color:var(--m);white-space:nowrap">${r.before ? `${fmt(r.before)} · ${r.pb}%` : '—'}</td><td style="padding:8px 14px;text-align:right"><div class="dk-in" style="height:32px;width:130px;margin-left:auto"><input data-scal="${esc(r.name)}" inputmode="numeric" value="${r.add ? fmt(r.add) : ''}" placeholder="0" aria-label="New shares for ${esc(r.name)}" style="text-align:right"></div></td><td style="padding:8px 14px;text-align:right;font-weight:500">${r.pa}%</td></tr>`; }).join('')}
  </tbody></table></div>
  <button class="pp-add h44" type="button" data-scx="addp" style="justify-content:center">${di('plus', 16)}Add a new shareholder</button>
  <div class="dk-kv"><span>Allotted</span><span style="font-weight:500;color:${left < 0 ? 'var(--rd)' : 'var(--k)'}">${fmt(allotted)} of ${fmt(ns)}${left > 0 ? ` · ${fmt(left)} left unissued` : ''}</span></div>
  ${foot(st)}` };
}
function scAllotCollect(st) {
  scKeep(st);
  const { rows, allotted } = capTable(st);
  if (allotted > newShares(st)) return msg(`You’ve allotted ${fmt(allotted)} shares but only ${fmt(newShares(st))} are new.`);
  if ((st.d.newpeople || []).some((n) => !n.trim())) return msg('Name each new shareholder.');
  st.d.after = rows.filter((r) => r.after > 0).map((r) => ({ name: r.name, shares: r.after }));
  return true;
}
const scPeople = (st) => (st.d.before || []).map((b) => ({ name: b.name, role: 'Member' }));
function scResParas(st) {
  const al = capTable(st).rows.filter((r) => r.add > 0);
  return [`Passed by the members on ${dlong(today())}.`, `RESOLVED THAT the issued share capital of the company be increased from ${money(st.d.current_capital)} to ${money(st.d.new_capital)} by the creation of ${fmt(newShares(st))} new ${st.d.class.toLowerCase()} shares of ₦${Number(st.d.nominal).toFixed(2)} each, ranking equally with the existing shares.`, ...(al.length ? [`RESOLVED FURTHER THAT the new shares be allotted as follows: ${al.map((r) => `${r.name}, ${fmt(r.add)} shares`).join('; ')}.`] : [])];
}
function scResView(st) {
  const f = scInit(st);
  return { html: `<div class="wz-head"><h1>Resolution</h1><p>An increase needs an ordinary resolution of the members. Encirco drafted it with the return of allotment.</p></div>
  ${resolutionDoc(f, 'Ordinary Resolution of the Members', scResParas(st))}
  ${signCard(st, scPeople(st))}
  ${foot(st, 'Continue', { disabled: !isSigned(st, scPeople(st)) })}` };
}
function scReview(st) {
  const f = scInit(st), pr = scPrice(st);
  const { rows } = capTable(st);
  return { html: `<div class="wz-head"><h1>Review and pay</h1><p>Encirco pays the stamp duty to FIRS, then files the resolution and return of allotment with CAC.</p></div>
  ${rvCard('Share capital', stepHref(st, 'name'), [['Company', `${coName(st, f)}${f?.rc ? ` · ${rcTxt(f.rc)}` : ''}`], ['From', money(st.d.current_capital)], ['To', money(st.d.new_capital)], ['New shares', `${fmt(newShares(st))} ${st.d.class.toLowerCase()} · ₦${Number(st.d.nominal).toFixed(2)} each`]])}
  ${rvCard('Shareholders after', stepHref(st, 'allot'), rows.map((r) => [r.name, `${r.pa}%${r.add ? ` (+${fmt(r.add)})` : ''}`]))}
  ${payCard(st, pr.total)}
  ${payFoot(st, 'resolution', pr.total, !isSigned(st, scPeople(st)))}` };
}
registerFlow({
  slug: SC, name: 'Increase share capital', crumb: (st) => `Share capital · ${crumbCo(st)}`, suffix: '',
  steps: [['name', 'New capital'], ['allot', 'Allotment'], ['resolution', 'Resolution'], ['payment', 'Review & pay']],
  views: { name: scCapView, allot: scAllotView, resolution: scResView, payment: scReview },
  collect: { allot: scAllotCollect, resolution: (st) => (isSigned(st, scPeople(st)) ? true : msg('Sign the resolution to continue.')) },
  state(st, k) {
    st.bz = { keep: scKeep, people: scPeople, reset: (s) => { s.d.sc_init = false; s.d.current_capital = 0; } };
    if (k === 'name') setPrice(st, SC, scPrice(st));
    switch (k) {
      case 'name': return inc(st) > 0 ? 'done' : '';
      case 'allot': return st.d.after?.length ? 'done' : '';
      case 'resolution': return st.d.sc_init && isSigned(st, scPeople(st)) ? 'done' : '';
      case 'payment': return st.f.payment_status !== 'unpaid' ? 'done' : '';
      default: return '';
    }
  },
  async submit(st, fd, form) {
    if (st.step === 'name') { if (!scCapCollect(st)) return true; st.d.biz = fd.get('biz') || st.d.biz || bizOf(st)?.id; await startDraft(st, form, `Share capital · ${crumbCo(st)}`, 'allot'); return true; }
    if (st.step === 'payment') return payStep(st, fd, form, scPeople(st), 'Submitted. Encirco pays the stamp duty and files with CAC once payment clears.');
    return false;
  },
  sumBtn, after: (st) => doneOrTrack(st, { name: 'Share capital', crumb: `Share capital · ${crumbCo(st)}`, head: 'Share capital increased', what: `Increasing share capital to ${money(st.d.new_capital)}`, text: `CAC registered ${coName(st, facts(st))}’s new share capital of ${money(st.d.new_capital)}.` }),
});
registered[SC] = true;

// ======================= Change of registered address =======================
const CA = 'change-of-address';
const ALSO = [['firs', 'FIRS (tax office transfer)'], ['scuml', 'SCUML record'], ['bank', 'Your bank’s corporate account mandate']];
const newAddr = (st) => { const n = st.d.new || {}; return [n.street, n.area, n.state].filter(Boolean).join(', '); };
function caKeep(st) { const fm = $('[data-wform=name]'); if (!fm) return; const fd = new FormData(fm); st.d.new = { street: String(fd.get('street') || '').trim(), area: String(fd.get('area') || '').trim(), state: fd.get('state') || '', effective: fd.get('effective') || '' }; st.d.also = Object.fromEntries(ALSO.map(([k]) => [k, fd.get(`also_${k}`) === 'on'])); }
function caView(st) {
  const f = facts(st), n = st.d.new || {}, also = st.d.also || { firs: true, scuml: true, bank: true };
  return { html: `<div class="wz-head"><h1>Move your registered office</h1><p>Notify CAC within 14 days. We can update your records with FIRS and SCUML at the same time.</p></div>
  ${(C().D.businesses || []).length > 1 ? field('Company', companyField(st, f)) : ''}
  <div class="dk-card muted" style="gap:6px"><span style="font-size:14px;line-height:20px;color:var(--m)">Current address</span><span style="font-size:15px;line-height:22px">${f ? esc(f.address || 'Not on Encirco’s records, we’ll take it from your CAC file') : 'Loading…'}</span></div>
  <div class="dk-card"><b style="font-size:15px;line-height:22px;font-weight:500">New address</b>
    ${field('Street address', inp('street', n.street, 'required maxlength="160" autocomplete="address-line1" placeholder="e.g. 22 Aminu Kano Crescent"'))}
    <div class="dk-row2">${field('Area', inp('area', n.area, 'required maxlength="80" autocomplete="address-level3" placeholder="e.g. Wuse II"'))}${field('State', sel('state', n.state, STATES))}</div>
    ${field('Effective date', dateIn('effective', n.effective || today(), 'required'))}</div>
  <div class="dk-card" style="gap:10px"><b style="font-size:15px;line-height:22px;font-weight:500">Also update with</b>${ALSO.map(([k, t]) => `<label class="dk-check"><input type="checkbox" name="also_${k}"${also[k] ? ' checked' : ''}>${t}</label>`).join('')}<p class="dk-hint" style="margin:0">Encirco sends these once CAC confirms the new address.</p></div>
  <div class="wz-foot"><span class="sp"></span><span class="msg" data-wmsg role="alert"></span><button class="b b-dark" type="submit">Continue</button></div>` };
}
const caPeople = (st) => (facts(st)?.directors || []).map((x) => ({ name: x.name, role: x.role || 'Director' }));
function caResView(st) {
  const f = facts(st);
  const eff = dlong(st.d.new?.effective || today());
  return { html: `<div class="wz-head"><h1>Resolution</h1><p>The board approves the move. Encirco drafted the resolution and the CAC notice of change.</p></div>
  ${resolutionDoc(f, 'Resolution of the Board of Directors', [`Passed at a meeting of the Board held on ${dlong(today())}.`, `RESOLVED THAT the registered office of the company be changed${f?.address ? ` from ${f.address}` : ''} to ${newAddr(st)} with effect from ${eff}.`, 'RESOLVED FURTHER THAT any director or the secretary be authorised to file the notice of change with the Corporate Affairs Commission.'])}
  ${f ? signCard(st, caPeople(st)) : '<p class="ap-loading">Loading…</p>'}
  ${foot(st, 'Continue', { disabled: !f || !isSigned(st, caPeople(st)) })}` };
}
function caReview(st) {
  const f = facts(st), pr = fixedPrice(st, CA);
  return { html: `<div class="wz-head"><h1>Review and pay</h1><p>Encirco files the notice of change with CAC, then updates the records you picked.</p></div>
  ${rvCard('New address', stepHref(st, 'name'), [['Company', `${coName(st, f)}${f?.rc ? ` · ${rcTxt(f.rc)}` : ''}`], ['From', f?.address || '—'], ['To', newAddr(st)], ['Effective', dlong(st.d.new?.effective || today())]])}
  ${rvCard('Also update', stepHref(st, 'name'), [['After CAC confirms', ALSO.filter(([k]) => st.d.also?.[k]).map(([, t]) => t.split(' (')[0]).join(', ') || 'Nothing else']])}
  ${payCard(st, pr.total)}
  ${payFoot(st, 'resolution', pr.total, !f || !isSigned(st, caPeople(st)))}` };
}
registerFlow({
  slug: CA, name: 'Change of address', crumb: (st) => `Address · ${crumbCo(st)}`, suffix: '',
  steps: [['name', 'New address'], ['resolution', 'Resolution'], ['payment', 'Review & pay']],
  views: { name: caView, resolution: caResView, payment: caReview },
  collect: { resolution: (st) => (isSigned(st, caPeople(st)) ? true : msg('Sign the resolution to continue.')) },
  state(st, k) {
    st.bz = { keep: caKeep, people: caPeople };
    switch (k) {
      case 'name': return st.d.new?.street ? 'done' : '';
      case 'resolution': return facts(st) && isSigned(st, caPeople(st)) ? 'done' : '';
      case 'payment': return st.f.payment_status !== 'unpaid' ? 'done' : '';
      default: return '';
    }
  },
  async submit(st, fd, form) {
    if (st.step === 'name') {
      caKeep(st); st.d.biz = fd.get('biz') || st.d.biz || bizOf(st)?.id;
      if ((st.d.new.street || '').length < 4 || !st.d.new.area || !st.d.new.state) { msg('Enter the street, area and state.', form); return true; }
      await startDraft(st, form, `Address · ${crumbCo(st)}`, 'resolution'); return true;
    }
    if (st.step === 'payment') return payStep(st, fd, form, caPeople(st), 'Submitted. Encirco files the notice with CAC once payment clears.');
    return false;
  },
  sumBtn, after: (st) => doneOrTrack(st, { name: 'Change of address', crumb: `Address · ${crumbCo(st)}`, head: 'Registered address updated', what: `Moving ${coName(st, facts(st))} to ${newAddr(st)}`, text: `CAC recorded ${newAddr(st)} as the registered office.` }),
});
registered[CA] = true;

// ---------- Form events ----------
const slugIs = (...s) => s.includes(W.cur?.f?.filing_slug);
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-cd],[data-scx]');
  if (!b || !W.cur) return;
  const st = W.cur;
  if (b.dataset.scx === 'addp' && slugIs(SC)) { scKeep(st); const nm = ''; st.d.newpeople = [...(st.d.newpeople || []).filter(Boolean), nm]; return paint('allot'); }
  if (!slugIs(CD)) return;
  const a = b.dataset.cd;
  if (a === 'act') { cdKeep(st); const x = st.d.current.find((c) => c.name === b.dataset.k); if (x) x.action = b.dataset.v; if (st.f.id) saveDraft(st).catch(() => {}); return repaint(st); }
  if (a === 'addnew') { cdKeep(st); if (!st.d.appoint.some((x) => !apName(x))) st.d.appoint.push({ id: uid() }); try { await saveDraft(st); } catch {} return C().go(stepHref(st, 'new')); }
  if (a === 'addap') { cdKeep(st); st.d.appoint.push({ id: uid() }); return paint('new'); }
  if (a === 'delap') { cdKeep(st); st.d.appoint = st.d.appoint.filter((x) => x.id !== b.dataset.id); return paint('new'); }
});
document.addEventListener('input', (e) => {
  const t = e.target;
  if (!t.matches('[data-sc2]') || !slugIs(SC)) return;
  const fm = t.form, cur = num(fm.current_capital.value), nw = num(fm.new_capital.value);
  const bar = $('[data-scbar]'); if (bar) bar.innerHTML = scBar(cur, nw);
  const co = $('[data-scstamp]'); if (co) co.innerHTML = stampCo(nw - cur);
});

// ======================= AI paths (AI-A4…AI-A7) =======================
const { user, trace, say, card, when, stepIcon } = ai;
const approveCard = (st, pr, slug, signer) => card('Approve and pay', signer ? `Includes signing the resolution as ${esc(signer)}.` : 'Nothing is submitted until you approve.', `${pr.lines.map(([t, n]) => `<div class="dk-kv"><span>${esc(t)}</span><span>${typeof n === 'string' ? n : n === 0 ? 'Free' : money(n)}</span></div>`).join('')}<div class="dk-kv"><span>Pay from</span><span></span></div>${payMethods(st)}<div class="dk-div"></div><div class="dk-kv tot"><span>Total</span><span>${money(pr.total)}</span></div>`,
  `<span class="th-wa">${di('message', 14)}or reply YES here</span><span class="sp"></span><button class="b b-ghost b-sm" type="button" data-ai="later">Not now</button><button class="b b-blue b-sm" type="button" data-chai="approve">Approve & pay ${money(pr.total)}</button>`, 'pay');
const approvedCard = (st, pr) => card(`Approved by ${esc(firstName())}`, 'Nothing is submitted until you approve.', `<div class="dk-kv"><span>${st.f.payment_status === 'paid' ? 'Paid' : `Payment requested · ${esc(st.f.payment_method || '')}`}</span><span>${money(st.f.amount_ngn || pr.total)}</span></div>`, `<span class="sp"></span><button class="b b-soft b-sm" type="button" disabled>Approved ✓</button>`, 'pay');
function afterAi(st, out, doneSay, fileName) {
  const ff = st.f;
  for (const e of st.ev.filter((x) => !['payment'].includes(x.kind))) out.push(trace(e.kind === 'query' ? 'alert' : 'check', esc(e.title) + (e.detail ? ` · ${esc(e.detail)}` : '')));
  if (ff.status === 'query') { out.push(say(`CAC asked: “${esc(ff.query_text || 'for more information')}”.`)); out.push(card('Answer CAC', 'Encirco sends it back for you.', `<form id="ch-q" data-aiquery><div class="dk-in"><textarea name="answer" rows="3" maxlength="2000" required placeholder="Your answer"></textarea></div></form>`, `<span class="sp"></span><button class="b b-dark b-sm" type="submit" form="ch-q">Send</button>`, 'ai')); return; }
  if (ff.status !== 'approved') { out.push(trace('spin', ff.registry_ref ? 'CAC is updating the register…' : 'Encirco is filing with CAC…')); return; }
  out.push(say(doneSay, when(doneAt(st))));
  const docs = st.docs.filter((x) => x.folder === 'Certificates');
  out.push(docs.length ? docs.map((x) => ai.fileCard(x.name, 'Saved to Vault', x.path)).join('') : `<div class="th-file"><span class="dk-tile">${di('file', 18)}</span><span class="t"><b>${esc(fileName)}</b><small>Arriving in your Vault</small></span></div>`);
}
const resFile = (title_) => `<div class="th-file"><span class="dk-tile">${di('file', 18)}</span><span class="t"><b>${esc(title_)}</b><small>Drafted by Encirco · 1 page</small></span><button class="dk-icb" type="button" data-bz="print" aria-label="Print or save as PDF">${di('download', 18)}</button></div>`;
const panelFor = (st, plan, tab, docsText) => {
  const steps = `<ol class="th-steps">${plan.map(([t, , k]) => `<li class="${k || 'todo'}">${stepIcon(k)}<span>${esc(t)}</span></li>`).join('')}</ol>`;
  if (tab === 'docs') return `<h2>Documents</h2><div class="th-docs">${st.docs.map((x) => `<div>${di('file', 16)}<span>${esc(x.name)}</span><small class="g">In Vault</small></div>`).join('') || `<p class="th-mut">${docsText}</p>`}</div>`;
  if (tab === 'preview') return `<h2>Resolution</h2><div class="doc-card"><div class="pv" style="max-height:none">${$('.tm-doc')?.innerHTML || '<p>Drafted once the details are confirmed.</p>'}</div></div>`;
  if (st.f.status === 'approved') return `<h2>Filed</h2><p class="th-mut">CAC updated · ${short(doneAt(st))}</p>${steps}`;
  return `<h2>Steps</h2>${steps}`;
};

// AI-A4/A5 · change directors
ai.PLANS[CD] = (st) => {
  st.bz = { keep: cdKeep, people: cdPeople };
  const ok = st.d.ai_cd_ok, signed = ok && isSigned(st, cdPeople(st)), ff = st.f;
  return [['Draft board resolution', 'Draft board resolution', ok ? 'done' : 'warn'], ['Collect signatures', 'Collect signatures', !ok ? '' : signed ? 'done' : 'warn'], [`Approve and pay ${money(fixedPrice(st, CD).total)}`, 'Approve and pay', ff.status !== 'draft' ? 'done' : signed ? 'warn' : ''], ['File with CAC', 'File with CAC', ff.status === 'approved' ? 'done' : ff.status === 'query' ? 'warn' : ff.status !== 'draft' ? 'now' : '']];
};
ai.FEEDS[CD] = (st) => {
  const f = cdInit(st), d = st.d, ff = st.f;
  const out = [user(d.prompt || `Change directors at ${coName(st, f)}.`)];
  if (!f) { out.push(trace('spin', 'Reading your company record…')); return out.join(''); }
  if (!d.ai_cd_ok) {
    if (!d.parsed) { aiParseDirectors(st); }
    const ap = d.appoint[0] || {};
    out.push(say(`CAC must hear about a change of directors within 14 days. Check what’s changing${ap.first ? `, I need ${esc(ap.first)}’s details for the CAC form` : ''}:`));
    out.push(card('Confirm the change', esc(coName(st, f)), `<form class="th-form" id="cd-ai" data-chai="cd" novalidate>${d.current.map((x) => `<div class="th-person">${avatar(x.name)}<span class="t"><b>${esc(x.name)}</b><small>${esc(sinceTxt(x))}</small></span>${seg(x.name, x.action, 'Keep', 'Remove')}</div>`).join('')}
      <div class="dk-row2"><label class="dk-field"><span class="lb">New director, first name</span><div class="dk-in"><input name="first" value="${esc(ap.first || '')}" maxlength="60"></div></label><label class="dk-field"><span class="lb">Surname</span><div class="dk-in"><input name="last" value="${esc(ap.last || '')}" maxlength="60"></div></label></div>
      <div class="dk-row2"><label class="dk-field"><span class="lb">Their NIN</span><div class="dk-in mono"><input name="nin" value="${esc(ap.nin || '')}" inputmode="numeric" maxlength="11" placeholder="11 digits"></div></label><label class="dk-field"><span class="lb">Effective date</span>${dateIn('effective', d.effective, 'required')}</label></div></form>`,
      `<a class="b b-ghost b-sm" href="${C().BASE}f/${ff.id}/new/" data-link>Full details in the form</a><span class="sp"></span><button class="b b-dark b-sm" type="submit" form="cd-ai">Draft resolution</button>`, 'ai'));
    return out.join('');
  }
  out.push(trace('check', 'Drafted board resolution and CAC forms'));
  out.push(`<div hidden>${resolutionDoc(f, 'Resolution of the Board of Directors', cdResParas(st, f))}</div>`);
  out.push(resFile('Board resolution, change of directors.pdf'));
  const people = cdPeople(st), signed = isSigned(st, people);
  if (ff.status === 'draft' && !signed) {
    out.push(say(`Done. File by ${short(plus(d.effective, 14))} to stay within CAC’s 14 days. Sign the resolution here; anyone else can sign a printed copy that you upload.`));
    out.push(signCard(st, people));
    return out.join('');
  }
  if (ff.status === 'draft') { out.push(trace('check', 'Resolution signed')); out.push(approveCard(st, fixedPrice(st, CD))); return out.join(''); }
  out.push(approvedCard(st, fixedPrice(st, CD)));
  afterAi(st, out, `${[d.appoint.map(apName).join(' and ') && `${d.appoint.map(apName).join(' and ')} ${d.appoint.length > 1 ? 'are' : 'is'} now a director`, removed(st).length && `${removed(st).map((x) => x.name).join(' and ')} ${removed(st).length > 1 ? 'have' : 'has'} been removed`].filter(Boolean).join(' and ')}. If you’re registered for SCUML or have a bank mandate, ask me to update those next.`, 'CAC status report (updated).pdf');
  return out.join('');
};
ai.PANELS[CD] = (st, plan, tab) => panelFor(st, plan, tab, 'The signed resolution and CAC status report appear here.');
function aiParseDirectors(st) {
  const d = st.d, q = d.prompt || '';
  d.parsed = true;
  for (const x of d.current || []) { const fn = x.name.split(' ')[0]; if (new RegExp(`\\b${fn}\\b[^.]*\\b(stepping down|steps down|resign|resigning|leaving|is leaving|remove|removed|out)\\b`, 'i').test(q) || new RegExp(`\\b(remove|replace)\\s+${fn}\\b`, 'i').test(q)) x.action = 'remove'; }
  const m = q.match(/(?:[Mm]ake|[Aa]ppoint|[Aa]dd|[Bb]ring in)\s+([A-Z][\w'-]+)\s+([A-Z][\w'-]+)/);
  if (m && !d.appoint.length) d.appoint.push({ id: uid(), first: m[1], last: m[2] });
  const dt = q.match(/\b(?:from|on|effective)\s+(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]{3,9})/);
  if (dt) { const t = new Date(`${dt[1]} ${dt[2]} ${new Date().getFullYear()}`); if (!isNaN(t)) d.effective = new Date(t.getTime() - t.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); }
}

// AI-A6 · share capital
ai.PLANS[SC] = (st) => {
  st.bz = { keep: scKeep, people: scPeople };
  const ok = st.d.ai_sc_ok, ff = st.f;
  return [['Work out new shares', 'Work out new shares', ok ? 'done' : 'warn'], ['Draft resolution and return of allotment', 'Draft resolution', ok ? 'done' : ''], [`Approve and pay ${money(scPrice(st).total)}`, 'Approve and pay', ff.status !== 'draft' ? 'done' : ok ? 'warn' : ''], ['Stamp duty with FIRS', 'Stamp duty with FIRS', ff.status === 'approved' || ff.registry_ref ? 'done' : ff.status !== 'draft' ? 'now' : ''], ['File with CAC', 'File with CAC', ff.status === 'approved' ? 'done' : ff.status === 'query' ? 'warn' : ff.registry_ref ? 'now' : '']];
};
ai.FEEDS[SC] = (st) => {
  const f = scInit(st), d = st.d, ff = st.f;
  const out = [user(d.prompt || 'Increase our share capital.')];
  if (!f) { out.push(trace('spin', 'Reading your MEMART…')); return out.join(''); }
  out.push(trace('check', `Read company record · current capital ${money(d.current_capital)}`));
  if (!d.parsed) aiParseShares(st);
  const { rows } = capTable(st), pr = scPrice(st);
  const inv = (d.newpeople || [])[0];
  if (ff.status === 'draft' && !d.ai_sc_ok) {
    out.push(say(inv && inc(st) ? `To give ${esc(inv)} ${d.target_pct}% without anyone selling, I’ll increase share capital to ${money(d.new_capital)} and allot ${fmt(num(d.allot[inv]))} new shares. Existing shareholders keep their shares; their percentages go down.` : `How much do you want to raise the share capital to, and who gets the new shares? Set it out in the form and I’ll draft the resolution.`));
    if (inv && inc(st)) out.push(card('Cap table after', 'Ordinary resolution + return of allotment, both drafted.', `<div class="dk-kv" style="color:var(--m)"><span>Shareholder</span><span>Before → After</span></div>${rows.map((r) => `<div class="dk-kv"><span>${esc(r.name)}</span><span>${r.before ? `${r.pb}%` : '—'} → ${r.pb ? `${r.pa}%` : `+${r.pa}%`}</span></div>`).join('')}<div class="dk-div"></div>${pr.lines.map(([t, n]) => `<div class="dk-kv"><span>${esc(t)}</span><span>${typeof n === 'string' ? n : money(n)}</span></div>`).join('')}<div class="dk-kv tot"><span>Total</span><span>${money(pr.total)}</span></div>`,
      `<a class="b b-ghost b-sm" href="${C().BASE}f/${ff.id}/" data-link>Change %</a><span class="sp"></span><button class="b b-dark b-sm" type="button" data-chai="scok">Looks right</button>`, 'ai'));
    else out.push(card('Set up the increase', '', '', `<span class="sp"></span><a class="b b-dark b-sm" href="${C().BASE}f/${ff.id}/" data-link>Open the form</a>`, 'ai'));
    return out.join('');
  }
  out.push(`<div hidden>${resolutionDoc(f, 'Ordinary Resolution of the Members', scResParas(st))}</div>`);
  out.push(resFile('Ordinary resolution, increase of share capital.pdf'));
  if (ff.status === 'draft') { out.push(approveCard(st, pr, SC, me(scPeople(st))?.name)); return out.join(''); }
  out.push(approvedCard(st, pr));
  afterAi(st, out, `CAC registered the new share capital of ${money(d.new_capital)}${inv ? ` and ${esc(inv)}’s ${fmt(num(d.allot[inv]))} shares` : ''}. The updated status report is in your Vault once it arrives.`, 'CAC status report (updated).pdf');
  return out.join('');
};
ai.PANELS[SC] = (st, plan, tab) => panelFor(st, plan, tab, 'The resolution, return of allotment and stamp duty receipt appear here.');
function aiParseShares(st) {
  const d = st.d, q = d.prompt || '';
  d.parsed = true;
  const m = q.match(/([A-Z][\w'-]+(?:\s+[A-Z][\w'-]+)+)[^%]*?(\d{1,2}(?:\.\d+)?)\s*%/);
  if (!m) return;
  const p = Number(m[2]) / 100, name = m[1].trim();
  const tb = (d.before || []).reduce((s, x) => s + x.shares, 0) || num(d.current_capital);
  const add = Math.round((tb * p) / (1 - p));
  d.nominal = d.nominal || 1;
  d.new_capital = num(d.current_capital) + add * d.nominal;
  d.newpeople = [name]; d.allot = { [name]: add }; d.target_pct = m[2];
}

// AI-A7 · change of address
ai.PLANS[CA] = (st) => {
  st.bz = { keep: caKeep, people: caPeople };
  const ok = st.d.ai_ca_ok, ff = st.f;
  return [['Draft notice of change (CAC 7)', 'Draft notice of change', ok ? 'done' : 'warn'], [`Approve and pay ${money(fixedPrice(st, CA).total)}`, 'Approve and pay', ff.status !== 'draft' ? 'done' : ok ? 'warn' : ''], ['File with CAC', 'File with CAC', ff.status === 'approved' ? 'done' : ff.status === 'query' ? 'warn' : ff.status !== 'draft' ? 'now' : ''], ['Update everywhere else', 'Update everywhere else', ff.status === 'approved' ? 'now' : '']];
};
ai.FEEDS[CA] = (st) => {
  const f = facts(st), d = st.d, ff = st.f;
  const out = [user(d.prompt || 'Change our registered address.')];
  if (!f) { out.push(trace('spin', 'Reading your company record…')); return out.join(''); }
  if (!d.parsed) { d.parsed = true; const m = (d.prompt || '').match(/\b(?:to|at)\s+(\d[^.]*?)(?:\.|$)/i); if (m && !d.new?.street) { const parts = m[1].split(',').map((s) => s.trim()).filter(Boolean); const st_ = STATES.find((s) => parts.some((p) => p.toLowerCase().includes(s.toLowerCase().split(' ')[0]))) || (/lekki|ikoyi|ikeja|yaba|lagos|victoria island/i.test(m[1]) ? 'Lagos' : ''); d.new = { street: parts[0] || '', area: parts[1] || '', state: st_, effective: today() }; } }
  const n = d.new || {};
  if (ff.status === 'draft' && !d.ai_ca_ok) {
    out.push(say('CAC must be told within 14 days of a move. Your address is also on other records, tick the ones you want Encirco to update once CAC confirms.'));
    const recs = [['firs', 'FIRS · TIN record'], ['scuml', 'SCUML record'], ['bank', 'Bank mandate']];
    const also = d.also || { firs: true, scuml: true, bank: true };
    out.push(card('Everywhere your address appears', `Moving from ${esc(f.address || 'your current address')}`, `<form class="th-form" id="ca-ai" data-chai="ca" novalidate><label class="dk-field"><span class="lb">Street address</span><div class="dk-in"><input name="street" value="${esc(n.street || '')}" required maxlength="160"></div></label><div class="dk-row2"><label class="dk-field"><span class="lb">Area</span><div class="dk-in"><input name="area" value="${esc(n.area || '')}" required maxlength="80"></div></label><label class="dk-field"><span class="lb">State</span>${sel('state', n.state, STATES)}</label></div><input type="hidden" name="effective" value="${esc(n.effective || today())}">
      <div class="th-steps"><div class="dk-check" style="padding:4px 0">${di('clock', 16)}CAC register<small style="margin-left:auto;color:var(--m)">Filing</small></div>${recs.map(([k, t]) => `<label class="dk-check" style="padding:4px 0"><input type="checkbox" name="also_${k}"${also[k] ? ' checked' : ''}>${t}<small style="margin-left:auto;color:var(--m)">After CAC</small></label>`).join('')}</div></form>`,
      `<a class="b b-ghost b-sm" href="${C().BASE}f/${ff.id}/" data-link>Edit in the form</a><span class="sp"></span><button class="b b-dark b-sm" type="submit" form="ca-ai">Update all after CAC</button>`, 'ai'));
    return out.join('');
  }
  out.push(trace('check', `Drafted notice of change · ${esc(newAddr(st))}`));
  out.push(`<div hidden>${resolutionDoc(f, 'Resolution of the Board of Directors', [`RESOLVED THAT the registered office of the company be changed to ${newAddr(st)}.`])}</div>`);
  if (ff.status === 'draft') { out.push(approveCard(st, fixedPrice(st, CA), CA, me(caPeople(st))?.name)); return out.join(''); }
  out.push(approvedCard(st, fixedPrice(st, CA)));
  afterAi(st, out, `CAC recorded ${esc(newAddr(st))} as your registered office. Encirco is now updating ${ALSO.filter(([k]) => d.also?.[k]).map(([, t]) => t.split(' (')[0]).join(', ') || 'nothing else'}.`, 'CAC notice of change.pdf');
  return out.join('');
};
ai.PANELS[CA] = (st, plan, tab) => panelFor(st, plan, tab, 'The notice of change and CAC acknowledgement appear here.');

// AI events
document.addEventListener('submit', async (e) => {
  const fm = e.target;
  if (!onT() || !fm.matches('[data-chai]') || !W.cur) return;
  e.preventDefault();
  const st = W.cur, fd = new FormData(fm), a = fm.dataset.chai;
  if (a === 'cd') {
    const first = String(fd.get('first') || '').trim(), last = String(fd.get('last') || '').trim(), nin = String(fd.get('nin') || '').trim();
    st.d.effective = fd.get('effective') || st.d.effective;
    if (first || last) { if (!first || !last) return C().toast('Enter the new director’s first name and surname.'); if (nin && !/^\d{11}$/.test(nin)) return C().toast('NIN has 11 digits.'); const ap = st.d.appoint[0] || { id: uid() }; Object.assign(ap, { first, last, nin }); st.d.appoint = [ap, ...st.d.appoint.slice(1)]; } else st.d.appoint = st.d.appoint.filter(apName);
    if (!removed(st).length && !st.d.appoint.length) return C().toast('Remove a director or name a new one.');
    st.d.ai_cd_ok = true;
  }
  if (a === 'ca') {
    st.d.new = { street: String(fd.get('street') || '').trim(), area: String(fd.get('area') || '').trim(), state: fd.get('state') || '', effective: fd.get('effective') || today() };
    if (st.d.new.street.length < 4 || !st.d.new.area || !st.d.new.state) return C().toast('Enter the street, area and state.');
    st.d.also = Object.fromEntries(ALSO.map(([k]) => [k, fd.get(`also_${k}`) === 'on'])); st.d.ai_ca_ok = true;
  }
  try { await saveDraft(st); } catch (err) { return C().toast(friendly(err)); }
  ai.paint();
});
document.addEventListener('click', async (e) => {
  const b = e.target.closest('button[data-chai]');
  if (!b || !onT() || !W.cur) return;
  const st = W.cur, a = b.dataset.chai;
  if (a === 'scok') { st.d.ai_sc_ok = true; st.d.after = capTable(st).rows.filter((r) => r.after > 0).map((r) => ({ name: r.name, shares: r.after })); try { await saveDraft(st); } catch (err) { return C().toast(friendly(err)); } return ai.paint(); }
  if (a === 'approve') {
    b.disabled = true;
    const people = st.f.filing_slug === SC ? scPeople(st) : st.f.filing_slug === CA ? caPeople(st) : null;
    if (people) { const m = me(people); if (m && !(st.d.sign || {})[m.name]) st.d.sign = { ...(st.d.sign || {}), [m.name]: { name: m.name, at: new Date().toISOString(), via: 'ai-approval' } }; }
    try { await submitAndPay(st, $('.th-feed [name=pay]:checked')?.value || 'transfer'); ai.paint(); ai.poll(W.cur); C().toast('Approved. Encirco files with CAC once payment clears.'); }
    catch (err) { b.disabled = false; C().toast(friendly(err)); }
  }
});
window.addEventListener('submit', (e) => {
  const f = e.target;
  if (!f.matches?.('[data-compose]')) return;
  if (wantsAnswer(f)) return;
  const q = (f.elements.q?.value || '').replace(/\s+/g, ' ').trim();
  const D = C().D, co = shortCo(D.biz?.name || D.profile.workspace_name || 'your company').replace(/ Ltd$/, '');
  let slug = null, ttl = '';
  if (/\bdirectors?\b/i.test(q) && /(step(ping)?s? down|resign|leav|remove|replace|appoint|make .+ (a )?director|add .+ director|new director|change (of )?directors?)/i.test(q)) { slug = CD; ttl = `Change directors at ${co}`; }
  else if (/share capital|allot|issue (new )?shares|investor/i.test(q) && /(%|share|capital|investor)/i.test(q)) { slug = SC; const m = q.match(/([A-Z][\w'-]+(?:\s+[A-Z][\w'-]+)+)\s+(?:as|for)/); ttl = m ? `Bring in ${m[1].split(' ')[0]} as an investor` : `Increase share capital at ${co}`; }
  else if (/(registered (office|address)|change (of |our )?address|we('ve| have)? moved|moving (to|office)|relocat|new office address)/i.test(q)) { slug = CA; const m = q.match(/\b(?:to|at)\s+\d[^,.]*,\s*([^,.]+)/i); ttl = m ? `Move ${co} to ${m[1].replace(/ Phase.*/i, '')}` : `Change ${co}’s registered address`; }
  if (!slug) return;
  e.preventDefault(); e.stopImmediatePropagation();
  const btn = f.querySelector('button[type=submit]'); if (btn) btn.disabled = true;
  startTask(slug, { prompt: q, biz: D.biz?.id || null }, ttl, btn);
}, true);
