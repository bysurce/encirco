// Admin · Business verifications (KYB). Businesses registered before Encirco and brought in by their owners
// (v1-kyb.js): check the RC or BN number, the directors' NIN slips and photos and the CAC documents, then approve,
// ask for something more, or reject (enc_kyb_review). Approving opens every product for that business.
import { FLOW_ROUTES } from './flows.js';
import { opsKit } from './f-ops.js';

const { B, C, W, sb, esc, di, friendly, shell, view, head, short, age } = opsKit;
const TABS = [['submitted', 'To review'], ['needs_info', 'Waiting on customer'], ['approved', 'Verified'], ['rejected', 'Not verified']];
const DOCN = { cert: 'Certificate', memart: 'MEMART', tin: 'TIN certificate', status: 'Status report', other: 'Other', nin: 'NIN slip', photo: 'Passport photo', signature: 'Signature' };
const co = (b) => b.kind !== 'business_name';
const num = (b) => (b.rc_number ? `${co(b) ? 'RC' : 'BN'} ${b.rc_number}` : 'No number');
const pl = (c, t) => `<span class="opp-pl ${c}">${esc(t)}</span>`;
const ST = { submitted: ['b', 'To review'], needs_info: ['a', 'Waiting on customer'], approved: ['g', 'Verified'], rejected: ['r', 'Not verified'], draft: ['', 'Draft'] };

const CSS = '.op-kvs{display:flex;flex-direction:column;gap:8px;margin:12px 0}.op-h3{font-size:14px;font-weight:600;margin:18px 0 10px}.op-kyb-f{display:flex;flex-direction:column;gap:12px;margin-top:18px;padding-top:16px;border-top:1px solid var(--ln)}.op-kyb-f label{display:flex;flex-direction:column;gap:6px;font-size:13px;font-weight:500}.op-kyb-f small{font-weight:400;color:var(--m)}.op-kyb-f textarea,.op-kyb-f input{border:1px solid var(--ln);border-radius:8px;padding:8px 10px;font:inherit;font-size:14px;background:var(--cd);color:var(--k)}.op-kyb-f input{height:36px;max-width:220px}';
function css() { if (document.getElementById('op-kyb-css')) return; const st = document.createElement('style'); st.id = 'op-kyb-css'; st.textContent = CSS; document.head.append(st); }
async function page(id) {
  css();
  const tab = new URLSearchParams(location.search).get('t') || 'submitted';
  const { data, error } = await sb.from('enc_businesses').select('*').not('kyb_status', 'is', null).neq('kyb_status', 'draft').order('kyb_submitted_at', { ascending: true }).limit(500);
  if (error) throw error;
  const all = data || [];
  W.opKyb = all.filter((b) => b.kyb_status === 'submitted').length;
  const list = all.filter((b) => b.kyb_status === tab);
  const cur = all.find((b) => b.id === id) || (id ? null : list[0]);
  let panel = `<div class="op-card"><p class="op-empty">${id ? 'Business not found.' : 'Nothing here.'}</p></div>`;
  if (cur) {
    const [{ data: docs }, { data: owner }] = await Promise.all([
      sb.from('enc_documents').select('id, name, kind, person, path, mime, created_at, verified').eq('business_id', cur.id).is('filing_id', null).order('created_at'),
      sb.rpc('enc_admin_customers').then((r) => ({ data: (r.data || []).find((u) => u.user_id === cur.owner_id) })),
    ]);
    const latest = (kind, person = null) => (docs || []).filter((d) => d.kind === kind && (d.person || null) === person).slice(-1)[0];
    const urls = new Map(await Promise.all((docs || []).map(async (d) => [d.id, (await sb.storage.from('enc-vault').createSignedUrl(d.path, 900)).data?.signedUrl || null])));
    const fig = (d, label) => `<figure><div class="im">${!d ? 'Not uploaded' : urls.get(d.id) && /^image\//.test(d.mime || '') ? `<a href="${esc(urls.get(d.id))}" target="_blank" rel="noopener"><img src="${esc(urls.get(d.id))}" alt="${esc(label)}"></a>` : urls.get(d.id) ? `<a href="${esc(urls.get(d.id))}" target="_blank" rel="noopener">Open PDF</a>` : 'No file'}</div><b>${esc(label)}</b><small>${d ? `${esc(d.name)} · ${short(d.created_at)}` : '—'}</small></figure>`;
    const people = Array.isArray(cur.kyb?.people) ? cur.kyb.people : [];
    const need = co(cur) ? ['cert', 'memart', 'tin', 'status'] : ['cert', 'status', 'tin'];
    const others = (docs || []).filter((d) => d.kind === 'other' && !d.person);
    const open = cur.kyb_status === 'submitted' || cur.kyb_status === 'needs_info';
    panel = `<div class="op-card">${head(esc(cur.name), `${co(cur) ? 'Limited company' : 'Business name'} · ${esc(num(cur))} · sent ${cur.kyb_submitted_at ? `${short(cur.kyb_submitted_at)}, ${age(cur.kyb_submitted_at)} ago` : '—'}`, pl(...ST[cur.kyb_status]))}
      ${cur.kyb?.duplicate_rc ? `<div class="op-ban grey">${di('alert', 16)}<span>This ${co(cur) ? 'RC' : 'BN'} number is already on another verified account. Check who owns it before approving.</span></div>` : ''}
      <div class="op-ban grey">${di('info', 16)}<span>Look the number up on the CAC public search and check the name, type, date and directors match. NIN isn’t checked against NIMC automatically; compare the NIN slips and photos by eye.</span></div>
      <div class="op-kvs">${[['Owner', owner ? `${esc(owner.full_name || '')} · ${esc(owner.email || '')}` : '—'], ['Registered name', esc(cur.name)], [co(cur) ? 'RC number' : 'BN number', esc(cur.rc_number || '—')], ['Date registered', esc(cur.kyb?.reg_date || '—')], ['Address', esc([cur.address, cur.state].filter(Boolean).join(', ') || '—')], ['TIN', esc(cur.tin || '—')]].map(([k, v]) => `<div class="op-kv"><span>${k}</span><span>${v}</span></div>`).join('')}</div>
      <h3 class="op-h3">Documents</h3><div class="op-ph">${need.map((k) => fig(latest(k), DOCN[k])).join('')}${others.map((d) => fig(d, d.name)).join('')}</div>
      <h3 class="op-h3">${co(cur) ? 'Directors and shareholders' : 'Proprietor'}</h3>
      ${people.map((p) => `<div class="op-kvs">${[['Name', esc(p.name || '—')], ['Role', esc(p.role || '—')], ['NIN', esc(p.nin || '—')], ['Phone', esc(p.phone || '—')], ['Email', esc(p.email || '—')]].map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('')}</div><div class="op-ph">${['nin', 'photo', 'signature'].map((k) => fig(latest(k, p.id), DOCN[k])).join('')}</div>`).join('') || '<p class="op-empty">No people added.</p>'}
      ${cur.kyb_note ? `<div class="op-ban grey">${di('message', 16)}<span>Last note to the customer: ${esc(cur.kyb_note)}</span></div>` : ''}
      ${open ? `<form class="op-kyb-f" data-kybf="${cur.id}"><label>Note to the customer <small>(needed to ask for more or reject; they see it in the app and by email)</small><textarea name="note" rows="3" maxlength="600" placeholder="e.g. The MEMART is cut off on page 2. Please upload a full copy."></textarea></label>
        <label>Confirm the ${co(cur) ? 'RC' : 'BN'} number from the CAC search <input name="rc" value="${esc(cur.rc_number || '')}" inputmode="numeric" maxlength="12"></label>
        <div class="op-bar" style="justify-content:flex-end"><button class="b b-line b-sm" type="button" data-kyb="reject">Reject</button><button class="b b-line b-sm" type="button" data-kyb="needs_info">Ask for more</button><button class="b b-blue b-sm" type="button" data-kyb="approve">Approve and verify</button></div></form>` : ''}</div>`;
  }
  shell('kyb', [['Business verifications', cur ? `${B()}kyb/` : ''], ...(cur ? [[cur.name]] : [])], `${head('Business verifications', 'Businesses registered before Encirco. Approve to open every product for them.')}
    <nav class="op-tabs">${TABS.map(([k, t]) => `<a href="${B()}kyb/?t=${k}" data-link${k === tab ? ' aria-current="page"' : ''}>${t}<span>${all.filter((b) => b.kyb_status === k).length}</span></a>`).join('')}</nav>
    <div class="op-kyc"><div class="op-q">${list.map((b) => `<a href="${B()}kyb/${b.id}/?t=${tab}" data-link${b === cur ? ' aria-current="page"' : ''}><span class="op-av l">${esc((b.name || '?').split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase())}</span><span><b>${esc(b.name)}</b><small>${esc(num(b))} · ${b.kyb_submitted_at ? `${age(b.kyb_submitted_at)} ago` : ''}</small></span></a>`).join('') || '<p class="op-empty">All clear.</p>'}</div><div>${panel}</div></div>`, 'case');
}

