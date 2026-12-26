import { viewDoc } from './v1-vault.js';
// V1 · 03 Registrations (Figma 412:269): list, empty state, new registration in six steps
// (type, name, business details, directors and shareholders, IDs and signatures, review and pay),
// submitted, record page (overview, documents, payments, activity), CAC query, reply, registered.
// Filings are real rows in enc_filings; payment, name check and submission use the existing RPCs.
// Nothing here claims a check or a payment that did not happen.

import { personPanel, bindPanel, readPanel, checkPeople, roleLine, stateTag, isDir, isSh, pctOf, sharesTotal, queryCards, bindQueryCards } from './v1-people.js';
let C;
const REG = ['company', 'business-name'];
const OTHER_REG = ['annual-returns', 'change-of-directors', 'change-of-address', 'share-capital'];
const isReg = (f) => REG.includes(f.filing_slug) || OTHER_REG.includes(f.filing_slug);

// After submitting: straight to Paystack if there is something to pay; back to the submitted page either way.
export async function payNow(B, id) {
  const f = C.D.filings.find((x) => x.id === id);
  if (f && f.payment_status === 'awaiting' && Number(f.amount_ngn) > 0) {
    try { if (await C.pay(id, location.origin + `${B}${id}/submitted/`) === 'redirect') return; } catch (e) { C.toast(e.message); }
  }
  C.nav(`${B}${id}/submitted/`);
}

export function install(ctx) {
  C = ctx;
  document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches?.('[data-dccode]')) { e.preventDefault(); e.target.closest('[data-dcbox]')?.querySelector('[data-dcapply]')?.click(); } });
  document.addEventListener('click', async (e) => {
    const ap = e.target.closest('[data-dcapply],[data-dcremove]'); if (!ap) return;
    e.preventDefault();
    const id = ap.dataset.dcapply || ap.dataset.dcremove, f = C.D.filings.find((x) => x.id === id); if (!f) return;
    const box = ap.closest('[data-dcbox]'), code = ap.dataset.dcapply ? (box?.querySelector('[data-dccode]')?.value || '').trim() : '';
    if (ap.dataset.dcapply && !code) { box.querySelector('[data-dcerr]').textContent = 'Enter a code.'; return; }
    ap.disabled = true;
    const { data, error } = await C.sb.rpc('enc_apply_discount', { p_filing: id, p_code: code || null });
    ap.disabled = false;
    if (error) { if (box) box.querySelector('[data-dcerr]').textContent = C.friendly(error); else C.toast(C.friendly(error)); return; }
    f.data = { ...(f.data || {}) }; if (data) f.data.discount = data; else delete f.data.discount;
    C.toast(data ? `Code ${data.code} applied.` : 'Code removed.'); C.render();
  });
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-deldraft]'); if (!b) return; e.preventDefault(); e.stopPropagation(); askDelete(b); }, true);
  C.ROUTES.registrations = registrations;
}

