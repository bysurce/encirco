// Shared helpers for filings about an existing company (Flow 06): what Encirco knows about the company from its own
// filings, resolutions and signatures, payment, and the after-filing pages.
import { kit } from './flows.js';
import { ai } from './f-ai.js';

const { sb, esc, di, money, dmy, clock, dlong, title, sel, W, spin, saveDraft, loadFiling, paint, payMethods, friendly } = kit;
export const C = () => kit.C;
export const $ = (s, el = document) => el.querySelector(s);
export const onT = () => /\/dashboard\/t\//.test(location.pathname);
export const repaint = (st) => (onT() ? ai.paint() : paint(st.step));
export const bizOf = (st) => { const D = C().D; return D.businesses?.find((b) => b.id === (st.d.biz || st.f.business_id)) || D.biz || D.businesses?.find((b) => b.kind !== 'business_name') || null; };
// Title-case only names typed all in capitals (CAC style); keep the customer's own casing otherwise ("Ada QA Stores").
export const shortCo = (n) => { const v = String(n || ''); return (v === v.toUpperCase() ? title(v) : v).replace(/ Limited$/i, ' Ltd'); };
export const rcTxt = (rc) => (rc ? (/^[a-z]/i.test(rc) ? String(rc).toUpperCase() : `RC ${rc}`) : '');
export const pctOf = (n, t) => (t ? Math.round((n / t) * 1000) / 10 : 0);
export const num = (v) => Number(String(v ?? '').replace(/[^\d.]/g, '')) || 0;
export const fmt = (n) => Number(n || 0).toLocaleString('en-NG');
export const dateIn = (name, val, attrs = '') => `<div class="dk-in">${di('calendar', 16)}<input type="date" name="${name}" value="${esc(val || '')}" ${attrs}></div>`;

// ---------- What Encirco knows about the company ----------
const cache = new Map();
export function facts(st) {
  const biz = bizOf(st), key = biz?.id || '-';
  const hit = cache.get(key);
  if (hit && hit !== 'loading') return hit;
  if (!hit) {
    cache.set(key, 'loading');
    load(biz).catch(() => blank(biz)).then((v) => {
      cache.set(key, v);
      if (W.cur === st && !document.activeElement?.matches?.('input, textarea, select')) repaint(st);
    });
  }
  return null;
}
export const forget = () => cache.clear();
function blank(biz) {
  const D = C().D;
  return { name: biz?.name || D.profile.workspace_name || '', rc: biz?.rc_number || '', incorporated: null, directors: D.profile.full_name ? [{ name: D.profile.full_name, role: 'Director', since: null }] : [], shareholders: [], capital: 0, shares: 0, address: '', arFiled: {}, source: '' };
}
async function load(biz) {
  let q = sb.from('enc_filings').select('id, filing_slug, status, data, rc_number, submitted_at, updated_at, business_id')
    .in('filing_slug', ['company', 'annual-returns', 'change-of-directors', 'change-of-address', 'share-capital']).order('updated_at', { ascending: true }).limit(100);
  if (biz) q = q.eq('business_id', biz.id);
  const { data, error } = await q; if (error) throw error;
  const rows = data || [];
  const co = rows.find((r) => r.filing_slug === 'company' && r.status === 'approved') || [...rows].reverse().find((r) => r.filing_slug === 'company');
  const f = blank(biz);
  if (co) {
    const d = co.data || {};
    const since = co.status === 'approved' ? co.updated_at : null;
    f.name = d.reserved_name || f.name; f.rc = co.rc_number || f.rc; f.incorporated = since; f.source = co.status === 'approved' ? 'filing' : '';
    if (d.directors?.length) f.directors = d.directors.map((x) => ({ name: `${x.first || ''} ${x.last || ''}`.trim(), role: x.role || 'Director', since }));
    f.shares = Number(String(d.shares || '').replace(/\D/g, '')) || 0;
    f.capital = Number(String(d.share_capital || '').replace(/\D/g, '')) || f.shares;
    if (d.shareholders?.length) f.shareholders = d.shareholders.map((s) => ({ name: s.name, shares: Number(s.shares) || 0 }));
    const a = d.address || {};
    f.address = a.mode === 'virtual' ? 'Encirco virtual office, Lagos' : [a.street, a.city, a.lga, a.state].filter(Boolean).join(', ');
  }
  for (const r of rows.filter((x) => x.status === 'approved' && x.filing_slug !== 'company')) {
    const d = r.data || {};
    if (r.filing_slug === 'change-of-directors') {
      const gone = new Set((d.current || []).filter((x) => x.action === 'remove').map((x) => x.name));
      f.directors = [...f.directors.filter((x) => !gone.has(x.name)), ...(d.appoint || []).map((x) => ({ name: `${x.first} ${x.last}`.trim(), role: 'Director', since: d.effective || r.updated_at }))];
    }
    if (r.filing_slug === 'change-of-address' && d.new?.street) f.address = [d.new.street, d.new.area, d.new.state].filter(Boolean).join(', ');
    if (r.filing_slug === 'share-capital') { f.capital = num(d.new_capital) || f.capital; if (d.after?.length) f.shareholders = d.after.map((s) => ({ name: s.name, shares: s.shares })); f.shares = f.shareholders.reduce((s, x) => s + x.shares, 0) || f.shares; }
  }
  for (const r of rows.filter((x) => x.filing_slug === 'annual-returns' && ['submitted', 'in_review', 'approved'].includes(x.status))) for (const y of r.data?.years || []) f.arFiled[y] = { at: r.updated_at, done: r.status === 'approved' };
  return f;
}

