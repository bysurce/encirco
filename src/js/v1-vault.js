// V1 · Vault (Figma Archive 398:1689, brought back 21 Dec 2026): every document for your businesses in one list.
// Certificates, TIN slips, status reports and MEMARTs the team uploads on approval land here, next to the IDs
// and signatures people uploaded for their filings. You can upload your own too.
let C;
export function install(ctx) { C = ctx; C.ROUTES.vault = route; }

const V = { docs: null, loading: false };
const B = () => `${C.BASE}vault/`;
const CERT = ['cert', 'cac', 'tin_slip', 'certificate', 'status', 'memart', 'tin', 'scuml', 'trademark', 'share_cert', 'licence', 'permit'];
const IDS = ['nin', 'photo', 'signature', 'id', 'passport', 'nin_slip', 'owner_id'];
const TABS = [['all', 'All'], ['certs', 'Certificates'], ['ids', 'IDs'], ['filings', 'Filings']];
const tabOf = (d) => (CERT.includes(d.kind) ? 'certs' : IDS.includes(d.kind) ? 'ids' : d.filing_id ? 'filings' : 'other');
const ICON = { certs: 'Certificate', ids: 'ID card', filings: 'File text', other: 'File' };

async function load() {
  if (V.loading) return; V.loading = true;
  try {
    const { data, error } = await C.sb.from('enc_documents').select('id, owner_id, name, kind, folder, path, mime, size_bytes, verified, person, business_id, filing_id, created_at').not('path', 'is', null).order('created_at', { ascending: false }).limit(500);
    if (error) throw error;
    const bz = new Set(C.D.biz.map((b) => b.id)), fz = new Set(C.D.filings.map((f) => f.id));
    V.docs = (data || []).filter((d) => d.owner_id === C.D.user.id || bz.has(d.business_id) || fz.has(d.filing_id));
  } catch (e) { V.docs = V.docs || []; C.toast(C.friendly(e)); }
  V.loading = false; C.render();
}