// ---------- shared kit pieces ----------
export const esc = (s) => C.esc(s);
const ic = (n, s = 18, c = '') => C.ic(n, s, c);
const N = (n) => C.naira(n || 0);
const dm = (iso, t = false) => { if (!iso) return ''; const d = new Date(iso); return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) + (t ? `, ${d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}` : ''); };
const dmy = (iso) => (iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '');
export const field = (label, name, v = '', { type = 'text', ph = '', attrs = '', hint = '', pre = '' } = {}) => `<label class="k-field"><span>${label}</span><span class="k-box">${pre ? `<span class="pre">${pre}</span>` : ''}<input name="${name}" type="${type}" value="${esc(v)}" placeholder="${esc(ph)}" ${attrs}></span>${hint ? `<small class="k-hint">${hint}</small>` : ''}</label>`;
export const area = (label, name, v = '', max = 500, ph = '', attrs = '') => `<label class="k-ta"><span class="k-label">${label}</span><textarea name="${name}" maxlength="${max}" placeholder="${esc(ph)}" ${attrs} data-count>${esc(v)}</textarea><span class="cnt" data-cnt>${String(v || '').length} / ${max}</span></label>`;
export const select = (label, name, opts, v) => `<label class="k-field"><span>${label}</span><span class="k-box"><select name="${name}">${opts.map((o) => { const [k, t] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(k)}"${k === v ? ' selected' : ''}>${esc(t)}</option>`; }).join('')}</select>${ic('Chevron down', 16)}</span></label>`;
export const note = (icon, t, cls = '') => `<p class="nt1 ${cls}">${ic(icon, 16)}<span>${t}</span></p>`;
export const steps = (title, list, cur, done, hrefOf) => `<nav class="stp" aria-label="${esc(title)} steps"><p>${esc(title)}</p>${list.map(([k, t], i) => { const st = k === cur ? 'cur' : done(k, i) ? 'done' : ''; const icon = st === 'cur' ? 'Radio button' : st === 'done' ? 'Check circle solid' : 'Circle'; return hrefOf && st !== 'cur' && (st === 'done' || i < list.findIndex((x) => x[0] === cur)) ? `<a class="${st}" href="${hrefOf(k)}" data-link>${ic(icon, 18)}${t}</a>` : `<span class="${st}"${st === 'cur' ? ' aria-current="step"' : ''}>${ic(icon, 18)}${t}</span>`; }).join('')}</nav>` + (() => { const ci = Math.max(0, list.findIndex((x) => x[0] === cur)); return `<div class="stp-m" aria-hidden="true"><div class="bars">${list.map((x, i) => `<i class="${i < ci ? 'done' : i === ci ? 'cur' : ''}"></i>`).join('')}</div><small>Step ${ci + 1} of ${list.length} · ${esc(list[ci]?.[1] || '')}</small></div>`; })();
// Plan discount, the same as enc_request_payment: Growth 10%, Scale 20% off the full all-in price.
export function withPlan(p, slug) {
  if (!p || !p.total_ngn || slug === 'business-email' || slug === 'bank-account' || p.discount_ngn) return p;
  const pl = C.plan(), r = { growth: 0.1, firms: 0.2, enterprise: 0.2 }[pl.slug] || 0;
  if (!r) return p;
  const off = Math.round(p.total_ngn * r);
  return { ...p, list_ngn: p.total_ngn, discount_ngn: off, discount_label: `${pl.name} discount, ${r * 100}%`, total_ngn: p.total_ngn - off };
}
// One all-in price: customers never see the government fee split out.
export const summary = (p, extra = '') => (p ? `<div class="os1"><b>Order summary</b><div class="r"><span>Price, all in</span><span style="color:var(--text-primary)">${Number(p.list_ngn ?? p.total_ngn) ? N(p.list_ngn ?? p.total_ngn) : 'Free'}</span></div>${p.discount_ngn ? `<div class="r"><span>${esc(p.discount_label)}</span><span style="color:var(--text-success)">−${N((p.list_ngn ?? p.total_ngn) - p.total_ngn)}</span></div>` : ''}${extra}<hr><div class="r t"><span>Total</span><b>${N(p.total_ngn)}</b></div><small class="os1-n">Includes VAT and any government fees.</small></div>` : '');
export const hand = () => `<a class="nh1" href="${C.BASE}support/" data-queen=""><img class="av1 s36 ph" src="/assets/img/queen.png" alt="" width="36" height="36"><span class="c"><b>Need a hand?</b><small>${esc(C.agentLine())}</small></span>${ic('Chat', 18)}</a>`;
export const actions = ({ back, draft = true, next = 'Continue', extra = '' } = {}) => `<div class="acts1">${back ? `<a class="k-btn secondary md bk" href="${back}" data-link>${ic('Arrow left', 16)}Back</a>` : ''}<span class="sp"></span>${extra}${draft ? '<button class="k-btn ghost md" type="button" data-draft>Save draft</button>' : ''}<button class="k-btn brand md" type="submit">${next}</button></div><p class="k-err" role="alert" data-err></p>`;
const docRow = (title, sub, ok, act = '') => `<div class="dr1"><span class="ic">${ic('File text', 18)}</span><span class="c"><b>${esc(title)}</b><small>${esc(sub)}</small></span>${ok ? ic('Check circle', 18, 'ok') : act}</div>`;
const dt = (k, v) => `<div class="dt1"><span>${esc(k)}</span><span>${v}</span></div>`;

// Counter for textareas, inside the current view
export function bindCommon(root) {
  // Required fields get a red asterisk; text fields that can be left blank say "Optional".
  let any = false;
  root.querySelectorAll('.k-field, .k-ta').forEach((lab) => {
    const ctl = lab.querySelector('input, textarea, select'), cap = lab.querySelector(':scope > span:first-child, :scope > .k-label');
    if (!ctl || !cap || cap.querySelector('.req, .opt') || ['radio', 'checkbox', 'hidden', 'file'].includes(ctl.type)) return;
    if (ctl.required) { cap.insertAdjacentHTML('beforeend', '<span class="req" aria-hidden="true">*</span>'); any = true; }
    else if (ctl.tagName !== 'SELECT' && !/^(optional|.*\(optional\))$/i.test(cap.textContent.trim()) && !/optional/i.test(cap.textContent)) cap.insertAdjacentHTML('beforeend', '<span class="opt">Optional</span>');
  });
  if (any && !root.querySelector('.req-key')) { const h = root.querySelector('h1'); if (h) h.insertAdjacentHTML('afterend', '<p class="req-key"><span class="req" aria-hidden="true">*</span> Required</p>'); }
  root.querySelectorAll('[data-count]').forEach((t) => t.addEventListener('input', () => { const c = t.parentElement.querySelector('[data-cnt]'); if (c) c.textContent = `${t.value.length} / ${t.maxLength}`; }));
}

// ---------- filings data ----------
const price = (slug) => withPlan(C.D.prices[slug] || null, slug);
// Share capital: ₦1,000,000 is included; each extra ₦1M (or part of one) adds ₦20,000 (same as enc_share_capital_extra).
export const scExtra = (sc) => 20000 * Math.max(0, Math.ceil((Number(sc) || 1000000) / 1000000) - 1);
const SC_OPTS = [100000, 500000, 1000000, 2000000, 3000000, 4000000, 5000000, 10000000, 20000000, 50000000];
const withSC = (p, sc) => { const x = scExtra(sc); return p && x ? { ...p, total_ngn: p.total_ngn + x, list_ngn: (p.list_ngn ?? p.total_ngn) + x } : p; };
// The team sometimes types the number with its prefix ("BN 5643225"); show the prefix once.
const bare = (n) => String(n || '').replace(/^\s*(RC|BN)[\s.:-]*/i, '');
const bizOf = (f) => C.D.biz.find((b) => b.id === f.business_id) || null;
async function saveFiling(f, patch = {}) {
  const row = { data: f.data, title: f.title, step: f.step, business_id: f.business_id, ...patch, updated_at: new Date().toISOString() };
  const { data, error } = await C.sb.from('enc_filings').update(row).eq('id', f.id).select('*').single();
  if (error) throw error;
  Object.assign(f, data);
  const i = C.D.filings.findIndex((x) => x.id === f.id); if (i >= 0) C.D.filings[i] = f; else C.D.filings.unshift(f);
  return f;
}
async function createFiling(slug, data, title, forCustomer = false) {
  const b = forCustomer ? null : C.curBiz();
  const { data: f, error } = await C.sb.from('enc_filings').insert({ owner_id: C.D.user.id, business_id: b?.id || null, filing_slug: slug, status: 'draft', payment_status: 'unpaid', title, step: 'name', data }).select('*').single();
  if (error) throw error;
  C.D.filings.unshift(f);
  return f;
}
async function loadExtra(f) {
  const [ev, docs, msgs, nc, fq] = await Promise.all([
    C.sb.from('enc_filing_events').select('*').eq('filing_id', f.id).order('created_at', { ascending: false }),
    C.sb.from('enc_documents').select('id, name, path, size_bytes, mime, kind, person, verified, created_at').eq('filing_id', f.id).order('created_at'),
    C.sb.from('enc_messages').select('*').eq('filing_id', f.id).order('created_at'),
    C.sb.from('enc_name_checks').select('*').eq('filing_id', f.id).order('created_at', { ascending: false }).limit(1),
    C.sb.from('enc_filing_queries').select('id, label, message, need, field, section, person_id, status, created_at').eq('filing_id', f.id).eq('status', 'open').order('created_at'),
  ]);
  return { events: ev.data || [], docs: docs.data || [], msgs: msgs.data || [], nc: nc.data?.[0] || null, fq: fq.data || [] };
}
const shortName = (d) => (d.names?.[0] || '').trim();
// CAC needs every limited company name to end in "Limited" (or "Ltd").
const NG_STATES = ['Abia', 'Abuja (FCT)', 'Adamawa', 'Akwa Ibom', 'Anambra', 'Bauchi', 'Bayelsa', 'Benue', 'Borno', 'Cross River', 'Delta', 'Ebonyi', 'Edo', 'Ekiti', 'Enugu', 'Gombe', 'Imo', 'Jigawa', 'Kaduna', 'Kano', 'Katsina', 'Kebbi', 'Kogi', 'Kwara', 'Lagos', 'Nasarawa', 'Niger', 'Ogun', 'Ondo', 'Osun', 'Oyo', 'Plateau', 'Rivers', 'Sokoto', 'Taraba', 'Yobe', 'Zamfara'];
// Match what someone typed to a state: "lagos", "FCT", "Abuja", "Akwa-Ibom" all work.
const toState = (v) => { const k = String(v || '').toLowerCase().replace(/state|[^a-z]/g, ''); if (!k) return ''; if (['fct', 'abuja', 'abujafct', 'fctabuja'].includes(k)) return 'Abuja (FCT)'; return NG_STATES.find((s) => s.toLowerCase().replace(/[^a-z]/g, '') === k) || ''; };
// Someone has to witness the directors' signatures. Encirco provides one by default, or they name their own.
// Company secretary is optional. One of the directors, or someone else with their contact details.
const secOf = (s) => (s && typeof s === 'object' ? s : null);
const secBlock = (s0, ds) => { const s = secOf(s0) || {}; const on = Boolean(secOf(s0)); const dirs = ds.filter((p) => /director/i.test(p.role || '')); return `<fieldset class="wt1"><legend>Company secretary <span class="opt">Optional</span></legend><p class="wt1-s">You don’t need one for a small private company, but you can add one.</p>
  <label class="ck1"><input type="checkbox" name="sec_on"${on ? ' checked' : ''}><span>Add a company secretary</span></label>
  <div class="wt1-f" data-sec${on ? '' : ' hidden'}>
    <label class="k-field"><span>Who is it?</span><span class="k-box"><select name="sec_kind">${dirs.map((p) => `<option value="dir:${esc(p.id)}"${s.kind === 'director' && s.person_id === p.id ? ' selected' : ''}>${esc(pname(p))} (director)</option>`).join('')}<option value="other"${s.kind === 'other' || !dirs.length ? ' selected' : ''}>Someone else</option></select>${ic('Chevron down', 16)}</span></label>
    <div class="wt1-f" data-secother${s.kind === 'other' || !dirs.length ? '' : ' hidden'}>
      ${field('Full name', 's_name', s.name || '', { attrs: 'required maxlength="120"' })}
      <div class="ob1-row">${field('Phone', 's_phone', s.phone || '', { type: 'tel', attrs: 'required maxlength="20"' })}${field('Email', 's_email', s.email || '', { type: 'email', attrs: 'maxlength="120"' })}</div>
      ${field('Address', 's_address', s.address || '', { attrs: 'required maxlength="200"' })}
    </div>
  </div></fieldset>`; };
const witnessBlock = (w = {}) => { const own = w.by === 'own'; return `<fieldset class="wt1"><legend>Witness</legend><p class="wt1-s">Someone has to witness everyone’s signatures. They can’t be a director or shareholder.</p>
  <label class="k-ocard wt1-o"><input type="radio" name="witness" value="encirco"${own ? '' : ' checked'}><span class="vf1" aria-hidden="true"><svg width="22" height="22" viewBox="0 0 24 24"><path fill="#0061fe" d="M12 1.5l2.6 1.9 3.2-.1 1 3.1 2.6 1.9-1 3.1 1 3.1-2.6 1.9-1 3.1-3.2-.1L12 22.5l-2.6-1.9-3.2.1-1-3.1-2.6-1.9 1-3.1-1-3.1 2.6-1.9 1-3.1 3.2.1z"/><path d="M8 12.3l2.6 2.6L16.2 9.3" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></span><span class="t"><b>Encirco witness <span class="vf1-t">Verified</span></b><small>An Encirco agent witnesses the signatures for you. Included in the price.</small></span></label>
  <label class="k-ocard wt1-o"><input type="radio" name="witness" value="own"${own ? ' checked' : ''}>${ic('User plus', 22)}<span class="t"><b>I’ll provide my own witness</b><small>A friend, colleague or lawyer who isn’t on the company</small></span></label>
  <div class="wt1-f" data-wown${own ? '' : ' hidden'}>
    ${field('Witness full name', 'w_name', w.name || '', { attrs: 'required maxlength="120"' })}
    <div class="ob1-row">${field('Phone', 'w_phone', w.phone || '', { type: 'tel', attrs: 'required maxlength="20"' })}${field('Email', 'w_email', w.email || '', { type: 'email', attrs: 'maxlength="120"' })}</div>
    ${field('Home address', 'w_address', w.address || '', { attrs: 'required maxlength="200"' })}
    ${field('Occupation', 'w_occ', w.occupation || '', { attrs: 'required maxlength="60"' })}
  </div></fieldset>`; };
// Share capital in words, as CAC forms write it: 1000000 -> "One million naira".
const ONES = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const w999 = (n) => { const h = Math.floor(n / 100), r = n % 100; const t = r < 20 ? ONES[r] : TENS[Math.floor(r / 10)] + (r % 10 ? '-' + ONES[r % 10] : ''); return [h ? ONES[h] + ' hundred' : '', t].filter(Boolean).join(h && t ? ' and ' : ''); };
export const nairaWords = (v) => { let n = Math.floor(Number(v) || 0); if (!n) return 'Zero naira'; const parts = []; for (const [k, u] of [[1e9, 'billion'], [1e6, 'million'], [1e3, 'thousand'], [1, '']]) { const q = Math.floor(n / k); if (q) { parts.push(w999(q) + (u ? ' ' + u : '')); n %= k; } } const s = parts.join(' ').replace(/\s+/g, ' ').trim() + ' naira'; return s[0].toUpperCase() + s.slice(1); };
const fullAddr = (a) => [a?.street, a?.state].filter(Boolean).join(', ');
const hasLtd = (n) => /\b(limited|ltd\.?)\s*$/i.test(String(n || '').trim());
const addLtd = (n) => `${String(n || '').trim().replace(/\s+(ltd\.?|limited)\s*$/i, '')} Limited`;
function askLtd(inputs, onDone) {
  document.querySelector('.lt1-bd')?.remove();
  const miss = inputs.filter((i) => i.value.trim() && !hasLtd(i.value));
  const bd = document.createElement('div'); bd.className = 'qn1-bd lt1-bd';
  bd.innerHTML = `<div class="qn1" role="dialog" aria-modal="true" aria-labelledby="lt1-h"><span class="lt1-ic">${ic('Building', 22)}</span><h2 id="lt1-h">Add “Limited” to the name</h2>
    <p>A limited company’s name has to end with <b>Limited</b>, so the Corporate Affairs Commission can accept it. Here’s how yours would read:</p>
    <ul class="lt1-l">${miss.map((i) => `<li><s>${esc(i.value.trim())}</s><b>${esc(addLtd(i.value))}</b></li>`).join('')}</ul>
    <div class="lt1-b"><button type="button" class="k-btn secondary md" data-lt="edit">I’ll type it</button><button type="button" class="k-btn brand md" data-lt="add">Add Limited for me</button></div></div>`;
  const close = () => { bd.remove(); document.removeEventListener('keydown', esc_); };
  const esc_ = (e) => { if (e.key === 'Escape') { close(); miss[0]?.focus(); } };
  bd.addEventListener('click', (e) => {
    const a = e.target.closest('[data-lt]')?.dataset.lt;
    if (e.target === bd || a === 'edit') { close(); const i = miss[0]; if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }
    if (a === 'add') { miss.forEach((i) => { i.value = addLtd(i.value); i.dispatchEvent(new Event('input')); }); close(); onDone?.(); }
  });
  document.addEventListener('keydown', esc_);
  document.body.append(bd);
  bd.querySelector('[data-lt=add]').focus();
}
// ---------- Discount codes (Review and pay) ----------
// The server sets the real price when payment is requested; this mirrors it so the total shown is the total paid.
export const codeOff = (f, total) => { const c = f?.data?.discount; if (!c || !total) return 0; return c.kind === 'percent' ? Math.round(total * c.value / 100) : Math.min(c.value, total); };
export function codeRows(f, total, locked) {
  if (!f) return '';
  const c = f.data?.discount, off = codeOff(f, total);
  if (c) return `<div class="av2"><span style="color:var(--text-secondary)">Code ${esc(c.code)}${locked ? '' : ` <button type="button" class="k-btn ghost sm" data-dcremove="${f.id}">Remove</button>`}</span><span style="color:var(--text-success)">−${N(off)}</span></div>`;
  if (locked) return '';
  return `<div class="dc1" data-dcbox><label class="dc1-l" for="dc-${f.id}">Discount code</label><div class="dc1-r"><input class="k-in" id="dc-${f.id}" data-dccode placeholder="Enter a code" maxlength="24" autocomplete="off"><button type="button" class="k-btn secondary md" data-dcapply="${f.id}">Apply</button></div><p class="k-err" role="alert" data-dcerr></p></div>`;
}

// ---------- Delete a draft ----------
// Only drafts that haven't been paid; the database allows the owner to delete a draft and nothing else.
const canDelete = (f) => f && f.status === 'draft' && f.payment_status !== 'paid';
export const delBtn = (f, B, big = false) => (canDelete(f) ? `<button type="button" class="k-btn ${big ? 'ghost md' : 'ghost sm dl1'}" data-deldraft="${f.id}" data-back="${esc(B)}" aria-label="Delete draft ${esc(f.title || '')}">${ic('Trash', 16)}${big ? 'Delete draft' : ''}</button>` : '');
async function deleteDraft(id, back) {
  const f = C.D.filings.find((x) => x.id === id); if (!canDelete(f)) return;
  const { data: docs } = await C.sb.from('enc_documents').select('id, path').eq('filing_id', id).eq('owner_id', C.D.user.id);
  if (docs?.length) {
    const r = await C.sb.storage.from('enc-vault').remove(docs.map((x) => x.path)); if (r.error) throw r.error;
    const r2 = await C.sb.from('enc_documents').delete().in('id', docs.map((x) => x.id)); if (r2.error) throw r2.error;
  }
  const { error } = await C.sb.from('enc_filings').delete().eq('id', id).eq('status', 'draft');
  if (error) throw error;
  C.D.filings = C.D.filings.filter((x) => x.id !== id);
  if (C.docsFor === id) { C.docsCache = []; C.docsFor = null; }
  C.toast('Draft deleted.');
  if (location.pathname + location.search !== back) C.nav(back); else C.render();
}
function askDelete(btn) {
  const f = C.D.filings.find((x) => x.id === btn.dataset.deldraft); if (!f) return;
  document.querySelector('.dd1-bd')?.remove();
  const bd = document.createElement('div'); bd.className = 'qn1-bd dd1-bd';
  bd.innerHTML = `<div class="qn1" role="dialog" aria-modal="true" aria-labelledby="dd1-h"><span class="lt1-ic">${ic('Trash', 22)}</span><h2 id="dd1-h">Delete this draft?</h2>
    <p><b>${esc(fullName(f))}</b> and any files uploaded for it will be removed. This can’t be undone.</p><p class="k-err" role="alert" data-ddx></p>
    <div class="lt1-b"><button type="button" class="k-btn secondary md" data-dd="keep">Keep it</button><button type="button" class="k-btn brand md dd1-go" data-dd="go">Delete draft</button></div></div>`;
  const close = () => { bd.remove(); document.removeEventListener('keydown', key); btn.focus?.(); };
  const key = (e) => { if (e.key === 'Escape') close(); };
  bd.addEventListener('click', async (e) => {
    const a = e.target.closest('[data-dd]')?.dataset.dd;
    if (e.target === bd || a === 'keep') return close();
    if (a !== 'go') return;
    const go = bd.querySelector('.dd1-go'); go.disabled = true; go.textContent = 'Deleting…';
    try { await deleteDraft(f.id, btn.dataset.back || `${C.BASE}`); bd.remove(); document.removeEventListener('keydown', key); }
    catch (err) { bd.querySelector('[data-ddx]').textContent = C.friendly(err); go.disabled = false; go.textContent = 'Delete draft'; }
  });
  document.addEventListener('keydown', key);
  document.body.append(bd);
  bd.querySelector('[data-dd=keep]').focus();
}
const fullName = (f) => { const n = shortName(f.data || {}); if (!n) return f.title || C.SERVICE[f.filing_slug]; return f.filing_slug === 'company' && !/\b(ltd|limited)\b/i.test(n) ? `${n} Ltd` : n; };
const pname = (p) => [p.first, p.last].filter(Boolean).join(' ') || p.name || '';

// ---------- Registrations ----------
const RSTEPS = [['type', 'Type'], ['name', 'Name'], ['details', 'Business details'], ['people', 'Directors and shareholders'], ['ids', 'IDs, photos and signatures'], ['review', 'Review and pay']];
const BNSTEPS = [['type', 'Type'], ['name', 'Name'], ['details', 'Business details'], ['people', 'Proprietors'], ['ids', 'IDs, photos and signatures'], ['review', 'Review and pay']];

const REGCFG = {
  label: 'Registrations', role: 'Your agent at Encirco', regulator: 'the Corporate Affairs Commission',
  name: (f) => fullName(f), sub: (f) => (f.filing_slug === 'company' ? 'Private company limited by shares' : 'Business name'),
  timeline: (f, x) => timeline(f, x?.nc), queryTitle: 'A quick question about your filing', queryFrom: 'From the Corporate Affairs Commission', replyTitle: 'Reply to the question', replyNote: 'No extra fee. Queen refiles and the Corporate Affairs Commission usually answers in 2 working days.',
  props: (f) => { const co = f.filing_slug === 'company', tot = Number(f.data?.share_capital) || 0; return [['Type', co ? 'Limited company' : 'Business name'], [co ? 'RC number' : 'BN number', f.rc_number || 'Issued after approval'], ...(co && tot ? [['Share capital', `${N(tot)}, ${nairaWords(tot).toLowerCase()}`]] : []), ['Address', fullAddr(f.data?.address) || '—'], ...(f.registry_ref ? [['Reference', f.registry_ref]] : [])]; },
  people: true, gov_label: 'CAC fee',
};
export { record, submitted, reply, loadExtra, saveFiling, createFiling, docRow, dt, dm, dmy, N, ic };
function registrations(parts) {
  const B = `${C.BASE}registrations/`;
  const [a, b] = parts;
  if (!a) return list(B);
  if (a === 'new') {
    const id = new URLSearchParams(location.search).get('id');
    const f = id && C.D.filings.find((x) => x.id === id);
    const step = b && RSTEPS.some((s) => s[0] === b) ? b : 'type';
    if (step !== 'type' && !f) { history.replaceState(null, '', `${B}new/`); return newFlow(B, null, 'type'); }
    if (f && f.status !== 'draft' && step !== 'review') return record(B, f, 'overview', REGCFG);
    return newFlow(B, f, step);
  }
  const f = C.D.filings.find((x) => x.id === a);
  if (!f) return list(B);
  if (f.status === 'draft' && b !== 'reply') { const s = f.step && RSTEPS.some((x) => x[0] === f.step) ? f.step : 'type'; return newFlow(B, f, s); }
  if (b === 'submitted') return submitted(B, f, REGCFG);
  if (b === 'reply') return reply(B, f, REGCFG);
  if (b === 'registered' || (f.status === 'approved' && !b)) return registered(B, f);
  return record(B, f, b || 'overview', REGCFG);
}

const KYBP = { draft: ['grey', 'Draft'], submitted: ['blue', 'Verifying'], needs_info: ['orange', 'Needs you'], approved: ['green', 'Verified'], rejected: ['red', 'Not verified'] };
function movedRows(moved, tab, q) {
  return moved.filter((b) => (tab === 'all' || (tab === 'co' ? b.kind !== 'business_name' : b.kind === 'business_name')) && (!q || `${b.name} ${b.rc_number || ''}`.toLowerCase().includes(q))).map((b) => {
    const co = b.kind !== 'business_name', [t, l] = KYBP[b.kyb_status] || KYBP.draft;
    return `<a class="tr" role="row" href="${C.BASE}add-business/${b.id}/" data-link><span class="nm"><span class="k-ibox">${ic(co ? 'Building' : 'Briefcase', 18)}</span><span style="min-width:0"><b>${esc(b.name)}</b><small>${b.rc_number ? `${co ? 'RC' : 'BN'} ${esc(b.rc_number)}` : 'Number not added'} · brought to Encirco</small></span></span><span class="hm">${co ? 'Limited company' : 'Business name'}</span><span class="hm">${b.kyb_submitted_at ? dm(b.kyb_submitted_at) : '—'}</span><span class="st2"><span class="k-pill ${t}">${l}</span></span>${ic('Chevron right', 16)}</a>`;
  }).join('');
}
function list(B) {
  const tab = new URLSearchParams(location.search).get('t') || 'all';
  const q = (new URLSearchParams(location.search).get('q') || '').toLowerCase();
  const all = C.D.filings.filter(isReg);
  const P = (s) => price(s)?.total_ngn;
  // Businesses registered before Encirco and brought in (v1-kyb.js) show alongside, with their verification state.
  const moved = C.D.biz.filter((b) => b.kyb_status);
  if (!all.length && !moved.length) {
    return { crumbs: [['Registrations']], html: `<div class="ls1"><div class="ep2"><span class="bg">${ic('Building', 32)}</span><h1>Register your business</h1><p>A business name or a limited company. We check the name, prepare every form and file with the Corporate Affairs Commission for you.</p><div class="row"><a class="k-btn brand md" href="${B}new/" data-link>New registration</a><a class="k-btn secondary md" href="${C.BASE}add-business/" data-link>Already registered? Add it</a></div>${P('company') ? `<small>Limited company from ${N(P('company'))}, all in.</small>` : ''}</div></div>` };
  }
  const rows = all.filter((f) => (tab === 'all' || (tab === 'co' ? f.filing_slug === 'company' : f.filing_slug === 'business-name')) && (!q || `${fullName(f)} ${f.rc_number || ''}`.toLowerCase().includes(q)));
  const sub = (f) => (f.data?.customer?.name ? `For ${esc(f.data.customer.name)} · ` : '') + (f.rc_number ? (f.filing_slug === 'company' ? `RC ${bare(f.rc_number)}` : `BN ${bare(f.rc_number)}`) : f.status === 'draft' ? 'Draft, not sent yet' : f.filing_slug === 'company' ? 'RC number pending' : f.filing_slug === 'business-name' ? 'BN number pending' : C.SERVICE[f.filing_slug]);
  const typ = (f) => ({ company: 'Limited company', 'business-name': 'Business name' }[f.filing_slug] || C.SERVICE[f.filing_slug]);
  const upd = (f) => { const d = new Date(f.updated_at || f.created_at); return d.toDateString() === new Date().toDateString() ? 'Today' : dm(d); };
  const tabs = [['all', 'All'], ['co', 'Companies'], ['bn', 'Business names']];
  return { crumbs: [['Registrations']], html: `<div class="ls1">
    <nav class="k-tabs" aria-label="Filter">${tabs.map(([k, t]) => `<a href="${B}${k === 'all' ? '' : `?t=${k}`}" data-link${k === tab ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</nav>
    <form class="k-tool" data-search role="search"><label class="k-search">${ic('Search', 16)}<input name="q" value="${esc(q)}" placeholder="Search registrations..." aria-label="Search registrations"></label><span class="sp"></span><a class="k-btn secondary md" href="${C.BASE}add-business/" data-link>${ic('Badge check', 18)}<span class="wd">Add a registered business</span><span class="nr">Add existing</span></a><a class="k-btn brand md" href="${B}new/" data-link>${ic('Plus', 18)}<span class="wd">New registration</span><span class="nr">New</span></a></form>
    <div class="tb2" role="table"><div class="tr th" role="row"><span>Name</span><span class="hm">Type</span><span class="hm">Updated</span><span>Status</span><span></span></div>
    ${rows.map((f) => `<a class="tr" role="row" href="${B}${f.id}/" data-link><span class="nm"><span class="k-ibox">${ic(f.filing_slug === 'business-name' ? 'Briefcase' : 'Building', 18)}</span><span style="min-width:0"><b>${esc(fullName(f))}</b><small>${esc(sub(f))}</small></span></span><span class="hm">${typ(f)}</span><span class="hm">${upd(f)}</span><span class="st2">${C.pill(f)}${delBtn(f, B)}</span>${ic('Chevron right', 16)}</a>`).join('')}${movedRows(moved, tab, q)}${!rows.length && !movedRows(moved, tab, q) ? '<div class="tr"><span style="grid-column:1/-1;color:var(--text-secondary)">No registrations match.</span></div>' : ''}</div></div>`,
  bind: () => { const f = document.querySelector('[data-search]'); f?.addEventListener('submit', (e) => { e.preventDefault(); const v = f.q.value.trim(); C.nav(`${B}?${new URLSearchParams({ ...(tab !== 'all' ? { t: tab } : {}), ...(v ? { q: v } : {}) })}`); }); } };
}

