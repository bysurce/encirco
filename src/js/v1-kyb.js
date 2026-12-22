// V1 · Add a registered business (migration). For a business registered with the CAC before it came to Encirco:
// the owner adds the RC or BN number, the directors or proprietors (NIN, NIN slip, passport photo, signature) and the
// CAC documents (company: certificate, MEMART, TIN; business name: certificate and status report), then sends it for
// review. Until Encirco approves it (enc_kyb_review), the Vault, Invoices, Business email and filings that act on the
// business stay closed (v1-app.js gate); Compass, support and new registrations still work.
// in the app works. Database: supabase/migrations/20261222230000_business_kyb.sql.
import { field, select, steps, actions, note, hand, ic, esc, dt, dm } from './v1-flows.js';
import { NG_STATES } from './v1-people.js';
import { viewDoc } from './v1-vault.js';

let C;
export function install(ctx) { C = ctx; C.ROUTES['add-business'] = route; C.bizReady = ready; }

const B = () => `${C.BASE}add-business/`;
const STEPS = [['business', 'The business'], ['people', 'People'], ['documents', 'CAC documents'], ['review', 'Review and send']];
const K = { docs: {}, loading: {} };
const isCo = (b) => (b?.kind || 'company') !== 'business_name';
const kindLabel = (b) => (isCo(b) ? 'Limited company' : 'Business name');
const numLabel = (b) => (isCo(b) ? 'RC number' : 'BN number');
// A business can be used for filings unless it's a brought-in business that Encirco hasn't verified yet.
export const ready = (b) => !b || !b.kyb_status || b.kyb_status === 'approved';
const editable = (b) => !b?.kyb_status || ['draft', 'needs_info', 'rejected'].includes(b.kyb_status);
const people = (b) => (Array.isArray(b?.kyb?.people) ? b.kyb.people : []);
const DOCS = (b) => (isCo(b)
  ? [['cert', 'Certificate of incorporation', true], ['memart', 'MEMART (memorandum and articles)', true], ['tin', 'TIN certificate', true], ['status', 'Status report (CAC 1.1 or CAC 7)', false]]
  : [['cert', 'Certificate of registration', true], ['status', 'Status report (BN 1)', true], ['tin', 'TIN certificate', false]]);
const PDOCS = [['nin', 'NIN slip', true], ['photo', 'Passport photo', true], ['signature', 'Signature', false]];
const ROLES = (b) => (isCo(b) ? ['Director', 'Director and shareholder', 'Shareholder', 'Company secretary'] : ['Proprietor', 'Partner']);
const pid = () => (crypto.randomUUID?.() || String(Math.random()).slice(2)).replace(/-/g, '').slice(0, 12);
const maskNin = (n) => (n ? `•••••••${String(n).slice(-4)}` : '—');

async function loadDocs(id, force) {
  if ((K.docs[id] && !force) || K.loading[id]) return;
  K.loading[id] = true;
  const { data } = await C.sb.from('enc_documents').select('id, name, kind, person, path, mime, size_bytes, created_at, verified').eq('business_id', id).is('filing_id', null).order('created_at');
  K.docs[id] = data || []; K.loading[id] = false; C.render();
}
const docOf = (id, kind, person = null) => (K.docs[id] || []).filter((d) => d.kind === kind && (d.person || null) === person).slice(-1)[0];

// ---------- Router ----------
function route(parts) {
  const [id, step] = parts;
  const sp = new URLSearchParams(location.search);
  if (!id) {
    // Start: pick up the business from onboarding (?biz=) or the current one if it's registered and not yet brought in.
    const pre = C.D.biz.find((b) => b.id === sp.get('biz'));
    return business(pre && editable(pre) ? pre : null);
  }
  const b = C.D.biz.find((x) => x.id === id);
  if (!b) return { crumbs: [['Registrations', `${C.BASE}registrations/`], ['Not found']], html: '<div class="ct1"><p>We couldn’t find that business.</p></div>' };
  if (!K.docs[b.id]) loadDocs(b.id);
  if (!step && !editable(b)) return status(b);
  if (!step && b.kyb_status === 'needs_info') return status(b);
  if (!step && b.kyb_status === 'rejected') return status(b);
  if (!editable(b)) return status(b);
  if (step === 'people') return peopleStep(b);
  if (step === 'documents') return docsStep(b);
  if (step === 'review') return review(b);
  return business(b);
}