// ---------- Company picker ----------
export function companyField(st, f) {
  const D = C().D;
  const list = (D.businesses || []).filter((b) => b.kind !== 'business_name');
  const cur = bizOf(st);
  const label = (b) => `${shortCo(b.id === cur?.id && f?.name ? f.name : b.name)}${(b.id === cur?.id ? f?.rc || b.rc_number : b.rc_number) ? ` · ${rcTxt(b.id === cur?.id ? f?.rc || b.rc_number : b.rc_number)}` : ''}`;
  if (!list.length) return `<div class="dk-in" style="color:var(--m)">${di('building', 16)}<span style="flex:1">${esc(f?.name ? shortCo(f.name) : 'Your company')}</span></div>`;
  return `<div class="dk-in">${di('building', 16)}<select name="biz" data-bz="biz" aria-label="Company">${list.map((b) => `<option value="${b.id}"${b.id === cur?.id ? ' selected' : ''}>${esc(label(b))}</option>`).join('')}</select>${di('updown', 14)}</div>`;
}

// ---------- Resolutions and signatures ----------
export function me(people) {
  const n = (C().D.profile.full_name || '').trim().toLowerCase();
  return people.find((p) => p.name.trim().toLowerCase() === n) || people[0];
}
export function resolutionDoc(f, heading, paras) {
  return `<div class="dk-card tm-doc" style="gap:10px;padding:20px"><span style="font-size:11px;line-height:16px;font-weight:500;letter-spacing:.04em;color:var(--m)">${esc(String(f?.name || 'THE COMPANY').toUpperCase())}${f?.rc ? ` · ${esc(rcTxt(f.rc))}` : ''}</span><b style="font-size:18px;line-height:24px;font-weight:500">${esc(heading)}</b>${paras.map((p) => `<p style="margin:0;font-size:15px;line-height:22px">${esc(p)}</p>`).join('')}</div>`;
}
export function signedCopy(st) { return st.docs.filter((x) => x.kind === 'resolution').pop(); }
export function signCard(st, people) {
  const sig = st.d.sign || {};
  const mine = me(people);
  const copy = signedCopy(st);
  return `<div class="dk-card" style="gap:10px"><b style="font-size:15px;line-height:22px;font-weight:500">Signatures</b>
    ${people.map((p) => {
      const s = sig[p.name];
      const isMe = p === mine;
      const done = s || (!isMe && copy);
      return `<div style="display:flex;align-items:center;gap:10px">${done ? di('checkc', 18, 'dk-green') : di('clock', 18)}<span style="display:flex;flex-direction:column;gap:1px;flex:1;min-width:0"><span style="font-size:15px;line-height:22px">${esc(p.name)}</span><small style="font-size:14px;line-height:20px;color:var(--m)">${s ? `Signed ${dmy(s.at)}, ${clock(s.at)}` : !isMe && copy ? 'On the signed copy you uploaded' : isMe ? 'Your signature' : 'Needs to sign, print it, or upload their signed copy'}</small></span>${isMe && !s ? `<button class="b b-dark b-sm" type="button" data-bz="sign" data-n="${esc(p.name)}">Sign as ${esc(p.name.split(' ')[0])}</button>` : ''}</div>`;
    }).join('')}
    <div style="display:flex;gap:8px;flex-wrap:wrap;padding-top:4px"><button class="b b-line b-sm" type="button" data-bz="print">${di('download', 14)}Print or save as PDF</button>${copy ? `<span style="display:inline-flex;align-items:center;gap:6px;font-size:14px;color:var(--m)">${di('file', 14)}${esc(copy.name)}<button class="dk-icb" type="button" data-bz="delcopy" data-doc="${copy.id}" aria-label="Remove signed copy">${di('trash', 16)}</button></span>` : `<label class="b b-line b-sm" style="cursor:pointer">${di('upload', 14)}Upload signed copy<input type="file" accept="application/pdf,image/png,image/jpeg" data-bzup="resolution" style="position:absolute;opacity:0;width:1px;height:1px"></label>`}</div></div>`;
}
export const isSigned = (st, people) => !!(st.d.sign || {})[me(people)?.name];