const bizOf = (d) => d.business_id || C.D.filings.find((f) => f.id === d.filing_id)?.business_id || null;
const bizName = (d) => C.D.biz.find((b) => b.id === bizOf(d))?.name || 'All businesses';
const fileType = (d) => (/pdf/i.test(d.mime || d.path || '') ? 'PDF' : /png/i.test(d.mime || d.path) ? 'PNG' : /jpe?g/i.test(d.mime || d.path) ? 'JPG' : /webp/i.test(d.mime || d.path) ? 'WEBP' : 'File');
const size = (n) => (!n ? '' : n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
const added = (s) => new Date(s).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const clean = (n) => String(n || 'Document').replace(/\.(pdf|png|jpe?g|webp|heic)$/i, '').replace(/\b(nin|bvn|cac|rc|bn|tin|scuml|memart)\b/gi, (w) => w.toUpperCase()).replace(/^./, (c) => c.toUpperCase());
const tag = (d) => (d.verified ? (CERT.includes(d.kind) ? '<span class="k-pill green">From CAC</span>' : '<span class="k-pill green">Verified</span>') : '<span class="k-pill grey">Uploaded</span>');

function route() {
  if (V.docs === null) load();
  const sp = new URLSearchParams(location.search);
  const tab = sp.get('t') || 'all', q = (sp.get('q') || '').toLowerCase();
  const cur = C.curBiz();
  const mine = (V.docs || []).filter((d) => !cur || C.D.biz.length < 2 || bizOf(d) === cur.id || !bizOf(d));
  const rows = mine.filter((d) => (tab === 'all' || tabOf(d) === tab) && (!q || `${d.name} ${d.person || ''} ${bizName(d)}`.toLowerCase().includes(q)));
  const upBtn = `<label class="k-btn brand md" style="cursor:pointer">${C.ic('Upload', 18)}<span class="wd">Upload</span><span class="nr">Upload</span><input type="file" data-vup accept="application/pdf,image/*" hidden></label>`;
  const body = V.docs === null
    ? '<div class="tr"><span style="grid-column:1/-1;color:var(--text-tertiary)">Loading your documents…</span></div>'
    : rows.map((d) => `<button type="button" class="tr" role="row" data-vopen="${C.esc(d.path)}" data-vname="${C.esc(clean(d.name))}"><span class="nm"><span class="k-ibox">${C.ic(ICON[tabOf(d)], 18)}</span><span style="min-width:0"><b>${C.esc(clean(d.name))}</b><small>${fileType(d)}${d.size_bytes ? `, ${size(d.size_bytes)}` : ''}</small></span></span><span class="hm">${C.esc(bizName(d))}</span><span class="hm">${added(d.created_at)}</span><span class="st2">${tag(d)}</span>${C.ic('Chevron right', 16)}</button>`).join('')
      || `<div class="tr"><span style="grid-column:1/-1;color:var(--text-tertiary)">${q || tab !== 'all' ? 'No documents match.' : 'Nothing here yet. Your certificates appear here once a filing is approved, and you can upload your own.'}</span></div>`;
  return {
    crumbs: [['Vault']],
    html: `<div class="ls1">
      <nav class="k-tabs" aria-label="Filter">${TABS.map(([k, t]) => `<a href="${B()}${k === 'all' ? '' : `?t=${k}`}" data-link${k === tab ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</nav>
      <form class="k-tool" data-vsearch role="search"><label class="k-search">${C.ic('Search', 16)}<input name="q" value="${C.esc(q)}" placeholder="Search documents..." aria-label="Search documents"></label><span class="sp"></span>${upBtn}</form>
      <div class="tb2 vt1" role="table"><div class="tr th" role="row"><span>Document</span><span class="hm">Business</span><span class="hm">Added</span><span>Status</span><span></span></div>${body}</div>
    </div>`,
    bind,
  };
}

function bind() {
  const sp = new URLSearchParams(location.search), tab = sp.get('t') || 'all';
  const f = document.querySelector('[data-vsearch]');
  f?.addEventListener('submit', (e) => { e.preventDefault(); const v = f.q.value.trim(); C.nav(`${B()}?${new URLSearchParams({ ...(tab !== 'all' ? { t: tab } : {}), ...(v ? { q: v } : {}) })}`); });
  document.querySelectorAll('[data-vopen]').forEach((b) => b.addEventListener('click', () => viewDoc(b.dataset.vopen, b.dataset.vname, b)));
  document.querySelector('[data-vup]')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0]; if (!file) return;
    if (file.size > 10 * 1024 * 1024) return C.toast('Files up to 10 MB.');
    const biz = C.curBiz();
    const g = guess(file.name);
    try {
      C.toast('Uploading…');
      const path = `${C.D.user.id}/vault/${Date.now()}-${file.name.replace(/[^\w.-]+/g, '_')}`;
      const up = await C.sb.storage.from('enc-vault').upload(path, file, { contentType: file.type || 'application/octet-stream', upsert: false }); if (up.error) throw up.error;
      const { data, error } = await C.sb.from('enc_documents').insert({ owner_id: C.D.user.id, business_id: biz?.id || null, folder: g.folder, name: file.name.slice(0, 200), path, size_bytes: file.size, mime: file.type || null, kind: g.kind }).select('id, name, kind, folder, path, mime, size_bytes, verified, person, business_id, filing_id, created_at').single();
      if (error) throw error;
      V.docs = [data, ...(V.docs || [])]; C.toast('Uploaded to your vault.'); C.render();
    } catch (err) { C.toast(C.friendly(err)); }
  });
}

// File it by name so it lands in the right tab and folder.
function guess(n) {
  const s = n.toLowerCase();
  if (/memart|memorandum|articles/.test(s)) return { kind: 'memart', folder: 'Incorporation' };
  if (/status/.test(s)) return { kind: 'status', folder: 'Incorporation' };
  if (/certificate|cert\b|incorporation/.test(s)) return { kind: 'cert', folder: 'Incorporation' };
  if (/\btin\b|tax/.test(s)) return { kind: 'tin', folder: 'Tax' };
  if (/scuml/.test(s)) return { kind: 'scuml', folder: 'Licences & permits' };
  if (/\bnin\b|passport|id.?card|licen[cs]e|voter/.test(s)) return { kind: 'id', folder: 'Directors & shareholders' };
  if (/signature/.test(s)) return { kind: 'signature', folder: 'Directors & shareholders' };
  return { kind: null, folder: 'Other' };
}

// View a file inside Encirco: images and PDFs open in a viewer over the page, with Download and Close.
export async function viewDoc(path, name = 'Document', from = null) {
  const ic = C.ic, esc = C.esc;
  document.querySelector('.dv1-bd')?.remove();
  const bd = document.createElement('div'); bd.className = 'qn1-bd dv1-bd';
  bd.innerHTML = `<div class="dv1" role="dialog" aria-modal="true" aria-label="${esc(name)}"><div class="dv1-h"><b>${esc(name)}</b><span class="sp"></span><a class="k-btn secondary md" data-dvdl aria-disabled="true">${ic('Download', 18)}<span class="wd">Download</span></a><button type="button" class="ib1" data-dvx aria-label="Close">${ic('Close', 18)}</button></div><div class="dv1-b"><p class="em1">Opening…</p></div></div>`;
  document.body.append(bd);
  const close = () => { bd.remove(); document.removeEventListener('keydown', key); from?.focus?.(); };
  const key = (e) => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', key);
  bd.addEventListener('click', (e) => { if (e.target === bd || e.target.closest('[data-dvx]')) close(); });
  bd.querySelector('[data-dvx]').focus();
  const ext = (String(path).split('.').pop() || '').toLowerCase();
  const file = `${String(name).replace(/[^\w .-]+/g, '').trim() || 'document'}.${ext || 'pdf'}`;
  const [v, d] = await Promise.all([C.sb.storage.from('enc-vault').createSignedUrl(path, 600), C.sb.storage.from('enc-vault').createSignedUrl(path, 600, { download: file })]);
  const body = bd.querySelector('.dv1-b');
  if (v.error || !v.data?.signedUrl) { body.innerHTML = `<p class="em1">${esc(C.friendly(v.error || new Error('We couldn’t open this file.')))}</p>`; return; }
  const url = v.data.signedUrl;
  body.innerHTML = ext === 'pdf' ? `<iframe src="${esc(url)}" title="${esc(name)}"></iframe>` : /^(png|jpe?g|webp|gif)$/.test(ext) ? `<img src="${esc(url)}" alt="${esc(name)}">` : `<p class="em1">This file type can’t be shown here. Download it to open it.</p>`;
  const dl = bd.querySelector('[data-dvdl]'); dl.href = d.data?.signedUrl || url; dl.removeAttribute('aria-disabled');
}