const crumbs = (b) => [['Registrations', `${C.BASE}registrations/`], [b?.name ? `Add ${b.name}` : 'Add a registered business']];
function wrap(b, step, title, sub, body, opts = {}) {
  const idx = STEPS.findIndex((s) => s[0] === step);
  const href = (k) => `${B()}${b.id}/${k === 'business' ? 'details' : k}/`;
  const done = (k, i) => Boolean(b?.id) && i < idx;
  const back = idx > 0 && b?.id ? href(STEPS[idx - 1][0]) : `${C.BASE}registrations/`;
  const side = `<aside class="sd1"><div class="os1 kb1-side"><b>What we need</b>${checklist(b).map(([t, ok]) => `<div class="r"><span>${ic(ok ? 'Check circle solid' : 'Circle', 16, ok ? 'ok' : '')}${esc(t)}</span></div>`).join('')}<hr><small class="os1-n">Free. Queen checks everything against the CAC records, usually within 1 working day.</small></div>${hand()}</aside>`;
  return {
    crumbs: crumbs(b),
    html: `<div class="fl1">${steps('Add a registered business', STEPS, step, done, b?.id ? href : null)}<form class="fm1" novalidate data-kyb><h1>${title}</h1>${sub ? `<p class="kb1-sub">${sub}</p>` : ''}${b?.kyb_status === 'needs_info' && b.kyb_note ? `<div class="bnr">${ic('Warning circle', 20)}<span class="c"><b>Queen needs a little more</b><small>${esc(b.kyb_note)}</small></span></div>` : ''}${body}${actions({ back, draft: false, ...opts })}</form>${side}</div>`,
  };
}
// The side list: what's done and what's still needed.
function checklist(b) {
  if (!b) return [['RC or BN number', false], ['Directors or proprietors, with NIN', false], ['CAC documents', false]];
  const ps = people(b), id = b.id;
  const pOk = ps.length && ps.every((p) => /^\d{11}$/.test(p.nin || '') && PDOCS.filter((x) => x[2]).every(([k]) => docOf(id, k, p.id)));
  const dOk = DOCS(b).filter((x) => x[2]).every(([k]) => docOf(id, k));
  return [[`${numLabel(b)} and details`, /^\d{4,9}$/.test(b.rc_number || '')], [isCo(b) ? 'Directors, with NIN and ID' : 'Proprietor, with NIN and ID', Boolean(pOk)], ['CAC documents', dOk]];
}