// ---------- Payment ----------
export function payCard(st, total) {
  const ps = st.f.payment_status;
  return ps === 'unpaid' ? `<div class="rv-card"><div class="h"><span>Pay with</span></div>${payMethods(st)}<p class="dk-hint" style="margin:0">Card and transfer payments aren’t automatic yet: we send a secure link or account details, then confirm when it lands.</p></div>`
    : `<div class="pm-list"><div class="pm"><span class="dk-tile">${di(ps === 'paid' ? 'checkc' : 'clock', 18)}</span><span class="t"><b>${ps === 'paid' ? `Paid ${money(st.f.amount_ngn || total)}` : `Payment requested · ${money(st.f.amount_ngn || total)}`}</b><small>${ps === 'paid' ? 'Confirmed' : `By ${esc(st.f.payment_method || 'transfer')} · Encirco confirms it by email`}</small></span></div></div>`;
}
export async function submitAndPay(st, method) {
  if (st.f.payment_status === 'unpaid') {
    st.d.pay_method = method || 'transfer'; await saveDraft(st);
    const { error } = await sb.rpc('enc_request_payment', { p_filing: st.f.id, p_method: st.d.pay_method }); if (error) throw error;
  }
  const { error } = await sb.rpc('enc_submit_filing', { p_filing: st.f.id }); if (error) throw error;
  W.cur = await loadFiling(st.f.id, true);
  const row = C().D.filings.find((x) => x.id === st.f.id); if (row) row.status = 'submitted';
  forget();
}
export const vat = (n) => Math.round(n * 1.075) - n;
export const rvCard = (h, href, rows) => `<div class="rv-card"><div class="h"><span>${h}</span>${href ? `<a href="${href}" data-link>Edit</a>` : ''}</div>${rows.map(([k, v]) => `<div class="dk-kv"><span>${esc(k)}</span><span>${esc(v || '—')}</span></div>`).join('')}</div>`;