// CAC naming rules we can apply on the spot (the real check is done by an agent with CAC after payment)
const WEAK = /\b(global|nigeria|nig|services|enterprises?|ventures?|international|limited|ltd)\b/gi;
const CONSENT = ['bank', 'insurance', 'federal', 'national', 'state', 'government', 'university', 'polytechnic', 'church', 'mosque', 'foundation', 'microfinance', 'mortgage', 'pharmacy', 'security', 'investment', 'oil', 'gas', 'petroleum', 'chartered'];
const KNOWN = ['dangote', 'mtn', 'globacom', 'airtel', '9mobile', 'moniepoint', 'opay', 'palmpay', 'kuda', 'paystack', 'flutterwave', 'interswitch', 'remita', 'gtbank', 'gtco', 'guaranty trust', 'zenith bank', 'access bank', 'first bank', 'firstbank', 'uba', 'united bank for africa', 'sterling bank', 'fidelity bank', 'union bank', 'wema', 'ecobank', 'stanbic', 'stanbic ibtc', 'polaris bank', 'keystone bank', 'fcmb', 'first city monument', 'heritage bank', 'providus', 'jaiz', 'premiumtrust', 'nnpc', 'oando', 'seplat', 'conoil', 'ardova', 'totalenergies', 'chevron', 'exxonmobil', 'nestle', 'cadbury', 'unilever', 'guinness', 'nigerian breweries', 'flour mills', 'honeywell flour', 'bua', 'lafarge', 'jumia', 'konga', 'andela', 'piggyvest', 'cowrywise', 'fairmoney', 'renmoney', 'chipper cash', 'google', 'microsoft', 'apple inc', 'amazon', 'facebook', 'instagram', 'whatsapp', 'tiktok', 'netflix', 'coca cola', 'coca-cola', 'pepsi', 'indomie', 'dufil', 'innoson', 'air peace', 'arik air', 'ibom air', 'toyota', 'samsung', 'tecno', 'infinix', 'itel', 'transsion', 'mainone', 'leadway', 'aiico', 'axa mansard', 'glo mobile', 'dstv', 'multichoice', 'gotv', 'startimes', 'shoprite', 'chicken republic', 'mr biggs', 'kfc', 'mcdonald', 'starbucks', 'nike', 'adidas', 'gucci', 'louis vuitton', 'rolex', 'mastercard', 'paypal', 'western union', 'moneygram', 'encirco'];
const knownHit = (s) => { const t = ` ${String(s).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()} `; return KNOWN.find((k) => t.includes(` ${k.replace(/[^a-z0-9]+/g, ' ').trim()} `)) || null; };
function nameRules(n) {
  const v = String(n || '').trim();
  if (!v) return null;
  if (v.length < 3) return ['bad', 'Warning circle', 'Use at least 3 letters.'];
  const core = v.replace(WEAK, '').replace(/\s+/g, ' ').trim();
  if (!core) return ['bad', 'Warning circle', 'Add a distinctive word. Names made only of words like Global, Nigeria, Services or Enterprises are not accepted.'];
  const famous = knownHit(v);
  if (famous) return ['bad', 'Warning circle', `This is too close to ${famous.replace(/\b\w/g, (c) => c.toUpperCase())}, a well-known business. The Corporate Affairs Commission refuses names that copy an existing business.`];
  const hit = CONSENT.find((w) => new RegExp(`\\b${w}\\b`, 'i').test(v));
  if (hit) return ['bad', 'Warning circle', `“${hit[0].toUpperCase() + hit.slice(1)}” needs consent from a regulator before the Corporate Affairs Commission accepts it.`];
  return ['', 'Info', 'We search the Corporate Affairs Commission register right after you pay, before anything is filed. If CAC won’t accept the name, you pick another for free or get a refund.'];
}

// Referral partners (bank marketers) register businesses for their customers with these same screens.
export const marketer = () => (C.D.access?.partners || []).find((p) => p.kind === 'reseller' || p.kind === 'bank') || null;
export const forCustomer = (f) => Boolean(f?.data?.customer?.email) || (!f && marketer() && new URLSearchParams(location.search).get('for') === 'customer');
export const inPortal = () => document.documentElement.dataset.embed === 'partner';
// The customer block marketers fill in (name, email, phone, consent), used by registrations and SCUML.
export const customerBlock = (cu = {}) => `<div class="cd2"><p class="q">Your customer</p><input type="hidden" name="for" value="customer"><p class="lead">You fill it in and pay. They get an email at each step and their certificate, and don’t need to sign in.</p>
  ${field('Customer’s full name', 'c_name', cu.name || '', { attrs: 'required maxlength="120" autocomplete="off"' })}
  ${field('Customer’s email', 'c_email', cu.email || '', { type: 'email', attrs: 'required maxlength="120" autocomplete="off"', hint: 'Updates and their certificate go here.' })}
  ${field('Customer’s phone', 'c_phone', cu.phone || '', { type: 'tel', attrs: 'maxlength="20" autocomplete="off"' })}
  <label class="ck1"><input type="checkbox" name="c_ok"${cu.consent_at ? ' checked' : ''}>The customer asked me to do this for them and gave me their details and documents.</label></div>`;