// ---------- 1. The business ----------
function business(b) {
  const k = b?.kyb || {};
  const co = isCo(b), opt = (v, t, s, on) => `<label class="k-ocard"><input type="radio" name="kind" value="${v}"${on ? ' checked' : ''}>${ic(v === 'company' ? 'Building' : 'Briefcase', 22)}<span class="t"><b>${t}</b><small>${s}</small></span></label>`;
  const r = wrap(b || {}, 'business', b?.name ? `Bring ${esc(b.name)} to Encirco` : 'Add a registered business', 'Already registered with the Corporate Affairs Commission? Add it here. Once Queen verifies it, you can use the Vault, Invoices and Business email, and file annual returns, get SCUML or open a business bank account for it.', `
    <div class="cd2"><p class="q">What is it?</p>
      ${opt('company', 'Limited company', 'Has an RC number, directors and a MEMART', co)}
      ${opt('business_name', 'Business name', 'Has a BN number, for sole traders and partnerships', !co)}</div>
    <div class="cd2"><p class="q">As it appears on the certificate</p>
      ${field('Registered name', 'name', b?.name || '', { attrs: 'required maxlength="160" autocomplete="organization"', ph: co ? 'Chidera Ventures Limited' : 'Chidera Ventures' })}
      <div class="kb1-2">${field(`<span data-numl>${numLabel(b)}</span>`, 'rc', b?.rc_number || '', { attrs: 'required inputmode="numeric" maxlength="12" autocomplete="off"', ph: co ? '1234567' : '3456789', pre: `<span data-pre>${co ? 'RC' : 'BN'}</span>` })}${field('Date registered', 'reg_date', k.reg_date || '', { type: 'date', attrs: `max="${new Date().toISOString().slice(0, 10)}"` })}</div>
      ${field('Registered address', 'address', b?.address || '', { attrs: 'required maxlength="200"', ph: '14 Adeola Odeku Street, Victoria Island, Lagos' })}
      <div class="kb1-2">${select('State', 'state', NG_STATES.map((x) => [x, x]), b?.state || 'Lagos')}${field('TIN (optional)', 'tin', b?.tin || '', { attrs: 'maxlength="20" autocomplete="off"', ph: '12345678-0001' })}</div></div>
    ${note('Lock', 'Your details and documents are only seen by you and the Encirco team checking them.')}`);
  r.bind = () => bindBusiness(b);
  return r;
}
function bindBusiness(b) {
  const f = document.querySelector('[data-kyb]'), err = f.querySelector('[data-err]');
  f.querySelectorAll('[name=kind]').forEach((x) => x.addEventListener('change', () => { const co = f.kind.value === 'company'; f.querySelector('[data-numl]').textContent = co ? 'RC number' : 'BN number'; f.querySelector('[data-pre]').textContent = co ? 'RC' : 'BN'; }));
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const v = (n) => String(f[n]?.value || '').trim();
    const rc = v('rc').replace(/^(rc|bn)\s*/i, '').replace(/\D/g, '');
    if (v('name').length < 2) return say(err, 'Enter the registered name, exactly as on the certificate.', f.name);
    if (!/^\d{4,9}$/.test(rc)) return say(err, `Enter the ${f.kind.value === 'company' ? 'RC' : 'BN'} number, digits only.`, f.rc);
    if (v('address').length < 5) return say(err, 'Enter the registered address.', f.address);
    const row = { name: v('name'), kind: f.kind.value, rc_number: rc, address: v('address'), state: v('state'), tin: v('tin') || null, registered: true, kyb_status: b?.kyb_status === 'needs_info' ? 'needs_info' : 'draft', kyb: { ...(b?.kyb || {}), reg_date: v('reg_date') || null } };
    if (b && people(b).length && row.kind !== b.kind) row.kyb.people = people(b).map((p) => ({ ...p, role: ROLES({ kind: row.kind })[0] }));
    await busy(f, async () => {
      const q = b ? C.sb.from('enc_businesses').update(row).eq('id', b.id) : C.sb.from('enc_businesses').insert({ ...row, owner_id: C.D.user.id });
      const { data, error } = await q.select('*').single();
      if (error) throw error;
      const i = C.D.biz.findIndex((x) => x.id === data.id); if (i >= 0) C.D.biz[i] = { ...C.D.biz[i], ...data }; else C.D.biz.push(data);
      C.store.set('enc-biz', data.id);
      C.nav(`${B()}${data.id}/people/`);
    }, err);
  });
}

