// Flow 08 · Vault (Figma V1…V7): every document for every business, in folders, with expiry tracking and share packs.
// Files live in the private enc-vault bucket. Encirco can't read the inside of files yet, so upload "auto-sort" works
// from the file name and the owner confirms it; "Ask the Vault" answers from the company's Encirco records.
import { kit, FLOW_ROUTES } from './flows.js';
import { compass, aiHtml, leave } from './sb.js';
import { facts, shortCo, rcTxt } from './f-biz.js';

const { di, esc, sb, friendly, top, ph, W } = kit;
const C = () => kit.C;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const iso = (d) => new Date(d).toISOString().slice(0, 10);
const today = () => iso(new Date(Date.now() - new Date().getTimezoneOffset() * 6e4));
const addDays = (d, n) => iso(new Date(new Date(d).getTime() + n * 864e5));
const days = (a, b) => Math.round((new Date(b) - new Date(a)) / 864e5);
const short = (d) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const dm = (d) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const size = (b) => (!b ? '' : b < 1048576 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1048576).toFixed(1)} MB`);
const slug = (s) => String(s).toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const B = () => C().BASE;

// ---------- Styles (tokens only, so light and dark both work) ----------
const CSS = `.vx{display:flex;flex-direction:column;gap:20px;width:1058px;max-width:calc(100% - 32px);margin:0 auto;padding:32px 0 96px}
.vx-h{display:flex;align-items:flex-start;gap:12px}.vx-h .t{display:flex;flex-direction:column;gap:4px;flex:1;min-width:0}
.vx-h h1{margin:0;font-size:20px;line-height:28px;font-weight:500;color:var(--k)}.vx-h p{margin:0;font-size:14px;line-height:20px;color:var(--m)}
.vx-bar{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.vx-chip{display:inline-flex;align-items:center;gap:6px;height:30px;padding:0 12px;border:1px solid var(--ln);border-radius:15px;background:var(--cd);font:inherit;font-size:13px;font-weight:500;color:var(--k);cursor:pointer;text-decoration:none;white-space:nowrap}
.vx-chip .dk-i{color:var(--ic)}.vx-chip[aria-pressed=true]{background:var(--dark);border-color:var(--dark);color:var(--onDark)}
.vx-search{display:flex;align-items:center;gap:8px;width:260px;height:34px;margin-left:auto;padding:0 12px;border:1px solid var(--ln);border-radius:8px;background:var(--cd);color:var(--f)}
.vx-search input{flex:1;min-width:0;border:0;outline:0;background:none;font:inherit;font-size:14px;color:var(--k)}.vx-search input::placeholder{color:var(--f)}
.vx-alert{display:flex;align-items:center;gap:12px;padding:12px 16px;border:1px solid var(--blln);border-radius:10px;background:var(--blbg);font-size:14px;line-height:20px;color:var(--k)}
.vx-alert>.dk-i{flex:none;color:var(--am)}.vx-alert span{flex:1}
.vx-folders{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}
.vx-folder{display:flex;flex-direction:column;gap:12px;min-height:124px;padding:16px;border:1px solid var(--ln);border-radius:12px;background:var(--cd);color:inherit;text-decoration:none}
.vx-folder:hover{border-color:var(--ln3)}.vx-folder .r{display:flex;align-items:center;justify-content:space-between}.vx-folder small{font-size:13px;color:var(--f)}
.vx-folder .tx{display:flex;flex-direction:column;gap:2px}.vx-folder b{font-size:15px;line-height:22px;font-weight:500;color:var(--k)}.vx-folder .s{font-size:13px;line-height:18px;color:var(--m)}
.vx-folder .tx .n{display:none}
.vx-ic{display:grid;place-items:center;flex:none;width:34px;height:34px;border-radius:8px;background:var(--mu);color:var(--k2)}
.vx-h2{margin:0;font-size:16px;line-height:24px;font-weight:400;color:var(--k)}
.vx-tbl{border:1px solid var(--ln);border-radius:10px;background:var(--cd);overflow-x:auto}
.vx-tbl table{width:100%;border-collapse:collapse;font-size:14px;line-height:20px}
.vx-tbl th{height:36px;padding:0 16px;border-bottom:1px solid var(--ln2);background:var(--mu2);font-size:13px;font-weight:500;color:var(--m);text-align:left;white-space:nowrap}
.vx-tbl td{height:52px;padding:0 16px;border-top:1px solid var(--ln2);color:var(--m);white-space:nowrap}.vx-tbl tbody tr:first-child td{border-top:0}
.vx-tbl tr[data-href]{cursor:pointer}.vx-tbl tr[data-href]:hover td{background:var(--mu2)}.vx-tbl .rt{text-align:right}
.vx-n{display:flex;align-items:center;gap:10px;min-width:0}.vx-n .vx-ic{width:28px;height:28px;border-radius:6px}
.vx-n span{display:flex;flex-direction:column;min-width:0}.vx-n b{max-width:360px;overflow:hidden;text-overflow:ellipsis;font-size:14px;font-weight:500;color:var(--k)}.vx-n small{font-size:12px;line-height:16px;color:var(--f)}
.vx-empty{padding:36px 16px;text-align:center;font-size:14px;color:var(--m)}
.vx-tabs{display:flex;gap:4px;padding-bottom:1px;border-bottom:1px solid var(--ln)}
.vx-tabs a{display:inline-flex;align-items:center;gap:6px;height:30px;padding:0 12px;border-radius:6px;font-size:14px;color:var(--m);text-decoration:none}
.vx-tabs a[aria-current=page]{background:var(--mu);color:var(--k)}.vx-tabs a span{color:var(--f)}
.vx-tip{display:flex;align-items:center;gap:10px;padding:12px 14px;border-radius:10px;background:var(--mu2);font-size:14px;line-height:20px;color:var(--m)}.vx-tip .dk-i{flex:none;color:var(--bl)}
.vx-pv{display:flex;align-items:flex-start;gap:24px;width:1090px;max-width:calc(100% - 32px);margin:0 auto;padding:32px 0 96px}
.vx-view{display:flex;flex-direction:column;gap:12px;flex:1;min-width:0;padding:20px 24px;border-radius:12px;background:var(--mu2)}
.vx-view .tb{display:flex;align-items:center;gap:10px;font-size:13px;color:var(--m)}.vx-view .tb .sp{flex:1}.vx-view .tb a,.vx-view .tb button{display:inline-flex;border:0;background:none;padding:0;color:var(--ic);cursor:pointer}
.vx-page{align-self:center;width:100%;max-width:560px;aspect-ratio:1/1.414;border:1px solid var(--ln);background:#fff;overflow:hidden}
.vx-page iframe,.vx-page img{display:block;width:100%;height:100%;border:0;object-fit:contain}.vx-page .none{display:grid;place-items:center;height:100%;padding:24px;text-align:center;font-size:14px;color:#737373}
.vx-det{display:flex;flex-direction:column;gap:16px;flex:none;width:340px}.vx-det h1{margin:0;font-size:18px;line-height:26px;font-weight:400;color:var(--k);overflow-wrap:anywhere}
.vx-acts{display:flex;gap:8px;flex-wrap:wrap}
.vx-ok{display:flex;align-items:center;gap:8px;padding:10px 12px;border-radius:8px;background:var(--blbg);font-size:13px;line-height:18px;color:var(--k)}.vx-ok .dk-i{flex:none;color:var(--bl)}.vx-ok.grey{background:var(--mu)}.vx-ok.grey .dk-i{color:var(--ic)}
.vx-kvs{display:flex;flex-direction:column;gap:16px}
.vx-kv{display:grid;grid-template-columns:140px minmax(0,1fr);gap:0;padding:8px 0;border-bottom:1px solid var(--ln2);font-size:14px;line-height:20px}.vx-kv>span:first-child{color:var(--m)}.vx-kv>span:last-child{color:var(--k);overflow-wrap:anywhere}
.vx-det h3{margin:0;font-size:15px;line-height:22px;font-weight:500;color:var(--k)}
.vx-act{display:flex;flex-direction:column;gap:1px}.vx-act b{font-size:14px;line-height:20px;font-weight:400;color:var(--k)}.vx-act small{font-size:12px;line-height:16px;color:var(--f)}
.vx-card{display:flex;flex-direction:column;gap:6px;padding:16px;border:1px solid var(--ln);border-radius:12px;background:var(--cd)}.vx-card b{font-size:14px;font-weight:500;color:var(--k)}.vx-card p{margin:0;font-size:13px;line-height:18px;color:var(--m)}
.vx-edit{display:flex;flex-direction:column;gap:12px;padding:16px;border:1px solid var(--ln);border-radius:12px;background:var(--cd)}
.vx-drop{display:flex;flex-direction:column;align-items:center;gap:8px;padding:36px 16px;border:1px solid var(--ln);border-radius:12px;background:var(--mu2);text-align:center;cursor:pointer}
.vx-drop.on{border-color:var(--bl);background:var(--blbg)}.vx-drop .dk-i{color:var(--ic)}.vx-drop b{font-size:15px;line-height:22px;font-weight:500;color:var(--k)}.vx-drop small{font-size:13px;line-height:18px;color:var(--m)}
.vx-drop input{position:absolute;width:1px;height:1px;opacity:0}
.vx-up{display:flex;flex-wrap:wrap;align-items:center;gap:12px;padding:12px 14px;border:1px solid var(--ln);border-radius:10px;background:var(--cd)}
.vx-up .vx-ic{width:36px;height:36px}.vx-up .t{display:flex;flex-direction:column;gap:2px;flex:1;min-width:0}.vx-up b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:14px;line-height:20px;font-weight:500;color:var(--k)}
.vx-up small{font-size:13px;line-height:18px;color:var(--m)}.vx-up.err{border-color:var(--rdln)}.vx-up.err small{color:var(--rd)}.vx-up.err .vx-ic{color:var(--rd)}
.vx-up .ch{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,1fr) 160px auto;gap:8px;align-items:end;width:100%}
.vx-ov{position:fixed;inset:0;z-index:70;display:grid;place-items:center;grid-template-columns:minmax(0,1fr);padding:16px;background:#00000052}
.vx-dlg{display:flex;flex-direction:column;gap:16px;width:min(560px,100%);box-sizing:border-box;max-height:calc(100vh - 32px);overflow:auto;padding:24px;border:1px solid var(--ln);border-radius:16px;background:var(--pg)}
.vx-dlg .h{display:flex;align-items:flex-start;gap:12px}.vx-dlg .h .t{display:flex;flex-direction:column;gap:4px;flex:1}.vx-dlg h2{margin:0;font-size:18px;line-height:26px;font-weight:400;color:var(--k)}.vx-dlg .h p{margin:0;font-size:14px;color:var(--m)}
.vx-dlg .h button{border:0;background:none;padding:2px;color:var(--ic);cursor:pointer}
.vx-pack{display:flex;flex-direction:column;gap:2px;padding:6px 16px;border:1px solid var(--ln);border-radius:12px;background:var(--cd)}.vx-pack>small{padding:6px 0 2px;font-size:13px;color:var(--f)}
.vx-pack label{display:flex;align-items:center;gap:10px;padding:6px 0;font-size:14px;line-height:20px;color:var(--k);cursor:pointer}.vx-pack label span{flex:1}.vx-pack label small{font-size:12px;color:var(--f)}
.vx-pack input{width:16px;height:16px;margin:0;accent-color:var(--bl)}.vx-pack .miss{color:var(--f);cursor:default}
.vx-row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:4px 0;font-size:14px;line-height:20px;color:var(--k)}.vx-row>span:first-child{color:var(--m)}
.vx-row select{height:30px;padding:0 8px;border:1px solid var(--ln);border-radius:6px;background:var(--cd);font:inherit;font-size:14px;color:var(--k)}
.vx-msg{width:100%;min-height:120px;padding:10px 12px;border:1px solid var(--ln);border-radius:8px;background:var(--mu2);font:inherit;font-size:13px;line-height:18px;color:var(--k);resize:vertical;box-sizing:border-box}
.vx-ft{display:flex;align-items:center;justify-content:flex-end;gap:8px;flex-wrap:wrap}
.vx-q{display:flex;justify-content:flex-end}.vx-q p{max-width:700px;margin:0;padding:10px 16px;border-radius:14px;background:var(--mu);font-size:15px;line-height:22px;color:var(--k)}
.vx-ans{display:flex;flex-direction:column;gap:12px;padding:18px 20px;border:1px solid var(--ln);border-radius:12px;background:var(--cd)}
.vx-ans .h{display:flex;align-items:center;gap:8px;font-size:13px;font-weight:500;color:var(--bl)}.vx-ans p{margin:0;font-size:15px;line-height:22px;color:var(--k)}
.vx-ans ul{margin:0;padding-left:18px;font-size:15px;line-height:24px;color:var(--k)}.vx-ans p a,.vx-ans li a{color:var(--bl);text-decoration:underline;text-underline-offset:2px}
.vx-ask{position:sticky;bottom:20px;z-index:5;display:flex;align-items:center;gap:10px;width:620px;max-width:calc(100% - 32px);height:48px;margin:-56px auto 20px;padding:0 8px 0 16px;border:1px solid var(--ln);border-radius:24px;background:var(--cd);box-shadow:0 8px 24px #0000000f;color:var(--f)}
.vx-ask input{flex:1;min-width:0;border:0;outline:0;background:none;font:inherit;font-size:15px;color:var(--k)}.vx-ask input::placeholder{color:var(--f)}
.vx-ask button{display:grid;place-items:center;flex:none;width:30px;height:30px;border:0;border-radius:15px;background:var(--f);color:#fff;cursor:pointer}
@media (min-width:900px){.ap-main>.vx{width:1058px!important;max-width:calc(100% - 64px)!important;margin:0 auto!important}.ap-main>.vx-pv{width:1090px!important;max-width:calc(100% - 64px)!important;margin:0 auto!important}}
@media (max-width:899px){.vx,.vx-pv{width:auto;max-width:none;margin:0 16px;padding:12px 0 120px}.vx-h{flex-wrap:wrap}.vx-folders{grid-template-columns:repeat(2,minmax(0,1fr))}
.vx-search{width:100%;margin:0}.vx-tbl .hm{display:none}.vx-n b{max-width:180px}.vx-pv{flex-direction:column}.vx-det{width:100%}.vx-view{width:100%;box-sizing:border-box;padding:12px}
.vx-ask{display:none}.vx-ask.vx-ask-p{display:flex;position:fixed;left:16px;right:16px;bottom:calc(76px + env(safe-area-inset-bottom));width:auto;max-width:none;margin:0}.vx-up .ch{grid-template-columns:1fr}.vx-tabs{overflow-x:auto}.vx-tabs a{white-space:nowrap}.vx-h .t{flex-basis:100%}
.vx-tbl th,.vx-tbl td{padding:0 10px}.vx-tbl td:not(:first-child){white-space:normal;min-width:72px}.vx-n b{max-width:150px}.vx-tbl .hp{display:none}
.vx-home .t{display:none}
.vx-home{justify-content:flex-end}
.vx-folders{gap:10px}
.vx-folder{gap:12px;min-height:0;padding:16px;border-radius:14px}
.vx-folder .r small,.vx-folder .s{display:none}
.vx-folder .vx-ic{width:auto;height:auto;background:none;color:var(--bl)}
.vx-folder .tx{gap:4px}
.vx-folder .tx .n{display:block}
.vx-folder b{font-size:14px;line-height:20px}
.vx-alert{padding:12px 14px;border:0;border-radius:12px;background:var(--ambg);font-size:13px;line-height:18px}
.vx-alert>.dk-i{color:var(--amb)}
.vx-alert .b{height:auto;padding:0;border:0;background:none;box-shadow:none;font-weight:500;color:var(--bl)}
.vx-h2{font-size:17px;line-height:24px;font-weight:500}
.vx-tbl{border-radius:14px}
.vx-tbl thead{display:none}
.vx-tbl td{height:64px}
.vx-n .vx-ic{width:36px;height:36px;border-radius:10px}}`;
function css() { if (!document.getElementById('vx-css')) { const s = document.createElement('style'); s.id = 'vx-css'; s.textContent = CSS; document.head.append(s); } }

// ---------- Folders, types and sources ----------
const FOLDERS = [
  ['Incorporation', 'building', 'Certificate, MEMART, CAC forms'],
  ['Directors & shareholders', 'users', 'IDs, signatures, share certificates'],
  ['Tax', 'invoices', 'TIN, VAT returns, tax clearance'],
  ['Licences & permits', 'shield', 'SCUML, NAFDAC, premises permit'],
  ['Trademarks', 'spark', 'Applications and certificates'],
  ['Contracts', 'file', 'Leases, supplier and staff contracts'],
  ['Invoices & receipts', 'wallet', 'Synced from Invoices'],
  ['Bank & KYC', 'lock', 'Account mandates, reference letters'],
];
const INV = 'Invoices & receipts';
const LEGACY = { 'Directors & IDs': 'Directors & shareholders', 'Company documents': 'Incorporation', Documents: 'Other' };
const KIND = { cert: 'Certificate', certificate: 'Certificate', memart: 'Constitution', status: 'Status report', cac: 'Application', resolution: 'Resolution', share_cert: 'Share certificate', id: 'ID', passport: 'ID', nin: 'ID', photo: 'Photo', signature: 'Signature', address: 'Proof of address', utility: 'Proof of address', tin: 'TIN certificate', vat: 'VAT return', tcc: 'Tax clearance', permit: 'Permit', licence: 'Licence', scuml: 'Certificate', trademark: 'Trademark', lease: 'Lease', contract: 'Contract', receipt: 'Receipt', bank: 'Bank document', name_slip: 'Name reservation' };
const kindTxt = (k) => KIND[k] || (k ? k.replace(/_/g, ' ').replace(/^\w/, (m) => m.toUpperCase()) : 'Document');
const AGENCY = { company: 'Corporate Affairs Commission', 'business-name': 'Corporate Affairs Commission', 'annual-returns': 'Corporate Affairs Commission', 'change-of-directors': 'Corporate Affairs Commission', 'change-of-address': 'Corporate Affairs Commission', 'share-capital': 'Corporate Affairs Commission', scuml: 'EFCC (SCUML)', trademark: 'Trademarks Registry' };
const SHORT_AG = { 'Corporate Affairs Commission': 'CAC', 'EFCC (SCUML)': 'EFCC', 'Trademarks Registry': 'Registry' };

// ---------- Data ----------
const V = { docs: [], inv: [], shares: [], custom: [], loaded: false, loading: null };
async function load(force) {
  if (V.loaded && !force) return V;
  if (V.loading && !force) return V.loading;
  V.loading = (async () => {
    const [a, b, c, d] = await Promise.all([
      sb.from('enc_documents').select('*').order('created_at', { ascending: false }).limit(1000),
      sb.from('enc_invoices').select('id, number, status, business_id, customer_id, issue_date, paid_at, items, vat_rate').in('status', ['sent', 'paid']).order('seq', { ascending: false }).limit(500),
      sb.from('enc_vault_shares').select('*').order('created_at', { ascending: false }).limit(200),
      sb.from('enc_vault_folders').select('name').order('created_at'),
    ]);
    const err = [a, b, c, d].find((r) => r.error)?.error; if (err) throw err;
    V.docs = a.data || []; V.inv = b.data || []; V.shares = c.data || []; V.custom = (d.data || []).map((x) => x.name); V.loaded = true; V.loading = null;
    return V;
  })();
  try { return await V.loading; } catch (e) { V.loading = null; throw e; }
}
const filingOf = (d) => C().D.filings?.find((f) => f.id === d.filing_id);
const bizIdOf = (d) => d.business_id || filingOf(d)?.business_id || null;
const bizOf = (id) => C().D.businesses?.find((b) => b.id === id) || null;
const bizName = (id) => shortCo(bizOf(id)?.name || (C().D.businesses?.length === 1 ? C().D.businesses[0].name : '')) || '—';
const folderNames = () => [...FOLDERS.map((f) => f[0]), ...V.custom.filter((n) => !FOLDERS.some((f) => f[0] === n))];
function folderOf(d) {
  if (folderNames().includes(d.folder) && d.folder !== INV) return d.folder;
  if (d.folder === 'Certificates') { const s = filingOf(d)?.filing_slug; return s === 'scuml' ? 'Licences & permits' : s === 'trademark' ? 'Trademarks' : 'Incorporation'; }
  return LEGACY[d.folder] || d.folder || 'Other';
}
const agencyOf = (d) => AGENCY[filingOf(d)?.filing_slug] || '';
const sourceOf = (d) => (d.verified ? `From ${SHORT_AG[agencyOf(d)] || 'Encirco'}` : d.filing_id ? 'For a filing' : 'Uploaded');
const expState = (d) => (!d.expires_on ? '' : d.expires_on < today() ? 'expired' : days(today(), d.expires_on) <= 30 ? 'soon' : '');
function pill(d) {
  const e = expState(d);
  if (e === 'expired') return `<span class="pl r">${di('alert', 14)}Expired</span>`;
  if (e === 'soon') return `<span class="pl a">${di('clock', 14)}Expires ${dm(d.expires_on)}</span>`;
  if (d.verified) return `<span class="pl g">${di('checkc', 14)}Verified</span>`;
  if (d.filing_id) return `<span class="pl p">${di('eye', 14)}With your agent</span>`;
  return `<span class="pl">${di('upload', 14)}Uploaded</span>`;
}
const docIcon = (d) => (/^image\//.test(d.mime || '') ? 'eye' : 'file');
const curBiz = () => (W.vbiz && C().D.businesses?.some((b) => b.id === W.vbiz) ? W.vbiz : null);
const inBiz = (d) => !curBiz() || bizIdOf(d) === curBiz();
const invDocs = () => V.inv.filter((i) => !curBiz() || i.business_id === curBiz()).map((i) => ({ id: 'inv-' + i.id, inv: i, name: `${i.status === 'paid' ? `Receipt ${i.number}` : i.number}.pdf`, folder: INV, created_at: i.paid_at || i.issue_date, business_id: i.business_id }));
function docsIn(folder) { return folder === INV ? invDocs() : V.docs.filter((d) => inBiz(d) && folderOf(d) === folder); }
const hrefOf = (d) => (d.inv ? `${B()}inv/${d.inv.id}/doc/` : `${B()}vault/d/${d.id}/`);
async function signed(path, secs = 600) { const { data, error } = await sb.storage.from('enc-vault').createSignedUrl(path, secs); if (error) throw error; return data.signedUrl; }

// ---------- Shared chrome ----------
const upBtn = (folder) => `<a class="b b-line" href="${B()}vault/upload/${folder ? `?folder=${encodeURIComponent(folder)}` : ''}" data-link>${di('upload', 15)}Upload</a>`;
const topBar = (crumbs, folder) => top([['Vault', crumbs.length ? `${B()}vault/` : ''], ...(crumbs.length ? crumbs : [['All documents']])], `<a class="dk-icb" href="${B()}vault/ask/" data-link aria-label="Search the Vault">${di('search', 18)}</a>${upBtn(folder)}`);
const askBar = (cls = '') => { const b = bizOf(curBiz() || C().D.biz?.id) || C().D.businesses?.[0]; return `<form class="vx-ask ${cls}" data-vxask>${di('spark', 16)}<input name="q" maxlength="300" placeholder="Ask about ${esc(shortCo(b?.name || 'your documents'))}…" aria-label="Ask the Vault" autocomplete="off"><button type="submit" aria-label="Ask">${di('arrowup', 16)}</button></form>`; };
const loading = (crumbs) => `${topBar(crumbs)}<div class="mo-sk" role="status" aria-label="Loading"><i class="l1"></i><i class="l2"></i><div class="row"><i></i><i></i><i></i><i></i></div><i class="blk"></i></div>`;
const failed = (err) => { C().view.innerHTML = `${topBar([['Error']])}<div class="trk"><h1>We couldn’t open your Vault</h1><p>${esc(friendly(err))}</p></div>`; };
function mount(fn) { css(); queueMicrotask(async () => { try { await load(); fn(); C().drawSide?.(); } catch (err) { failed(err); } }); }
const nameCell = (d, sub) => `<div class="vx-n"><span class="vx-ic">${di(d.inv ? 'invoices' : docIcon(d), 15)}</span><span><b>${esc(d.name)}</b><small>${esc(sub)}</small></span></div>`;

// ---------- V1 · Vault home ----------
function homeView() { mount(paintHome); return loading([]); }
function attention() { return V.docs.filter((d) => inBiz(d) && expState(d)).sort((a, b) => a.expires_on.localeCompare(b.expires_on)); }
function paintHome() {
  const D = C().D, biz = D.businesses || [];
  const all = V.docs.filter(inBiz), inv = invDocs();
  const q = (W.vq0 || '').trim().toLowerCase();
  const bizN = new Set([...V.docs.map(bizIdOf), ...V.inv.map((i) => i.business_id)].filter(Boolean)).size || biz.length;
  const total = all.length + inv.length;
  const att = attention();
  const attTxt = att.slice(0, 2).map((d) => (expState(d) === 'expired' ? `${esc(d.name)} has expired` : `${esc(d.name)} expires ${dm(d.expires_on)}`)).join(', and ');
  const rows = [...all, ...inv].filter((d) => !q || `${d.name} ${folderOf(d)} ${bizName(bizIdOf(d))} ${kindTxt(d.kind)}`.toLowerCase().includes(q)).sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
  const folders = [...FOLDERS, ...folderNames().filter((n) => !FOLDERS.some((f) => f[0] === n)).map((n) => [n, 'folder', 'Your folder']), ...(all.some((d) => folderOf(d) === 'Other') ? [['Other', 'folder', 'Not sorted yet']] : [])];
  C().view.innerHTML = `${topBar([])}${ph('Vault', B())}
  <div class="vx">
    <div class="vx-h vx-home"><div class="t"><h1>Vault</h1><p>${total} document${total === 1 ? '' : 's'}${bizN > 1 ? ` across ${bizN} businesses` : biz.length === 1 ? ` for ${esc(shortCo(biz[0].name))}` : ''} · certificates from Encirco filings are added automatically</p></div>
      <button class="b b-line b-sm" type="button" data-vx="newfolder">${di('plus', 14)}New folder</button><a class="b b-blue b-sm" href="${B()}vault/upload/" data-link>${di('upload', 14)}Upload</a></div>
    <div class="vx-bar">${biz.length > 1 ? `<button class="vx-chip" type="button" data-vx="biz" data-id="" aria-pressed="${!curBiz()}">All businesses</button>${biz.map((b) => `<button class="vx-chip" type="button" data-vx="biz" data-id="${b.id}" aria-pressed="${curBiz() === b.id}">${di('building', 14)}${esc(shortCo(b.name))}</button>`).join('')}` : ''}
      <label class="vx-search">${di('search', 15)}<input type="search" data-vxq value="${esc(W.vq0 || '')}" placeholder="Search documents, RC, TIN…" aria-label="Search documents" autocomplete="off"></label></div>
    ${att.length ? `<div class="vx-alert">${di('alert', 16)}<span>${att.length} document${att.length === 1 ? ' needs' : 's need'} attention: ${attTxt}${att.length > 2 ? `, and ${att.length - 2} more` : ''}.</span><a class="b b-soft b-sm" href="${B()}vault/expiring/" data-link>Review</a></div>` : ''}
    <div class="vx-folders">${folders.map(([n, i, s]) => { const k = docsIn(n).length; return `<a class="vx-folder" href="${B()}vault/f/${slug(n)}/" data-link><span class="r"><span class="vx-ic">${di(i, 16)}</span><small>${k} file${k === 1 ? '' : 's'}</small></span><span class="tx"><b>${esc(n)}</b><span class="s">${esc(s)}</span><small class="n">${k} file${k === 1 ? '' : 's'}</small></span></a>`; }).join('')}</div>
    <h2 class="vx-h2">${q ? `Results for “${esc(W.vq0.trim())}”` : 'Recent'}</h2>
    ${table(rows.slice(0, q ? 50 : 8), [['Name'], ['Business', 'hm'], ['Source', 'hm'], ['Added', 'hm'], ['Status', 'rt']], (d) => [nameCell(d, folderOf(d)), esc(bizName(bizIdOf(d))), d.inv ? 'Encirco' : esc(sourceOf(d)), short(d.created_at), d.inv ? `<span class="pl b">${di('refresh', 14)}Synced</span>` : pill(d)],
      q ? 'Nothing matches. Try a document name, folder or business.' : `Nothing here yet. Certificates from your Encirco filings land here automatically, or <a href="${B()}vault/upload/" data-link>upload a document</a>.`)}
  </div>${askBar()}`;
}
function table(rows, cols, cells, empty) {
  if (!rows.length) return `<div class="vx-tbl"><p class="vx-empty">${empty}</p></div>`;
  return `<div class="vx-tbl"><table><thead><tr>${cols.map(([h, c]) => `<th${c ? ` class="${c}"` : ''}>${h}</th>`).join('')}</tr></thead><tbody>${rows.map((d) => `<tr data-href="${hrefOf(d)}">${cells(d).map((v, i) => `<td${cols[i][1] ? ` class="${cols[i][1]}"` : ''}>${v}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}

// ---------- V2 · Folder ----------
const folderBySlug = (s) => [...folderNames(), 'Other'].find((n) => slug(n) === s);
function folderView(s, tab) { mount(() => paintFolder(s, tab)); return loading([['Folder']]); }
function paintFolder(s, tab = 'all') {
  const name = folderBySlug(s);
  if (!name) { C().view.innerHTML = `${topBar([['Not found']])}<div class="trk"><h1>Folder not found</h1></div>`; return; }
  const all = docsIn(name).sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
  const enc = all.filter((d) => d.inv || d.verified), up = all.filter((d) => !d.inv && !d.verified);
  const rows = tab === 'encirco' ? enc : tab === 'uploaded' ? up : all;
  const b = bizOf(curBiz()) || (C().D.businesses?.length === 1 ? C().D.businesses[0] : null);
  const ver = (d) => { if (d.inv) return 'v1'; const same = all.filter((x) => !x.inv && x.kind && x.kind === d.kind && bizIdOf(x) === bizIdOf(d)).sort((a, c) => String(a.created_at).localeCompare(String(c.created_at))); return `v${Math.max(1, same.indexOf(d) + 1)}`; };
  const sub = (d) => (d.inv ? (d.inv.status === 'paid' ? 'Paid' : 'Sent') : [d.person, size(d.size_bytes)].filter(Boolean).join(' · ') || kindTxt(d.kind));
  const tabs = [['all', 'All', all.length], ['encirco', name === INV ? 'From Invoices' : 'From Encirco', enc.length], ['uploaded', 'Uploaded', up.length]];
  C().view.innerHTML = `${topBar([[`${b ? `${shortCo(b.name)} / ` : ''}${name}`]], name)}${ph(name, B() + 'vault/')}
  <div class="vx">
    <div class="vx-h"><div class="t"><h1>${esc(name)}</h1><p>${b ? `${esc(shortCo(b.name))}${b.rc_number ? ` · ${esc(rcTxt(b.rc_number))}` : ''} · ` : ''}${all.length} file${all.length === 1 ? '' : 's'}${enc.length && enc.length === all.length && name !== INV ? ', all from Encirco filings' : ''}</p></div>
      ${name !== INV && all.length ? `<button class="b b-line b-sm" type="button" data-vx="share" data-folder="${esc(name)}">${di('link', 14)}Share folder</button>` : ''}${name !== INV ? `<a class="b b-blue b-sm" href="${B()}vault/upload/?folder=${encodeURIComponent(name)}" data-link>${di('upload', 14)}Upload</a>` : `<a class="b b-blue b-sm" href="${B()}invoices/" data-link>${di('invoices', 14)}Open Invoices</a>`}</div>
    <nav class="vx-tabs" aria-label="Filter">${tabs.map(([k, t, n]) => `<a href="${B()}vault/f/${s}/${k === 'all' ? '' : k + '/'}" data-link${k === tab ? ' aria-current="page"' : ''}>${t}<span>${n}</span></a>`).join('')}</nav>
    ${table(rows, [['Name'], ['Type', 'hm'], ['Source', 'hm'], ['Date', 'hm'], ['Version', 'hm'], ['Status', 'rt']], (d) => [nameCell(d, sub(d)), d.inv ? (d.inv.status === 'paid' ? 'Receipt' : 'Invoice') : esc(kindTxt(d.kind)), d.inv ? 'Encirco' : esc(sourceOf(d).replace(/^From /, '')), short(d.created_at), ver(d), d.inv ? `<span class="pl b">${di('refresh', 14)}Synced</span>` : pill(d)],
      name === INV ? `Invoices you send and receipts for paid invoices appear here. <a href="${B()}inv/new/" data-link>Create an invoice</a>.` : `No documents in ${esc(name)} yet. <a href="${B()}vault/upload/?folder=${encodeURIComponent(name)}" data-link>Upload one</a>.`)}
    <div class="vx-tip">${di('spark', 16)}<span>${name === INV ? 'Every invoice you send from Encirco is kept here, and its receipt replaces it once you record the payment.' : 'Documents Encirco receives from CAC, EFCC and the Trademarks Registry are filed here automatically and marked Verified.'}</span></div>
  </div>${askBar()}`;
}

// ---------- V3 · Document preview ----------
function docView(id) { mount(() => paintDoc(id)); return loading([['Document']]); }
function paintDoc(id) {
  const d = V.docs.find((x) => x.id === id);
  if (!d) { C().view.innerHTML = `${topBar([['Not found']])}<div class="trk"><h1>Document not found</h1><p>It may have been deleted.</p></div>`; return; }
  const fo = folderOf(d), b = bizOf(bizIdOf(d)), ag = agencyOf(d), e = expState(d), edit = W.vedit === id;
  const shares = V.shares.filter((s) => (s.doc_ids || []).includes(d.id));
  const acts = [...shares.map((s) => [`Shared with ${s.recipient}`, `${dm(s.created_at)} · link ${new Date(s.expires_at) < new Date() ? 'expired' : `until ${dm(s.expires_at)}`}`]), [d.verified ? `Added by Encirco${ag ? ` from ${SHORT_AG[ag] || ag}` : ''}` : 'Uploaded by you', dm(d.created_at)]];
  C().view.innerHTML = `${topBar([[`${fo} / ${d.name}`]], fo)}${ph(d.name, `${B()}vault/f/${slug(fo)}/`)}
  <div class="vx-pv">
    <section class="vx-view" aria-label="Preview"><div class="tb"><span>${esc(kindTxt(d.kind))}${d.size_bytes ? ` · ${size(d.size_bytes)}` : ''}</span><span class="sp"></span>${d.path ? `<button type="button" data-vx="dl" aria-label="Download">${di('download', 16)}</button><button type="button" data-vx="open" aria-label="Open full size">${di('maximize', 16)}</button>` : ''}</div>
      <div class="vx-page" data-vxpage>${d.path ? '<div class="none">Loading preview…</div>' : '<div class="none">This record has no file attached.</div>'}</div></section>
    <aside class="vx-det"><h1>${esc(d.name)}</h1>
      <div class="vx-acts"><button class="b b-blue b-sm" type="button" data-vx="share" data-doc="${d.id}">${di('link', 14)}Share</button>${d.path ? `<button class="b b-line b-sm" type="button" data-vx="dl">${di('download', 14)}Download</button>` : ''}<button class="b b-ghost b-sm" type="button" data-vx="edit" aria-expanded="${edit}">${edit ? 'Close' : 'More'}</button></div>
      ${edit ? `<form class="vx-edit" data-vxedit novalidate>${kit.field('Name', kit.inp('name', d.name, 'maxlength="200"'))}${kit.field('Folder', `<div class="dk-in"><select name="folder">${[...folderNames(), 'Other'].filter((n) => n !== INV).map((n) => `<option${n === fo ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select>${di('updown', 14)}</div>`)}${kit.field('Expires', `<div class="dk-in"><input type="date" name="expires_on" value="${esc(d.expires_on || '')}"></div>`)}
        <div class="vx-ft"><button class="b b-ghost b-sm" type="button" data-vx="del" style="color:var(--rd);margin-right:auto">${W.vdel === id ? 'Click again to delete for good' : 'Delete'}</button><span class="msg" data-wmsg role="alert"></span><button class="b b-dark b-sm" type="submit">Save</button></div></form>` : ''}
      ${d.verified ? `<div class="vx-ok">${di('checkc', 16)}<span>Received by Encirco from ${esc(ag ? SHORT_AG[ag] || ag : 'the registry')} and checked against the filing</span></div>` : `<div class="vx-ok grey">${di('info', 16)}<span>${d.filing_id ? 'Uploaded for a filing · your filing agent checks it before submitting' : 'Uploaded by you · Encirco hasn’t checked this file'}</span></div>`}
      <div class="vx-kvs">${[['Business', b ? shortCo(b.name) : '—'], ['Document type', kindTxt(d.kind)], ['Issued by', d.verified ? ag || 'Encirco' : d.person || 'You'], ['Added', short(d.created_at)], b?.rc_number && ['RC number', rcTxt(b.rc_number)], ['Expires', d.expires_on ? `${short(d.expires_on)}${e === 'expired' ? ' · expired' : ''}` : 'Not set'], ['Folder', fo]].filter(Boolean).map(([k, v]) => `<div class="vx-kv"><span>${k}</span><span${k === 'Expires' && e ? ` style="color:var(--${e === 'expired' ? 'rd' : 'am'})"` : ''}>${esc(v)}</span></div>`).join('')}</div>
      <h3>Activity</h3>${acts.map(([t, s]) => `<div class="vx-act"><b>${esc(t)}</b><small>${esc(s)}</small></div>`).join('')}
      ${d.verified && /Corporate Affairs/.test(ag) ? `<div class="vx-card"><b>Need a certified true copy?</b><p>Your filing agent can request a CTC from CAC. We’ll confirm the CAC fee before anything is paid.</p><div><button class="b b-soft b-sm" type="button" data-vx="ctc">Request CTC</button></div></div>` : ''}
    </aside>
  </div>${askBar()}`;
  if (d.path) signed(d.path).then((u) => { const pg = $('[data-vxpage]'); if (!pg) return; pg.innerHTML = /^image\//.test(d.mime || '') ? `<img src="${esc(u)}" alt="${esc(d.name)}">` : `<iframe src="${esc(u)}#toolbar=0&view=FitH" title="${esc(d.name)}"></iframe>`; }).catch(() => { const pg = $('[data-vxpage]'); if (pg) pg.innerHTML = '<div class="none">We couldn’t load the preview. Try Download.</div>'; });
}

// ---------- V4 · Upload & sort ----------
const RULES = [
  [/tax.?clear|\btcc\b/i, 'Tax', 'tcc', 'Tax clearance certificate', () => `${new Date().getFullYear()}-12-31`],
  [/\btin\b|tax.?id/i, 'Tax', 'tin', 'TIN certificate'], [/\bvat\b/i, 'Tax', 'vat', 'VAT return'],
  [/memart|memorandum|articles/i, 'Incorporation', 'memart', 'MEMART'], [/status.?report/i, 'Incorporation', 'status', 'CAC status report'],
  [/incorporat|\bcac\b.*cert|cert.*\bcac\b/i, 'Incorporation', 'cert', 'Certificate of incorporation'], [/cac.?1|cac.?2|cac.?7/i, 'Incorporation', 'cac', 'CAC form'],
  [/resolution/i, 'Incorporation', 'resolution', 'Board resolution'], [/share.?cert/i, 'Directors & shareholders', 'share_cert', 'Share certificate'],
  [/passport|\bnin\b|driver|licen[cs]e.?card|voter|id.?card|national.?id/i, 'Directors & shareholders', 'id', 'Director ID'], [/signature/i, 'Directors & shareholders', 'signature', 'Signature'],
  [/scuml/i, 'Licences & permits', 'scuml', 'SCUML certificate'], [/nafdac/i, 'Licences & permits', 'licence', 'NAFDAC listing'], [/permit|premises/i, 'Licences & permits', 'permit', 'Business premises permit'],
  [/trade.?mark|\btm\b/i, 'Trademarks', 'trademark', 'Trademark'], [/lease|tenancy/i, 'Contracts', 'lease', 'Lease'], [/contract|agreement|\bnda\b|offer.?letter/i, 'Contracts', 'contract', 'Contract'],
  [/mandate|reference.?letter|\bkyc\b|bank/i, 'Bank & KYC', 'bank', 'Bank document'], [/receipt/i, 'Tax', 'receipt', 'Receipt'], [/utility|electric|phcn|nepa/i, 'Directors & shareholders', 'utility', 'Proof of address'],
];
const EXT = { 'application/pdf': 'pdf', 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };
function guess(file, folder) {
  const base = file.name.replace(/\.[a-z0-9]+$/i, '').replace(/[_-]+/g, ' ');
  const r = RULES.find(([re]) => re.test(base));
  const ext = EXT[file.type] || 'pdf';
  if (!r) return { folder: folder || 'Other', kind: null, name: file.name.slice(0, 200), sure: false, expires: '' };
  return { folder: folder && folder !== 'Other' ? folder : r[1], kind: r[2], name: `${r[3]}.${ext}`, sure: true, expires: r[4] ? r[4]() : '' };
}
function uploadView() { W.vup = W.vup || []; mount(paintUpload); return loading([['Upload']]); }
function paintUpload() {
  const folder = new URLSearchParams(location.search).get('folder') || '';
  const biz = C().D.businesses || [];
  const row = (u, i) => {
    if (u.err) return `<div class="vx-up err"><span class="vx-ic">${di('alert', 16)}</span><span class="t"><b>${esc(u.file)}</b><small>${esc(u.err)}</small></span><button class="b b-line b-sm" type="button" data-vx="pick">Choose again</button></div>`;
    if (!u.doc) return `<div class="vx-up"><span class="vx-ic">${di('file', 16)}</span><span class="t"><b>${esc(u.file)}</b><small>Uploading…</small></span><span class="pl b">${kit.spin(14)}Uploading</span></div>`;
    const d = u.doc;
    const what = [u.sure ? `Looks like: ${kindTxt(d.kind)}` : 'Couldn’t tell what this is from the name', `Filed in ${folderOf(d)}`, biz.length > 1 && bizName(d.business_id), d.expires_on && `expires ${short(d.expires_on)}${days(today(), d.expires_on) > 30 ? ` · we’ll remind you ${short(addDays(d.expires_on, -30))}` : ''}`, d.name !== u.file && `renamed “${d.name}”`].filter(Boolean).join(' · ');
    return `<div class="vx-up" data-i="${i}"><span class="vx-ic">${di(docIcon(d), 16)}</span><span class="t"><b>${esc(u.file)}</b><small>${esc(what)}</small></span>${u.sure ? `<span class="pl g">${di('checkc', 14)}Filed</span>` : `<span class="pl a">${di('alert', 14)}Check</span>`}<button class="b b-ghost b-sm" type="button" data-vx="change" data-i="${i}">${u.open ? 'Close' : 'Change'}</button>
      ${u.open ? `<form class="ch" data-vxch="${i}" novalidate>${kit.field('Name', kit.inp('name', d.name, 'maxlength="200"'))}${kit.field('Folder', `<div class="dk-in"><select name="folder">${[...folderNames(), 'Other'].filter((n) => n !== INV).map((n) => `<option${n === folderOf(d) ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select>${di('updown', 14)}</div>`)}${kit.field('Expires (optional)', `<div class="dk-in"><input type="date" name="expires_on" value="${esc(d.expires_on || '')}"></div>`)}<button class="b b-dark b-sm" type="submit" style="height:40px">Save</button></form>` : ''}</div>`;
  };
  C().view.innerHTML = `${topBar([['Upload']], folder)}${ph('Upload', B() + 'vault/')}
  <div class="vx">
    <div class="vx-h"><div class="t"><h1>Upload documents</h1><p>Drop anything. Encirco names each file from what it can tell, files it in a folder and reminds you before the expiry dates you add.</p></div></div>
    ${biz.length > 1 ? `<div class="vx-bar">${biz.map((b) => `<button class="vx-chip" type="button" data-vx="upbiz" data-id="${b.id}" aria-pressed="${(W.vupbiz || curBiz() || C().D.biz?.id || biz[0].id) === b.id}">${di('building', 14)}${esc(shortCo(b.name))}</button>`).join('')}</div>` : ''}
    <label class="vx-drop" data-vxdrop>${di('upload', 22)}<b>Drop files here or browse</b><small>PDF, JPG, PNG or WEBP · up to 10 MB each · photos of paper documents work too</small><input type="file" multiple accept="application/pdf,image/png,image/jpeg,image/webp" data-vxfile></label>
    ${W.vup.map(row).join('')}
    ${W.vup.some((u) => u.doc) ? `<div class="vx-ft"><a class="b b-line b-sm" href="${B()}vault/" data-link>Back to Vault</a></div>` : ''}
  </div>${askBar()}`;
}
async function addFiles(files) {
  const folder = new URLSearchParams(location.search).get('folder') || '';
  const D = C().D, uid = D.user.id;
  const bizId = W.vupbiz || curBiz() || D.biz?.id || D.businesses?.[0]?.id || null;
  for (const file of files) {
    const u = { file: file.name }; W.vup.unshift(u);
    if (!EXT[file.type]) { u.err = 'This file type isn’t supported · upload a PDF, JPG, PNG or WEBP'; continue; }
    if (file.size > 10485760) { u.err = 'Over 10 MB · compress it or upload a smaller scan'; continue; }
    if (file.size < 2048 && /^image\//.test(file.type)) { u.err = 'Too small to read · retake the photo in good light, or upload the PDF'; continue; }
    const g = guess(file, folder); u.sure = g.sure;
    paintUpload();
    try {
      const path = `${uid}/vault/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${EXT[file.type]}`;
      const up = await sb.storage.from('enc-vault').upload(path, file, { contentType: file.type, upsert: false }); if (up.error) throw up.error;
      const { data, error } = await sb.from('enc_documents').insert({ business_id: bizId, folder: g.folder, name: g.name, path, size_bytes: file.size, mime: file.type, kind: g.kind, expires_on: g.expires || null }).select('*').single();
      if (error) throw error;
      V.docs.unshift(data); u.doc = data;
    } catch (err) { u.err = friendly(err); }
  }
  paintUpload();
}

// ---------- V5 · Share a document pack ----------
const PACK = [['cert', 'Certificate of incorporation'], ['memart', 'MEMART (stamped)'], ['status', 'CAC status report'], ['resolution', 'Board resolution'], ['id', 'Directors’ IDs'], ['tin', 'TIN certificate']];
function openShare(opts) {
  const D = C().D;
  const pool0 = opts.doc ? V.docs.filter((d) => d.id === opts.doc) : opts.folder ? docsIn(opts.folder) : V.docs.filter(inBiz);
  const bizId = opts.doc ? bizIdOf(pool0[0]) : curBiz() || D.biz?.id || null;
  const pool = (opts.doc || opts.folder ? pool0 : V.docs.filter((d) => !bizId || bizIdOf(d) === bizId)).filter((d) => d.path);
  const pre = new Set(opts.doc || opts.folder ? pool.map((d) => d.id) : pool.filter((d) => PACK.some(([k]) => k === d.kind)).map((d) => d.id));
  const b = bizOf(bizId);
  W.vshare = { pool, pre, bizId, step: 'pick' };
  const missing = opts.doc || opts.folder ? [] : PACK.filter(([k]) => !pool.some((d) => d.kind === k));
  const ov = document.createElement('div'); ov.className = 'vx-ov'; ov.dataset.vxov = '';
  ov.innerHTML = `<form class="vx-dlg" role="dialog" aria-modal="true" aria-labelledby="vx-sh" data-vxshare novalidate>
    <div class="h"><div class="t"><h2 id="vx-sh">Share ${opts.doc ? esc(pool[0]?.name || 'document') : opts.folder ? esc(opts.folder) : 'a document pack'}</h2><p>${b ? `${esc(shortCo(b.name))} · ` : ''}links that open without signing in</p></div><button type="button" data-vx="close" aria-label="Close">${di('close', 18)}</button></div>
    ${kit.field('Who is it for?', kit.inp('recipient', '', 'maxlength="120" placeholder="e.g. PremiumTrust Bank, Lekki branch" required'))}
    <div class="vx-pack"><small>${opts.doc || opts.folder ? 'Documents' : 'Documents banks usually ask for'}</small>${pool.length ? pool.slice(0, 30).map((d) => `<label><input type="checkbox" name="doc" value="${d.id}"${pre.has(d.id) ? ' checked' : ''}><span>${esc(d.name)}</span><small>${esc(folderOf(d))}</small></label>`).join('') : '<label class="miss"><span>No files to share yet.</span></label>'}
      ${missing.map(([, t]) => `<label class="miss">${di('info', 16)}<span>${t}</span><small>Not in your Vault yet</small></label>`).join('')}</div>
    <div class="vx-row"><span>Links expire</span><select name="ttl"><option value="1">1 day</option><option value="3">3 days</option><option value="7" selected>7 days</option></select></div>
    <div class="vx-row"><span>Access</span><span>Anyone with a link can view and download that file until it expires</span></div>
    <div data-vxout></div>
    <div class="vx-ft"><span class="msg" data-wmsg role="alert" style="margin-right:auto"></span><button class="b b-ghost b-sm" type="button" data-vx="close">Cancel</button><button class="b b-blue b-sm" type="submit">Create links</button></div></form>`;
  document.body.append(ov); $('[name=recipient]', ov).focus();
}
const closeShare = () => { const o = $('[data-vxov]'); if (o) { o.removeAttribute('data-vxov'); leave(o, () => o.remove()); } W.vshare = null; };
async function makeShare(fm) {
  const fd = new FormData(fm), m = $('[data-wmsg]', fm);
  const recipient = String(fd.get('recipient') || '').trim(), ids = fd.getAll('doc'), ttl = Number(fd.get('ttl')) || 7;
  if (recipient.length < 2) { m.textContent = 'Say who the links are for.'; return; }
  if (!ids.length) { m.textContent = 'Tick at least one document.'; return; }
  const docs = W.vshare.pool.filter((d) => ids.includes(d.id));
  const btn = $('button[type=submit]', fm); btn.disabled = true; m.textContent = '';
  try {
    const { data, error } = await sb.storage.from('enc-vault').createSignedUrls(docs.map((d) => d.path), ttl * 86400, { download: false });
    if (error) throw error;
    const exp = new Date(Date.now() + ttl * 864e5);
    const ins = await sb.from('enc_vault_shares').insert({ business_id: W.vshare.bizId, recipient, purpose: null, doc_ids: docs.map((d) => d.id), expires_at: exp.toISOString() }).select('*').single();
    if (ins.error) throw ins.error; V.shares.unshift(ins.data);
    const b = bizOf(W.vshare.bizId), D = C().D;
    const lines = docs.map((d, i) => `${i + 1}. ${d.name}\n${data[i]?.signedUrl || ''}`).join('\n\n');
    const text = `Hello,\n\nHere ${docs.length === 1 ? 'is the document' : `are the ${docs.length} documents`} for ${b ? shortCo(b.name) : 'our business'}. The links work until ${short(exp)}.\n\n${lines}\n\n${D.profile.full_name || ''}`.trim();
    W.vshare.text = text;
    $('[data-vxout]', fm).innerHTML = `<textarea class="vx-msg" readonly aria-label="Message with links">${esc(text)}</textarea>`;
    $('.vx-ft', fm).innerHTML = `<span class="msg" style="margin-right:auto;color:var(--gr)">${docs.length} link${docs.length === 1 ? '' : 's'} ready · until ${short(exp)}</span><a class="b b-line b-sm" href="mailto:?subject=${encodeURIComponent(`Documents for ${b ? shortCo(b.name) : 'our business'}`)}&body=${encodeURIComponent(text)}">Email</a><button class="b b-blue b-sm" type="button" data-vx="copy">${di('copy', 14)}Copy message</button>`;
  } catch (err) { btn.disabled = false; m.textContent = friendly(err); }
}

// ---------- V6 · Expiring & renewals ----------
function expiringView(tab) { mount(() => paintExpiring(tab)); return loading([['Expiring & renewals']]); }
function arItems() {
  const out = [], y = new Date().getFullYear();
  for (const b of (C().D.businesses || []).filter((x) => x.kind === 'company' && x.status === 'registered' && (!curBiz() || x.id === curBiz()))) {
    const f = facts({ d: { biz: b.id }, f: { business_id: b.id } });
    if (!f) { if (!W.vxRetry) W.vxRetry = setTimeout(() => { W.vxRetry = null; if (/\/vault\/expiring/.test(location.pathname)) paintExpiring(W.vxTab); }, 700); continue; }
    const inc = f.incorporated ? new Date(f.incorporated).getFullYear() : y - 1;
    for (let yr = Math.max(inc + 1, y - 2); yr <= y; yr++) if (!f.arFiled?.[yr]) out.push({ ar: true, id: `ar-${b.id}-${yr}`, name: `Annual returns ${yr}`, sub: 'CAC', business_id: b.id, expires_on: `${yr + 1}-06-30` });
  }
  return out;
}
function paintExpiring(tab = 'attention') {
  W.vxTab = tab;
  const items = [...V.docs.filter((d) => inBiz(d) && d.expires_on), ...arItems()].sort((a, b) => a.expires_on.localeCompare(b.expires_on));
  const lim = addDays(today(), 30), l90 = addDays(today(), 90);
  const grp = { attention: items.filter((d) => d.expires_on <= lim), next: items.filter((d) => d.expires_on > lim && d.expires_on <= l90), later: items.filter((d) => d.expires_on > l90) };
  const exp = (d) => (d.expires_on < today() ? `<span style="color:var(--rd)">${d.ar ? 'Overdue since' : 'Expired'} ${short(d.expires_on)}</span>` : d.expires_on <= lim ? `<span style="color:var(--am)">${short(d.expires_on)}</span>` : short(d.expires_on));
  const renew = (d) => (d.ar ? 'Encirco can file it' : d.kind === 'id' ? `Ask ${d.person || 'the director'} for a new ID` : d.kind === 'tcc' ? 'Needs your tax returns up to date' : 'Upload the renewed copy');
  const act = (d) => (d.ar ? `<a class="b b-blue b-sm" href="${B()}new/annual-returns/" data-link>File now</a>` : `<a class="b ${expState(d) ? 'b-blue' : 'b-line'} b-sm" href="${B()}vault/upload/?folder=${encodeURIComponent(folderOf(d))}" data-link>Upload new</a>`);
  const rows = grp[tab] || [];
  const tabs = [['attention', 'Needs attention'], ['next', 'Next 90 days'], ['later', 'Later']];
  const noDates = V.docs.filter((d) => inBiz(d) && !d.expires_on && ['tcc', 'permit', 'licence', 'id', 'scuml'].includes(d.kind)).length;
  C().view.innerHTML = `${topBar([['Expiring & renewals']])}${ph('Expiring & renewals', B() + 'vault/')}
  <div class="vx">
    <div class="vx-h"><div class="t"><h1>Expiring & renewals</h1><p>Encirco tracks the expiry dates on your documents and the filings that fall due, so nothing lapses quietly.</p></div></div>
    <nav class="vx-tabs" aria-label="When">${tabs.map(([k, t]) => `<a href="${B()}vault/expiring/${k === 'attention' ? '' : k + '/'}" data-link${k === tab ? ' aria-current="page"' : ''}>${t}<span>${grp[k].length}</span></a>`).join('')}</nav>
    ${rows.length ? `<div class="vx-tbl"><table><thead><tr><th>Document</th><th class="hm">Business</th><th>Expires</th><th class="hm">Renewal</th><th class="rt hp"></th></tr></thead><tbody>${rows.map((d) => `<tr data-href="${d.ar ? `${B()}new/annual-returns/` : `${B()}vault/d/${d.id}/`}"><td>${d.ar ? `<div class="vx-n"><span class="vx-ic">${di('building', 15)}</span><span><b>${esc(d.name)}</b><small>${esc(d.sub)}</small></span></div>` : nameCell(d, folderOf(d))}</td><td class="hm">${esc(bizName(d.business_id || bizIdOf(d)))}</td><td>${exp(d)}</td><td class="hm">${esc(renew(d))}</td><td class="rt hp">${act(d)}</td></tr>`).join('')}</tbody></table></div>`
      : `<div class="vx-tbl"><p class="vx-empty">${tab === 'attention' ? 'Nothing needs attention right now.' : 'Nothing in this window.'} Add expiry dates to documents and they’ll show up here.</p></div>`}
    ${noDates ? `<div class="vx-tip">${di('spark', 16)}<span>${noDates} permit${noDates === 1 ? '' : 's'}, licence${noDates === 1 ? '' : 's'} or ID${noDates === 1 ? '' : 's'} ${noDates === 1 ? 'has' : 'have'} no expiry date yet. Open ${noDates === 1 ? 'it' : 'each one'} and choose More to add the date.</span></div>` : ''}
  </div>${askBar()}`;
}

// ---------- V7 · Ask the Vault ----------
function askView() { mount(paintAsk); return loading([['Ask']]); }
function answer(q) {
  const D = C().D, bid = curBiz() || D.biz?.id || D.businesses?.[0]?.id, b = bizOf(bid);
  const f = b ? facts({ d: { biz: b.id }, f: { business_id: b.id } }) : null;
  const co = D.filings?.find((x) => x.business_id === bid && ['company', 'business-name'].includes(x.filing_slug));
  const src = V.docs.filter((d) => bizIdOf(d) === bid && ['cert', 'memart', 'status', 'share_cert', 'cac'].includes(d.kind)).slice(0, 3);
  const chips = (src.length ? src.map((d) => [d.name, `${B()}vault/d/${d.id}/`]) : co ? [[`${shortCo(b?.name)} registration`, `${B()}filings/`]] : []);
  const nm = shortCo(f?.name || b?.name || 'your business'), n = (x) => Number(x || 0).toLocaleString('en-NG');
  const res = (html, more = []) => ({ html, chips, more, from: 'From your company records' });
  if (!b) return { html: 'Add a business first and I’ll answer from its records.', chips: [], more: [] };
  if (!f) return null;
  const docs = V.docs.filter(inBiz);
  if (/expir|renew|lapse|due/i.test(q)) { const a = attention(); return { html: a.length ? `<ul>${a.map((d) => `<li>${esc(d.name)}, ${expState(d) === 'expired' ? 'expired' : 'expires'} ${short(d.expires_on)}</li>`).join('')}</ul>` : 'Nothing in your Vault expires in the next 30 days.', chips: a.slice(0, 3).map((d) => [d.name, `${B()}vault/d/${d.id}/`]), more: [['See all renewals', `${B()}vault/expiring/`]], from: `From ${a.length} document${a.length === 1 ? '' : 's'}` }; }
  if (/share.?capital|shares|sharehold|own(s|er)|register of members|share register|who signed|subscriber/i.test(q)) {
    const sh = f.shareholders || [];
    const list = sh.length ? sh.map((s) => `${esc(s.name)} (${n(s.shares)} shares)`).join(sh.length === 2 ? ' and ' : ', ') : '';
    if (/register|list/i.test(q) && sh.length) return res(`<ul>${sh.map((s) => `<li>${esc(s.name)}, ${n(s.shares)} shares${f.shares ? ` (${Math.round((s.shares / f.shares) * 1000) / 10}%)` : ''}</li>`).join('')}</ul>`, [['Change share capital', `${B()}new/share-capital/`]]);
    return res(`${esc(nm)} has issued share capital of ₦${n(f.capital || f.shares)}${f.shares ? ` (${n(f.shares)} ordinary shares)` : ''}.${list ? ` ${/signed|subscriber/i.test(q) ? 'The MEMART subscribers are' : 'The shareholders are'} ${list}.` : ' No shareholders are recorded on Encirco yet.'}`, [['Show the share register', 'q:Show the share register'], ['Has anything changed since?', 'q:Has anything changed since incorporation?'], ['Change share capital', `${B()}new/share-capital/`]]);
  }
  if (/director|secretary|who runs|board/i.test(q)) { const ds = f.directors || []; return res(ds.length ? `${esc(nm)} has ${ds.length} director${ds.length === 1 ? '' : 's'}: ${ds.map((x) => `${esc(x.name)}${x.since ? ` (since ${short(x.since)})` : ''}`).join(', ')}.` : 'No directors are recorded on Encirco yet.', [['Change directors', `${B()}new/change-of-directors/`]]); }
  if (/address|office|located|where.*(we|company)/i.test(q)) return res(f.address ? `The registered office of ${esc(nm)} is ${esc(f.address)}.` : 'There’s no registered address on Encirco yet.', [['Change address', `${B()}new/change-of-address/`]]);
  if (/\brc\b|registration number|rc number|bn number/i.test(q)) return res(f.rc ? `${esc(nm)}’s registration number is ${esc(rcTxt(f.rc))}.` : `${esc(nm)} doesn’t have a registration number on Encirco yet.`);
  if (/incorporat|registered on|when.*(start|register)/i.test(q)) return res(f.incorporated ? `${esc(nm)} was registered on ${short(f.incorporated)}.` : `${esc(nm)}’s registration isn’t complete on Encirco yet.`);
  if (/changed|change since|history/i.test(q)) { const ch = (D.filings || []).filter((x) => x.business_id === bid && x.status === 'approved' && /^change|share-capital|annual/.test(x.filing_slug)); return res(ch.length ? `<ul>${ch.map((x) => `<li>${esc(x.title || x.filing_slug)}, approved ${short(x.updated_at)}</li>`).join('')}</ul>` : `No changes have been filed for ${esc(nm)} since it was registered.`); }
  const words = q.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((w) => w.length > 2 && !/^(the|our|where|what|find|show|is|my|for|and|me|copy|document|documents|file|files)$/.test(w));
  const hits = words.length ? docs.filter((d) => words.some((w) => `${d.name} ${kindTxt(d.kind)} ${folderOf(d)}`.toLowerCase().includes(w))) : [];
  if (hits.length) return { html: `I found ${hits.length} matching document${hits.length === 1 ? '' : 's'}.`, chips: hits.slice(0, 6).map((d) => [d.name, `${B()}vault/d/${d.id}/`]), more: [], from: `From ${hits.length} document${hits.length === 1 ? '' : 's'}` };
  return { html: 'I couldn’t find that in your Vault. I can answer questions about your directors, shareholders, share capital, address and registration number, find documents by name, and tell you what’s expiring.', chips: [], more: [['Who are our directors?', 'q:Who are our directors?'], ['What’s our share capital?', 'q:What’s our share capital?'], ['What’s expiring soon?', 'q:What’s expiring soon?']], from: 'Not found' , fallback: true };
}
// Questions the record rules can't answer go to Compass (enc-ai), which reads only this customer's records.
function viaCompass(q, a) {
  const bid = curBiz() || C().D.biz?.id || C().D.businesses?.[0]?.id;
  const key = `${bid}|${q}`, cache = (W.vxAI ||= {});
  const hit = cache[key];
  if (hit?.text) {
    const named = V.docs.filter((d) => hit.text.includes(`"${d.name}"`) || hit.text.includes(`“${d.name}”`)).slice(0, 6);
    return { html: aiHtml(hit.text), raw: true, chips: named.map((d) => [d.name, `${B()}vault/d/${d.id}/`]), more: [], from: 'Compass · from your Encirco records' };
  }
  if (hit?.err) return { ...a, html: esc(hit.err) + ' ' + a.html };
  if (!hit) {
    cache[key] = { wait: true };
    compass({ mode: 'vault', q, business_id: bid }).then((text) => { cache[key] = { text }; }, (err) => { cache[key] = { err: err.message }; })
      .then(() => { if (/\/vault\/ask/.test(location.pathname) && W.vq === q) paintAsk(); });
  }
  return { html: '<span class="ap-dots" aria-label="Compass is looking through your records"><span></span><span></span><span></span></span>', raw: true, chips: [], more: [], from: 'Compass is looking through your records' };
}
function paintAsk() {
  const q = W.vq || '';
  let a = q ? answer(q) : null;
  if (a?.fallback) a = viaCompass(q, a);
  if (q && !a && !W.vxRetry) W.vxRetry = setTimeout(() => { W.vxRetry = null; if (/\/vault\/ask/.test(location.pathname)) paintAsk(); }, 700);
  const chip = ([t, h], ic = 'file') => (h.startsWith('q:') ? `<button class="vx-chip" type="button" data-vx="ask" data-q="${esc(h.slice(2))}">${di('spark', 14)}${esc(t)}</button>` : `<a class="vx-chip" href="${h}" data-link>${di(ic, 14)}${esc(t)}</a>`);
  C().view.innerHTML = `${topBar([['Ask']])}${ph('Ask the Vault', B() + 'vault/')}
  <div class="vx">
    <div class="vx-h"><div class="t"><h1>Ask the Vault</h1><p>Answers come only from your Encirco records and documents, with links to where they came from.</p></div></div>
    ${q ? `<div class="vx-q"><p>${esc(q)}</p></div>${a ? `<div class="vx-ans"><div class="h">${di('spark', 14)}${esc(a.from || 'From your records')}</div>${a.raw || /^<ul>/.test(a.html) ? a.html : `<p>${a.html}</p>`}${a.chips.length ? `<div class="vx-bar">${a.chips.map((c) => chip(c)).join('')}</div>` : ''}</div>${a.more.length ? `<div class="vx-bar">${a.more.map((c) => chip(c, 'spark')).join('')}</div>` : ''}` : '<p class="ap-loading">Reading your records…</p>'}`
      : `<div class="vx-bar">${[['Who are our directors?'], ['What’s our share capital?'], ['What’s expiring soon?'], ['Where is our certificate of incorporation?']].map(([t]) => chip([t, 'q:' + t])).join('')}</div>`}
  </div>${askBar('vx-ask-p')}`;
}

// ---------- Routes ----------
FLOW_ROUTES.unshift(
  [/^\/dashboard\/vault\/?$/, homeView, 'vault'],
  [/^\/dashboard\/vault\/upload\/?$/, uploadView, 'vault'],
  [/^\/dashboard\/vault\/expiring\/?$/, () => expiringView('attention'), 'vault'],
  [/^\/dashboard\/vault\/expiring\/(next|later)\/?$/, (t) => expiringView(t), 'vault'],
  [/^\/dashboard\/vault\/ask\/?$/, askView, 'vault'],
  [/^\/dashboard\/vault\/f\/([a-z0-9-]+)\/?$/, (s) => folderView(s, 'all'), 'vault'],
  [/^\/dashboard\/vault\/f\/([a-z0-9-]+)\/(encirco|uploaded)\/?$/, (s, t) => folderView(s, t), 'vault'],
  [/^\/dashboard\/vault\/d\/([0-9a-f-]{36})\/?$/, docView, 'vault'],
);

// ---------- Events ----------
const onV = () => /\/dashboard\/vault\b/.test(location.pathname);
const repaint = () => { const p = location.pathname; if (/\/vault\/?$/.test(p)) paintHome(); else if (/\/vault\/upload/.test(p)) paintUpload(); else if (/\/vault\/expiring/.test(p)) paintExpiring(W.vxTab); else if (/\/vault\/d\//.test(p)) paintDoc(p.match(/d\/([0-9a-f-]{36})/)[1]); else { const m = p.match(/vault\/f\/([a-z0-9-]+)(?:\/(encirco|uploaded))?/); if (m) paintFolder(m[1], m[2] || 'all'); } };
document.addEventListener('click', async (e) => {
  const tr = e.target.closest('.vx-tbl tr[data-href]');
  if (tr && !e.target.closest('a,button') && onV()) return C().go(tr.dataset.href);
  const b = e.target.closest('[data-vx]');
  if (!b) { if (e.target.matches('[data-vxov]')) closeShare(); return; }
  const a = b.dataset.vx;
  if (a === 'close') return closeShare();
  if (a === 'copy') { try { await navigator.clipboard.writeText(W.vshare?.text || ''); C().toast('Message copied.'); } catch { $('.vx-msg')?.select(); } return; }
  if (!onV()) return;
  const id = location.pathname.match(/vault\/d\/([0-9a-f-]{36})/)?.[1], d = id && V.docs.find((x) => x.id === id);
  if (a === 'biz') { W.vbiz = b.dataset.id || null; return paintHome(); }
  if (a === 'upbiz') { W.vupbiz = b.dataset.id; return paintUpload(); }
  if (a === 'pick') return $('[data-vxfile]')?.click();
  if (a === 'share') return openShare({ doc: b.dataset.doc, folder: b.dataset.folder });
  if (a === 'ask') { W.vq = b.dataset.q; return location.pathname.includes('/vault/ask') ? paintAsk() : C().go(`${B()}vault/ask/`); }
  if (a === 'ctc') return C().toast('CTC requests open soon, we’ll let you know.');
  if (a === 'edit') { W.vedit = W.vedit === id ? null : id; W.vdel = null; return paintDoc(id); }
  if (a === 'change') { const u = W.vup[Number(b.dataset.i)]; u.open = !u.open; return paintUpload(); }
  if ((a === 'dl' || a === 'open') && d?.path) {
    const w = a === 'open' ? window.open('', '_blank') : null;
    try { const u = await signed(d.path, 120); if (w) w.location = u; else { const l = document.createElement('a'); l.href = u; l.download = d.name; l.target = '_blank'; l.rel = 'noopener'; document.body.append(l); l.click(); l.remove(); } } catch (err) { w?.close(); C().toast(friendly(err)); }
    return;
  }
  if (a === 'del' && d) {
    if (W.vdel !== id) { W.vdel = id; return paintDoc(id); }
    b.disabled = true;
    try { const { error } = await sb.from('enc_documents').delete().eq('id', id); if (error) throw error; if (d.path) await sb.storage.from('enc-vault').remove([d.path]); V.docs = V.docs.filter((x) => x.id !== id); W.vdel = null; W.vedit = null; C().toast('Document deleted.'); C().go(`${B()}vault/f/${slug(folderOf(d))}/`); }
    catch (err) { b.disabled = false; C().toast(friendly(err)); }
    return;
  }
  if (a === 'newfolder') {
    const bar = b.closest('.vx-h'); if (!bar || $('[data-vxnf]')) return $('[data-vxnf] input')?.focus();
    bar.insertAdjacentHTML('afterend', `<form class="vx-bar" data-vxnf novalidate><div class="dk-in" style="flex:1;max-width:360px"><input name="name" maxlength="60" placeholder="Folder name, e.g. Insurance" aria-label="Folder name"></div><button class="b b-dark b-sm" type="submit">Create folder</button><button class="b b-ghost b-sm" type="button" data-vx="nfx">Cancel</button><span class="msg" data-wmsg role="alert"></span></form>`);
    return $('[data-vxnf] input').focus();
  }
  if (a === 'nfx') return $('[data-vxnf]')?.remove();
});
document.addEventListener('input', (e) => { if (e.target.matches('[data-vxq]')) { W.vq0 = e.target.value; clearTimeout(W.vqT); W.vqT = setTimeout(() => { const pos = e.target.selectionStart; paintHome(); const i = $('[data-vxq]'); if (i) { i.focus(); i.setSelectionRange(pos, pos); } }, 180); } });
document.addEventListener('change', (e) => { if (e.target.matches('[data-vxfile]') && e.target.files?.length) { addFiles([...e.target.files]); e.target.value = ''; } });
document.addEventListener('dragover', (e) => { const z = e.target.closest?.('[data-vxdrop]'); if (z) { e.preventDefault(); z.classList.add('on'); } });
document.addEventListener('dragleave', (e) => { e.target.closest?.('[data-vxdrop]')?.classList.remove('on'); });
document.addEventListener('drop', (e) => { const z = e.target.closest?.('[data-vxdrop]'); if (!z) return; e.preventDefault(); z.classList.remove('on'); if (e.dataTransfer?.files?.length) addFiles([...e.dataTransfer.files]); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('[data-vxov]')) closeShare(); });
document.addEventListener('submit', async (e) => {
  const fm = e.target;
  if (fm.matches('[data-vxshare]')) { e.preventDefault(); return makeShare(fm); }
  if (fm.matches('[data-vxask]')) { e.preventDefault(); const q = String(new FormData(fm).get('q') || '').trim(); if (!q) return; W.vq = q; return location.pathname.includes('/vault/ask') ? paintAsk() : C().go(`${B()}vault/ask/`); }
  if (fm.matches('[data-vxnf]')) {
    e.preventDefault(); const n = String(new FormData(fm).get('name') || '').trim(), m = $('[data-wmsg]', fm);
    if (!n) { m.textContent = 'Name the folder.'; return; }
    if ([...folderNames(), 'Other'].some((x) => x.toLowerCase() === n.toLowerCase())) { m.textContent = 'You already have that folder.'; return; }
    const { error } = await sb.from('enc_vault_folders').insert({ name: n }); if (error) { m.textContent = friendly(error); return; }
    V.custom.push(n); C().toast(`Folder “${n}” created.`); return paintHome();
  }
  if (fm.matches('[data-vxedit]') || fm.matches('[data-vxch]')) {
    e.preventDefault();
    const fd = new FormData(fm), up = fm.matches('[data-vxch]') ? W.vup[Number(fm.dataset.vxch)] : null;
    const d = up ? up.doc : V.docs.find((x) => x.id === location.pathname.match(/vault\/d\/([0-9a-f-]{36})/)?.[1]);
    const name = String(fd.get('name') || '').trim();
    if (!name) return C().toast('Give the document a name.');
    const btn = $('button[type=submit]', fm); btn.disabled = true;
    const { data, error } = await sb.from('enc_documents').update({ name, folder: fd.get('folder'), expires_on: fd.get('expires_on') || null }).eq('id', d.id).select('*').single();
    if (error) { btn.disabled = false; return C().toast(friendly(error)); }
    Object.assign(d, data); if (up) { up.open = false; up.sure = true; } else W.vedit = null;
    C().toast('Saved.'); return repaint();
  }
});