export const readCustomer = (fd, prev = {}) => ({ name: String(fd.get('c_name') || '').trim(), email: String(fd.get('c_email') || '').trim().toLowerCase(), phone: String(fd.get('c_phone') || '').trim() || null, consent_at: fd.get('c_ok') ? (prev.consent_at || new Date().toISOString()) : null });
export const checkCustomer = (cu) => (!cu ? '' : cu.name.length < 2 ? 'Enter the customer’s full name.' : !/^\S+@\S+\.\S+$/.test(cu.email) ? 'Enter the customer’s email. Their updates and certificate go there.' : !cu.consent_at ? 'Tick the box to confirm the customer asked you to do this for them.' : '');
function newFlow(B, f, step) {
  const d = f?.data || {};
  const slug = f?.filing_slug || d.type || (new URLSearchParams(location.search).get('type') === 'business-name' ? 'business-name' : 'company');
  const co = slug === 'company';
  const S = co ? RSTEPS : BNSTEPS;
  const idx = S.findIndex((s) => s[0] === step);
  const doneUpto = S.findIndex((s) => s[0] === (f?.step || 'type'));
  const href = (k) => `${B}new/${k === 'type' ? '' : k + '/'}${f ? `?id=${f.id}` : ''}`;
  const pr = slug === 'company' ? withSC(price(slug), d.share_capital) : price(slug);
  const side = `<aside class="sd1">${summary(pr ? { ...pr, gov_label: 'CAC fee' } : null)}${hand()}</aside>`;
  const back = idx > 0 ? href(S[idx - 1][0]) : null;
  const wrap = (title, body, opts = {}) => ({ crumbs: [['Registrations', B], ['New registration']], html: `<div class="fl1">${steps('New registration', S, step, (k, i) => i < Math.max(doneUpto, idx) || (f && i <= doneUpto && k !== step), f ? href : null)}<form class="fm1" novalidate data-flow><h1>${title}</h1>${body}${actions({ back, extra: delBtn(f, B, true), ...opts })}</form>${side}</div>`, bind: () => bindFlow(B, f, step, S) });
  const opt = (v, t, s, on) => `<label class="k-ocard"><input type="radio" name="type" value="${v}"${on ? ' checked' : ''}>${ic(v === 'company' ? 'Building' : 'Briefcase', 22)}<span class="t"><b>${t}</b><small>${s}</small></span></label>`;
  if (step === 'type') {
    const P = (s) => price(s);
    const mk = marketer(), cu = d.customer || {}, portal = inPortal(), forC = portal || forCustomer(f);
    const who = mk ? `<div class="cd2"><p class="q">${portal ? 'Your customer' : 'Who is this registration for?'}</p>
      ${portal ? `<input type="hidden" name="for" value="customer"><p class="lead">You fill it in and pay. They get an email at each step and their certificate, and don’t need to sign in.</p>` : `<label class="k-ocard"><input type="radio" name="for" value="customer"${forC ? ' checked' : ''}>${ic('Users', 22)}<span class="t"><b>A customer</b><small>You fill it in and pay. They get an email at each step and their certificate.</small></span></label>
      <label class="k-ocard"><input type="radio" name="for" value="me"${forC ? '' : ' checked'}>${ic('User', 22)}<span class="t"><b>My own business</b><small>For you, not a customer.</small></span></label>`}
      <div data-cust${forC ? '' : ' hidden'} style="display:flex;flex-direction:column;gap:16px">
        ${field('Customer’s full name', 'c_name', cu.name || '', { attrs: 'required maxlength="120" autocomplete="off"' })}
        ${field('Customer’s email', 'c_email', cu.email || '', { type: 'email', attrs: 'required maxlength="120" autocomplete="off"', hint: 'Updates and their certificate go here. They don’t need to sign in.' })}
        ${field('Customer’s phone', 'c_phone', cu.phone || '', { type: 'tel', attrs: 'maxlength="20" autocomplete="off"' })}
        <label class="ck1"><input type="checkbox" name="c_ok"${cu.consent_at ? ' checked' : ''}>The customer asked me to register this business for them and gave me their details and documents.</label>
      </div></div>` : '';
    const own = !forC;
    return wrap('New registration', `${who}<div class="cd2"><p class="q">What would you like to register?</p>
      ${opt('business-name', 'Business name', P('business-name') ? `${N(P('business-name').total_ngn)} · usually ${P('business-name').typical_time}` : 'For sole traders and partnerships', slug === 'business-name')}
      ${opt('company', 'Limited company', P('company') ? `${N(P('company').total_ngn)} · usually ${P('company').typical_time}` : 'Shares, directors and MEMART', slug === 'company')}
      ${field(co ? 'Company name' : 'Business name', 'n1', d.names?.[0] || '', { ph: co ? 'Chidera Ventures Limited' : 'Chidera Ventures', attrs: 'required maxlength="120"', hint: `<span data-ltdhint${co ? '' : ' hidden'}>End the name with “Limited”.</span>` })}
      ${field('Second choice (optional)', 'n2', d.names?.[1] || '', { ph: co ? 'Chidera Fashion House Limited' : 'Chidera Fashion House', attrs: 'maxlength="120"' })}</div>`, { draft: Boolean(f) });
  }
  if (step === 'name') {
    const r1 = nameRules(d.names?.[0]), r2 = nameRules(d.names?.[1]);
    const sug = (d.names?.[0] || '').replace(WEAK, '').trim();
    return wrap('Choose a name', `<div class="cd2"><p class="lead">The Corporate Affairs Commission asks for two names in case the first is not accepted. We check the naming rules now and search the register right after you pay. If neither name is accepted, you pick another for free or get a refund.</p>
      ${field('First choice', 'n1', d.names?.[0] || '', { attrs: 'required maxlength="120" data-rule', ph: slug === 'company' ? 'Chidera Ventures Limited' : '', hint: slug === 'company' ? 'End the name with “Limited”.' : '' })}<div data-r1>${r1 ? note(r1[1], esc(r1[2]), r1[0]) : ''}</div>
      ${field('Second choice', 'n2', d.names?.[1] || '', { attrs: 'maxlength="120" data-rule' })}<div data-r2>${r2 ? note(r2[1], esc(r2[2]), r2[0]) : ''}</div>
      ${r1?.[0] === 'bad' && sug ? `<p class="q" style="font-size:14px">Try one of these</p><div class="chips1">${[`${sug} Ventures`, `${sug} Atelier`, `${sug} Global Trading`].map((x) => (slug === 'company' ? addLtd(x) : x)).map((s) => `<button type="button" data-chip="${esc(s)}">${ic('Sparkle', 14)}${esc(s)}</button>`).join('')}</div>` : ''}
      ${note('Info', 'After you pay, we start reserving the name with the Corporate Affairs Commission straight away, even while directors are still adding their details.')}
      ${note('Info', 'Names that differ only by Global, Nigeria, Services or Enterprises are usually not accepted.')}</div>`);
  }
  if (step === 'details') {
    if (f && C.docsFor !== f.id && ['company', 'business-name'].includes(f.filing_slug)) { C.docsFor = f.id; C.sb.from('enc_documents').select('*').eq('filing_id', f.id).then(({ data }) => { C.docsCache = data || []; C.render(); }); }
    const a = d.address || {};
    return wrap(co ? 'About the business' : 'About the business', `<div class="cd2">
      ${field('What does the business do?', 'activity', d.activity || C.curBiz()?.industry || '', { ph: 'Fashion design and retail of clothing', attrs: 'required maxlength="160"' })}
      ${area('Describe it in your own words', 'description', d.description || '', 500, 'We design and sell ready-to-wear clothing for women in Lagos, online and from our studio in Ikeja.', 'required minlength="20"')}
      ${field('Registered address', 'street', a.street || '', { ph: '12 Allen Avenue, Ikeja', attrs: 'required maxlength="200" autocomplete="street-address"' })}
      ${select('State', 'state', [['', 'Choose a state'], ...NG_STATES.map((x) => [x, x])], toState(a.state || C.curBiz()?.state || ''))}
      <div class="ob1-row">${field('Business email', 'email', d.email || C.D.user.email, { type: 'email', attrs: 'maxlength="120"' })}${field('Phone', 'phone', d.phone || C.D.profile.phone || '', { type: 'tel', attrs: 'maxlength="20"' })}</div>
      ${co ? `<div class="sc1">${(() => { const cur = Number(d.share_capital) || 1000000; const opts = [...new Set([...SC_OPTS, cur])].sort((a, b) => a - b); return `<label class="k-field"><span>Share capital</span><span class="k-box"><select name="share_capital" required data-sc>${opts.map((v) => `<option value="${v}"${v === cur ? ' selected' : ''}>${N(v)}${scExtra(v) ? ` · adds ${N(scExtra(v))}` : ' · included'}</option>`).join('')}</select>${ic('Chevron down', 16)}</span><small class="k-hint" data-scw>In words: ${nairaWords(cur)}</small></label>`; })()}
        <div class="sc1-x"><b>What is share capital?</b><p>It’s the total value of shares your company can give its owners. It decides each shareholder’s percentage, and it’s the most the owners can be asked to put in if the company can’t pay its debts. Most small companies start with ₦1,000,000. Some banks and government contracts ask for more.</p><p>₦1,000,000 is included in the price. Each extra ₦1,000,000 adds ₦20,000.</p></div></div>` : ''}</div>${bankBlock(d.bank_account, C.docsFor === f?.id ? C.docsCache : [])}`);
  }
  if (step === 'people') {
    const ds = d.directors || [];
    const row = (p, i) => { const [tc, tt] = stateTag(p); return `<div class="pr1"><span class="av1 s36">${esc(C.initials(pname(p) || p.email || '?'))}</span><span class="c"><b>${esc(pname(p) || p.email)}</b><small>${esc(roleLine(p, co))}${p.invite?.status === 'invited' ? ` · invite sent to ${esc(p.email)}` : ''}</small></span><span class="k-pill ${tc}">${tt}</span><button type="button" class="ed" data-editp="${i}" aria-label="Edit ${esc(pname(p))}">${ic('Edit', 16)}</button></div>`; };
    const shT = sharesTotal(ds);
    return wrap(co ? 'Directors and shareholders' : 'Proprietors', `<div class="cd2"><div class="k-stack" data-people>${ds.map(row).join('') || `<p class="lead">${co ? 'Add the directors who will run the company and the shareholders who will own it. One person can be both.' : 'Add everyone who will own the business.'}</p>`}</div>
      ${co && ds.some(isSh) ? `<p class="sht1 ${Math.abs(shT - 100) > 0.05 ? 'bad' : 'ok'}">${ic(Math.abs(shT - 100) > 0.05 ? 'Warning circle' : 'Check circle', 16)}Shares add up to ${shT}%${Math.abs(shT - 100) > 0.05 ? `. ${shT < 100 ? `${Math.round((100 - shT) * 100) / 100}% still to give out.` : 'That’s more than 100%.'}` : ''}</p>` : ''}
      <div data-pform hidden></div>
      <div class="addr1" data-addrow>${co ? `<button class="addl" type="button" data-addp="director">${ic('Plus', 16)}Add a director</button><button class="addl" type="button" data-addp="shareholder">${ic('Plus', 16)}Add a shareholder</button>` : `<button class="addl" type="button" data-addp="proprietor">${ic('Plus', 16)}Add a proprietor</button>`}</div>
      ${co ? secBlock(d.secretary, ds) : ''}
      ${co ? witnessBlock(d.witness) : ''}
      ${note('User plus', 'Invite someone and they fill in their own details, NIN slip, passport photo and signature. They only see their own information until they submit.')}</div>`);
  }
  if (step === 'ids') {
    const ds = d.directors || [];
    if (f && C.docsFor !== f.id) { C.docsFor = f.id; C.sb.from('enc_documents').select('*').eq('filing_id', f.id).then(({ data }) => { C.docsCache = data || []; C.render(); }); }
    const have = (who, kind) => (C.docsCache || []).find((x) => x.person === who && x.kind === kind);
    const up = (who, kind, label) => { const doc = have(who, kind); const inp = `<input type="file" accept="image/*,application/pdf" data-up="${esc(who)}|${kind}">`; return docRow(`${who}, ${label}`, doc ? `Uploaded ${dm(doc.created_at)}` : `Waiting for ${who.split(' ')[0]}`, false, doc ? `<span class="acts2">${ic('Check circle', 18, 'ok')}<button type="button" class="k-btn ghost sm" data-open="${esc(doc.path)}" data-oname="${esc(`${who}, ${label}`)}">Open</button><label class="k-btn ghost sm" style="cursor:pointer">Replace${inp}</label></span>` : `<label class="k-btn secondary md" style="cursor:pointer">Upload${inp}</label>`); };
    const waitRow = (p) => `<div class="dr1"><span class="ic">${ic('Mail', 18)}</span><span class="c"><b>${esc(pname(p))}</b><small>Invite sent to ${esc(p.email)}. They upload their own NIN slip, passport photo and signature.</small></span><span class="k-pill orange">Invited</span></div>`;
    return wrap('IDs, photos and signatures', `<div class="cd2">${ds.map((p) => (p.invite?.status === 'invited' ? waitRow(p) : up(pname(p), 'nin', 'NIN slip') + up(pname(p), 'photo', 'passport photo') + up(pname(p), 'signature', 'signature'))).join('') || '<p class="lead">Add the people on the last step first.</p>'}
      ${note('Bell', 'You can pay now. We file once everyone has signed, and remind them every day.')}</div>`);
  }
  // review: everything they entered, section by section, with a way back to change each part.
  const ds = d.directors || [];
  const pay = f?.payment_status && f.payment_status !== 'unpaid';
  if (f && C.docsFor !== f.id) { C.docsFor = f.id; C.sb.from('enc_documents').select('*').eq('filing_id', f.id).then(({ data }) => { C.docsCache = data || []; C.render(); }); }
  const sec = (title, step2, body) => `<section class="cd2 rv1"><div class="rv1-h"><b>${title}</b>${pay ? '' : `<a class="k-btn ghost sm" href="${href(step2)}" data-link>${ic('Edit', 14)}Edit</a>`}</div>${body}</section>`;
  const probs = [checkPeople(ds, co)].filter(Boolean);
  if (!d.address?.state) probs.push('Add the state of the registered address in Business details.');
  ds.filter((p) => p.invite?.status !== 'invited').forEach((p) => { const miss = [['nin', 'NIN slip'], ['photo', 'passport photo'], ['signature', 'signature']].filter(([k]) => !(C.docsCache || []).some((x) => x.person === pname(p) && x.kind === k)).map(([, t]) => t); if (miss.length && C.docsFor === f?.id) probs.push(`Upload ${pname(p)}’s ${miss.join(', ').replace(/, ([^,]*)$/, ' and $1')} in IDs, photos and signatures.`); });
  if (co && (d.names || []).some((n) => !/\b(limited|ltd\.?)\s*$/i.test(String(n).trim()))) probs.push('The company name must end with “Limited”.');
  const waiting = ds.filter((p) => p.invite?.status === 'invited');
  return {
    crumbs: [['Registrations', B], ['New registration']],
    html: `<div class="fl1">${steps('New registration', S, 'review', () => true, f ? href : null)}<form class="fm1" novalidate data-flow><h1>Review and pay</h1>
      <p class="lead">Check everything below before you pay. This is what we send to the Corporate Affairs Commission.</p>
      ${probs.length ? `<div class="rv1-x">${ic('Warning circle', 18)}<div><b>Fix ${probs.length === 1 ? 'this' : 'these'} before you pay</b>${probs.map((x) => `<p>${esc(x)}</p>`).join('')}</div></div>` : ''}
      ${d.customer?.email ? sec('Customer', 'type', `${dt('Name', esc(d.customer.name || '—'))}${dt('Email', esc(d.customer.email))}${d.customer.phone ? dt('Phone', esc(d.customer.phone)) : ''}`) : ''}
      ${regSections(d, co, C.docsCache || [], sec)}
      ${waiting.length ? note('Bell', `You can pay now. We file once ${waiting.map((p) => esc(p.first || p.email)).join(' and ')} ${waiting.length === 1 ? 'has' : 'have'} added their details, and remind them every day.`) : ''}
      <section class="cd2 rv1"><div class="rv1-h"><b>Payment</b></div>
      ${pr ? `<div class="av2"><span style="color:var(--text-secondary)">Price, all in</span><span>${N(pr.list_ngn ?? pr.total_ngn)}</span></div>${pr.discount_ngn ? `<div class="av2"><span style="color:var(--text-secondary)">${esc(pr.discount_label)}</span><span style="color:var(--text-success)">−${N((pr.list_ngn ?? pr.total_ngn) - pr.total_ngn)}</span></div>` : ''}${codeRows(f, pr.total_ngn, pay)}<div class="av2" style="font-size:16px;font-weight:500"><span>Total</span><span>${N(pr.total_ngn - codeOff(f, pr.total_ngn))}</span></div>` : ''}
      ${pay ? '' : '<label class="ck1"><input type="checkbox" name="agree" required>I’ve checked these details, they’re correct, and everyone named agrees to this filing.</label>'}
      ${C.D.payMode === 'test' ? note('Info', 'Test mode: no real money is taken. Pay with a Paystack test card.') : ''}
      ${pay ? C.payBox(f) : note('Lock', 'You pay on the next screen by card, bank transfer or USSD, secured by Paystack. Queen files as soon as it is paid.')}</section>
      <div class="acts1"><a class="k-btn secondary md" href="${href('ids')}" data-link>Back</a><span class="sp"></span>${delBtn(f, B, true)}<button class="k-btn brand md" type="submit"${pay || probs.length ? ' disabled' : ''}>${pay ? 'Payment requested' : `Pay ${pr ? N(pr.total_ngn - codeOff(f, pr.total_ngn)) : ''}`}</button></div><p class="k-err" role="alert" data-err></p></form>${side}</div>`,
    bind: () => bindFlow(B, f, 'review', S),
  };
}

