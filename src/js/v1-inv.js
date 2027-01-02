// V1 · Invoices, built to Figma "V1 · 10 Invoices" (662:512): list 663:289, New invoice 667:528, editor 667:2491,
// Send invoice 668:1077, Record payment 667:1479, styles 667:2490 and the style editor 667:3050.
// Invoices, customers and invoice settings are the owner's own rows. Sending, reminders and receipts go out by email
// from Encirco in the seller's name (enc_invoice_send); the customer opens and pays at encir.co/i/?t=…, by bank
// transfer straight to the seller. Payments are recorded by the owner (enc_invoice_pay); Encirco never holds money.
import { docHTML, printDoc, fitDoc, totals, NG, short, dm, daysBetween, esc, styleOf, thumbHTML, ensureDocCss, LAYOUTS, ACCENTS, HEADERS, STYLE0, layoutName, accentName, shortCo } from './inv-doc.js';

let C;
export function install(ctx) { C = ctx; C.ROUTES.invoices = route; ensureDocCss(); }

const B = () => `${C.BASE}invoices/`;
const S = { inv: null, cust: [], set: null, loading: false, err: null, logo: {} };
const W = { e: null, eid: null, modal: null, menu: null, saving: 0, saved: true, preview: false, confirm: null, st: null };
const iso = (d) => new Date(d).toISOString().slice(0, 10);
const today = () => iso(new Date(Date.now() - new Date().getTimezoneOffset() * 6e4));
const addDays = (d, n) => iso(new Date(new Date(`${d}T12:00:00`).getTime() + n * 864e5));
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const num = (v) => Number(String(v ?? '').replace(/[^\d.-]/g, '')) || 0;
const fmtNum = (v) => (v === '' || v == null ? '' : Number(v).toLocaleString('en-NG', { maximumFractionDigits: 2 }));
const ini = (n) => C.initials(n || '?');
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const ic = (n, s = 16) => C.ic(n, s);

// ---------- Data ----------
async function load() {
  if (S.loading) return; S.loading = true;
  try {
    const me = C.D.user.id;
    const [a, b, c] = await Promise.all([
      C.sb.from('enc_invoices').select('*').eq('owner_id', me).order('seq', { ascending: false }).limit(1000),
      C.sb.from('enc_customers').select('*').eq('owner_id', me).order('name').limit(2000),
      C.sb.from('enc_invoice_settings').select('*').eq('owner_id', me).maybeSingle(),
    ]);
    const err = [a, b, c].find((r) => r.error)?.error; if (err) throw err;
    S.inv = a.data || []; S.cust = b.data || []; S.set = c.data || null; S.err = null;
  } catch (e) { S.err = e; }
  S.loading = false; C.render();
}
const refresh = async (id) => {
  const { data, error } = await C.sb.from('enc_invoices').select('*').eq('id', id).single();
  if (error) throw error;
  const i = S.inv.findIndex((x) => x.id === id); if (i >= 0) S.inv[i] = data; else S.inv.unshift(data);
  if (W.eid === id) W.e = clone(data);
  return data;
};
const clone = (inv) => ({ ...inv, items: structuredClone(inv.items || []), style: { ...(inv.style || {}) } });
const custOf = (inv) => S.cust.find((c) => c.id === inv.customer_id) || { name: 'No customer yet' };
const bizOf = (inv) => C.D.biz.find((b) => b.id === inv.business_id) || C.curBiz() || null;
const docOf = (inv, cust = custOf(inv)) => {
  const b = bizOf(inv);
  return { invoice: inv, customer: cust, business: b ? { name: b.name, kind: b.kind, rc: b.rc_number, address: b.address, tin: b.tin } : null, seller: S.set || {}, owner: { name: C.D.profile?.full_name, workspace: C.D.profile?.workspace_name } };
};
// The business logo, signed for the app (the customer's page shows initials).
async function logoUrl(inv) {
  const b = bizOf(inv); if (!b?.logo_path) return null;
  if (S.logo[b.id] !== undefined) return S.logo[b.id];
  S.logo[b.id] = null;
  try { const { data } = await C.sb.storage.from('enc-vault').createSignedUrl(b.logo_path, 3600); S.logo[b.id] = data?.signedUrl || null; } catch { /* initials instead */ }
  return S.logo[b.id];
}
const mine = () => { const cur = C.curBiz(); return (S.inv || []).filter((i) => !cur || C.D.biz.length < 2 || !i.business_id || i.business_id === cur.id); };
const sellerName = () => shortCo(C.curBiz()?.name || C.D.profile?.workspace_name || C.D.profile?.full_name || 'Your business');

// Saved styles (settings.styles) and the default one.
const styles = () => {
  const list = Array.isArray(S.set?.styles) ? S.set.styles : [];
  return list.length ? list : [{ id: 'default', name: `${sellerName().split(' ')[0]} default`, ...STYLE0 }];
};
const defStyle = () => styles().find((x) => x.id === S.set?.default_style) || styles()[0];
const pick = (x) => ({ layout: x.layout, accent: x.accent, header: x.header, logo: x.logo !== false, tin: x.tin !== false, late_fee: !!x.late_fee, name: x.name, id: x.id });

// draft · sent · viewed · part · overdue · paid · void
function state(inv) {
  if (inv.status !== 'sent') return inv.status;
  if (inv.due_date < today() && totals(inv).balance > 0) return 'overdue';
  if (Number(inv.paid_amount) > 0) return 'part';
  return inv.viewed_at ? 'viewed' : 'sent';
}
const PILL = { draft: ['gray', 'Draft'], sent: ['dark', 'Sent'], viewed: ['dark', 'Viewed'], part: ['orange', 'Part paid'], overdue: ['red', 'Overdue'], paid: ['green', 'Paid'], void: ['gray', 'Cancelled'] };
const pill = (inv) => { const [c, t] = PILL[state(inv)] || PILL.draft; return `<span class="iv-pl ${c}"><i></i>${t}</span>`; };
const isOpen = (i) => i.status === 'sent';
const owed = (list) => list.filter(isOpen).reduce((s, i) => s + totals(i).balance, 0);
const linkOf = (inv) => `${location.origin}/i/?t=${encodeURIComponent(inv.public_token)}`;
const editable = (inv) => inv.status === 'draft' || (inv.status === 'sent' && !Number(inv.paid_amount));

const loading = () => ({ crumbs: [['Invoices']], html: `<div class="ls1"><p class="em1">${S.err ? esc(C.friendly(S.err)) : 'Loading your invoices…'}</p>${S.err ? '<button class="iv-b sec" type="button" data-invretry style="align-self:flex-start">Try again</button>' : ''}</div>`, bind: () => document.querySelector('[data-invretry]')?.addEventListener('click', () => { S.err = null; load(); C.render(); }) });

// ---------- Router ----------
function route(parts) {
  if (S.inv === null) { if (!S.loading && !S.err) load(); return loading(); }
  const [a, b] = parts;
  if (!a) return list();
  if (a === 'new') return list('new');
  if (a === 'customers') return customers(b);
  if (a === 'settings') return settings();
  if (a === 'styles') return styleEditor();
  const inv = S.inv.find((x) => x.id === a);
  if (!inv) return { crumbs: [['Invoices', B()], ['Not found']], html: `<div class="ls1"><div class="cd2"><p class="q">We couldn’t find that invoice</p><p class="lead">It may have been deleted, or it belongs to another account.</p><a class="iv-b sec" href="${B()}" data-link style="align-self:flex-start">Back to invoices</a></div></div>` };
  return editor(inv);
}