// ---------- After filing ----------
export function tracker(st, { name, crumb, what, agency = 'CAC' }) {
  const f = st.f, paid = f.payment_status === 'paid';
  const ev = (k) => st.ev.filter((e) => e.kind === k).pop();
  const filed = ev('filed') || (f.registry_ref ? { created_at: f.updated_at } : null);
  const q = f.status === 'query';
  const rows = [
    ...(paid ? [] : [['now', 'Payment requested', `Waiting for your ${f.payment_method || ''} payment to land`]]),
    ['done', 'Submitted to Encirco', `${dmy(f.submitted_at || f.updated_at)}, ${clock(f.submitted_at || f.updated_at)}`],
    [filed ? 'done' : paid ? 'now' : 'todo', `Filed with ${agency}`, filed ? `${f.registry_ref ? `Ref ${f.registry_ref} · ` : ''}${dmy(filed.created_at)}` : 'Within 1 working day of payment'],
    [q ? 'bad' : filed ? 'now' : 'todo', q ? `${agency} asked a question` : `${agency} updates the register`, q ? 'Needs your answer below' : 'Usually 1–5 working days'],
  ];
  return `${kit.top([['Filings', C().BASE + 'filings/'], [crumb]], `<a class="dk-ask" href="${C().BASE}ask/" data-link>${di('spark', 15)}Ask Encirco</a>`)}${kit.ph(name, C().BASE + 'filings/')}<div class="trk">${q ? `<span class="pl a">${di('alert', 14)}Needs you</span>` : `<span class="pl b">${di('clock', 14)}${filed ? `With ${agency}` : 'With Encirco'}</span>`}<h1>${esc(what)}</h1>
    <p>${f.registry_ref ? `Reference ${esc(f.registry_ref)}` : `Ref ENC-${f.id.slice(0, 8).toUpperCase()}`}</p>
    <div class="dk-card">${rows.map(([s, t, sub]) => `<div class="tl-r ${s}">${kit.tlIcon(s)}<span class="t"><b>${esc(t)}</b><small>${esc(sub)}</small></span></div>`).join('')}</div>
    ${q ? `<form class="dk-card" data-answer style="gap:12px;padding:16px 20px"><b class="dk-h2">${di('message', 16)} ${esc(f.query_text || `${agency} asked for more information`)}</b><div class="dk-in"><textarea name="answer" rows="3" maxlength="2000" required placeholder="Your answer"></textarea></div><div class="wz-foot" style="padding:0"><span class="sp"></span><span class="msg" data-wmsg role="alert"></span><button class="b b-dark" type="submit">Send to Encirco</button></div></form>` : ''}</div>`;
}
export function donePage(st, { name, crumb, head, text, rows }) {
  const f = st.f;
  const doc = st.docs.filter((x) => x.folder === 'Certificates' || /receipt|status|certificate/i.test(x.kind || '')).pop();
  return `${kit.top([['Filings', C().BASE + 'filings/'], [crumb]])}${kit.ph(name, C().BASE + 'filings/')}<div class="trk" style="width:640px;gap:18px"><span style="display:grid;place-items:center;width:56px;height:56px;border-radius:28px;background:var(--grbg);color:var(--gr)">${di('check', 26)}</span><h1>${esc(head)}</h1><p style="margin:-8px 0 0">${esc(text)}</p>
    <div class="dk-card" style="gap:10px;padding:20px">${rows.filter(([, v]) => v).map(([k, v, mono]) => `<div class="dk-kv"><span>${esc(k)}</span><span${mono ? ' style="font:12px/20px ui-monospace,SFMono-Regular,Menlo,monospace"' : ''}>${esc(v)}</span></div>`).join('')}</div>
    <div style="display:flex;gap:8px">${doc ? `<button class="b b-line" type="button" data-w="opendoc" data-path="${esc(doc.path || '')}">${di('download', 16)}Download ${/receipt/i.test(doc.name) ? 'receipt' : 'document'}</button>` : ''}<a class="b b-dark" href="${C().BASE}filings/" data-link>Back to Filings</a></div></div>`;
}
export const paidTxt = (f) => (f.payment_status === 'paid' ? `${money(f.amount_ngn)}${f.payment_method ? ` by ${f.payment_method}` : ''}` : '');
export const doneAt = (st) => st.ev.filter((e) => e.kind === 'approved').pop()?.created_at || st.f.updated_at;

// ---------- Printing a drafted document ----------
export function printDoc(html, ttl) {
  const w = window.open('', '_blank', 'noopener=no');
  if (!w) return C().toast('Allow pop-ups to print the resolution.');
  w.document.write(`<!doctype html><meta charset="utf-8"><title>${esc(ttl)}</title><style>body{font:15px/1.6 Georgia,serif;max-width:640px;margin:48px auto;padding:0 24px;color:#111}b{display:block;font-size:20px;margin:8px 0 16px}span{font:11px/1.4 sans-serif;letter-spacing:.06em;color:#555}.sig{margin-top:56px;display:grid;grid-template-columns:1fr 1fr;gap:40px 32px}.sig div{border-top:1px solid #111;padding-top:6px;font:13px sans-serif}</style>${html}`);
  w.document.close(); w.focus(); w.print();
}