function bindFlow(B, f, step, S) {
  const fm = document.querySelector('[data-flow]'); if (!fm) return;
  bindCommon(fm);
  // Type step: switching between business name and company updates the name label and the order summary straight away.
  fm.querySelector('[data-sc]')?.addEventListener('change', (e) => {
    const w = fm.querySelector('[data-scw]'); if (w) w.textContent = `In words: ${nairaWords(e.target.value)}`;
    const os = document.querySelector('.sd1 .os1'), p = withSC(price('company'), e.target.value);
    if (os && p) os.outerHTML = summary({ ...p, gov_label: 'CAC fee' });
  });
  if (step === 'type') fm.querySelectorAll('input[name=for]').forEach((r) => r.addEventListener('change', () => { const c = fm.querySelector('[data-cust]'); if (c) c.hidden = fm.for.value !== 'customer'; }));
  if (step === 'type') fm.querySelectorAll('input[name=type]').forEach((r) => r.addEventListener('change', () => {
    const co = r.value === 'company';
    const lab = fm.querySelector('input[name=n1]')?.closest('.k-field')?.firstElementChild;
    if (lab) lab.textContent = co ? 'Company name' : 'Business name';
    const h = fm.querySelector('[data-ltdhint]'); if (h) h.hidden = !co;
    if (fm.n1) fm.n1.placeholder = co ? 'Chidera Ventures Limited' : 'Chidera Ventures';
    if (fm.n2) fm.n2.placeholder = co ? 'Chidera Fashion House Limited' : 'Chidera Fashion House';
    const os = document.querySelector('.sd1 .os1'), p = price(r.value);
    if (os && p) os.outerHTML = summary({ ...p, gov_label: 'CAC fee' });
  }));
  const err = (t) => { const e = fm.querySelector('[data-err]'); if (e) e.textContent = t || ''; };
  const idx = S.findIndex((s) => s[0] === step);
  const nextHref = (ff) => `${B}new/${S[idx + 1][0]}/?id=${ff.id}`;
  const busy = async (fn) => { const b = fm.querySelector('[type=submit]'); const t = b.textContent; b.disabled = true; b.textContent = 'Saving…'; try { await fn(); } catch (e) { err(C.friendly(e)); } finally { if (b.isConnected) { b.disabled = false; b.textContent = t; } } };
  const collect = () => {
    const d = { ...(f?.data || {}) };
    const fd = new FormData(fm);
    if (step === 'type') {
      d.type = fd.get('type') || 'company'; d.names = [String(fd.get('n1') || '').trim(), String(fd.get('n2') || '').trim()].filter(Boolean);
      if (fd.get('for') === 'customer') d.customer = { name: String(fd.get('c_name') || '').trim(), email: String(fd.get('c_email') || '').trim().toLowerCase(), phone: String(fd.get('c_phone') || '').trim() || null, consent_at: fd.get('c_ok') ? (d.customer?.consent_at || new Date().toISOString()) : null };
      else if (fd.has('for')) delete d.customer;
    }
    if (step === 'name') d.names = [String(fd.get('n1') || '').trim(), String(fd.get('n2') || '').trim()].filter(Boolean);
    if (step === 'details') { d.activity = String(fd.get('activity') || '').trim(); d.description = String(fd.get('description') || '').trim(); d.address = { ...(d.address || {}), mode: 'own', street: String(fd.get('street') || '').trim(), state: fd.has('state') ? toState(fd.get('state')) || String(fd.get('state') || '').trim() : d.address?.state || C.curBiz()?.state || null }; d.email = String(fd.get('email') || '').trim(); d.phone = String(fd.get('phone') || '').trim(); if (fd.has('share_capital')) d.share_capital = Number(String(fd.get('share_capital')).replace(/[^\d]/g, '')) || 0; if (fd.has('ba')) d.bank_account = fd.get('ba') === 'no' ? { want: false } : { want: true, bank: OPEN_BANKS.includes(String(fd.get('ba_bank'))) ? String(fd.get('ba_bank')) : OPEN_BANKS[0], bvn: String(fd.get('ba_bvn') || '').replace(/\D/g, '') }; }
    if (step === 'people' && fm.querySelector('[name=sec_on]')) {
      if (!fd.get('sec_on')) d.secretary = null;
      else { const k = String(fd.get('sec_kind') || 'other'); const g = (n) => String(fd.get(n) || '').trim(); d.secretary = k.startsWith('dir:') ? { kind: 'director', person_id: k.slice(4) } : { kind: 'other', name: g('s_name'), phone: g('s_phone'), email: g('s_email'), address: g('s_address') }; }
    }
    if (step === 'people' && fd.has('witness')) {
      const g = (n) => String(fd.get(n) || '').trim();
      d.witness = fd.get('witness') === 'own' ? { by: 'own', name: g('w_name'), phone: g('w_phone'), email: g('w_email'), address: g('w_address'), occupation: g('w_occ') } : { by: 'encirco' };
    }
    return d;
  };
  const check = (d) => {
    if (step === 'type' && d.customer) {
      if (d.customer.name.length < 2) return 'Enter the customer’s full name.';
      if (!/^\S+@\S+\.\S+$/.test(d.customer.email)) return 'Enter the customer’s email. Their updates and certificate go there.';
      if (!d.customer.consent_at) return 'Tick the box to confirm the customer asked you to register this for them.';
    }
    if (step === 'type' && !d.names?.[0]) return 'Enter the name you want to register.';
    if ((step === 'type' || step === 'name') && d.names?.[0]) {
      const k = (x) => String(x || '').toLowerCase().replace(/\b(limited|ltd)\b\.?/g, '').replace(/[^a-z0-9]+/g, '');
      const want = k(d.names[0]);
      const dup = want && ((C.D.biz || []).find((x) => x.registered && k(x.name) === want) || (C.D.filings || []).find((x) => x.id !== f?.id && ['company', 'business-name'].includes(x.filing_slug) && x.status !== 'draft' && (x.data?.names || []).some((n) => k(n) === want)));
      if (dup) return `${d.names[0]} is already registered or being registered in this account. Enter a different name.`;
    }
    if (step === 'name') { if (!d.names?.[0]) return 'Enter your first choice.'; const r = nameRules(d.names[0]); if (r?.[0] === 'bad') return r[2]; }
    if (step === 'details') { if (!d.activity) return 'Say what the business does.'; if (d.description.length < 20) return 'Describe the business in a sentence or two. The Corporate Affairs Commission uses it to check the nature of business.'; if (!d.address?.street) return 'Add the registered address.'; if (!d.address?.state) return 'Add the state the address is in.'; if (!toState(d.address.state)) return `“${d.address.state}” isn’t a Nigerian state. Pick one from the list, for example Lagos or Abuja (FCT).`; if (f?.filing_slug === 'company' && d.share_capital < 100000) return 'Share capital starts at ₦100,000.'; if (d.bank_account?.want) { if (!d.bank_account.bank) return 'Pick a bank for your business account, or choose Not now.'; if (d.bank_account.bvn && !/^\d{11}$/.test(d.bank_account.bvn)) return 'A BVN has 11 digits. Check it, or leave it empty and add it later.'; } }
    if (step === 'people') {
      const m2 = checkPeople(d.directors || [], f?.filing_slug === 'company'); if (m2) return m2;
      if (d.secretary?.kind === 'other' && (!d.secretary.name || !d.secretary.phone || !d.secretary.address)) return 'Add the company secretary’s name, phone and address, or untick “Add a company secretary”.';
      if (d.witness?.by === 'own') { const w = d.witness; if (!w.name || !w.phone || !w.address || !w.occupation) return 'Add your witness’s full name, phone, address and occupation, or let Encirco provide the witness.'; if ((d.directors || []).some((p) => pname(p).toLowerCase() === w.name.toLowerCase())) return 'The witness can’t be one of the directors or shareholders.'; }
    }
    return '';
  };
  // live name rules
  fm.querySelectorAll('[data-rule]').forEach((inp, i) => inp.addEventListener('input', () => { const r = nameRules(inp.value); const box = fm.querySelector(i ? '[data-r2]' : '[data-r1]'); if (box) box.innerHTML = r ? note(r[1], esc(r[2]), r[0]) : ''; }));
  fm.querySelectorAll('[data-chip]').forEach((b) => b.addEventListener('click', () => { fm.n1.value = b.dataset.chip; fm.n1.dispatchEvent(new Event('input')); }));
  fm.querySelector('[data-draft]')?.addEventListener('click', () => busy(async () => { if (!f) return; await saveFiling(f, { data: collect() }); C.toast('Draft saved.'); }));
  // people editor
  if (step === 'people') {
    const box = fm.querySelector('[data-pform]'), addRow = fm.querySelector('[data-addrow]');
    const co = f.filing_slug === 'company';
    const perr = (t) => { const e = box.querySelector('[data-perr]'); if (e) e.textContent = t || ''; };
    const close = () => { box.hidden = true; box.innerHTML = ''; addRow.hidden = false; };
    const open = (i, kind0) => {
      const p = i != null ? f.data.directors[i] : { id: (crypto.randomUUID?.() || 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8)), role: kind0 === 'director' ? 'Director' : kind0 === 'shareholder' ? 'Shareholder' : 'Proprietor' };
      const kind = co ? (i != null ? (isDir(p) ? 'director' : 'shareholder') : kind0) : 'proprietor';
      box.hidden = false; addRow.hidden = true;
      box.innerHTML = personPanel(p, { kind, co, editing: i != null });
      bindCommon(box); bindPanel(box, p, kind);
      box.querySelector('[data-pcancel]').onclick = close;
      box.querySelector('[data-pdel]')?.addEventListener('click', () => busy(async () => { f.data.directors.splice(i, 1); if (co) syncShares(); await saveFiling(f); C.render(); }));
      box.querySelector('[data-psave]').onclick = () => {
        perr('');
        const r = readPanel(box, p, kind, co);
        if (r.error) return perr(r.error);
        const b = box.querySelector('[data-psave]'); const t = b.textContent; b.disabled = true; b.textContent = 'Saving…';
        (async () => {
          f.data.directors = f.data.directors || [];
          if (i != null) f.data.directors[i] = r.person; else f.data.directors.push(r.person);
          if (co) syncShares();
          await saveFiling(f);
          if (r.invite) {
            const { error } = await C.sb.rpc('enc_invite_person', { p_filing: f.id, p_person: r.person.id, p_email: r.invite });
            if (error) throw error;
            const { data } = await C.sb.from('enc_filings').select('data').eq('id', f.id).single();
            if (data) f.data = data.data;
            C.toast(`Invite sent to ${r.invite}.`);
          }
          C.render();
        })().catch((e) => { perr(C.friendly(e)); b.disabled = false; b.textContent = t; });
      };
      box.querySelector('input:not([type=radio]):not([type=checkbox])')?.focus();
      box.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    };
    // Share counts for the forms, worked out from each shareholder's percentage of the share capital.
    const syncShares = () => {
      const tot = Number(f.data.share_capital) || 1000000;
      for (const x of f.data.directors) x.shares = isSh(x) ? Math.round((tot * pctOf(x)) / 100) : 0;
      f.data.shareholders = f.data.directors.filter(isSh).map((x) => ({ name: pname(x), shares: x.shares, pct: pctOf(x) }));
    };
    fm.querySelector('[name=sec_on]')?.addEventListener('change', (e) => { fm.querySelector('[data-sec]').hidden = !e.target.checked; });
    fm.querySelector('[name=sec_kind]')?.addEventListener('change', (e) => { fm.querySelector('[data-secother]').hidden = e.target.value !== 'other'; });
    fm.querySelectorAll('input[name=witness]').forEach((r) => r.addEventListener('change', () => { const w = fm.querySelector('[data-wown]'); w.hidden = fm.querySelector('input[name=witness]:checked').value !== 'own'; if (!w.hidden) w.querySelector('input')?.focus(); }));
    fm.querySelectorAll('[data-addp]').forEach((b) => b.addEventListener('click', () => open(null, b.dataset.addp)));
    fm.querySelectorAll('[data-editp]').forEach((b) => b.addEventListener('click', () => open(Number(b.dataset.editp))));
  }
  fm.querySelectorAll('[name=ba]').forEach((r) => r.addEventListener('change', () => { const w = fm.querySelector('[data-bawrap]'); const no = fm.querySelector('[name=ba]:checked')?.value === 'no'; if (w) w.hidden = no; }));
  fm.querySelector('[name=ba_bvn]')?.addEventListener('input', (e) => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 11); });
  fm.querySelector('[data-bablock]')?.querySelectorAll('[data-open]').forEach((b) => b.addEventListener('click', () => viewDoc(b.dataset.open, 'Proof of address', b)));
  fm.querySelector('[data-bapoa]')?.addEventListener('change', (e) => busy(async () => {
    const file = e.target.files?.[0]; if (!file || !f) return;
    const doc = await uploadPoa(f, file);
    C.docsCache = [...(C.docsCache || []).filter((x) => x.kind !== 'proof_address'), doc]; C.docsFor = f.id;
    // Keep what was typed on this step before redrawing.
    const fd = new FormData(fm);
    if (fd.has('ba')) f.data.bank_account = fd.get('ba') === 'no' ? { want: false } : { want: true, bank: OPEN_BANKS.includes(String(fd.get('ba_bank'))) ? String(fd.get('ba_bank')) : OPEN_BANKS[0], bvn: String(fd.get('ba_bvn') || '').replace(/\D/g, '') };
    C.render();
  }));
  // uploads
  if (step === 'ids') {
    fm.querySelectorAll('[data-open]').forEach((b) => b.addEventListener('click', () => viewDoc(b.dataset.open, b.dataset.oname || 'Document', b)));
    fm.querySelectorAll('[data-up]').forEach((inp) => inp.addEventListener('change', () => busy(async () => {
      const file = inp.files?.[0]; if (!file) return;
      if (file.size > 10 * 1024 * 1024) return err('Files up to 10 MB.');
      const [who, kind] = inp.dataset.up.split('|');
      const path = `${C.D.user.id}/${f.id}/${kind}-${Date.now()}-${file.name.replace(/[^\w.-]+/g, '_')}`;
      const { error } = await C.sb.storage.from('enc-vault').upload(path, file, { contentType: file.type, upsert: false }); if (error) throw error;
      const { data: doc, error: e2 } = await C.sb.from('enc_documents').insert({ owner_id: C.D.user.id, business_id: f.business_id, filing_id: f.id, folder: 'Registration', name: `${who}, ${kind === 'nin' ? 'NIN slip' : kind === 'photo' ? 'passport photo' : 'signature'}`, path, size_bytes: file.size, mime: file.type, kind, person: who }).select('*').single(); if (e2) throw e2;
      // Replacing: the old file goes, so only the latest is sent.
      const old = (C.docsCache || []).filter((x) => x.person === who && x.kind === kind && x.id !== doc.id);
      for (const o of old) { await C.sb.from('enc_documents').delete().eq('id', o.id); if (o.path) await C.sb.storage.from('enc-vault').remove([o.path]); }
      C.docsCache = [...(C.docsCache || []).filter((x) => !old.includes(x)), doc]; C.render();
    })));
  }
  fm.addEventListener('submit', (e) => {
    e.preventDefault(); err('');
    if (step === 'review') {
      if (!fm.agree?.checked) return err('Tick the box to confirm the details.');
      return busy(async () => {
        if (!f.data.names?.length) throw new Error('Add a name first.');
        if (!toState(f.data.address?.state)) throw new Error('Add the state of the registered address. Go back to Business details to add it.');
        if (f.filing_slug === 'company' && f.data.names.some((n) => !hasLtd(n))) throw new Error('The company name must end with “Limited”. Go back to the name step and add it.');
        const r1 = await C.sb.rpc('enc_request_payment', { p_filing: f.id, p_method: 'card' }); if (r1.error) throw r1.error;
        const r2 = await C.sb.rpc('enc_request_name_check', { p_filing: f.id, p_names: f.data.names }); if (r2.error && !/already/i.test(r2.error.message)) throw r2.error;
        const r3 = await C.sb.rpc('enc_submit_filing', { p_filing: f.id }); if (r3.error) throw r3.error;
        await C.reload(); await payNow(B, f.id);
      });
    }
    const d = collect();
    const m = check(d); if (m) return err(m);
    const isCo = step === 'type' ? d.type === 'company' : f?.filing_slug === 'company';
    if (isCo && (step === 'type' || step === 'name')) {
      const ins = [fm.n1, fm.n2].filter(Boolean);
      if (ins.some((i) => i.value.trim() && !hasLtd(i.value))) return askLtd(ins, () => fm.requestSubmit());
    }
    busy(async () => {
      let ff = f;
      if (!ff) ff = await createFiling(d.type, d, `Register ${d.names[0]}`, Boolean(d.customer));
      else if (step === 'type' && d.type !== ff.filing_slug) await saveFiling(ff, { data: d, filing_slug: d.type });
      else ff.data = d;
      ff.step = S[idx + 1][0];
      ff.title = `Register ${d.names?.[0] || ''}`.trim();
      await saveFiling(ff, { data: ff.data });
      if (step === 'people' || step === 'ids') { const { data } = await C.sb.from('enc_documents').select('*').eq('filing_id', ff.id); C.docsCache = data || []; C.docsFor = ff.id; }
      C.nav(nextHref(ff));
    });
  });
}