// ---------- 2. People ----------
function peopleStep(b) {
  const co = isCo(b);
  if (!people(b).length) b.kyb = { ...(b.kyb || {}), people: [{ id: pid(), name: '', role: ROLES(b)[0], nin: '' }] };
  const card = (p, i) => `<div class="cd2 kb1-p" data-p="${esc(p.id)}"><div class="kb1-ph"><p class="q">${co ? `Director ${i + 1}` : i ? `Partner ${i + 1}` : 'Proprietor'}</p>${people(b).length > 1 ? `<button type="button" class="k-btn ghost sm" data-rm="${esc(p.id)}">${ic('Trash', 16)}Remove</button>` : ''}</div>
      <div class="kb1-2">${field('Full name', 'p_name', p.name || '', { attrs: 'maxlength="120" autocomplete="off"', ph: 'As on their NIN slip' })}${select('Role', 'p_role', ROLES(b).map((x) => [x, x]), p.role || ROLES(b)[0])}</div>
      <div class="kb1-2">${field('NIN', 'p_nin', p.nin || '', { attrs: 'inputmode="numeric" maxlength="11" autocomplete="off"', ph: '11 digits', hint: 'National Identification Number' })}${field('Phone (optional)', 'p_phone', p.phone || '', { type: 'tel', attrs: 'maxlength="20" autocomplete="off"' })}</div>
      ${field('Email (optional)', 'p_email', p.email || '', { type: 'email', attrs: 'maxlength="160" autocomplete="off"' })}
      <div class="kb1-docs">${PDOCS.map(([k, t, req]) => upRow(b, k, `${t}${req ? '' : ' (optional)'}`, p.id, p.name || 'this person')).join('')}</div></div>`;
  const r = wrap(b, 'people', co ? 'Directors' : 'Proprietor', co ? 'Add every director on the CAC records, with their NIN, NIN slip and a passport photo. Add shareholders too if you have their details.' : 'The proprietor, or each partner, with their NIN, NIN slip and a passport photo.', `
    ${people(b).map(card).join('')}
    <button type="button" class="k-btn secondary md" data-addp style="align-self:flex-start">${ic('User plus', 18)}${co ? 'Add another person' : 'Add a partner'}</button>`);
  r.bind = () => bindPeople(b);
  return r;
}
// Reads the person cards back into b.kyb.people.
function keepPeople(b, f) {
  b.kyb = { ...(b.kyb || {}), people: [...f.querySelectorAll('[data-p]')].map((c) => {
    const g = (n) => String(c.querySelector(`[name=${n}]`)?.value || '').trim();
    const old = people(b).find((p) => p.id === c.dataset.p) || {};
    return { ...old, id: c.dataset.p, name: g('p_name').replace(/\s+/g, ' '), role: g('p_role'), nin: g('p_nin').replace(/\D/g, ''), phone: g('p_phone') || null, email: g('p_email').toLowerCase() || null };
  }) };
  return b.kyb.people;
}
const savePeople = async (b) => { const { error } = await C.sb.from('enc_businesses').update({ kyb: b.kyb }).eq('id', b.id); if (error) throw error; };
function bindPeople(b) {
  const f = document.querySelector('[data-kyb]'), err = f.querySelector('[data-err]');
  f.querySelector('[data-addp]').addEventListener('click', async () => { keepPeople(b, f); b.kyb.people.push({ id: pid(), name: '', role: ROLES(b)[0], nin: '' }); C.render(); });
  f.querySelectorAll('[data-rm]').forEach((x) => x.addEventListener('click', async () => {
    keepPeople(b, f); b.kyb.people = b.kyb.people.filter((p) => p.id !== x.dataset.rm);
    try { await savePeople(b); } catch (e) { C.toast(C.friendly(e)); }
    C.render();
  }));
  bindUploads(b, f, () => { keepPeople(b, f); return savePeople(b); });
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const ps = keepPeople(b, f);
    for (const p of ps) {
      if (p.name.length < 3) return say(err, 'Enter each person’s full name.');
      if (!/^\d{11}$/.test(p.nin)) return say(err, `${p.name}’s NIN should be 11 digits.`);
      if (p.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(p.email)) return say(err, `${p.name}’s email doesn’t look right.`);
      const miss = PDOCS.filter(([k, , req]) => req && !docOf(b.id, k, p.id)).map(([, t]) => t.toLowerCase());
      if (miss.length) return say(err, `Upload ${p.name}’s ${miss.join(' and ')}.`);
    }
    if (new Set(ps.map((p) => p.nin)).size < ps.length) return say(err, 'Two people have the same NIN.');
    await busy(f, async () => { await savePeople(b); C.nav(`${B()}${b.id}/documents/`); }, err);
  });
}