// ---------- Shared bits ----------
const btn = (kind, label, icon, attrs = '') => `<button class="iv-b ${kind}" type="button" ${attrs}>${icon ? ic(icon) : ''}${label}</button>`;
const lnk = (kind, label, icon, href, attrs = '') => `<a class="iv-b ${kind}" href="${href}" data-link ${attrs}>${icon ? ic(icon) : ''}${label}</a>`;
const av = (n) => `<span class="iv-av">${esc(ini(n))}</span>`;
const tog = (name, on, label, dis = false) => `<button type="button" class="iv-tg" role="switch" aria-checked="${!!on}" data-tg="${name}" aria-label="${esc(label)}"${dis ? ' disabled' : ''}></button>`;
const field = (label, inner, cls = '') => `<label class="iv-f ${cls}"><span>${label}</span>${inner}</label>`;
const input = (name, v, attrs = '') => `<span class="iv-in"><input name="${name}" value="${esc(v ?? '')}" ${attrs}></span>`;
const sel = (name, opts, v, aside = '', attrs = '') => `<span class="iv-in sel"><select name="${name}" ${attrs}>${opts.map(([k, t]) => `<option value="${esc(k)}"${String(k) === String(v) ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>${aside ? `<small data-aside>${aside}</small>` : ''}${ic('Chevron down', 14)}</span>`;
function modal(title, sub, body, foot, cls = '') {
  return `<div class="iv-scrim" data-scrim></div><div class="iv-md ${cls}" role="dialog" aria-modal="true" aria-labelledby="iv-md-h"><div class="hd"><div><h2 id="iv-md-h">${title}</h2>${sub ? `<p>${sub}</p>` : ''}</div><button type="button" class="iv-x" data-close aria-label="Close">${ic('Close', 16)}</button></div><div class="bd">${body}</div>${foot ? `<div class="ft">${foot}</div>` : ''}</div>`;
}
function bindModal(root, onClose) {
  const md = root.querySelector('.iv-md'); if (!md) return;
  const close = () => { W.modal = null; onClose ? onClose() : C.render(); };
  root.querySelectorAll('[data-close],[data-scrim]').forEach((x) => x.addEventListener('click', close));
  const k = (e) => { if (!md.isConnected) return removeEventListener('keydown', k); if (e.key === 'Escape') { removeEventListener('keydown', k); close(); } };
  addEventListener('keydown', k);
  (md.querySelector('[autofocus]') || md.querySelector('input,select,textarea,button:not([data-close])'))?.focus();
}

// ---------- List (663:289) ----------
const TABS = [['all', 'All'], ['draft', 'Drafts'], ['sent', 'Sent'], ['overdue', 'Overdue'], ['paid', 'Paid']];
const inTab = (i, t) => t === 'all' || (t === 'draft' ? i.status === 'draft' : t === 'sent' ? isOpen(i) && state(i) !== 'overdue' : t === 'overdue' ? state(i) === 'overdue' : t === 'paid' ? i.status === 'paid' : true);
const PERIODS = [['month', 'This month'], ['quarter', 'Last 3 months'], ['year', 'This year'], ['all', 'All time']];
const inPeriod = (i, p) => { const d = i.issue_date || i.created_at?.slice(0, 10) || today(); return p === 'all' ? true : p === 'month' ? d.slice(0, 7) === today().slice(0, 7) : p === 'quarter' ? d >= addDays(today(), -92) : d.slice(0, 4) === today().slice(0, 4); };
function list(open) {
  const sp = new URLSearchParams(location.search);
  const tab = TABS.some((t) => t[0] === sp.get('t')) ? sp.get('t') : 'all', q = (sp.get('q') || '').toLowerCase();
  const per = PERIODS.some((p) => p[0] === sp.get('p')) ? sp.get('p') : 'year', cf = sp.get('c') || '';
  const all = mine();
  const scoped = all.filter((i) => inPeriod(i, per) && (!cf || i.customer_id === cf));
  const open_ = all.filter(isOpen), late = open_.filter((i) => state(i) === 'overdue'), drafts = all.filter((i) => i.status === 'draft');
  const m0 = today().slice(0, 7);
  const paidM = all.filter((i) => Number(i.paid_amount) > 0 && String(i.paid_at || '').startsWith(m0));
  const rows = scoped.filter((i) => inTab(i, tab) && (!q || `${i.number} ${custOf(i).name} ${custOf(i).attn || ''} ${custOf(i).email || ''}`.toLowerCase().includes(q)));
  const count = (t) => scoped.filter((i) => inTab(i, t)).length;
  const qs = (o) => { const p = new URLSearchParams({ ...(tab !== 'all' ? { t: tab } : {}), ...(q ? { q } : {}), ...(per !== 'year' ? { p: per } : {}), ...(cf ? { c: cf } : {}), ...o }); [...p].forEach(([k, v]) => { if (!v) p.delete(k); }); const s = p.toString(); return `${B()}${s ? `?${s}` : ''}`; };
  const cust2 = (c) => c.attn || c.email || '';
  const body = rows.map((i) => {
    const c = custOf(i), t = totals(i), st = state(i), d = i.status === 'draft';
    return `<div class="iv-tr" role="row" data-row="${i.id}" tabindex="0"><span class="c1" role="cell">${d ? '—' : esc(i.number)}</span><span class="c2" role="cell">${av(c.name)}<span class="nm"><b>${esc(c.name)}</b><small>${esc(cust2(c))}</small></span></span><span class="c3 hm" role="cell">${d ? (i.send_on ? `Sends ${dm(i.send_on)}` : 'Not sent') : short(i.issue_date)}</span><span class="c4 hm${st === 'overdue' ? ' late' : ''}" role="cell">${d ? '—' : short(i.due_date)}</span><span class="c5" role="cell">${NG(isOpen(i) ? t.balance : t.due)}</span><span class="c6" role="cell">${pill(i)}</span><span class="c7" role="cell"><button type="button" class="iv-x" data-more="${i.id}" aria-label="More for ${esc(d ? 'draft' : i.number)}" aria-haspopup="menu">${ic('More', 16)}</button></span></div>`;
  }).join('') || `<div class="iv-empty">${all.length ? 'No invoices match.' : '<b>No invoices yet</b><span>Bill a customer in a minute. They get it by email and pay you by transfer.</span>'}${all.length ? '' : btn('pri', 'New invoice', 'Plus', 'data-new')}</div>`;
  const setup = !S.set?.account_no && all.length ? `<div class="iv-note">${ic('Bank', 16)}<span>Add your bank details so customers know where to pay.</span><a href="${B()}settings/" data-link>Add bank details</a></div>` : '';
  const stat = (label, val, sub, cls = '') => `<div class="iv-st"><span>${label}</span><b class="${cls}">${val}</b><small>${sub}</small></div>`;
  return {
    crumbs: [['Invoices']],
    html: `<div class="iv-pg">
      <div class="iv-hd"><div><h1>Invoices</h1><p>Bill your customers, get paid by transfer, and see who owes you.</p></div><span class="sp"></span>${lnk('sec', 'Invoice styles', 'Palette', `${B()}styles/`)}${btn('pri', 'New invoice', 'Plus', 'data-new')}</div>
      ${setup}
      <div class="iv-sts">${stat('Outstanding', NG(owed(all)), plural(open_.length, 'invoice') + ' waiting')}${stat('Overdue', NG(owed(late)), late.length ? `${plural(late.length, 'invoice')} past due` : 'Nothing late', late.length ? 'red' : '')}${stat('Paid this month', NG(paidM.reduce((s, i) => s + Number(i.paid_amount), 0)), plural(paidM.length, 'invoice') + ' paid', paidM.length ? 'green' : '')}${stat('Drafts', String(drafts.length), 'Not sent yet')}</div>
      <nav class="iv-tabs" aria-label="Filter invoices">${TABS.map(([k, t]) => `<a href="${qs({ t: k === 'all' ? '' : k })}" data-link${k === tab ? ' aria-current="page"' : ''}>${t}<small>${count(k)}</small></a>`).join('')}</nav>
      <div class="iv-tool"><form class="iv-search" data-invsearch role="search">${ic('Search', 16)}<input name="q" value="${esc(q)}" placeholder="Search invoices or customers" aria-label="Search invoices or customers"></form>
        <span class="iv-pop"><button class="iv-b sec${cf ? ' on' : ''}" type="button" data-pop="filter" aria-haspopup="menu" aria-expanded="${W.menu === 'filter'}">${ic('Filter')}${cf ? esc(S.cust.find((c) => c.id === cf)?.name || 'Customer') : 'Filter'}</button>${W.menu === 'filter' ? `<div class="iv-menu" role="menu"><a role="menuitem" href="${qs({ c: '' })}" data-link${!cf ? ' aria-current="true"' : ''}>All customers</a>${S.cust.map((c) => `<a role="menuitem" href="${qs({ c: c.id })}" data-link${cf === c.id ? ' aria-current="true"' : ''}>${esc(c.name)}</a>`).join('')}<hr><a role="menuitem" href="${B()}customers/" data-link>Manage customers</a></div>` : ''}</span>
        <span class="iv-pop"><button class="iv-b sec" type="button" data-pop="period" aria-haspopup="menu" aria-expanded="${W.menu === 'period'}">${ic('Calendar')}${PERIODS.find((p) => p[0] === per)[1]}</button>${W.menu === 'period' ? `<div class="iv-menu" role="menu">${PERIODS.map(([k, t]) => `<a role="menuitem" href="${qs({ p: k === 'year' ? '' : k })}" data-link${k === per ? ' aria-current="true"' : ''}>${t}</a>`).join('')}</div>` : ''}</span>
        <span class="sp"></span>${btn('ghost', 'Export', 'Download', `data-export${rows.length ? '' : ' disabled'}`)}</div>
      <div class="iv-tb" role="table" aria-label="Invoices"><div class="iv-tr th" role="row"><span class="c1" role="columnheader">Invoice</span><span class="c2" role="columnheader">Customer</span><span class="c3 hm" role="columnheader">Issued</span><span class="c4 hm" role="columnheader">Due</span><span class="c5" role="columnheader">Amount</span><span class="c6" role="columnheader">Status</span><span class="c7"></span></div>${body}</div>
      ${W.menu?.startsWith?.('row:') ? '' : ''}
    </div>${open === 'new' || W.modal === 'new' ? newModal() : ''}`,
    bind: () => {
      const f = document.querySelector('[data-invsearch]');
      f?.addEventListener('submit', (e) => { e.preventDefault(); C.nav(qs({ q: f.q.value.trim() })); });
      document.querySelectorAll('[data-new]').forEach((b) => b.addEventListener('click', () => C.nav(`${B()}new/`)));
      document.querySelectorAll('[data-pop]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); W.menu = W.menu === b.dataset.pop ? null : b.dataset.pop; C.render(); }));
      document.querySelector('.iv-menu')?.addEventListener('click', () => { W.menu = null; });
      const off = (e) => { if (!W.menu || e.target.closest('.iv-pop')) return; W.menu = null; removeEventListener('click', off); C.render(); };
      if (W.menu) addEventListener('click', off);
      document.querySelector('[data-export]')?.addEventListener('click', () => exportCsv(rows));
      document.querySelectorAll('[data-row]').forEach((r) => {
        const go = () => C.nav(`${B()}${r.dataset.row}/`);
        r.addEventListener('click', (e) => { if (!e.target.closest('[data-more],.iv-rmenu')) go(); });
        r.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target === r) go(); });
      });
      document.querySelectorAll('[data-more]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); rowMenu(b); }));
      if (open === 'new') bindNew();
    },
  };
}
function exportCsv(rows) {
  const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = [['Invoice', 'Customer', 'Email', 'Issued', 'Due', 'Total', 'Paid', 'Balance', 'Status'].map(q).join(',')];
  rows.forEach((i) => { const t = totals(i), c = custOf(i); lines.push([i.status === 'draft' ? '' : i.number, c.name, c.email, i.issue_date, i.due_date, t.due, t.paid, isOpen(i) ? t.balance : 0, PILL[state(i)][1]].map(q).join(',')); });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' }));
  a.download = `invoices-${today()}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function rowMenu(b) {
  document.querySelector('.iv-rmenu')?.remove();
  const inv = S.inv.find((x) => x.id === b.dataset.more); if (!inv) return;
  const items = [['open', 'Open'], isOpen(inv) && ['pay', 'Record payment'], isOpen(inv) && custOf(inv).email && ['remind', 'Send reminder'], ['pdf', inv.status === 'paid' ? 'Download receipt' : 'Download PDF'], ['dup', 'Duplicate'], inv.status === 'draft' && ['del', 'Delete draft']].filter(Boolean);
  const m = document.createElement('div'); m.className = 'iv-menu iv-rmenu'; m.setAttribute('role', 'menu');
  m.innerHTML = items.map(([k, t]) => `<button type="button" role="menuitem" data-act="${k}">${t}</button>`).join('');
  b.parentElement.style.position = 'relative'; b.parentElement.appendChild(m); m.querySelector('button').focus();
  const off = (e) => { if (e.target.closest('.iv-rmenu')) return; m.remove(); removeEventListener('click', off, true); };
  setTimeout(() => addEventListener('click', off, true));
  m.addEventListener('keydown', (e) => { if (e.key === 'Escape') { m.remove(); b.focus(); } });
  m.addEventListener('click', async (e) => {
    const k = e.target.closest('[data-act]')?.dataset.act; if (!k) return; m.remove();
    if (k === 'open') return C.nav(`${B()}${inv.id}/`);
    if (k === 'pay') { W.modal = 'pay'; return C.nav(`${B()}${inv.id}/`); }
    if (k === 'pdf') { const u = await logoUrl(inv); if (!printDoc(docOf(inv), inv.status === 'paid' ? 'receipt' : 'invoice', { logoUrl: u })) C.toast('Allow pop-ups to save the PDF.'); return; }
    if (k === 'dup') return duplicate(inv);
    if (k === 'remind') { try { const { error } = await C.sb.rpc('enc_invoice_send', { p_id: inv.id, p_kind: 'reminder' }); if (error) throw error; await refresh(inv.id); C.toast('Reminder sent.'); C.render(); } catch (x) { C.toast(C.friendly(x)); } return; }
    if (k === 'del') { const { error } = await C.sb.from('enc_invoices').delete().eq('id', inv.id); if (error) return C.toast(C.friendly(error)); S.inv = S.inv.filter((x) => x.id !== inv.id); C.toast('Draft deleted.'); C.render(); }
  });
}
async function duplicate(src) {
  const row = { owner_id: C.D.user.id, business_id: src.business_id || C.curBiz()?.id || null, customer_id: src.customer_id, items: structuredClone(src.items || []), issue_date: today(), due_date: addDays(today(), Math.max(0, daysBetween(src.issue_date, src.due_date))), vat_rate: src.vat_rate, wht_rate: src.wht_rate, terms: src.terms, reminders: src.reminders !== false, style: src.style || {}, notes: {} };
  const { data, error } = await C.sb.from('enc_invoices').insert(row).select('*').single();
  if (error) return C.toast(C.friendly(error));
  S.inv.unshift(data); C.toast('Copied to a new draft.'); C.nav(`${B()}${data.id}/`);
}

// ---------- New invoice (667:528) ----------
const DUE = [[0, 'On receipt'], [7, 'In 7 days'], [14, 'In 14 days'], [30, 'In 30 days']];
function newModal() {
  const sp = new URLSearchParams(location.search);
  W.n = W.n || { customer_id: sp.get('c') || S.cust[0]?.id || '', add: !S.cust.length, name: '', email: '', style: defStyle().id, issue: today(), due: 14, seed: sp.get('q') ? fromSentence(sp.get('q')) : null };
  if (W.n.seed && !W.n.seededCust) { W.n.seededCust = true; if (W.n.seed.customer_id) W.n.customer_id = W.n.seed.customer_id; else if (W.n.seed.newName) { W.n.add = true; W.n.name = W.n.seed.newName; } W.n.due = W.n.seed.days ?? 14; }
  const n = W.n, c = S.cust.find((x) => x.id === n.customer_id);
  const custSel = n.add ? `<div class="iv-2">${field('Customer name', input('c_name', n.name, 'maxlength="160" placeholder="e.g. Kola Logistics Ltd" autocomplete="off" autofocus'))}${field('Email', input('c_email', n.email, 'type="email" maxlength="160" placeholder="accounts@company.com"'))}</div>${S.cust.length ? `<button type="button" class="iv-lk" data-pickold>${ic('Users', 14)}Pick an existing customer</button>` : ''}`
    : `<div class="iv-f"><span>Customer</span><span class="iv-in sel big">${c ? `${av(c.name)}<span class="nm"><b>${esc(c.name)}</b><small>${esc([c.attn, c.email].filter(Boolean).join(' · ') || 'No email yet')}</small></span>` : ''}<select name="customer_id" aria-label="Customer">${S.cust.map((x) => `<option value="${x.id}"${x.id === n.customer_id ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}</select>${ic('Chevron down', 14)}</span></div><button type="button" class="iv-lk" data-addnew>${ic('Plus', 14)}Add a new customer</button>`;
  const dueAside = (d) => dm(addDays(n.issue || today(), d));
  const body = `${n.seed ? `<p class="iv-tip">${ic('Sparkle', 16)}<span>From Compass: “${esc(n.seed.prompt)}”. The items fill in when you create it.</span></p>` : ''}
    ${custSel}
    <div class="iv-2">${field('Style', sel('style', styles().map((x) => [x.id, x.name]), n.style, esc(layoutName(styles().find((x) => x.id === n.style)?.layout))))}${field('Currency', sel('cur', [['NGN', 'NGN']], 'NGN', 'Naira', 'disabled aria-describedby="iv-cur"'))}</div>
    <div class="iv-2">${field('Issue date', input('issue', n.issue, 'type="date"'))}${field('Due', sel('due', DUE.map(([d, t]) => [d, t]), n.due, dueAside(n.due)))}</div>
    <p class="iv-tip">${ic('Sparkle', 16)}<span>Want reminders? Turn on “Remind customer” after you create it, and Queen follows up for you.</span></p><p class="k-err" role="alert" data-err></p>`;
  return modal('New invoice', 'Pick who you are billing. You can change anything later.', body, `<span class="sp"></span>${btn('sec', 'Cancel', '', 'data-close')}${btn('pri', 'Create invoice', '', 'data-create')}`);
}
function bindNew() {
  const root = document.querySelector('.iv-md'); if (!root) return;
  bindModal(document, () => { W.n = null; C.nav(B()); });
  const n = W.n, keep = () => { root.querySelectorAll('input,select').forEach((x) => { if (x.name === 'c_name') n.name = x.value; if (x.name === 'c_email') n.email = x.value; if (x.name === 'customer_id') n.customer_id = x.value; if (x.name === 'style') n.style = x.value; if (x.name === 'issue') n.issue = x.value || today(); if (x.name === 'due') n.due = Number(x.value); }); };
  root.addEventListener('change', (e) => { keep(); if (['customer_id', 'style', 'due', 'issue'].includes(e.target.name)) C.render(); });
  root.addEventListener('input', keep);
  root.querySelector('[data-addnew]')?.addEventListener('click', () => { n.add = true; C.render(); });
  root.querySelector('[data-pickold]')?.addEventListener('click', () => { n.add = false; C.render(); });
  root.querySelector('[data-create]').addEventListener('click', async (e) => {
    keep(); const err = root.querySelector('[data-err]'), b = e.currentTarget;
    if (n.add && n.name.trim().length < 2) { err.textContent = 'Enter your customer’s name.'; return; }
    if (n.add && n.email.trim() && !EMAIL.test(n.email.trim())) { err.textContent = 'That email address doesn’t look right.'; return; }
    if (!n.add && !n.customer_id) { err.textContent = 'Pick a customer.'; return; }
    b.disabled = true; b.setAttribute('aria-busy', 'true');
    try {
      const biz = C.curBiz();
      let cid = n.customer_id;
      if (n.add) {
        const { data, error } = await C.sb.from('enc_customers').insert({ owner_id: C.D.user.id, business_id: biz?.id || null, name: n.name.trim(), email: n.email.trim().toLowerCase() || null }).select('*').single();
        if (error) throw error; S.cust.push(data); S.cust.sort((a, x) => a.name.localeCompare(x.name)); cid = data.id;
      }
      const cust = S.cust.find((x) => x.id === cid), st = styles().find((x) => x.id === n.style) || defStyle();
      const seed = n.seed;
      const row = { owner_id: C.D.user.id, business_id: biz?.id || null, customer_id: cid, items: seed?.items || [{ desc: '', qty: 1, price: '' }], issue_date: n.issue, due_date: addDays(n.issue, n.due), vat_rate: seed?.vat ? 7.5 : (S.set?.vat_registered ? 7.5 : 0), wht_rate: seed?.wht || cust?.wht ? 5 : 0, terms: S.set?.terms || null, reminders: true, style: pick(st), notes: seed ? { prompt: seed.prompt } : {} };
      const { data, error } = await C.sb.from('enc_invoices').insert(row).select('*').single();
      if (error) throw error;
      S.inv.unshift(data); W.n = null; C.nav(`${B()}${data.id}/`);
    } catch (x) { b.disabled = false; b.removeAttribute('aria-busy'); err.textContent = C.friendly(x); }
  });
}
// Compass can open /invoices/new/?q=… with a sentence; it fills the customer and the first item.
export function parseInvoice(q) {
  const m = q.match(/\b(?:invoice|bill)\s+(?:to\s+)?(.+?)\s+(?:for|₦|N\d)/i);
  const cust = (m?.[1] || '').trim();
  const priceM = q.match(/(?:₦|NGN\s?|\bN)\s?([\d,]+(?:\.\d+)?)\s*(k|m)?\b/i);
  const mult = priceM?.[2] ? (/m/i.test(priceM[2]) ? 1e6 : 1e3) : 1;
  const price = priceM ? Number(priceM[1].replace(/,/g, '')) * mult : '';
  const after = priceM ? q.slice(q.indexOf(priceM[0]) + priceM[0].length, q.indexOf(priceM[0]) + priceM[0].length + 12) : '';
  const each = /^\s*(each|per|a piece|apiece|a unit|\/)/i.test(after);
  const qtyM = q.match(/\bfor\s+(?:the\s+)?(\d[\d,]*)\s+([^₦]+?)(?:\s+(?:at|@)\b|[.,₦]|$)/i);
  const qty = qtyM && each ? Number(qtyM[1].replace(/,/g, '')) : 1;
  let desc = qtyM && each ? qtyM[2] : (q.match(/\bfor\s+(?:the\s+)?([^₦]+?)(?:\s+(?:at|@)\b|[.,₦]|\s+due\b|$)/i)?.[1] || '');
  desc = desc.replace(/^the\s+/i, '').replace(/\s+(?:we|that|which)\b.*$/i, '').trim() || 'Goods and services';
  const dueM = q.match(/due\s+in\s+(\d+|a|one|two|three|four)\s+(day|week|month)s?/i);
  const nmap = { a: 1, one: 1, two: 2, three: 3, four: 4 };
  const days = dueM ? (Number(dueM[1]) || nmap[dueM[1].toLowerCase()] || 1) * { day: 1, week: 7, month: 30 }[dueM[2].toLowerCase()] : /due\s+(today|now|on receipt)/i.test(q) ? 0 : 14;
  return { cust, desc: desc.charAt(0).toUpperCase() + desc.slice(1), qty, price, days, vat: /\bvat\b/i.test(q) && !/no vat|without vat/i.test(q), wht: /\bwht\b|withholding/i.test(q) };
}
const keyOf = (n) => String(n || '').toLowerCase().replace(/\b(ltd|limited|plc|nig|nigeria|enterprises?|ventures?)\b\.?/g, '').replace(/\s+/g, ' ').trim();
function fromSentence(q) {
  const p = parseInvoice(q), k = keyOf(p.cust);
  const c = k ? (S.cust.find((x) => keyOf(x.name) === k) || S.cust.find((x) => keyOf(x.name).startsWith(k))) : null;
  const days = [0, 7, 14, 30].reduce((a, d) => (Math.abs(d - p.days) < Math.abs(a - p.days) ? d : a), 14);
  return { prompt: q, customer_id: c?.id || null, newName: !c && p.cust ? p.cust.replace(/\b\w/g, (m) => m.toUpperCase()) : '', items: [{ desc: p.desc, qty: p.qty, price: p.price }], days, vat: p.vat, wht: p.wht };
}

// ---------- Editor (667:2491) ----------
const EV = { sent: 'Sent to', shared: 'Marked as sent, link shared', reminder: 'Reminder sent to', receipt: 'Receipt sent to', viewed: 'Opened by your customer', payment: 'Payment recorded', auto_reminder: 'Queen sent a reminder to', claimed: 'Customer says they’ve paid', schedule_failed: 'Scheduled send didn’t go out' };
function editor(inv) {
  if (W.eid !== inv.id || !W.e) { W.e = clone(inv); W.eid = inv.id; W.preview = false; W.saved = true; }
  const sp = new URLSearchParams(location.search);
  if (sp.get('pay') === '1' && isOpen(inv) && !W.modal) W.modal = 'pay';
  const e = W.e, c = custOf(e), t = totals(e), st = styleOf(e), ed = editable(inv) && !W.preview, s0 = state(inv);
  const draft = inv.status === 'draft';
  const top = `<div class="iv-top"><a class="iv-back" href="${B()}" data-link aria-label="Back to invoices">${ic('Arrow left', 16)}</a><a class="crumb" href="${B()}" data-link>Invoices</a><span class="sl">/</span><b>${esc(inv.number)}</b>${pill(inv)}<span class="sp"></span>
    <small class="sv" aria-live="polite" data-saved>${ed ? (W.saving ? 'Saving…' : W.saved ? 'Saved' : '') : inv.send_on ? `Sends ${dm(inv.send_on)}` : ''}</small>
    ${btn('ghost', W.preview ? 'Edit' : 'Preview', W.preview ? 'Edit' : 'Eye', `data-preview${editable(inv) ? '' : ' hidden'}`)}
    ${draft ? `${btn('sec', inv.send_on ? 'Scheduled' : 'Schedule', 'Calendar', 'data-open="sched"')}${btn('pri', 'Send invoice', 'Send', 'data-open="send"')}`
      : isOpen(inv) ? `${btn('sec', 'Record payment', 'Check', 'data-open="pay"')}${c.email ? btn('pri', 'Send reminder', 'Send', 'data-remind') : ''}`
      : inv.status === 'paid' ? `${btn('sec', 'Download receipt', 'Download', 'data-pdf')}${c.email ? btn('pri', 'Email receipt', 'Send', 'data-receipt') : ''}` : btn('sec', 'Download PDF', 'Download', 'data-pdf')}
    <span class="iv-pop"><button type="button" class="iv-back" data-pop="more" aria-label="More actions" aria-haspopup="menu" aria-expanded="${W.menu === 'more'}">${ic('More', 16)}</button>${W.menu === 'more' ? `<div class="iv-menu right" role="menu">
      ${inv.status !== 'paid' ? '<button role="menuitem" type="button" data-pdf>Download PDF</button>' : ''}${!draft && inv.status !== 'void' ? '<button role="menuitem" type="button" data-copy>Copy customer link</button>' : ''}<button role="menuitem" type="button" data-dup>Duplicate</button>
      ${draft && inv.send_on ? '<button role="menuitem" type="button" data-unsched>Cancel the schedule</button>' : ''}${draft ? '<button role="menuitem" type="button" data-kill="delete">Delete draft</button>' : isOpen(inv) && !Number(inv.paid_amount) ? '<button role="menuitem" type="button" data-kill="void">Cancel invoice</button>' : ''}</div>` : ''}</span></div>`;
  const ev = [{ kind: 'created', at: inv.created_at }, ...(inv.events || [])].sort((a, b) => new Date(b.at) - new Date(a.at));
  const evRow = (x) => `<li><b>${x.kind === 'created' ? 'Created' : esc(EV[x.kind] || x.kind)}${x.to ? ` ${esc(x.to)}` : ''}${x.kind === 'payment' ? `: ${NG(x.amount)}${x.method ? ` by ${esc(x.method.toLowerCase())}` : ''}${x.ref ? ` · ${esc(x.ref)}` : ''}` : ''}</b><small>${short(x.at)}</small></li>`;
  const ov = (k, v) => `<div class="ov"><span>${k}</span><span>${v}</span></div>`;
  const dueTxt = `${short(e.due_date)} · ${Math.max(0, daysBetween(e.issue_date, e.due_date))} days`;
  const hasLogo = !!bizOf(inv)?.logo_path;
  const panel = `<aside class="iv-panel" aria-label="Invoice settings">
    <section><h3>Overview</h3>${ov('Status', pill(inv))}${ov('Customer', ed ? `<button type="button" class="iv-lk2" data-open="details">${esc(c.name)}</button>` : esc(c.name))}${ov('Amount', NG(t.due))}${t.paid ? ov('Paid', NG(t.paid)) + ov('Balance', NG(t.balance)) : ''}${ov('Due', ed ? `<button type="button" class="iv-lk2" data-open="details">${dueTxt}</button>` : dueTxt)}
      ${!draft && inv.status !== 'void' ? `<div class="ov"><span>Customer link</span><span>${inv.viewed_at ? `Opened ${dm(inv.viewed_at)} · ` : ''}<button type="button" class="iv-lk2" data-copy>Copy</button></span></div>` : ''}</section>
    ${ed ? `<section><div class="sh"><h3>Style</h3><a href="${B()}styles/" data-link>All styles</a></div>
      <div class="iv-thumbs">${LAYOUTS.map(([k, n]) => `<button type="button" class="th${st.layout === k ? ' on' : ''}" data-layout="${k}" aria-pressed="${st.layout === k}">${thumbHTML(docOf(e, c), { ...st, layout: k })}<span>${n}</span></button>`).join('')}</div>
      <h4>Accent colour</h4><div class="iv-sw" role="radiogroup" aria-label="Accent colour">${ACCENTS.map(([h, n]) => `<button type="button" role="radio" aria-checked="${st.accent.toLowerCase() === h.toLowerCase()}" aria-label="${n}" style="--c:${h}" data-accent="${h}"></button>`).join('')}<label class="plus" title="Custom colour">${ic('Plus', 14)}<input type="color" value="${esc(st.accent)}" data-accentpick aria-label="Custom colour"></label></div>
      <div class="iv-2">${field('Header image', sel('header', [['hibiscus', 'Hibiscus'], ['none', 'None']], HEADERS[st.header] ? st.header : 'none', '', st.layout === 'studio' ? '' : 'disabled'))}<div class="iv-f"><span>Logo</span><a class="iv-in" href="${C.BASE}settings/business/" data-link title="Change it in your business settings">${esc(hasLogo ? bizOf(inv).logo_path.split('/').pop().replace(/^\d+-/, '') : 'Your initials')}</a></div></div></section>
    <section><h3>Options</h3>
      <div class="op"><span><b>Show logo</b></span>${tog('logo', st.logo, 'Show logo')}</div>
      <div class="op"><span><b>Add VAT</b><small>7.5% on every item</small></span>${tog('vat', Number(e.vat_rate) > 0, 'Add VAT')}</div>
      <div class="op"><span><b>Show TIN</b><small>And your RC number</small></span>${tog('tin', st.tin, 'Show TIN')}</div>
      <div class="op"><span><b>Late fee</b><small>2% if unpaid 14 days after due</small></span>${tog('late_fee', st.late_fee, 'Late fee')}</div>
      <div class="op"><span><b>Withholding tax</b><small>Customer deducts 5%</small></span>${tog('wht', Number(e.wht_rate) > 0, 'Withholding tax')}</div>
      <div class="op dis"><span><b>Card payments</b><small>Not available yet. Customers pay by transfer.</small></span>${tog('card', false, 'Card payments', true)}</div>
      <div class="op"><span><b>Remind customer</b><small>Queen emails them before and after due</small></span>${tog('reminders', e.reminders !== false, 'Remind customer')}</div></section>`
    : `<section><h3>Options</h3><div class="op"><span><b>Remind customer</b><small>${isOpen(inv) ? 'Queen emails them before and after due' : 'Only for unpaid invoices'}</small></span>${tog('reminders', inv.reminders !== false && isOpen(inv), 'Remind customer', !isOpen(inv))}</div></section>`}
    ${!S.set?.account_no ? `<section><p class="iv-warn">${ic('Bank', 16)}<span>No bank details yet, so customers can’t see where to pay. <a href="${B()}settings/" data-link>Add bank details</a></span></p></section>` : ''}
    <section><h3>Activity</h3><ul class="iv-ev">${ev.map(evRow).join('')}</ul></section></aside>`;
  const banner = s0 === 'overdue' ? `<p class="iv-ban red">${ic('Alert', 16)}<span>${esc(c.name)} is ${plural(-daysBetween(today(), inv.due_date), 'day')} late. ${inv.last_reminder_at ? `Last reminder ${dm(inv.last_reminder_at)}.` : 'No reminder sent yet.'}</span></p>`
    : inv.claimed_at && isOpen(inv) ? `<p class="iv-ban">${ic('Bell', 16)}<span>${esc(c.name)} said they sent the money on ${short(inv.claimed_at)}. Check your bank, then record the payment.</span></p>`
    : !editable(inv) && isOpen(inv) ? `<p class="iv-ban">${ic('Lock', 16)}<span>Part paid, so it can’t be edited. Cancel it and start a new one if something’s wrong.</span></p>` : '';
  return {
    crumbs: [['Invoices', B()], [inv.number]],
    html: `<div class="iv-ed${W.preview || !editable(inv) ? ' ro' : ''}">${top}<div class="iv-body"><div class="iv-canvas">${banner}<div class="iv-paper"><div class="inv1-fit" data-fit>${docHTML(docOf(e, c), inv.status === 'paid' ? 'receipt' : 'invoice', { edit: ed, logoUrl: S.logo[bizOf(inv)?.id] })}</div></div></div>${W.preview ? '' : panel}</div></div>
      ${W.modal === 'send' ? sendModal(inv) : W.modal === 'sched' ? schedModal(inv) : W.modal === 'pay' ? payModal(inv) : W.modal === 'details' ? detailsModal(inv) : W.modal === 'saved' ? savedModal() : ''}`,
    bind: () => bindEditor(inv),
  };
}
let saveT = null;
function queueSave(inv) {
  W.saved = false; W.saving = 0;
  const m = document.querySelector('[data-saved]'); if (m) m.textContent = '';
  clearTimeout(saveT); saveT = setTimeout(() => save(inv), 700);
}
async function save(inv) {
  clearTimeout(saveT); if (W.eid !== inv.id || W.saved) return true;
  const e = W.e, m = () => document.querySelector('[data-saved]');
  W.saving = 1; if (m()) m().textContent = 'Saving…';
  const items = e.items.filter((x) => x.desc || x.price !== '').map((x) => ({ desc: x.desc, qty: x.qty, price: x.price === '' ? 0 : x.price }));
  const row = { customer_id: e.customer_id, items, issue_date: e.issue_date, due_date: e.due_date < e.issue_date ? e.issue_date : e.due_date, po: e.po || null, vat_rate: e.vat_rate, wht_rate: e.wht_rate, terms: e.terms ?? null, reminders: e.reminders !== false, style: e.style };
  const { data, error } = await C.sb.from('enc_invoices').update(row).eq('id', inv.id).select('*').single();
  W.saving = 0;
  if (error) { if (m()) m().textContent = 'Not saved'; C.toast(C.friendly(error)); return false; }
  const i = S.inv.findIndex((x) => x.id === inv.id); if (i >= 0) S.inv[i] = data;
  W.saved = true; if (m()) m().textContent = 'Saved';
  return true;
}
function bindEditor(inv) {
  const fit = document.querySelector('[data-fit]'), e = W.e;
  const doFit = () => fitDoc(fit);
  requestAnimationFrame(doFit); document.fonts?.ready.then(doFit);
  const onResize = () => { if (!fit?.isConnected) return removeEventListener('resize', onResize); doFit(); };
  addEventListener('resize', onResize);
  if (!S.logo[bizOf(inv)?.id] && bizOf(inv)?.logo_path && S.logo[bizOf(inv).id] === undefined) logoUrl(inv).then((u) => { if (u) C.render(); });
  const redraw = () => { const y = document.querySelector('.iv-canvas')?.scrollTop; C.render(); const cv = document.querySelector('.iv-canvas'); if (cv && y) cv.scrollTop = y; };
  // Inline editing on the document.
  const items = fit.querySelector('[data-items]');
  const readItems = () => { e.items = [...fit.querySelectorAll('[data-item]')].map((r) => ({ desc: r.querySelector('[name=desc]').value.trim(), qty: num(r.querySelector('[name=qty]').value), price: r.querySelector('[name=price]').value.trim() === '' ? '' : num(r.querySelector('[name=price]').value) })); };
  const paintNums = () => { const t = totals(e); fit.querySelectorAll('[data-item]').forEach((r, i) => { const x = e.items[i]; r.querySelector('.a').textContent = NG((Number(x.qty) || 0) * (Number(x.price) || 0)); }); fit.querySelectorAll('.tots').forEach((el) => { const tmp = document.createElement('div'); tmp.innerHTML = docHTML(docOf(e, custOf(e)), 'invoice'); const src = tmp.querySelector('.tots'); if (src) el.innerHTML = src.innerHTML; }); const ovA = [...document.querySelectorAll('.iv-panel .ov')].find((o) => o.firstElementChild?.textContent === 'Amount'); if (ovA) ovA.lastElementChild.textContent = NG(t.due); };
  if (items) {
    fit.addEventListener('input', (ev) => {
      if (ev.target.closest('[data-item]')) { readItems(); paintNums(); }
      if (ev.target.matches('[data-notes]')) e.terms = ev.target.value;
      queueSave(inv);
    });
    fit.addEventListener('focusout', (ev) => { const p = ev.target.closest('[data-item]'); if (p && ev.target.name === 'price' && ev.target.value) ev.target.value = fmtNum(num(ev.target.value)); });
    fit.addEventListener('click', (ev) => {
      if (ev.target.closest('[data-additem]')) { readItems(); e.items.push({ desc: '', qty: 1, price: '' }); queueSave(inv); redraw(); requestAnimationFrame(() => { const r = [...document.querySelectorAll('[data-item]')].pop(); r?.querySelector('input')?.focus(); }); return; }
      if (ev.target.closest('[data-saveditems]')) { readItems(); W.modal = 'saved'; return C.render(); }
      const d = ev.target.closest('[data-delitem]');
      if (d) { readItems(); const i = [...fit.querySelectorAll('[data-item]')].indexOf(d.closest('[data-item]')); e.items.splice(i, 1); if (!e.items.length) e.items.push({ desc: '', qty: 1, price: '' }); queueSave(inv); redraw(); }
    });
  }
  // Panel.
  document.querySelectorAll('[data-layout]').forEach((b) => b.addEventListener('click', () => { e.style = { ...e.style, layout: b.dataset.layout }; queueSave(inv); redraw(); }));
  document.querySelectorAll('[data-accent]').forEach((b) => b.addEventListener('click', () => { e.style = { ...e.style, accent: b.dataset.accent }; queueSave(inv); redraw(); }));
  document.querySelector('[data-accentpick]')?.addEventListener('change', (ev) => { e.style = { ...e.style, accent: ev.target.value }; queueSave(inv); redraw(); });
  document.querySelector('.iv-panel select[name=header]')?.addEventListener('change', (ev) => { e.style = { ...e.style, header: ev.target.value }; queueSave(inv); redraw(); });
  document.querySelectorAll('.iv-panel [data-tg]').forEach((b) => b.addEventListener('click', async () => {
    const k = b.dataset.tg, on = b.getAttribute('aria-checked') !== 'true';
    if (!editable(inv) || W.preview) {
      if (k !== 'reminders') return;
      b.setAttribute('aria-checked', String(on));
      const { error } = await C.sb.from('enc_invoices').update({ reminders: on }).eq('id', inv.id);
      if (error) { b.setAttribute('aria-checked', String(!on)); return C.toast(C.friendly(error)); }
      inv.reminders = on; e.reminders = on; return C.toast(on ? 'Reminders on.' : 'Reminders off for this invoice.');
    }
    if (k === 'vat') e.vat_rate = on ? 7.5 : 0; else if (k === 'wht') e.wht_rate = on ? 5 : 0; else if (k === 'reminders') e.reminders = on; else e.style = { ...e.style, [k]: on };
    queueSave(inv); redraw();
  }));
  // Top bar.
  document.querySelector('[data-preview]')?.addEventListener('click', async () => { await save(inv); W.preview = !W.preview; C.render(); });
  document.querySelectorAll('[data-open]').forEach((b) => b.addEventListener('click', async () => { await save(inv); W.menu = null; W.modal = b.dataset.open; C.render(); }));
  document.querySelectorAll('[data-pop]').forEach((b) => b.addEventListener('click', (ev) => { ev.stopPropagation(); W.menu = W.menu === b.dataset.pop ? null : b.dataset.pop; C.render(); }));
  const off = (ev) => { if (!W.menu || ev.target.closest('.iv-pop')) return; W.menu = null; removeEventListener('click', off); C.render(); };
  if (W.menu) addEventListener('click', off);
  document.querySelectorAll('[data-pdf]').forEach((b) => b.addEventListener('click', async () => { await save(inv); W.menu = null; const u = await logoUrl(inv); if (!printDoc(docOf(S.inv.find((x) => x.id === inv.id) || inv), inv.status === 'paid' ? 'receipt' : 'invoice', { logoUrl: u })) C.toast('Allow pop-ups to save the PDF.'); }));
  document.querySelectorAll('[data-copy]').forEach((b) => b.addEventListener('click', async () => { W.menu = null; try { await navigator.clipboard.writeText(linkOf(inv)); C.toast('Link copied. Anyone with it can view and pay this invoice.'); } catch { C.toast(linkOf(inv)); } }));
  document.querySelector('[data-dup]')?.addEventListener('click', async () => { await save(inv); W.menu = null; duplicate(S.inv.find((x) => x.id === inv.id) || inv); });
  document.querySelector('[data-unsched]')?.addEventListener('click', async () => { W.menu = null; const { error } = await C.sb.rpc('enc_invoice_schedule', { p_id: inv.id, p_on: null }); if (error) return C.toast(C.friendly(error)); await refresh(inv.id); C.toast('Schedule cancelled. It’s a draft again.'); C.render(); });
  const mail = (kind) => async (ev) => {
    const b = ev.currentTarget; b.disabled = true;
    try { const { error } = await C.sb.rpc('enc_invoice_send', { p_id: inv.id, p_kind: kind }); if (error) throw error; await refresh(inv.id); C.toast(kind === 'receipt' ? 'Receipt sent.' : 'Reminder sent.'); C.render(); }
    catch (x) { b.disabled = false; C.toast(C.friendly(x)); }
  };
  document.querySelector('[data-remind]')?.addEventListener('click', mail('reminder'));
  document.querySelector('[data-receipt]')?.addEventListener('click', mail('receipt'));
  document.querySelector('[data-kill]')?.addEventListener('click', async (ev) => {
    const b = ev.currentTarget;
    if (W.confirm !== inv.id) { W.confirm = inv.id; b.textContent = b.dataset.kill === 'delete' ? 'Tap again to delete' : 'Tap again to cancel it'; setTimeout(() => { W.confirm = null; }, 4000); return; }
    W.confirm = null; W.menu = null;
    try {
      if (b.dataset.kill === 'delete') { clearTimeout(saveT); const { error } = await C.sb.from('enc_invoices').delete().eq('id', inv.id); if (error) throw error; S.inv = S.inv.filter((x) => x.id !== inv.id); W.e = null; W.eid = null; C.toast('Draft deleted.'); C.nav(B()); }
      else { const { error } = await C.sb.from('enc_invoices').update({ status: 'void' }).eq('id', inv.id); if (error) throw error; await refresh(inv.id); C.toast(`${inv.number} cancelled. Reminders have stopped.`); C.render(); }
    } catch (x) { C.toast(C.friendly(x)); }
  });
  // Leaving with unsaved changes: save first.
  document.querySelectorAll('.iv-top a[data-link]').forEach((a) => a.addEventListener('click', () => { save(inv); W.e = null; W.eid = null; W.modal = null; W.menu = null; }, { capture: true }));
  if (W.modal === 'send') bindSend(inv); else if (W.modal === 'sched') bindSched(inv); else if (W.modal === 'pay') bindPay(inv); else if (W.modal === 'details') bindDetails(inv); else if (W.modal === 'saved') bindSaved(inv);
}

// Change the customer, dates and PO (from the Overview rows).
function detailsModal(inv) {
  const e = W.e;
  const days = Math.max(0, daysBetween(e.issue_date, e.due_date));
  const dueOpts = DUE.some(([d]) => d === days) ? DUE : [...DUE, [days, `In ${days} days`]];
  return modal('Invoice details', '', `${field('Customer', sel('customer_id', S.cust.map((c) => [c.id, c.name]), e.customer_id))}<a class="iv-lk" href="${B()}customers/${e.customer_id || 'new'}/" data-link>${ic('Edit', 14)}Edit this customer’s details</a>
    <div class="iv-2">${field('Issue date', input('issue_date', e.issue_date, 'type="date"'))}${field('Due', sel('due', dueOpts.map(([d, t]) => [d, t]), days, dm(e.due_date)))}</div>
    ${field('PO number (optional)', input('po', e.po || '', 'maxlength="60"'))}`, `<span class="sp"></span>${btn('sec', 'Cancel', '', 'data-close')}${btn('pri', 'Done', '', 'data-done')}`);
}
function bindDetails(inv) {
  bindModal(document);
  const md = document.querySelector('.iv-md');
  md.querySelector('[data-done]').addEventListener('click', () => {
    const v = (n) => md.querySelector(`[name=${n}]`)?.value;
    const e = W.e; e.customer_id = v('customer_id') || e.customer_id; e.issue_date = v('issue_date') || e.issue_date; e.due_date = addDays(e.issue_date, Number(v('due'))); e.po = v('po').trim() || null;
    const c = S.cust.find((x) => x.id === e.customer_id); if (c?.wht && !Number(e.wht_rate)) e.wht_rate = 5;
    W.modal = null; queueSave(inv); C.render();
  });
  md.querySelector('[name=issue_date]').addEventListener('change', (ev) => { md.querySelector('[data-aside]').textContent = dm(addDays(ev.target.value, Number(md.querySelector('[name=due]').value))); });
  md.querySelector('[name=due]').addEventListener('change', (ev) => { md.querySelector('[data-aside]').textContent = dm(addDays(md.querySelector('[name=issue_date]').value, Number(ev.target.value))); });
}
// Items used on earlier invoices, to add in one tap.
function savedModal() {
  const seen = new Map();
  (S.inv || []).forEach((i) => (i.items || []).forEach((x) => { const k = String(x.desc || '').trim(); if (k && !seen.has(k.toLowerCase())) seen.set(k.toLowerCase(), { desc: k, price: x.price }); }));
  const xs = [...seen.values()].slice(0, 40);
  return modal('Saved items', 'Things you’ve billed before.', xs.length ? `<div class="iv-pick">${xs.map((x, i) => `<button type="button" data-si="${i}"><span>${esc(x.desc)}</span><b>${NG(x.price)}</b></button>`).join('')}</div>` : '<p class="iv-muted">Nothing yet. Items you add to invoices show up here for next time.</p>', '', 'sm');
}
function bindSaved(inv) {
  bindModal(document);
  const seen = new Map();
  (S.inv || []).forEach((i) => (i.items || []).forEach((x) => { const k = String(x.desc || '').trim(); if (k && !seen.has(k.toLowerCase())) seen.set(k.toLowerCase(), { desc: k, price: x.price }); }));
  const xs = [...seen.values()];
  document.querySelectorAll('[data-si]').forEach((b) => b.addEventListener('click', () => {
    const x = xs[Number(b.dataset.si)], e = W.e;
    const blank = e.items.findIndex((y) => !y.desc && (y.price === '' || !Number(y.price)));
    const it = { desc: x.desc, qty: 1, price: x.price };
    if (blank >= 0) e.items[blank] = it; else e.items.push(it);
    W.modal = null; queueSave(inv); C.render();
  }));
}

// ---------- Send invoice (668:1077) ----------
function sendDefaults(inv) {
  const c = custOf(inv), t = totals(inv), who = String(c.attn || c.name || '').trim().split(/[ ,]/)[0];
  const me = String(C.D.profile?.full_name || sellerName()).split(' ')[0];
  const due = new Date(`${inv.due_date}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  return { tab: 'email', cc: '', showCc: false, subject: `Invoice ${inv.number} from ${shortCo(bizOf(inv)?.name || sellerName())}`, message: `Hi ${who || 'there'},\n\nHere is invoice ${inv.number} for ${NG(t.due)}, due on ${due}. You can pay by bank transfer from the link below.\n\nThank you,\n${me}`, from: S.set?.email || C.D.user.email || '', remind: inv.reminders !== false, preview: false, on: addDays(today(), 1) };
}
function sendModal(inv) {
  W.sd = W.sd?.id === inv.id ? W.sd : { id: inv.id, ...sendDefaults(inv) };
  const d = W.sd, c = custOf(inv), first = String(c.attn || c.name || '').split(/[ ,]/)[0] || 'Your customer';
  const froms = [...new Set([S.set?.email, C.D.user.email, d.from].filter(Boolean))];
  const st = styleOf(inv);
  const tabs = `<div class="iv-seg" role="tablist" aria-label="How to send"><button type="button" role="tab" aria-selected="${d.tab === 'email'}" data-stab="email">Send by email</button><button type="button" role="tab" aria-selected="${d.tab === 'link'}" data-stab="link">Share a link</button></div>`;
  const body = d.tab === 'link' ? `${tabs}<p class="iv-muted">Send the link yourself, by WhatsApp or text. ${esc(first)} can view, download and pay from it. We’ll mark the invoice as sent so the link opens.</p>
      <div class="iv-in"><input readonly value="${esc(linkOf(inv))}" aria-label="Invoice link" data-linkbox></div>
      <div class="op"><span><b>Remind ${esc(first)} if it is not paid</b><small>${c.email ? '3 days before the due date, on the day and a week late' : 'Needs their email address'}</small></span>${tog('remind', d.remind && !!c.email, 'Remind', !c.email)}</div><p class="k-err" role="alert" data-err></p>`
    : `${tabs}<div class="iv-mail">
      <div class="r"><span>To</span>${c.email ? `<span class="chip">${esc(c.email)}</span>` : `<input name="to" type="email" maxlength="160" placeholder="${esc(first)}’s email" aria-label="To" autofocus>`}<span class="sp"></span>${d.showCc ? '' : '<button type="button" class="iv-lk2" data-cc>Cc</button>'}</div>
      ${d.showCc ? `<div class="r"><span>Cc</span><input name="cc" type="email" maxlength="160" value="${esc(d.cc)}" placeholder="name@company.com" aria-label="Cc"></div>` : ''}
      <div class="r"><span>Subject</span><input name="subject" maxlength="160" value="${esc(d.subject)}" aria-label="Subject"></div>
      <textarea name="message" maxlength="2000" rows="8" aria-label="Message">${esc(d.message)}</textarea></div>
      <div class="iv-att"><span class="ph" style="--c:${esc(st.accent)}">${ic('Invoice', 16)}</span><span class="c"><b>A link to ${esc(inv.number)}, with a Pay button</b><small>${esc(first)} sees your ${esc(layoutName(st.layout))} style and can download the PDF</small></span><button type="button" class="iv-lk2" data-mprev>${d.preview ? 'Hide preview' : 'Preview email'}</button></div>
      ${d.preview ? `<div class="iv-mprev"><small>${esc(d.subject)}</small><p>${esc(d.message).replace(/\n/g, '<br>')}</p><span class="b">View invoice</span><small>${esc(shortCo(bizOf(inv)?.name || sellerName()))} sent this through Encirco. Reply to this email to reach them directly.</small></div>` : ''}
      <div class="op"><span><b>Send from</b><small>Replies go to this address</small></span>${sel('from', froms.map((x) => [x, x]), d.from)}</div>
      <div class="op"><span><b>Remind ${esc(first)} if it is not paid</b><small>3 days before the due date, then on the day and a week late</small></span>${tog('remind', d.remind, 'Remind')}</div>
      <p class="k-err" role="alert" data-err></p>`;
  const foot = d.tab === 'link' ? `<span class="sp"></span>${btn('sec', 'Cancel', '', 'data-close')}${btn('pri', 'Mark as sent and copy link', 'Copy', 'data-share')}`
    : `${btn('ghost', 'Send later', 'Calendar', 'data-later')}<span class="sp"></span>${btn('sec', 'Cancel', '', 'data-close')}${btn('pri', 'Send invoice', 'Send', 'data-go')}`;
  return modal('Send invoice', '', body, foot, 'wide');
}
function readSend(md) {
  const d = W.sd, v = (n) => md.querySelector(`[name=${n}]`);
  if (v('subject')) d.subject = v('subject').value; if (v('message')) d.message = v('message').value; if (v('cc')) d.cc = v('cc').value.trim(); if (v('from')) d.from = v('from').value; if (v('to')) d.to = v('to').value.trim();
  const r = md.querySelector('[data-tg=remind]'); if (r) d.remind = r.getAttribute('aria-checked') === 'true';
  return d;
}
async function ensureEmail(inv, d) {
  const c = custOf(inv); if (c.email) return;
  if (!EMAIL.test(d.to || '')) throw new Error('Enter your customer’s email address.');
  const { data, error } = await C.sb.from('enc_customers').update({ email: d.to.toLowerCase() }).eq('id', c.id).select('*').single(); if (error) throw error; Object.assign(c, data);
}
async function prepSend(inv, d) {
  if (d.cc && !EMAIL.test(d.cc)) throw new Error('The Cc address doesn’t look right.');
  if (!(inv.items || []).some((x) => x.desc)) throw new Error('Add at least one item first.');
  await ensureEmail(inv, d);
  if (d.from && d.from !== S.set?.email) { const { data, error } = await C.sb.from('enc_invoice_settings').upsert({ owner_id: C.D.user.id, email: d.from, updated_at: new Date().toISOString() }, { onConflict: 'owner_id' }).select('*').single(); if (error) throw error; S.set = data; }
  if ((inv.reminders !== false) !== d.remind) { const { error } = await C.sb.from('enc_invoices').update({ reminders: d.remind }).eq('id', inv.id); if (error) throw error; }
}
function bindSend(inv) {
  bindModal(document, () => { W.sd = null; C.render(); });
  const md = document.querySelector('.iv-md'), err = md.querySelector('[data-err]');
  md.querySelectorAll('[data-stab]').forEach((b) => b.addEventListener('click', () => { readSend(md); W.sd.tab = b.dataset.stab; C.render(); }));
  md.querySelector('[data-cc]')?.addEventListener('click', () => { readSend(md); W.sd.showCc = true; C.render(); requestAnimationFrame(() => document.querySelector('.iv-md [name=cc]')?.focus()); });
  md.querySelector('[data-mprev]')?.addEventListener('click', () => { readSend(md); W.sd.preview = !W.sd.preview; C.render(); });
  md.querySelectorAll('[data-tg]').forEach((b) => b.addEventListener('click', () => b.setAttribute('aria-checked', String(b.getAttribute('aria-checked') !== 'true'))));
  md.querySelector('[data-later]')?.addEventListener('click', () => { readSend(md); W.modal = 'sched'; C.render(); });
  md.querySelector('[data-go]')?.addEventListener('click', async (ev) => {
    const b = ev.currentTarget, d = readSend(md); b.disabled = true; b.setAttribute('aria-busy', 'true'); err.textContent = '';
    try {
      await prepSend(inv, d);
      const { data, error } = await C.sb.rpc('enc_invoice_send', { p_id: inv.id, p_kind: 'send', p_message: d.message, p_subject: d.subject, p_cc: d.cc || null });
      if (error) throw error;
      W.modal = null; W.sd = null; await refresh(inv.id); C.toast(`${inv.number} sent to ${data?.to || custOf(inv).email}.`); C.render();
    } catch (x) { b.disabled = false; b.removeAttribute('aria-busy'); err.textContent = C.friendly(x); }
  });
  md.querySelector('[data-share]')?.addEventListener('click', async (ev) => {
    const b = ev.currentTarget, d = readSend(md); b.disabled = true; err.textContent = '';
    try {
      if ((inv.reminders !== false) !== d.remind) await C.sb.from('enc_invoices').update({ reminders: d.remind }).eq('id', inv.id);
      const { error } = await C.sb.rpc('enc_invoice_mark_sent', { p_id: inv.id }); if (error) throw error;
      try { await navigator.clipboard.writeText(linkOf(inv)); } catch { /* shown in the box */ }
      W.modal = null; W.sd = null; await refresh(inv.id); C.toast('Marked as sent. The link is copied.'); C.render();
    } catch (x) { b.disabled = false; err.textContent = C.friendly(x); }
  });
}
function schedModal(inv) {
  W.sd = W.sd?.id === inv.id ? W.sd : { id: inv.id, ...sendDefaults(inv) };
  const d = W.sd, c = custOf(inv);
  return modal('Send later', `It goes to ${esc(c.email || 'your customer')} at about 8am on the day you pick, with the subject and message from the Send box.`,
    `${field('Send on', input('on', inv.send_on || d.on, `type="date" min="${addDays(today(), 1)}" max="${addDays(today(), 180)}" autofocus`))}${c.email ? '' : field(`${esc(c.name)}’s email`, input('to', d.to || '', 'type="email" maxlength="160"'))}<p class="k-err" role="alert" data-err></p>`,
    `${inv.send_on ? btn('ghost', 'Cancel the schedule', '', 'data-unsched2') : ''}<span class="sp"></span>${btn('sec', 'Back', '', 'data-close')}${btn('pri', 'Schedule', 'Calendar', 'data-sched')}`, 'sm');
}
function bindSched(inv) {
  bindModal(document);
  const md = document.querySelector('.iv-md'), err = md.querySelector('[data-err]');
  md.querySelector('[data-sched]').addEventListener('click', async (ev) => {
    const b = ev.currentTarget, d = W.sd, on = md.querySelector('[name=on]').value; d.to = md.querySelector('[name=to]')?.value.trim() || d.to;
    if (!on) { err.textContent = 'Pick a day.'; return; }
    b.disabled = true;
    try {
      await prepSend(inv, d);
      const { error } = await C.sb.rpc('enc_invoice_schedule', { p_id: inv.id, p_on: on, p_message: d.message, p_subject: d.subject, p_cc: d.cc || null }); if (error) throw error;
      W.modal = null; W.sd = null; await refresh(inv.id); C.toast(`Scheduled for ${short(on)}.`); C.render();
    } catch (x) { b.disabled = false; err.textContent = C.friendly(x); }
  });
  md.querySelector('[data-unsched2]')?.addEventListener('click', async () => { const { error } = await C.sb.rpc('enc_invoice_schedule', { p_id: inv.id, p_on: null }); if (error) { err.textContent = C.friendly(error); return; } W.modal = null; await refresh(inv.id); C.toast('Schedule cancelled.'); C.render(); });
}

// ---------- Record a payment (667:1479) ----------
const METHODS = ['Bank transfer', 'Cash', 'POS', 'Cheque', 'Other'];
function payModal(inv) {
  const c = custOf(inv), t = totals(inv), late = daysBetween(inv.due_date, today());
  W.pd = W.pd?.id === inv.id ? W.pd : { id: inv.id, full: true, amount: t.balance, date: today(), method: 'Bank transfer', ref: '', receipt: !!c.email };
  const d = W.pd, first = String(c.attn || c.name || '').split(/[ ,]/)[0];
  return modal('Record a payment', '', `<div class="iv-sum"><span class="c"><b>${esc(inv.number)} · ${esc(c.name)}</b><small class="${late > 0 ? 'late' : ''}">Due ${short(inv.due_date)}${late > 0 ? ` · ${plural(late, 'day')} overdue` : ''}</small></span><span class="r"><small>Balance</small><b>${NG(t.balance)}</b></span></div>
    <div class="iv-seg" role="radiogroup" aria-label="Payment"><button type="button" role="radio" aria-checked="${d.full}" data-full="1">Full payment</button><button type="button" role="radio" aria-checked="${!d.full}" data-full="0">Part payment</button></div>
    <div class="iv-2">${field('Amount received', `<span class="iv-in"><span class="pre">₦</span><input name="amount" value="${esc(fmtNum(d.amount))}" inputmode="decimal" maxlength="16"${d.full ? ' readonly' : ' autofocus'}></span>`)}${field('Date paid', input('date', d.date, `type="date" max="${today()}"`))}</div>
    <div class="iv-2">${field('How they paid', sel('method', METHODS.map((m) => [m, m]), d.method))}${field('Reference', input('ref', d.ref, 'maxlength="80" placeholder="Optional"'))}</div>
    <div class="op"><span><b>Email ${esc(first || 'them')} a receipt</b><small>${c.email ? `Replies go to ${esc(S.set?.email || C.D.user.email || 'you')}` : 'No email address on file'}</small></span>${tog('receipt', d.receipt && !!c.email, 'Email a receipt', !c.email)}</div>
    <p class="iv-muted sm">Encirco doesn’t move money. This records a payment you’ve already received.</p><p class="k-err" role="alert" data-err></p>`,
  `<span class="sp"></span>${btn('sec', 'Cancel', '', 'data-close')}${btn('pri', 'Mark as paid', 'Check', 'data-paygo')}`);
}
function bindPay(inv) {
  bindModal(document, () => { W.pd = null; if (location.search.includes('pay=1')) C.nav(`${B()}${inv.id}/`); else C.render(); });
  const md = document.querySelector('.iv-md'), d = W.pd, err = md.querySelector('[data-err]');
  const read = () => { d.amount = num(md.querySelector('[name=amount]').value); d.date = md.querySelector('[name=date]').value; d.method = md.querySelector('[name=method]').value; d.ref = md.querySelector('[name=ref]').value.trim(); d.receipt = md.querySelector('[data-tg=receipt]').getAttribute('aria-checked') === 'true'; };
  md.querySelectorAll('[data-full]').forEach((b) => b.addEventListener('click', () => { read(); d.full = b.dataset.full === '1'; if (d.full) d.amount = totals(inv).balance; C.render(); }));
  md.querySelector('[data-tg=receipt]').addEventListener('click', (ev) => { const b = ev.currentTarget; if (!b.disabled) b.setAttribute('aria-checked', String(b.getAttribute('aria-checked') !== 'true')); });
  md.querySelector('[data-paygo]').addEventListener('click', async (ev) => {
    read(); const b = ev.currentTarget;
    if (!(d.amount > 0)) { err.textContent = 'Enter the amount you received.'; return; }
    if (d.date > today()) { err.textContent = 'The date can’t be in the future.'; return; }
    b.disabled = true; b.setAttribute('aria-busy', 'true');
    try {
      const { data, error } = await C.sb.rpc('enc_invoice_pay', { p_id: inv.id, p_amount: d.amount, p_date: d.date || today(), p_ref: d.ref || null, p_receipt: d.receipt, p_method: d.method });
      if (error) throw error;
      W.modal = null; W.pd = null; await refresh(inv.id);
      C.toast(data?.receipt_error ? `Payment recorded. The receipt didn’t send: ${data.receipt_error}` : data?.status === 'paid' ? `${inv.number} is paid${data?.receipt ? ', receipt sent' : ''}.` : 'Part payment recorded.');
      C.nav(`${B()}${inv.id}/`);
    } catch (x) { b.disabled = false; b.removeAttribute('aria-busy'); err.textContent = C.friendly(x); }
  });
}

// ---------- Invoice styles (667:3050) ----------
function styleEditor() {
  const list = styles();
  if (!W.st) { const d = defStyle(); W.st = { sel: d.id, draft: { ...d }, list: structuredClone(list), def: S.set?.default_style || list[0].id }; }
  const X = W.st, cur = X.draft;
  const sample = mine().find((i) => i.items?.length) || { number: 'INV-0024', issue_date: today(), due_date: addDays(today(), 14), items: [{ desc: 'Logo and brand identity', qty: 1, price: 150000 }, { desc: 'Menu design', qty: 2, price: 25000 }], vat_rate: 7.5 };
  const sc = sample.customer_id ? custOf(sample) : { name: 'Ìyá Kemi Foods', attn: 'Kemi Sanni', email: 'kemi@iyakemifoods.ng', address: '4 Allen Avenue, Ikeja, Lagos' };
  const doc = docOf({ ...sample, style: cur }, sc);
  const box = (k, n) => `<button type="button" class="lay${cur.layout === k ? ' on' : ''}" data-slay="${k}" aria-pressed="${cur.layout === k}">${thumbHTML(doc, { ...cur, layout: k }, 175, 100)}<span>${n}</span></button>`;
  return {
    crumbs: [['Invoices', B()], ['Invoice styles']],
    html: `<div class="iv-se"><div class="iv-top"><a class="iv-back" href="${B()}" data-link aria-label="Close">${ic('Close', 16)}</a><b>Invoice styles</b><span class="sp"></span><small class="sv hm">Changes apply to new invoices. Sent invoices keep their style.</small>${lnk('sec', 'Cancel', '', B(), 'data-secancel')}${btn('pri', 'Save style', '', 'data-sesave')}</div>
      <div class="iv-sebody"><nav class="iv-sel" aria-label="Your styles"><h3>Your styles</h3>${X.list.map((x) => `<button type="button" data-ssel="${esc(x.id)}"${x.id === X.sel ? ' aria-current="true"' : ''}><i style="--c:${esc(x.accent)}"></i><span><b>${esc(x.id === X.sel ? cur.name : x.name)}</b><small>${esc(layoutName(x.id === X.sel ? cur.layout : x.layout))} · ${esc(accentName(x.id === X.sel ? cur.accent : x.accent))}</small></span>${x.id === X.def ? '<em>Default</em>' : ''}</button>`).join('')}
        <button type="button" class="new" data-snew>${ic('Plus', 16)}New style</button><hr><a href="${B()}settings/" data-link>${ic('Bank', 16)}Bank and tax details</a></nav>
        <form class="iv-sef" data-sef novalidate>
          ${field('Style name', input('name', cur.name, 'maxlength="40"'))}
          <div><h4>Layout</h4><p class="iv-muted">How the invoice is laid out. Your details stay the same.</p><div class="iv-lays">${LAYOUTS.map(([k, n]) => box(k, n)).join('')}</div></div>
          <hr><div><h4>Accent colour</h4><p class="iv-muted">Used for your logo mark and the big type. Keep it dark so it prints well.</p>
            <div class="iv-acc"><div class="iv-sw" role="radiogroup" aria-label="Accent colour">${ACCENTS.map(([h, n]) => `<button type="button" role="radio" aria-checked="${cur.accent.toLowerCase() === h.toLowerCase()}" aria-label="${n}" style="--c:${h}" data-saccent="${h}"></button>`).join('')}</div><span class="sp"></span><span class="iv-in hex"><input name="accent" value="${esc(cur.accent.toUpperCase())}" maxlength="7" aria-label="Colour code"></span></div></div>
          <div class="iv-2">${field('Header image', sel('header', [['hibiscus', 'Hibiscus'], ['none', cur.layout === 'studio' ? 'None' : 'None for this layout']], cur.layout === 'studio' && HEADERS[cur.header] ? cur.header : 'none', '', cur.layout === 'studio' ? '' : 'disabled'))}<div class="iv-f"><span>Logo</span><a class="iv-in" href="${C.BASE}settings/business/" data-link>${esc(C.curBiz()?.logo_path ? C.curBiz().logo_path.split('/').pop().replace(/^\d+-/, '') : 'Your initials')}</a></div></div>
          <hr><div><h4>On every invoice</h4>
            <label class="iv-ck"><input type="checkbox" name="logo"${cur.logo !== false ? ' checked' : ''}><span>Show logo</span></label>
            <label class="iv-ck"><input type="checkbox" name="tin"${cur.tin !== false ? ' checked' : ''}><span>Show RC number and TIN<small>Customers who are businesses often need these</small></span></label>
            <label class="iv-ck"><input type="checkbox" name="late_fee"${cur.late_fee ? ' checked' : ''}><span>Mention a late fee<small>2% if unpaid 14 days after the due date</small></span></label></div>
          <hr><div class="iv-row">${X.sel === X.def ? '<span class="iv-muted">This is your default style for new invoices.</span>' : `${btn('sec', 'Make default', '', 'data-sdef')}${X.list.length > 1 ? btn('ghost', 'Delete style', 'Trash', 'data-sdel') : ''}`}</div>
          <p class="k-err" role="alert" data-err></p></form>
        <div class="iv-seprev"><small>Preview · ${sample.customer_id ? esc(sample.number) : 'Sample invoice'}</small><div class="iv-paper"><div class="inv1-fit" data-fit>${docHTML(doc, 'invoice', { logoUrl: S.logo[C.curBiz()?.id] })}</div></div></div></div></div>`,
    bind: () => {
      const fit = document.querySelector('[data-fit]'), go = () => fitDoc(fit); requestAnimationFrame(go); document.fonts?.ready.then(go);
      const onR = () => { if (!fit?.isConnected) return removeEventListener('resize', onR); go(); }; addEventListener('resize', onR);
      const f = document.querySelector('[data-sef]'), err = f.querySelector('[data-err]');
      const read = () => { cur.name = f.name.value.trim() || cur.name; const h = f.accent.value.trim(); if (/^#[0-9a-f]{6}$/i.test(h)) cur.accent = h; cur.header = f.header.value; cur.logo = f.logo.checked; cur.tin = f.tin.checked; cur.late_fee = f.late_fee.checked; };
      const sync = () => { const i = X.list.findIndex((x) => x.id === X.sel); if (i >= 0) X.list[i] = { ...cur }; };
      f.addEventListener('change', (e) => { read(); if (e.target.name !== 'name') C.render(); });
      f.addEventListener('input', (e) => { if (e.target.name === 'name') cur.name = e.target.value; });
      f.querySelectorAll('[data-slay]').forEach((b) => b.addEventListener('click', () => { read(); cur.layout = b.dataset.slay; C.render(); }));
      f.querySelectorAll('[data-saccent]').forEach((b) => b.addEventListener('click', () => { read(); cur.accent = b.dataset.saccent; C.render(); }));
      document.querySelectorAll('[data-ssel]').forEach((b) => b.addEventListener('click', () => { read(); sync(); X.sel = b.dataset.ssel; X.draft = { ...X.list.find((x) => x.id === X.sel) }; C.render(); }));
      document.querySelector('[data-snew]').addEventListener('click', () => { read(); sync(); const id = `s${Date.now().toString(36)}`; X.list.push({ ...STYLE0, id, name: 'New style' }); X.sel = id; X.draft = { ...X.list.at(-1) }; C.render(); requestAnimationFrame(() => document.querySelector('[name=name]')?.select()); });
      f.querySelector('[data-sdef]')?.addEventListener('click', () => { read(); X.def = X.sel; C.render(); });
      f.querySelector('[data-sdel]')?.addEventListener('click', () => { X.list = X.list.filter((x) => x.id !== X.sel); if (X.def === X.sel) X.def = X.list[0].id; X.sel = X.def; X.draft = { ...X.list.find((x) => x.id === X.sel) }; C.render(); });
      document.querySelector('[data-secancel]').addEventListener('click', () => { W.st = null; });
      document.querySelector('[data-sesave]').addEventListener('click', async (e) => {
        read(); sync(); const b = e.currentTarget;
        if (X.list.some((x) => !String(x.name || '').trim())) { err.textContent = 'Give each style a name.'; return; }
        b.disabled = true;
        const clean = X.list.map((x) => ({ id: x.id === 'default' ? `s${Date.now().toString(36)}` : x.id, name: String(x.name).trim().slice(0, 40), layout: x.layout, accent: x.accent, header: x.header, logo: x.logo !== false, tin: x.tin !== false, late_fee: !!x.late_fee }));
        const defIdx = X.list.findIndex((x) => x.id === X.def);
        const { data, error } = await C.sb.from('enc_invoice_settings').upsert({ owner_id: C.D.user.id, styles: clean, default_style: clean[Math.max(0, defIdx)].id, updated_at: new Date().toISOString() }, { onConflict: 'owner_id' }).select('*').single();
        if (error) { b.disabled = false; err.textContent = C.friendly(error); return; }
        S.set = data; W.st = null; C.toast('Styles saved. New invoices use them.'); C.nav(B());
      });
    },
  };
}

// ---------- Customers ----------
function customers(sel_) {
  const editing = sel_ === 'new' ? {} : S.cust.find((c) => c.id === sel_) || null;
  const stats = (c) => { const xs = (S.inv || []).filter((i) => i.customer_id === c.id); return { n: xs.length, owe: owed(xs) }; };
  const rows = S.cust.map((c) => { const s = stats(c); return `<a class="iv-tr cu" role="row" href="${B()}customers/${c.id}/" data-link><span class="c2" role="cell">${av(c.name)}<span class="nm"><b>${esc(c.name)}</b><small>${esc(c.email || 'No email yet')}</small></span></span><span class="c3 hm" role="cell">${plural(s.n, 'invoice')}</span><span class="c5" role="cell">${s.owe ? NG(s.owe) : '—'}</span><span class="c6" role="cell">${c.wht ? '<span class="iv-pl gray"><i></i>Deducts WHT</span>' : ''}</span></a>`; }).join('')
    || '<div class="iv-empty"><span>No customers yet. They’re added when you create an invoice, or add one here.</span></div>';
  const form = editing ? `<form class="iv-card" data-custf novalidate><h3>${editing.id ? `Edit ${esc(editing.name)}` : 'New customer'}</h3>
      <div class="iv-2">${field('Name', input('name', editing.name || '', 'maxlength="160" required'))}${field('Email', input('email', editing.email || '', 'type="email" maxlength="160"'))}</div>
      <div class="iv-2">${field('Contact person', input('attn', editing.attn || '', 'maxlength="120" placeholder="e.g. Bola Adeyemi"'))}${field('Phone', input('phone', editing.phone || '', 'type="tel" maxlength="30"'))}</div>
      <div class="iv-2">${field('RC number', input('rc', editing.rc || '', 'maxlength="20"'))}${field('TIN', input('tin', editing.tin || '', 'maxlength="20"'))}</div>
      ${field('Address', input('address', editing.address || '', 'maxlength="240"'))}
      <label class="iv-ck"><input type="checkbox" name="wht"${editing.wht ? ' checked' : ''}><span>They deduct 5% withholding tax</span></label>
      <div class="iv-row">${lnk('sec', 'Cancel', '', `${B()}customers/`)}<span class="sp"></span>${editing.id ? lnk('ghost', 'New invoice', '', `${B()}new/?c=${editing.id}`) : ''}<button class="iv-b pri" type="submit">Save customer</button></div><p class="k-err" role="alert" data-err></p></form>` : '';
  return {
    crumbs: [['Invoices', B()], ['Customers', editing ? `${B()}customers/` : ''], ...(editing ? [[editing.name || 'New']] : [])],
    html: `<div class="iv-pg"><div class="iv-hd"><div><h1>Customers</h1><p>Who you invoice, and what each one owes.</p></div><span class="sp"></span>${editing ? '' : lnk('pri', 'Add customer', 'Plus', `${B()}customers/new/`)}</div>
      ${form}
      <div class="iv-tb cu" role="table" aria-label="Customers"><div class="iv-tr th" role="row"><span class="c2" role="columnheader">Customer</span><span class="c3 hm" role="columnheader">Invoices</span><span class="c5" role="columnheader">Owes you</span><span class="c6"></span></div>${rows}</div></div>`,
    bind: () => {
      const f = document.querySelector('[data-custf]'); if (!f) return;
      f.addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = new FormData(f), err = f.querySelector('[data-err]'), v = (k) => String(fd.get(k) || '').trim() || null;
        const row = { name: v('name'), email: v('email')?.toLowerCase() || null, attn: v('attn'), phone: v('phone'), rc: v('rc'), tin: v('tin'), address: v('address'), wht: fd.get('wht') === 'on' };
        if (!row.name || row.name.length < 2) { err.textContent = 'Enter the customer’s name.'; return; }
        if (row.email && !EMAIL.test(row.email)) { err.textContent = 'That email address doesn’t look right.'; return; }
        const b = f.querySelector('button[type=submit]'); b.disabled = true;
        const q = editing.id ? C.sb.from('enc_customers').update(row).eq('id', editing.id) : C.sb.from('enc_customers').insert({ ...row, owner_id: C.D.user.id, business_id: C.curBiz()?.id || null });
        const { data, error } = await q.select('*').single();
        if (error) { b.disabled = false; err.textContent = C.friendly(error); return; }
        if (editing.id) Object.assign(editing, data); else S.cust.push(data);
        S.cust.sort((a, b2) => a.name.localeCompare(b2.name));
        C.toast('Customer saved.'); history.length > 1 && document.referrer ? history.back() : C.nav(`${B()}customers/`);
      });
    },
  };
}

// ---------- Bank and tax details (seller settings) ----------
function settings() {
  const s = S.set || {};
  return {
    crumbs: [['Invoices', B()], ['Bank and tax details']],
    html: `<div class="iv-pg narrow"><div class="iv-hd"><div><h1>Bank and tax details</h1><p>Printed on every invoice and shown on the pay page. Your business name, RC number and address come from your Encirco records.</p></div></div>
      <form class="iv-card" data-setf novalidate>
        <h3>How customers pay you</h3>
        <div class="iv-2">${field('Bank', input('bank', s.bank || '', 'maxlength="80" placeholder="e.g. PremiumTrust Bank"'))}${field('Account number', input('account_no', s.account_no || '', 'inputmode="numeric" maxlength="10" placeholder="10 digits" autocomplete="off"'))}</div>
        ${field('Account name', input('account_name', s.account_name || '', 'maxlength="160"'))}
        <h3>Tax</h3>
        <div class="iv-2">${field('TIN', input('tin', s.tin || C.curBiz()?.tin || '', 'maxlength="20" placeholder="12345678-0001" autocomplete="off"'))}${field('VAT registration number (optional)', input('vat_no', s.vat_no || '', 'maxlength="30" autocomplete="off"'))}</div>
        <label class="iv-ck"><input type="checkbox" name="vat_registered"${s.vat_registered ? ' checked' : ''}><span>We’re registered for VAT<small>Add 7.5% VAT to new invoices and title them “Tax invoice”</small></span></label>
        <h3>Contact</h3>
        <div class="iv-2">${field('Accounts email', input('email', s.email || C.D.user.email || '', 'type="email" maxlength="160"'))}${field('Phone', input('phone', s.phone || C.D.profile?.phone || '', 'type="tel" maxlength="30"'))}</div>
        <p class="iv-muted sm">Customers’ replies to invoice emails go to this email.</p>
        <label class="iv-f"><span>Default notes (optional)</span><span class="iv-in ta"><textarea name="terms" maxlength="600" rows="3" placeholder="Thank you for your business!">${esc(s.terms || '')}</textarea></span></label>
        <div class="iv-row">${lnk('sec', 'Cancel', '', B())}<span class="sp"></span><button class="iv-b pri" type="submit">Save details</button></div><p class="k-err" role="alert" data-err></p>
      </form></div>`,
    bind: () => {
      const f = document.querySelector('[data-setf]');
      f.addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = new FormData(f), err = f.querySelector('[data-err]'), v = (k) => String(fd.get(k) || '').trim() || null;
        const row = { owner_id: C.D.user.id, tin: v('tin'), vat_no: v('vat_no'), vat_registered: fd.get('vat_registered') === 'on', email: v('email'), phone: v('phone'), bank: v('bank'), account_no: v('account_no'), account_name: v('account_name'), terms: v('terms'), updated_at: new Date().toISOString() };
        if (row.account_no && !/^\d{10}$/.test(row.account_no)) { err.textContent = 'Account numbers have 10 digits.'; return; }
        if (row.email && !EMAIL.test(row.email)) { err.textContent = 'That email address doesn’t look right.'; return; }
        const b = f.querySelector('button[type=submit]'); b.disabled = true;
        const { data, error } = await C.sb.from('enc_invoice_settings').upsert(row, { onConflict: 'owner_id' }).select('*').single();
        if (error) { b.disabled = false; err.textContent = C.friendly(error); return; }
        S.set = data; C.toast('Details saved.'); C.nav(B());
      });
    },
  };
}

addEventListener('popstate', () => { W.confirm = null; W.menu = null; W.modal = null; });