// What was entered on a registration, section by section. The review step (with Edit links) and the
// record's Submission tab (read-only, with the uploaded files) both use it, so they always match.
// Partner banks for the business account we open once the registration is approved (same list as Bank accounts).
const REG_BANKS = [['gtbank', 'GTBank', 'Opens in 2 to 3 days. Free.', 'bank-gtbank'], ['moniepoint', 'Moniepoint', 'Opens in 1 day. Free POS available.', 'bank-moniepoint'], ['sterling', 'Sterling', 'Opens in about 2 days. Free.', 'bank-sterling'], ['uba', 'UBA', 'Opens in about 3 days. Free.', 'bank-uba'], ['premiumtrust', 'PremiumTrust', 'Opens in 1 to 2 days. Free.', 'bank-premiumtrust']];
// Banks customers can choose right now. The full list stays above so older filings still show their bank's name.
export const OPEN_BANKS = ['premiumtrust'];
const bankName = (k) => REG_BANKS.find((b) => b[0] === k)?.[1] || k || '';
// Uploads the proof of address to the vault and replaces any earlier one for this registration.
async function uploadPoa(f, file) {
  if (file.size > 10 * 1024 * 1024) throw new Error('Files up to 10 MB.');
  const uid = f.owner_id || C.D.user.id;
  const path = `${uid}/${f.id}/proof_address-${Date.now()}-${file.name.replace(/[^\w.-]+/g, '_')}`;
  const r1 = await C.sb.storage.from('enc-vault').upload(path, file, { contentType: file.type, upsert: false }); if (r1.error) throw r1.error;
  const { data: doc, error } = await C.sb.from('enc_documents').insert({ owner_id: uid, business_id: f.business_id, filing_id: f.id, folder: 'Bank account', name: 'Proof of address', path, size_bytes: file.size, mime: file.type, kind: 'proof_address' }).select('*').single();
  if (error) throw error;
  const { data: old } = await C.sb.from('enc_documents').select('id, path').eq('filing_id', f.id).eq('kind', 'proof_address').neq('id', doc.id);
  for (const o of old || []) { await C.sb.from('enc_documents').delete().eq('id', o.id); if (o.path) await C.sb.storage.from('enc-vault').remove([o.path]); }
  await C.sb.rpc('enc_bank_details', { p_filing: f.id, p_bvn: null });
  return doc;
}
// Proof of address for the bank (utility bill, tenancy agreement or bank statement, last 3 months). Optional:
// neither the BVN nor this holds up the registration; we email for whatever is missing after payment.
const baPoa = (docs) => (docs || []).filter((x) => x.kind === 'proof_address').slice(-1)[0];
function baPoaRow(doc) {
  const inp = '<input type="file" accept="image/*,application/pdf" data-bapoa>';
  return `<div class="dr1" data-docrow><span class="ic">${ic('File text', 18)}</span><span class="c"><b>Proof of address</b><small>${doc ? `Uploaded ${dm(doc.created_at)}` : 'Utility bill, tenancy agreement or bank statement from the last 3 months. Optional.'}</small></span>${doc ? `<span class="acts2">${ic('Check circle', 18, 'ok')}<button type="button" class="k-btn ghost sm" data-open="${esc(doc.path)}" data-oname="Proof of address">Open</button><label class="k-btn ghost sm" style="cursor:pointer">Replace${inp}</label></span>` : `<label class="k-btn secondary md" style="cursor:pointer">Upload${inp}</label>`}</div>`;
}
function bankBlock(ba = {}, docs = []) {
  const want = ba.want !== false;
  // A banker filing for their customer: their own bank is picked to start with.
  if (!ba.bank) { const own = (marketer()?.banks || []).find((k) => OPEN_BANKS.includes(k)); if (own) ba = { ...ba, bank: own }; }
  if (!OPEN_BANKS.includes(ba.bank)) ba = { ...ba, bank: OPEN_BANKS[0] };
  return `<div class="cd2" data-bablock><p class="q">Business bank account</p><p class="lead">Open a business account as soon as you’re registered. We send your certificate and details to the bank, so there’s no branch visit for most banks. Free.</p>
    <div class="k-tiles"><label class="k-tile"><input type="radio" name="ba" value="yes"${want ? ' checked' : ''}>${ic('Bank', 18)}Yes, open one</label><label class="k-tile"><input type="radio" name="ba" value="no"${want ? '' : ' checked'}>${ic('Close', 18)}Not now</label></div>
    <div class="k-stack" data-bawrap${want ? '' : ' hidden'}>${REG_BANKS.filter((b) => OPEN_BANKS.includes(b[0])).map(([k, t, sub, img]) => `<label class="k-ocard"><input type="radio" name="ba_bank" value="${k}"${(ba.bank || '') === k ? ' checked' : ''}><img src="/assets/img/${img}.png" alt="" width="36" height="36" style="border-radius:8px;flex:none"><span class="t"><b>${t}</b><small>${sub}</small></span></label>`).join('')}
      ${field('Your BVN (optional)', 'ba_bvn', ba.bvn || '', { attrs: 'inputmode="numeric" maxlength="11" pattern="\\d{11}" autocomplete="off"', hint: 'The 11-digit Bank Verification Number of the person who will sign on the account. Only Queen and the bank see it.' })}
      ${baPoaRow(baPoa(docs))}
      ${note('Info', 'You can pay and start your registration without these. If anything is missing, we’ll email you for it, and the bank gets in touch once your registration is approved.')}</div></div>`;
}
function regSections(d, co, docs, sec, files = false) {
  const ds = d.directors || [];
  const tot = Number(d.share_capital) || 1000000;
  const docOf = (p, k) => docs.find((x) => x.person === pname(p) && x.kind === k);
  const mask = (n) => (n ? `•••••••${String(n).slice(-4)}` : '—');
  const home = (p) => [[p.house, p.street].filter(Boolean).join(' '), p.city, p.res_state, p.country].filter(Boolean).join(', ');
  const up = (p, k) => { const x = docOf(p, k); if (!x) return '<span class="rv1-m">Not uploaded yet</span>'; return files ? `Uploaded <button class="k-btn ghost sm" type="button" data-open="${esc(x.path)}">Open</button>` : 'Uploaded'; };
  const person = (p) => {
    const [tc, tt] = stateTag(p);
    const waiting = p.invite?.status === 'invited';
    return `<div class="rv1-p"><div class="rv1-ph"><span class="av1 s36">${esc(C.initials(pname(p) || '?'))}</span><span class="c"><b>${esc(pname(p))}</b><small>${esc(roleLine(p, co))}</small></span><span class="k-pill ${tc}">${tt}</span></div>
      ${waiting ? `<p class="rv1-w">${ic('Mail', 14)}Waiting for ${esc(p.first || 'them')} to add their details. Invite sent to ${esc(p.email)}.</p>` : `<div class="rv1-g">
        ${dt('Date of birth', esc(p.dob ? dmy(p.dob) : '—'))}${dt('Nationality', esc(p.nationality || '—'))}${p.origin ? dt('State or country of origin', esc(p.origin)) : ''}${p.gender ? dt('Gender', esc(p.gender)) : ''}${p.occupation ? dt('Occupation', esc(p.occupation)) : ''}
        ${dt('Phone', esc(p.phone || '—'))}${dt('Email', esc(p.email || '—'))}${dt('NIN', esc(mask(p.nin)))}${dt('Home address', esc(home(p) || '—'))}
        ${dt('NIN slip', up(p, 'nin'))}${dt('Passport photo', up(p, 'photo'))}${dt('Signature', up(p, 'signature'))}</div>`}</div>`;
  };
  return `${sec(co ? 'Company name' : 'Business name', 'name', `${dt('First choice', esc(d.names?.[0] || '—'))}${d.names?.[1] ? dt('Second choice', esc(d.names[1])) : ''}${dt('Type', co ? 'Private company limited by shares' : 'Business name')}`)}
      ${sec('Business details', 'details', `${dt('What it does', esc(d.activity || '—'))}${d.description ? dt('Description', esc(d.description)) : ''}${dt('Registered address', esc(fullAddr(d.address) || '—'))}${dt('Business email', esc(d.email || '—'))}${dt('Phone', esc(d.phone || '—'))}${co ? dt('Share capital', `${esc(N(tot))}<br><small class="rv1-w2">${esc(nairaWords(tot))}</small>`) : ''}`)}
      ${sec('Business bank account', 'details', d.bank_account?.want ? `${dt('Bank', esc(bankName(d.bank_account.bank) || '—'))}${dt('BVN', d.bank_account.bvn ? esc(mask(d.bank_account.bvn)) : '<span class="rv1-m">Add later</span>')}${dt('Proof of address', baPoa(docs) ? (files ? `Uploaded <button class="k-btn ghost sm" type="button" data-open="${esc(baPoa(docs).path)}">Open</button>` : 'Uploaded') : '<span class="rv1-m">Add later</span>')}${dt('When', 'The bank opens it once your registration is approved')}` : dt('Business account', d.bank_account ? 'Not now' : '—'))}
      ${sec(co ? 'Directors and shareholders' : 'Proprietors', 'people', `${ds.map(person).join('') || '<p class="lead">No one added yet.</p>'}${co ? dt('Shares given out', `${sharesTotal(ds)}%`) + dt('Company secretary', esc(secOf(d.secretary) ? (d.secretary.kind === 'director' ? `${pname(ds.find((p) => p.id === d.secretary.person_id) || {}) || 'A director'} (director)` : `${d.secretary.name}${d.secretary.phone ? ', ' + d.secretary.phone : ''}`) : 'None added')) + dt('Witness', d.witness?.by === 'own' ? esc(`${d.witness.name}, ${d.witness.occupation}`) : '<span class="vf1-i">Encirco witness <span class="vf1-t">Verified</span></span>') : ''}`)}`;
}