// ---------- 3. Documents ----------
function docsStep(b) {
  const others = (K.docs[b.id] || []).filter((d) => d.kind === 'other' && !d.person);
  const r = wrap(b, 'documents', 'CAC documents', isCo(b) ? 'Clear scans or photos of the originals or certified true copies. PDF, JPG or PNG, up to 10 MB each.' : 'Clear scans or photos. PDF, JPG or PNG, up to 10 MB each.', `
    <div class="cd2"><div class="kb1-docs">${DOCS(b).map(([k, t, req]) => upRow(b, k, `${t}${req ? '' : ' (optional)'}`)).join('')}</div></div>
    <div class="cd2"><p class="q">Anything else (optional)</p><p class="lead">For example share certificates, CAC forms or a recent annual return.</p>
      <div class="kb1-docs">${others.map((d) => `<div class="dr1"><span class="ic">${ic('File text', 18)}</span><span class="c"><b>${esc(d.name)}</b><small>Added ${dm(d.created_at)}</small></span><span class="acts2"><button type="button" class="k-btn ghost sm" data-open="${esc(d.path)}" data-oname="${esc(d.name)}">Open</button><button type="button" class="k-btn ghost sm" data-del="${d.id}" aria-label="Remove ${esc(d.name)}">${ic('Trash', 16)}</button></span></div>`).join('')}
      <label class="k-btn secondary md" style="cursor:pointer;align-self:flex-start">${ic('Upload', 18)}Add a document<input type="file" accept="image/*,application/pdf" hidden data-up="other|"></label></div></div>`);
  r.bind = () => {
    const f = document.querySelector('[data-kyb]'), err = f.querySelector('[data-err]');
    bindUploads(b, f);
    f.querySelectorAll('[data-del]').forEach((x) => x.addEventListener('click', async () => {
      x.disabled = true;
      const d = (K.docs[b.id] || []).find((y) => y.id === x.dataset.del);
      const { error } = await C.sb.from('enc_documents').delete().eq('id', x.dataset.del);
      if (error) { x.disabled = false; return C.toast(C.friendly(error)); }
      if (d?.path) C.sb.storage.from('enc-vault').remove([d.path]);
      K.docs[b.id] = K.docs[b.id].filter((y) => y.id !== x.dataset.del); C.render();
    }));
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      const miss = DOCS(b).filter(([k, , req]) => req && !docOf(b.id, k)).map(([, t]) => t);
      if (miss.length) return say(err, `Upload the ${miss.join(', ').replace(/, ([^,]*)$/, ' and $1')}.`);
      C.nav(`${B()}${b.id}/review/`);
    });
  };
  return r;
}

// One upload row: the uploaded file with Open and Replace, or an Upload button.
function upRow(b, kind, label, person = null, who = '') {
  const d = docOf(b.id, kind, person);
  const inp = `<input type="file" accept="${kind === 'photo' || kind === 'signature' ? 'image/*' : 'image/*,application/pdf'}" hidden data-up="${kind}|${person || ''}">`;
  return `<div class="dr1"><span class="ic">${ic(kind === 'photo' ? 'Image' : kind === 'signature' ? 'Signature' : kind === 'nin' ? 'ID card' : 'File text', 18)}</span><span class="c"><b>${esc(label)}</b><small>${d ? `Uploaded ${dm(d.created_at)}` : person ? `For ${esc(who)}` : 'Not uploaded yet'}</small></span>
    ${d ? `<span class="acts2">${ic('Check circle', 18, 'ok')}<button type="button" class="k-btn ghost sm" data-open="${esc(d.path)}" data-oname="${esc(label)}">Open</button><label class="k-btn ghost sm" style="cursor:pointer">Replace${inp}</label></span>` : `<label class="k-btn secondary md" style="cursor:pointer">${ic('Upload', 16)}Upload${inp}</label>`}</div>`;
}
const NAMES = { cert: 'Certificate', memart: 'MEMART', tin: 'TIN certificate', status: 'Status report', nin: 'NIN slip', photo: 'Passport photo', signature: 'Signature' };
function bindUploads(b, f, before) {
  f.querySelectorAll('[data-open]').forEach((x) => x.addEventListener('click', () => viewDoc(x.dataset.open, x.dataset.oname, x)));
  f.querySelectorAll('[data-up]').forEach((inp) => inp.addEventListener('change', async () => {
    const file = inp.files?.[0]; if (!file) return;
    if (file.size > 10 * 1024 * 1024) return C.toast('Files up to 10 MB.');
    if (!/^(image\/|application\/pdf)/.test(file.type || '')) return C.toast('Upload a PDF, JPG or PNG.');
    const [kind, person] = inp.dataset.up.split('|');
    const lab = inp.closest('label'); lab?.setAttribute('aria-busy', 'true');
    try {
      if (before) await before();
      const p = person ? people(b).find((x) => x.id === person) : null;
      const path = `${C.D.user.id}/kyb/${b.id}/${Date.now()}-${file.name.replace(/[^\w.-]+/g, '_').slice(-80)}`;
      const up = await C.sb.storage.from('enc-vault').upload(path, file, { contentType: file.type, upsert: false }); if (up.error) throw up.error;
      const name = kind === 'other' ? file.name.slice(0, 160) : p ? `${p.name || 'Person'}, ${NAMES[kind].toLowerCase()}` : `${b.name}, ${NAMES[kind]}`;
      const folder = person ? 'Directors & shareholders' : kind === 'tin' ? 'Tax' : 'Incorporation';
      const { data, error } = await C.sb.from('enc_documents').insert({ owner_id: C.D.user.id, business_id: b.id, folder, name, path, size_bytes: file.size, mime: file.type, kind, person: person || null }).select('id, name, kind, person, path, mime, size_bytes, created_at, verified').single();
      if (error) throw error;
      // A replaced file stays in the Vault history, but the newest one is the one we check.
      K.docs[b.id] = [...(K.docs[b.id] || []), data];
      C.toast('Uploaded.'); C.render();
    } catch (e) { lab?.removeAttribute('aria-busy'); C.toast(C.friendly(e)); }
  }));
}