// ---------- Shared events ----------
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-bz]');
  const st = W.cur;
  if (!b || !st || !st.f || !st.bz) return;
  const a = b.dataset.bz;
  if (a === 'sign') { st.d.sign = { ...(st.d.sign || {}), [b.dataset.n]: { name: b.dataset.n, at: new Date().toISOString() } }; st.bz.keep?.(st); try { await saveDraft(st); } catch (err) { return C().toast(friendly(err)); } return repaint(st); }
  if (a === 'print') { const doc = $('.tm-doc'); if (!doc) return; const people = st.bz.people?.(st) || []; return printDoc(`${doc.innerHTML}<div class="sig">${people.map((p) => `<div>${esc(p.name)}<br>${esc(p.role || 'Director')}</div>`).join('')}</div>`, 'Resolution'); }
  if (a === 'delcopy') {
    const doc = st.docs.find((x) => x.id === b.dataset.doc); if (!doc) return;
    const { error } = await sb.from('enc_documents').delete().eq('id', doc.id); if (error) return C().toast(friendly(error));
    if (doc.path) await sb.storage.from('enc-vault').remove([doc.path]);
    st.docs = st.docs.filter((x) => x !== doc); return repaint(st);
  }
});
document.addEventListener('change', async (e) => {
  const t = e.target, st = W.cur;
  if (!st?.bz) return;
  if (t.matches('[data-bz=biz]')) { st.bz.keep?.(st); st.d = { ...st.d, biz: t.value }; st.f.business_id = t.value; st.bz.reset?.(st); if (st.f.id) saveDraft(st).catch(() => {}); return repaint(st); }
  if (!t.matches('[data-bzup]')) return;
  const file = t.files[0]; if (!file) return;
  if (file.size > 10485760) return C().toast('That file is over 10 MB.');
  const ext = { 'application/pdf': 'pdf', 'image/png': 'png', 'image/jpeg': 'jpg' }[file.type]; if (!ext) return C().toast('Upload a PDF, JPG or PNG.');
  st.bz.keep?.(st);
  const lab = t.closest('label'); if (lab) lab.innerHTML = `${spin(14)}Uploading…`;
  try {
    const kind = t.dataset.bzup;
    const path = `${C().D.user.id}/filings/${st.f.id}/${kind}-${Date.now()}.${ext}`;
    const up = await sb.storage.from('enc-vault').upload(path, file, { contentType: file.type }); if (up.error) throw up.error;
    const { data, error } = await sb.from('enc_documents').insert({ filing_id: st.f.id, business_id: st.f.business_id, folder: 'Company documents', name: file.name.slice(0, 200), path, size_bytes: file.size, mime: file.type, kind }).select('id, name, kind, person, size_bytes, mime, path, verified, folder, created_at').single();
    if (error) throw error;
    st.docs.push(data); await saveDraft(st).catch(() => {});
  } catch (err) { C().toast(friendly(err)); }
  repaint(st);
});

// ---------- Starting an AI task from Ask ----------
export async function startTask(slug, data, ttl, btn) {
  const D = C().D;
  try {
    const { data: row, error } = await sb.from('enc_filings').insert({ filing_slug: slug, status: 'draft', mode: 'ai', step: 'name', data, business_id: D.biz?.id || null, title: ttl })
      .select('id, business_id, filing_slug, status, notes, title, mode, step, payment_status, created_at, updated_at, filing_prices:enc_filing_prices(service,total_ngn,gov_fee_ngn,encirco_fee_ngn,vat_ngn,typical_time), businesses:enc_businesses(name)').single();
    if (error) throw error;
    D.filings.unshift(row);
    C().go(`${C().BASE}t/${row.id}/`);
  } catch (err) { if (btn) btn.disabled = false; C().toast(friendly(err)); }
}
export { sb, esc, di, money, dmy, clock, dlong, title, sel, W, spin, saveDraft, paint, friendly, ai };