// Read-only copy of what was sent, for the record's Submission tab (customers, and marketers in the portal).
const roSec = (title, _step, body) => `<section class="cd2 rv1"><div class="rv1-h"><b>${title}</b></div>${body}</section>`;
function submissionBody(f, x, cfg) {
  const d = f.data || {};
  const c = d.customer;
  const who = c ? roSec('Customer', '', `${dt('Name', esc(c.name || '—'))}${dt('Email', esc(c.email || '—'))}${c.phone ? dt('Phone', esc(c.phone)) : ''}`) : '';
  const sent = f.submitted_at ? `<p class="lead">Sent on ${esc(dmy(f.submitted_at))}. To change anything, message Queen.</p>` : '<p class="lead">To change anything, message Queen.</p>';
  if (REG.includes(f.filing_slug)) return `<h2>What you sent</h2>${sent}${who}${regSections(d, f.filing_slug === 'company', x.docs, roSec, true)}`;
  const rows = (cfg.submission || cfg.review)?.(d, f) || [];
  const files = x.docs.filter((y) => y.kind !== 'cert');
  return `<h2>What you sent</h2>${sent}${who}${rows.length ? roSec('Details', '', rows.map(([k, v]) => dt(k, esc(v))).join('')) : ''}
    ${roSec('Files', '', files.map((y) => `<div class="dr1"><span class="ic">${ic('File text', 18)}</span><span class="c"><b>${esc(y.name)}</b><small>Uploaded ${esc(dm(y.created_at))}</small></span><button class="k-btn secondary md" type="button" data-open="${esc(y.path)}">Open</button></div>`).join('') || '<p class="lead">No files uploaded.</p>')}`;
}

function submitted(B, f, cfg) {
  const p = f.payment_status;
  return {
    crumbs: [[cfg.label, B], [cfg.newTitle || 'New registration']],
    html: `<div class="fl1 solo"><div class="fm1"><span class="okb">${ic('Check circle', 28)}</span><div><h1>Sent to your filing agent</h1><p class="hsub">${p === 'paid' ? `Paid ${N(f.amount_ngn)}.` : `Pay ${N(f.amount_ngn)} to start.`} We will message you if ${cfg.regulator} asks anything.</p></div>${C.payBox(f)}
      <div class="cd2"><div class="tl1">${cfg.timeline(f, null).map(([s, t, sub]) => `<div class="${s}">${ic(s === 'done' ? 'Check circle' : s === 'now' ? 'Spinner' : s === 'warn' ? 'Warning circle' : 'Clock', 20)}<span><b>${esc(t)}</b><small>${esc(sub)}</small></span></div>`).join('')}</div></div>
      <div class="acts1"><span class="sp"></span><a class="k-btn brand md" href="${B}${f.id}/" data-link>${cfg.viewLabel || 'View registration'}</a></div></div><aside class="sd1">${hand()}</aside></div>`,
  };
}

// Progress, from the real filing state
function timeline(f, nc) {
  const paid = f.payment_status === 'paid';
  const n = nc || f.name_check;
  const name = fullName(f);
  const reserved = n?.status === 'reserved' || f.registry_ref || ['in_review', 'approved'].includes(f.status) || (f.status === 'query' && f.data?.pre_query_status === 'in_review');
  const filed = (Boolean(f.registry_ref) || ['in_review', 'approved'].includes(f.status) || (f.status === 'query' && f.data?.pre_query_status === 'in_review'));
  return [
    [paid ? 'done' : 'now', paid ? 'Paid and submitted' : 'Payment requested', paid ? (f.paid_at ? dm(f.paid_at, true) : '') : `${N(f.amount_ngn)} · we start once it lands`],
    [f.data?.docs_checked || reserved ? 'done' : paid ? 'now' : 'wait', 'Documents checked', f.data?.docs_checked || reserved ? 'By Queen' : 'IDs, photos and signatures'],
    [reserved ? 'done' : paid && f.data?.docs_checked ? 'now' : 'wait', 'Name reserved', reserved ? `${n?.reserved_name || name}${n?.decided_at ? ', ' + dm(n.decided_at) : ''}` : 'Checked with CAC after payment'],
    [filed ? 'done' : 'wait', 'Filed with CAC', f.registry_ref ? `Reference ${f.registry_ref}` : 'Queen files the documents'],
    [f.status === 'query' ? 'warn' : f.status === 'approved' ? 'done' : filed ? 'now' : 'wait', 'CAC review', f.status === 'query' ? 'A quick question, waiting for you' : f.status === 'approved' ? 'Approved' : `Usually ${price(f.filing_slug)?.typical_time || '2 to 5 working days'}`],
    [f.status === 'approved' ? 'done' : 'wait', 'Certificate and documents', f.status === 'approved' ? 'Certificate, TIN slip, status report and MEMART are in your Vault' : 'Certificate, TIN slip, status report and MEMART'],
  ];
}