// ---------- 4. Review and send ----------
function review(b) {
  const co = isCo(b), ps = people(b);
  if (K.check?.id !== b.id) { K.check = { id: b.id, miss: null }; C.sb.rpc('enc_kyb_check', { p_biz: b.id }).then(({ data }) => { K.check = { id: b.id, miss: data || [] }; C.render(); }); }
  const miss = K.check?.miss;
  const r = wrap(b, 'review', 'Check and send for verification', 'Queen compares these with the CAC records. If anything doesn’t match, she’ll tell you exactly what to fix.', `
    <div class="cd2"><div class="kb1-ph"><p class="q">${esc(b.name)}</p><a class="k-btn ghost sm" href="${B()}${b.id}/details/" data-link>${ic('Edit', 16)}Edit</a></div>
      ${dt('Type', kindLabel(b))}${dt(numLabel(b), esc(`${co ? 'RC' : 'BN'} ${b.rc_number || '—'}`))}${b.kyb?.reg_date ? dt('Registered', esc(new Date(`${b.kyb.reg_date}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }))) : ''}${dt('Address', esc([b.address, b.state].filter(Boolean).join(', ') || '—'))}${b.tin ? dt('TIN', esc(b.tin)) : ''}</div>
    <div class="cd2"><div class="kb1-ph"><p class="q">${co ? 'Directors and shareholders' : 'Proprietor'}</p><a class="k-btn ghost sm" href="${B()}${b.id}/people/" data-link>${ic('Edit', 16)}Edit</a></div>
      ${ps.map((p) => `<div class="ppl"><span class="av1 s28">${esc(C.initials(p.name))}</span><span><b>${esc(p.name)}</b><small>${esc(p.role)} · NIN ${maskNin(p.nin)} · ${PDOCS.filter(([k]) => docOf(b.id, k, p.id)).length} of ${PDOCS.length} uploads</small></span></div>`).join('')}</div>
    <div class="cd2"><div class="kb1-ph"><p class="q">Documents</p><a class="k-btn ghost sm" href="${B()}${b.id}/documents/" data-link>${ic('Edit', 16)}Edit</a></div>
      ${DOCS(b).map(([k, t, req]) => `<div class="av2"><span>${esc(t)}</span><small>${docOf(b.id, k) ? 'Uploaded' : req ? 'Missing' : 'Not added'}</small></div>`).join('')}</div>
    ${miss && miss.length ? `<div class="rv1-x">${ic('Warning circle', 18)}<div><b>Add these first</b>${miss.map((x) => `<p>${esc(x.charAt(0).toUpperCase() + x.slice(1))}</p>`).join('')}</div></div>` : ''}
    <label class="ck1"><input type="checkbox" name="ok"> I’m a ${co ? 'director' : 'proprietor'} of ${esc(b.name)} or have their permission, and these documents are genuine.</label>`, { next: 'Send for verification' });
  r.bind = () => {
    const f = document.querySelector('[data-kyb]'), err = f.querySelector('[data-err]');
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!f.ok.checked) return say(err, 'Tick the box to confirm.');
      await busy(f, async () => {
        const { data, error } = await C.sb.rpc('enc_kyb_submit', { p_biz: b.id });
        if (error) throw error;
        if (!data?.ok) { K.check = { id: b.id, miss: data?.missing || [] }; C.render(); return; }
        Object.assign(b, { kyb_status: 'submitted', kyb_submitted_at: new Date().toISOString(), kyb_note: null, registered: true });
        K.check = null; C.toast('Sent. Queen is on it.'); C.nav(`${B()}${b.id}/`);
      }, err);
    });
  };
  return r;
}

// ---------- Status ----------
function status(b) {
  const s = b.kyb_status, co = isCo(b);
  const head = { submitted: ['Clock', `We’re verifying ${b.name}`, 'Queen is checking the documents against the CAC records, usually within 1 working day. We’ll email you when it’s done.'],
    approved: ['Badge check', `${b.name} is verified`, 'Its documents are in your Vault, and everything on Encirco is open for it.'],
    needs_info: ['Warning circle', `One thing before we verify ${b.name}`, b.kyb_note || 'Queen needs a little more.'],
    rejected: ['Close', `We couldn’t verify ${b.name}`, b.kyb_note || 'The documents didn’t match the CAC records.'] }[s] || ['Clock', b.name, ''];
  const tl = [['done', 'Details and documents sent', b.kyb_submitted_at ? dm(b.kyb_submitted_at) : ''], [s === 'submitted' ? 'now' : 'done', 'Queen checks them with the CAC', s === 'submitted' ? 'Usually within 1 working day' : b.kyb_reviewed_at ? dm(b.kyb_reviewed_at) : ''], [s === 'approved' ? 'done' : s === 'submitted' ? 'wait' : 'warn', s === 'approved' ? 'Verified' : s === 'submitted' ? 'Verified, filings open' : s === 'needs_info' ? 'Waiting on you' : 'Not verified', '']];
  const tiles = s === 'approved'
    ? `<p class="rg-next">What most businesses do next</p><div class="nx1"><a class="k-tile" href="${C.BASE}bank-accounts/new/" data-link>${ic('Bank', 18)}Bank account</a><a class="k-tile" href="${C.BASE}scuml/new/" data-link>${ic('Shield', 18)}Get SCUML</a><a class="k-tile" href="${C.BASE}vault/" data-link>${ic('Vault', 18)}See documents</a></div>`
    : s === 'submitted' ? `<p class="rg-next">While you wait</p><div class="nx1"><a class="k-tile" href="${C.BASE}compass/" data-link>${ic('Sparkle', 18)}Ask Compass</a><a class="k-tile" href="${C.BASE}support/" data-link>${ic('Chat', 18)}Talk to Queen</a></div>
      ${note('Lock', `The Vault, Invoices, Business email, annual returns, SCUML, bank accounts and changes for ${esc(b.name)} open once it’s verified.`)}` : '';
  return {
    crumbs: [['Registrations', `${C.BASE}registrations/`], [b.name]],
    html: `<div class="fl1 wide rg1"><div class="fm1"><span class="okb${s === 'approved' ? '' : ' kb1-' + s}">${ic(head[0], 28)}</span><h1>${esc(head[1])}</h1><p class="kb1-sub">${esc(head[2])}</p>
      <div class="cd2 rg-card"><div class="rg-dl">${dt('Type', kindLabel(b))}${dt(numLabel(b), esc(`${co ? 'RC' : 'BN'} ${b.rc_number || '—'}`))}${dt(co ? 'Directors' : 'Proprietor', esc(people(b).map((p) => p.name).join(', ') || '—'))}</div>
        <div class="tl1">${tl.map(([st, t, sub]) => `<div class="${st}">${ic(st === 'done' ? 'Check circle' : st === 'now' ? 'Spinner' : st === 'warn' ? 'Warning circle' : 'Clock', 20)}<span><b>${esc(t)}</b><small>${esc(sub)}</small></span></div>`).join('')}</div>
        ${tiles}</div>
      <div class="acts1"><span class="sp"></span>${['needs_info', 'rejected'].includes(s) ? `<button class="k-btn secondary md" type="button" data-queen="${esc(b.name)}">${ic('Chat', 18)}Message Queen</button><a class="k-btn brand md" href="${B()}${b.id}/${s === 'needs_info' ? 'review' : 'details'}/" data-link>Fix and resend</a>` : `<a class="k-btn secondary md" href="${C.BASE}registrations/" data-link>Done</a>`}</div></div><aside class="sd1">${hand()}</aside></div>`,
  };
}

// ---------- helpers ----------
function say(err, t, el) { err.textContent = t; el?.focus?.(); return false; }
async function busy(f, fn, err) {
  const b = f.querySelector('button[type=submit]'); b.disabled = true; b.setAttribute('aria-busy', 'true'); err.textContent = '';
  try { await fn(); } catch (e) { err.textContent = C.friendly(e); } finally { if (b.isConnected) { b.disabled = false; b.removeAttribute('aria-busy'); } }
}