FLOW_ROUTES.unshift(
  [/^\/dashboard\/ops\/kyb\/?$/, () => view('kyb', () => page()), 'more'],
  [/^\/dashboard\/ops\/kyb\/([0-9a-f-]{36})\/?$/, (id) => view('kyb', () => page(id)), 'more'],
);

document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-kyb]'); if (!b || !/\/dashboard\/ops\/kyb\b/.test(location.pathname)) return;
  const f = b.closest('[data-kybf]'), decision = b.dataset.kyb, note = f.note.value.trim(), rc = f.rc.value.replace(/\D/g, '');
  if (decision !== 'approve' && note.length < 5) { C().toast('Write a note saying what the customer needs to do.'); return f.note.focus(); }
  if (decision === 'approve' && !/^\d{4,9}$/.test(rc)) { C().toast('Enter the number as shown on the CAC search.'); return f.rc.focus(); }
  f.querySelectorAll('button').forEach((x) => { x.disabled = true; });
  try {
    const { error } = await sb.rpc('enc_kyb_review', { p_biz: f.dataset.kybf, p_decision: decision, p_note: note || null, p_rc: rc || null });
    if (error) throw error;
    C().toast(decision === 'approve' ? 'Verified. The customer has been emailed.' : decision === 'needs_info' ? 'Sent to the customer.' : 'Rejected. The customer has been emailed.');
    W.opSoft = true; C().go(`${B()}kyb/`);
  } catch (err) { f.querySelectorAll('button').forEach((x) => { x.disabled = false; }); C().toast(friendly(err)); }
});