// On a paid registration that asked for a business account: what the bank still needs, with a place to add it.
function bankNeeds(f, x) {
  const ba = f.data?.bank_account;
  if (!ba?.want || f.status === 'draft' || !['company', 'business-name'].includes(f.filing_slug)) return '';
  const poa = baPoa(x?.docs);
  if (ba.bvn && poa) return `<div class="cd2" data-bankneeds><div class="av2"><span><b>${esc(bankName(ba.bank))} business account</b></span><span class="k-pill ok">Details sent</span></div><small style="color:var(--text-secondary)">${esc(bankName(ba.bank))} has your BVN and proof of address. They’ll get in touch to open the account once your registration is approved.</small></div>`;
  return `<form class="cd2" data-bankneeds novalidate><p class="q" style="margin:0">${esc(bankName(ba.bank))} business account: still needed</p><p class="lead" style="margin:0">Add these so ${esc(bankName(ba.bank))} can open your account as soon as you’re registered. They don’t hold up your registration.</p>
    ${ba.bvn ? dt('BVN', `•••••••${esc(String(ba.bvn).slice(-4))}`) : `${field('Your BVN', 'bvn', '', { attrs: 'inputmode="numeric" maxlength="11" pattern="\\d{11}" autocomplete="off"', hint: 'The 11-digit BVN of the person who will sign on the account.' })}<div class="acts1" style="margin:0"><span class="sp"></span><button class="k-btn brand md" type="submit">Save BVN</button></div>`}
    ${baPoaRow(poa)}<p class="k-err" role="alert" data-err></p></form>`;
}
function bindBankNeeds(f) {
  const fm = document.querySelector('form[data-bankneeds]'); if (!fm) return;
  const err = (m) => { fm.querySelector('[data-err]').textContent = m || ''; };
  const done = (msg) => { delete C.extra[f.id]; C.toast(msg); C.render(); };
  fm.bvn?.addEventListener('input', (e) => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 11); });
  fm.addEventListener('submit', async (e) => {
    e.preventDefault(); err('');
    const bvn = fm.bvn?.value || '';
    if (!/^\d{11}$/.test(bvn)) return err('Type the 11-digit BVN.');
    const { data, error } = await C.sb.rpc('enc_bank_details', { p_filing: f.id, p_bvn: bvn });
    if (error) return err(C.friendly(error));
    f.data = { ...(f.data || {}), bank_account: data || { ...f.data.bank_account, bvn } };
    done(`BVN saved. We’ve passed it to ${bankName(f.data.bank_account.bank)}.`);
  });
  fm.querySelector('[data-bapoa]')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0]; if (!file) return;
    try { await uploadPoa(f, file); done('Proof of address uploaded.'); } catch (ex) { err(C.friendly(ex)); }
  });
}
function record(B, f, tab, cfg) {
  const name = cfg.name(f), co = f.filing_slug === 'company';
  const X = C.extra?.[f.id];
  if (!X) { loadExtra(f).then((x) => { C.extra = { ...(C.extra || {}), [f.id]: x }; C.render(); }); }
  const x = X || { events: [], docs: [], msgs: [], nc: null };
  const tabs = [['overview', 'Overview'], ['submission', 'Submission'], ['documents', 'Documents'], ['payments', 'Payments'], ['activity', 'Activity']];
  const T = tabs.some((t) => t[0] === tab) ? tab : 'overview';
  const tl = cfg.timeline(f, x);
  const act = [...x.events.map((e) => ({ t: e.title, at: e.created_at })), ...x.msgs.map((m) => ({ t: `${m.sender === 'customer' ? 'You' : m.author_name || 'Your agent'}: ${m.body}`, at: m.created_at }))].sort((a, b) => new Date(b.at) - new Date(a.at));
  const ds = f.data?.directors || [];
  const tot = Number(f.data?.share_capital) || 0;
  const agent = 'Queen from Encirco'; // the single customer-facing agent, whoever works the case inside
  const q = f.status === 'query';
  let body = '';
  if (T === 'overview') {
    const due = f.payment_status === 'awaiting' && Number(f.amount_ngn) > 0;
    body = `${bankNeeds(f, x)}${due ? `<div class="cd2"><div class="av2"><span style="color:var(--text-secondary)">Total, all in</span><span>${N(f.amount_ngn)}</span></div><small style="color:var(--text-secondary)">Includes VAT and any government fees. ${C.D.payMode === 'test' ? 'Test mode: no real money is taken.' : ''}</small><a class="k-btn secondary md" href="${B}${f.id}/submission/" data-link style="align-self:flex-start">Check what you sent before paying</a></div>` : ''}${C.payBox(f)}${queryCards(x.fq || [])}${q && !(x.fq || []).length ? `<div class="bnr">${ic('Warning circle', 20)}<span class="c"><b>${esc(cfg.queryTitle)}</b><small>${esc(cfg.queryDue || 'Reply within 30 days to keep your application moving.')}</small></span><a class="k-btn brand md" href="${B}${f.id}/reply/" data-link>Respond</a></div>${f.query_text ? `<div class="qb1"><b>${esc(cfg.queryFrom)}</b><p>${esc(f.query_text)}</p>${f.data?.query_suggestion ? `<small>We suggest: ${esc(f.data.query_suggestion)}</small>` : ''}</div>` : ''}` : ''}
      <h2>Progress</h2><div class="pg1">${tl.map(([s, t, sub]) => `<div class="${s}"><span class="ln"><span class="dot"></span><span class="bar"></span></span><span><b>${esc(t)}</b><small>${esc(sub)}</small></span></div>`).join('')}</div>
      <h2>Activity</h2>${act.slice(0, 5).map((a) => `<div class="av2"><span>${esc(a.t)}</span><small>${dm(a.at, true)}</small></div>`).join('') || '<p class="em1">Updates from Queen and the Corporate Affairs Commission appear here.</p>'}`;
  } else if (T === 'submission') {
    body = X ? submissionBody(f, x, cfg) : '<p class="em1">Loading…</p>';
  } else if (T === 'documents') {
    body = `<h2>Documents</h2>${x.docs.map((d) => `<div class="dr1"><span class="ic">${ic('File text', 18)}</span><span class="c"><b>${esc(String(d.name || '').replace(/\.(pdf|png|jpe?g|webp)$/i, ''))}</b><small>${esc(/pdf/i.test(d.mime || d.path || '') ? 'PDF' : ((String(d.path || '').match(/\.(png|jpe?g|webp)$/i) || [])[1] || 'File').toUpperCase().replace('JPEG', 'JPG'))}${d.size_bytes ? `, ${Math.max(1, Math.round(d.size_bytes / 1024))} KB` : ''}</small></span><button class="k-btn secondary md" type="button" data-open="${esc(d.path)}">Open</button></div>`).join('') || '<p class="em1">Your certificate and CAC documents appear here once issued.</p>'}`;
  } else if (T === 'payments') {
    const pr = price(f.filing_slug);
    body = `<h2>Payments</h2><div class="cd2">${dt('Total, all in', N(f.amount_ngn || pr?.total_ngn))}${dt('Status', f.payment_status === 'paid' ? `Paid${f.paid_at ? ' on ' + dm(f.paid_at) : ''}` : f.payment_status === 'awaiting' ? 'Waiting for payment' : 'Not paid')}</div>${C.payBox(f)}`;
  } else {
    body = `<h2>Activity</h2>${act.map((a) => `<div class="av2"><span>${esc(a.t)}</span><small>${dm(a.at, true)}</small></div>`).join('') || '<p class="em1">No activity yet.</p>'}
      <form class="cm1" data-msg><label class="sr" for="msgb">Message</label><textarea id="msgb" name="body" maxlength="2000" placeholder="Write a message to ${esc(agent ? agent.split(' ')[0] : 'Queen')}"></textarea><div class="bar"><button class="k-btn brand md" type="submit">Send</button></div></form>`;
  }
  const crumbs = [[cfg.label, B], [name]];
  return {
    crumbs,
    html: `<div class="rc1"><div class="rc1-m"><div class="rc1-h"><span class="lg">${esc(C.initials(name))}</span><div class="t"><h1>${esc(name)}</h1><span>${C.pill(f)}</span></div><button class="k-btn secondary md" type="button" data-queen="${esc(name)}">${ic('Chat', 18)}Message Queen</button></div>
      <div class="rc1-tabs"><nav class="k-tabs" aria-label="${esc(cfg.label)}">${tabs.map(([k, t]) => `<a href="${B}${f.id}/${k === 'overview' ? '' : k + '/'}" data-link${k === T ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</nav></div>
      <div class="rc1-b">${body}</div></div>
      <aside class="rc1-p"><div class="ag1"><span class="l">Your agent</span><div class="row"><img class="ph" src="/assets/img/queen.png" alt="" width="40" height="40"><span><b>${esc(agent)}</b><small>${esc(cfg.role)}</small></span></div><p>${esc(C.agentLine())}</p><button class="k-btn secondary md block" type="button" data-queen="${esc(name)}">${ic('Chat', 18)}Message Queen</button></div>
      ${cfg.people && ds.length ? `<h3>Properties</h3><h4>${co ? 'Directors' : 'Proprietors'}</h4>${ds.map((p) => `<div class="ppl"><span class="av1 s28">${esc(C.initials(pname(p)))}</span><span><b>${esc(pname(p))}</b><small>${esc(roleLine(p, co))}</small></span></div>`).join('')}<hr style="border:0;height:1px;background:var(--border-subtle);margin:0">` : ''}
      <h4>Details</h4>${cfg.props(f).map(([k, v]) => dt(k, esc(v))).join('')}${dt('Paid', f.payment_status === 'paid' ? `${N(f.amount_ngn)}${f.paid_at ? ' on ' + dm(f.paid_at) : ''}` : 'Not yet')}</aside></div>`,
    bind: () => {
      bindBankNeeds(f);
      bindQueryCards(document, C, {
        upload: async (file) => {
          const path = `${C.D.user.id}/${f.id}/query-${Date.now()}-${file.name.replace(/[^\w.-]+/g, '_')}`;
          const r1 = await C.sb.storage.from('enc-vault').upload(path, file, { contentType: file.type, upsert: false }); if (r1.error) throw r1.error;
          const r2 = await C.sb.from('enc_documents').insert({ owner_id: C.D.user.id, business_id: f.business_id, filing_id: f.id, folder: 'Registration', name: file.name.slice(0, 120), path, size_bytes: file.size, mime: file.type, kind: 'other' }).select('id').single();
          if (r2.error) throw r2.error; return r2.data.id;
        },
        done: () => { delete C.extra[f.id]; C.render(); },
      });
      document.querySelector('[data-msg]')?.addEventListener('submit', async (e) => {
        e.preventDefault(); const fm = e.target; const body = fm.body.value.trim(); if (!body) return;
        const { data, error } = await C.sb.from('enc_messages').insert({ filing_id: f.id, owner_id: C.D.user.id, sender: 'customer', body }).select('*').single();
        if (error) return C.toast(C.friendly(error));
        C.extra[f.id].msgs.push(data); C.toast('Sent to Queen.'); C.render();
      });
      document.querySelectorAll('[data-open]').forEach((b) => b.addEventListener('click', () => viewDoc(b.dataset.open, b.dataset.oname || b.closest('.dr1,.rv1-p,[data-docrow]')?.querySelector('b')?.textContent || 'Document', b)));
    },
  };
}

function reply(B, f, cfg) {
  const sug = f.data?.query_suggestion || '';
  return {
    crumbs: [[cfg.label, B], [cfg.replyTitle]],
    html: `<div class="fl1 wide" style="padding-left:48px"><form class="fm1" novalidate data-reply><h1>${esc(cfg.replyTitle)}</h1>${f.query_text ? `<div class="qb1"><b>${esc(cfg.queryFrom)}</b><p>${esc(f.query_text)}</p></div>` : ''}<div class="cd2">
      ${area('Your reply', 'body', sug, 1000, 'Fashion design and retail of clothing and accessories')}
      ${sug ? `<label class="k-ocard"><input type="checkbox" name="use" checked>${ic('Check circle', 22)}<span class="t"><b>Use the suggested wording</b><small>Our agent checked it against CAC codes</small></span></label>` : ''}
      ${note('Info', cfg.replyNote)}</div>
      <div class="acts1"><a class="k-btn secondary md" href="${B}${f.id}/" data-link>Cancel</a><span class="sp"></span><button class="k-btn brand md" type="submit">Send reply</button></div><p class="k-err" role="alert" data-err></p></form><aside class="sd1">${hand()}</aside></div>`,
    bind: () => {
      const fm = document.querySelector('[data-reply]'); bindCommon(fm);
      fm.addEventListener('submit', async (e) => {
        e.preventDefault(); const body = fm.body.value.trim(); if (!body) { fm.querySelector('[data-err]').textContent = 'Write your reply.'; return; }
        const { error } = await C.sb.from('enc_messages').insert({ filing_id: f.id, owner_id: C.D.user.id, sender: 'customer', kind: 'query_reply', body });
        if (error) { fm.querySelector('[data-err]').textContent = C.friendly(error); return; }
        C.extra = { ...(C.extra || {}) }; delete C.extra[f.id];
        C.toast(`Reply sent to Queen. She sends it to ${cfg.regulator}.`); C.nav(`${B}${f.id}/`);
      });
    },
  };
}

// Figma "Registered" (421:2732): the numbers, the certificate, the certified true copies, what to do next.
const CERTK = ['cert', 'certificate'], CTCK = ['status', 'memart', 'tin'];
function registered(B, f) {
  const name = fullName(f), co = f.filing_slug === 'company';
  const X = C.extra?.[f.id];
  if (!X) loadExtra(f).then((x) => { C.extra = { ...(C.extra || {}), [f.id]: x }; C.render(); });
  const docs = X?.docs || [];
  const cert = docs.filter((d) => CERTK.includes(d.kind)).slice(-1)[0];
  const ctc = CTCK.map((k) => docs.filter((d) => d.kind === k).slice(-1)[0]).filter(Boolean);
  const outs = [cert, ...ctc].filter(Boolean);
  const kb = (list) => { const n = list.reduce((a, d) => a + (d.size_bytes || 0), 0); return n ? `, ${Math.max(1, Math.round(n / 1024))} KB` : ''; };
  const fmt = (d) => (/pdf/i.test(d.mime || d.path || '') ? 'PDF' : 'Image');
  const label = { status: 'status report', memart: 'MEMART', tin: 'TIN slip' };
  const row = (title, sub, attrs, ok) => `<button type="button" class="rg-doc" ${attrs}><span class="ic">${ic('File text', 18)}</span><span class="c"><b>${esc(title)}</b><small>${esc(sub)}</small></span>${ok ? ic('Check circle', 18, 'ok') : `<small class="rg-wait">Coming soon</small>`}</button>`;
  const tinVal = f.data?.tin || '';
  return {
    crumbs: [['Registrations', B], [`${name} is registered`]],
    html: `<div class="fl1 wide rg1"><div class="fm1"><span class="okb">${ic('Certificate', 28)}</span><h1>${esc(name)} is registered</h1><div class="cd2 rg-card">
      <div class="rg-dl">${dt(co ? 'RC number' : 'BN number', esc(f.rc_number ? `${co ? 'RC' : 'BN'} ${bare(f.rc_number)}` : 'Queen adds it shortly'))}${tinVal ? dt('TIN', esc(tinVal)) : ''}${dt('Registered', dmy(f.updated_at))}</div>
      ${row(co ? 'Certificate of incorporation' : 'Certificate of registration', cert ? `${fmt(cert)}${kb([cert])}` : 'Queen uploads it as soon as the CAC issues it', cert ? `data-open="${esc(cert.path)}" data-oname="${esc(co ? 'Certificate of incorporation' : 'Certificate of registration')}"` : 'disabled', !!cert)}
      ${row('Certified true copies (CTC)', ctc.length ? `${ctc.map((d) => label[d.kind]).join(', ').replace(/^./, (x) => x.toUpperCase())}${kb(ctc)}` : 'Status report, MEMART and TIN slip', ctc.length ? `data-link-docs` : 'disabled', ctc.length > 0)}
      ${f.data?.customer ? `<p class="lead" style="margin:0">${esc(f.data.customer.name || 'Your customer')} has been emailed the certificate.${f.data?.bank_account?.want ? ' Queen is opening their business bank account next.' : ''}</p>` : `<p class="rg-next">What most businesses do next</p>
      <div class="nx1"><a class="k-tile" href="${C.BASE}bank-accounts/new/" data-link>${ic('Bank', 18)}Bank account</a><a class="k-tile" href="${C.BASE}scuml/new/" data-link>${ic('Shield', 18)}Get SCUML</a><a class="k-tile" href="${C.BASE}business-email/" data-link>${ic('Mail', 18)}Business email</a></div>`}</div>
      <div class="acts1"><span class="sp"></span><a class="k-btn secondary md" href="${B}" data-link>Done</a>${outs.length ? `<button class="k-btn brand md" type="button" data-dlall>Download all documents</button>` : ''}</div></div><aside class="sd1">${hand()}</aside></div>`,
    bind: () => {
      document.querySelectorAll('.rg-doc[data-open]').forEach((b) => b.addEventListener('click', () => viewDoc(b.dataset.open, b.dataset.oname, b)));
      document.querySelector('.rg-doc[data-link-docs]')?.addEventListener('click', () => C.nav(`${B}${f.id}/documents/`));
      document.querySelector('[data-dlall]')?.addEventListener('click', async (e) => {
        const b = e.currentTarget; b.disabled = true; const was = b.textContent; b.textContent = 'Preparing…';
        try {
          for (const d of outs) {
            const nm = `${name} - ${CERTK.includes(d.kind) ? 'Certificate' : label[d.kind]}${(d.path.match(/\.[a-z0-9]+$/i) || ['.pdf'])[0]}`;
            const { data, error } = await C.sb.storage.from('enc-vault').createSignedUrl(d.path, 120, { download: nm });
            if (error) throw error;
            const a = document.createElement('a'); a.href = data.signedUrl; a.rel = 'noopener'; document.body.append(a); a.click(); a.remove();
            await new Promise((r) => setTimeout(r, 450));
          }
          C.toast(`${outs.length} document${outs.length > 1 ? 's' : ''} downloading.`);
        } catch (err) { C.toast(C.friendly(err)); } finally { b.disabled = false; b.textContent = was; }
      });
    },
  };
}
