// V1 · Invoices (Figma V2 · After launch → Invoicing 380:12168: AI-I1 draft from a sentence, AI-I2 approve and send,
// AI-I3 late payment, AI-I4 paid and reconciled, AI-I5 who owes me; documents 105:1044 / 105:1878 / 105:2233).
// Invoices, customers and invoice details are the owner's own rows. Sending, reminders and receipts go out by email
// from Encirco in the seller's name (enc_invoice_send); the customer opens the invoice at encir.co/i/?t=….
// Payments are recorded by the owner (enc_invoice_pay); Encirco doesn't collect the money.
import { docHTML, printDoc, fitDoc, totals, NG, N0, short, dm, daysBetween, esc } from './inv-doc.js';

let C;
export function install(ctx) { C = ctx; C.ROUTES.invoices = route; }

const B = () => `${C.BASE}invoices/`;
const S = { inv: null, cust: [], set: null, loading: false, err: null };
const W = { edit: null, editId: undefined, confirm: null };
const iso = (d) => new Date(d).toISOString().slice(0, 10);
const today = () => iso(new Date(Date.now() - new Date().getTimezoneOffset() * 6e4));
const addDays = (d, n) => iso(new Date(new Date(`${d}T12:00:00`).getTime() + n * 864e5));
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const num = (v) => Number(String(v ?? '').replace(/[^\d.-]/g, '')) || 0;
const fmtNum = (v) => (v === '' || v == null ? '' : Number(v).toLocaleString('en-NG', { maximumFractionDigits: 2 }));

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
  } catch (e) { S.err = e; S.inv = S.inv || null; }
  S.loading = false; C.render();
}
const refresh = async (id) => {
  const { data, error } = await C.sb.from('enc_invoices').select('*').eq('id', id).single();
  if (error) throw error;
  const i = S.inv.findIndex((x) => x.id === id); if (i >= 0) S.inv[i] = data; else S.inv.unshift(data);
  return data;
};
const custOf = (inv) => S.cust.find((c) => c.id === inv.customer_id) || { name: 'Customer' };
const bizOf = (inv) => C.D.biz.find((b) => b.id === inv.business_id) || C.curBiz() || null;
const docOf = (inv, cust = custOf(inv)) => {
  const b = bizOf(inv);
  return { invoice: inv, customer: cust, business: b ? { name: b.name, kind: b.kind, rc: b.rc_number, address: b.address, tin: b.tin } : null, seller: S.set || {}, owner: { name: C.D.profile?.full_name, workspace: C.D.profile?.workspace_name } };
};
// Invoices for the business you're looking at (invoices with no business show everywhere).
const mine = () => { const cur = C.curBiz(); return (S.inv || []).filter((i) => !cur || C.D.biz.length < 2 || !i.business_id || i.business_id === cur.id); };

// draft · sent · part · overdue · paid · void
function state(inv) {
  if (inv.status !== 'sent') return inv.status;
  if (inv.due_date < today()) return 'overdue';
  return Number(inv.paid_amount) > 0 ? 'part' : 'sent';
}
const PILL = { draft: ['grey', 'Draft'], sent: ['blue', 'Sent'], part: ['orange', 'Part paid'], overdue: ['red', 'Overdue'], paid: ['green', 'Paid'], void: ['grey', 'Cancelled'] };
const pill = (inv) => { const [c, t] = PILL[state(inv)] || PILL.draft; return `<span class="k-pill ${c}">${t}</span>`; };
const isOpen = (i) => i.status === 'sent';
const owed = (list) => list.filter(isOpen).reduce((s, i) => s + totals(i).balance, 0);
const dueLine = (inv) => {
  const st = state(inv);
  if (st === 'paid') return `Paid ${dm(inv.paid_at)}`;
  if (st === 'void') return 'Cancelled';
  if (st === 'draft') return `Due ${dm(inv.due_date)}`;
  const d = daysBetween(today(), inv.due_date);
  return d < 0 ? `${plural(-d, 'day')} late` : d === 0 ? 'Due today' : `Due in ${plural(d, 'day')}`;
};
const linkOf = (inv) => `${location.origin}/i/?t=${encodeURIComponent(inv.public_token)}`;

const loading = (crumbs) => ({ crumbs, html: `<div class="ls1"><p class="em1">${S.err ? esc(C.friendly(S.err)) : 'Loading your invoices…'}</p>${S.err ? '<button class="k-btn secondary md" type="button" data-invretry style="align-self:flex-start">Try again</button>' : ''}</div>`, bind: () => document.querySelector('[data-invretry]')?.addEventListener('click', () => { S.err = null; load(); C.render(); }) });

// ---------- Router ----------
function route(parts) {
  const here = location.pathname + location.search;
  W.fresh = W.at !== here; W.at = here;
  if (S.inv === null) { if (!S.loading && !S.err) load(); return loading([['Invoices']]); }
  const [a, b] = parts;
  if (!a) return list();
  if (a === 'new') return editor(null);
  if (a === 'customers') return customers(b);
  if (a === 'settings') return settings();
  const inv = S.inv.find((x) => x.id === a);
  if (!inv) return { crumbs: [['Invoices', B()], ['Not found']], html: `<div class="ls1"><div class="cd2"><p class="q">We couldn’t find that invoice</p><p class="lead">It may have been deleted, or it belongs to another account.</p><a class="k-btn secondary md" href="${B()}" data-link style="align-self:flex-start">Back to invoices</a></div></div>` };
  if (b === 'edit') return editor(inv);
  return detail(inv);
}

// ---------- List (and "Who owes me?") ----------
const TABS = [['all', 'All'], ['draft', 'Drafts'], ['open', 'Unpaid'], ['overdue', 'Overdue'], ['paid', 'Paid']];
const inTab = (i, t) => t === 'all' || (t === 'draft' ? i.status === 'draft' : t === 'open' ? isOpen(i) : t === 'overdue' ? state(i) === 'overdue' : t === 'paid' ? i.status === 'paid' : true);
function list() {
  const sp = new URLSearchParams(location.search);
  const tab = TABS.some((t) => t[0] === sp.get('t')) ? sp.get('t') : 'all', q = (sp.get('q') || '').toLowerCase();
  const all = mine();
  const open = all.filter(isOpen), late = open.filter((i) => state(i) === 'overdue');
  const m0 = today().slice(0, 7);
  const paidM = all.filter((i) => Number(i.paid_amount) > 0 && String(i.paid_at || '').startsWith(m0)).reduce((s, i) => s + Number(i.paid_amount), 0);
  const rows = all.filter((i) => inTab(i, tab) && (!q || `${i.number} ${custOf(i).name} ${(i.items || []).map((x) => x.desc).join(' ')}`.toLowerCase().includes(q)));
  const cn = new Set(open.map((i) => i.customer_id)).size;
  const body = rows.map((i) => { const t = totals(i); return `<a class="tr" role="row" href="${B()}${i.id}/" data-link><span class="nm"><span class="k-ibox">${C.ic('Invoice', 18)}</span><span style="min-width:0"><b>${esc(custOf(i).name)}</b><small>${esc(i.number)} · ${dm(i.issue_date)}<span class="inv1-mst${state(i) === 'overdue' ? ' inv1-late' : ''}"> · ${esc(state(i) === 'overdue' ? dueLine(i) : PILL[state(i)][1])}</span></small></span></span><span class="hm${state(i) === 'overdue' ? ' inv1-late' : ''}">${esc(dueLine(i))}</span><span class="inv1-amt">${N0(isOpen(i) ? t.balance : t.due)}</span><span class="inv1-pl">${pill(i)}</span>${C.ic('Chevron right', 16)}</a>`; }).join('')
    || `<div class="tr"><span style="grid-column:1/-1;color:var(--text-tertiary)">${q || tab !== 'all' ? 'No invoices match.' : 'No invoices yet.'}</span></div>`;
  const setup = !S.set?.account_no ? `<div class="bnr info">${C.ic('Bank', 20)}<span class="c"><b>Add your bank details and TIN</b><small>They print on every invoice so customers know where to pay.</small></span><a class="k-btn secondary md" href="${B()}settings/" data-link>Add details</a></div>` : '';
  const empty = !all.length;
  return {
    crumbs: [['Invoices']],
    html: `<div class="ls1">
      <div class="inv1-head"><div><h1>Invoices</h1><p>Send invoices by email, get reminders out on time and see who owes you.</p></div><span class="sp"></span><a class="k-btn secondary md" href="${B()}customers/" data-link>${C.ic('Users', 18)}Customers</a><a class="k-btn secondary md" href="${B()}settings/" data-link>${C.ic('Settings', 18)}<span class="wd">Invoice details</span></a><a class="k-btn brand md" href="${B()}new/" data-link>${C.ic('Plus', 18)}New invoice</a></div>
      ${setup}
      ${describeBox()}
      ${empty ? `<div class="cd2 inv1-empty"><span class="k-ibox">${C.ic('Invoice', 20)}</span><p class="q">No invoices yet</p><p class="lead">Create one, or describe it above, for example “Invoice Kola Logistics for 40 cakes at ₦8,500 each, due in 2 weeks”. Your customer gets it by email with a link to view and print it.</p><a class="k-btn brand md" href="${B()}new/" data-link style="align-self:flex-start">${C.ic('Plus', 18)}Create your first invoice</a></div>` : `
      <div class="inv1-stats"><div class="k-stat"><span>Outstanding</span><b>${N0(owed(all))}</b><small>${plural(open.length, 'open invoice')} · ${plural(cn, 'customer')}</small></div>
        <a class="k-stat inv1-st" href="${B()}?t=overdue" data-link><span>Overdue</span><b${late.length ? ' class="inv1-late"' : ''}>${N0(owed(late))}</b><small>${late.length ? `${plural(late.length, 'invoice')} past due` : 'Nothing late'}</small></a>
        <div class="k-stat"><span>Paid this month</span><b>${N0(paidM)}</b><small>${new Date().toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</small></div></div>
      ${late.length ? owedCard(late) : ''}
      <nav class="k-tabs" aria-label="Filter">${TABS.map(([k, t]) => `<a href="${B()}${k === 'all' ? '' : `?t=${k}`}" data-link${k === tab ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</nav>
      <form class="k-tool" data-invsearch role="search"><label class="k-search">${C.ic('Search', 16)}<input name="q" value="${esc(q)}" placeholder="Search invoices..." aria-label="Search invoices"></label></form>
      <div class="tb2 inv1-tb" role="table"><div class="tr th" role="row"><span>Customer</span><span class="hm">Due</span><span>Amount</span><span>Status</span><span></span></div>${body}</div>`}
    </div>`,
    bind: () => {
      bindDescribe();
      const f = document.querySelector('[data-invsearch]');
      f?.addEventListener('submit', (e) => { e.preventDefault(); const v = f.q.value.trim(); C.nav(`${B()}?${new URLSearchParams({ ...(tab !== 'all' ? { t: tab } : {}), ...(v ? { q: v } : {}) })}`); });
      bindRemind();
    },
  };
}
// AI-I5 "Who owes me": the late invoices, oldest first, each with a one-tap reminder.
function owedCard(late) {
  const rows = [...late].sort((a, b) => a.due_date.localeCompare(b.due_date));
  return `<div class="cd2 inv1-owe"><div class="inv1-oh"><span class="k-ibox">${C.ic('Alert', 18)}</span><span><p class="q">${rows.length === 1 ? 'One customer is late' : `${rows.length} invoices are late`}</p><p class="lead">${N0(owed(rows))} overdue. Reminders also go out by themselves 7 days after the due date.</p></span></div>
    ${rows.slice(0, 5).map((i) => `<div class="inv1-or"><a href="${B()}${i.id}/" data-link><b>${esc(custOf(i).name)}</b><small>${esc(i.number)} · ${esc(dueLine(i))}</small></a><span class="inv1-amt">${N0(totals(i).balance)}</span>${custOf(i).email ? `<button class="k-btn secondary sm" type="button" data-remind="${i.id}">${C.ic('Send', 16)}Remind</button>` : `<a class="k-btn ghost sm" href="${B()}${i.id}/" data-link>Add email</a>`}</div>`).join('')}</div>`;
}
function bindRemind() {
  document.querySelectorAll('[data-remind]').forEach((b) => b.addEventListener('click', async () => {
    b.disabled = true;
    try { const { error } = await C.sb.rpc('enc_invoice_send', { p_id: b.dataset.remind, p_kind: 'reminder' }); if (error) throw error; await refresh(b.dataset.remind); C.toast('Reminder sent.'); C.render(); }
    catch (e) { b.disabled = false; C.toast(C.friendly(e)); }
  }));
}

// ---------- Draft from a sentence (AI-I1) ----------
// A div, not a form: on the editor it sits inside the invoice form, and forms can't nest.
const describeBox = (v = '') => `<div class="inv1-ask" data-invask role="search"><span class="k-i-w">${C.ic('Sparkle', 18)}</span><input name="ask" value="${esc(v)}" maxlength="300" placeholder="Describe an invoice: “Invoice Kola Logistics for 40 cakes at ₦8,500 each, due in 2 weeks”" aria-label="Describe an invoice" data-askq><button class="k-btn primary sm" type="button" data-askgo>Draft it</button></div>`;
function bindDescribe() {
  const f = document.querySelector('[data-invask]'); if (!f) return;
  const inp = f.querySelector('[data-askq]');
  const go = () => { const q = inp.value.replace(/\s+/g, ' ').trim(); if (!q) return inp.focus(); W.edit = fromSentence(q); W.editId = null; C.nav(`${B()}new/?d=${Date.now().toString(36)}`); };
  f.querySelector('[data-askgo]').addEventListener('click', go);
  inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); go(); } });
}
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
  const e = blank(c);
  e.items = [{ desc: p.desc, qty: p.qty, price: p.price === '' ? '' : p.price }];
  e.due_date = addDays(today(), p.days);
  if (p.vat) e.vat_rate = 7.5;
  if (p.wht || c?.wht) e.wht_rate = 5;
  if (!c && p.cust) e.newCust = { name: p.cust.replace(/\b\w/g, (m) => m.toUpperCase()) };
  e.notes = { prompt: q };
  return e;
}

// ---------- New / edit ----------
function blank(c = null) {
  return { customer_id: c?.id || null, newCust: {}, items: [{ desc: '', qty: 1, price: '' }], issue_date: today(), due_date: addDays(today(), 14), supply_date: null, po: null, vat_rate: S.set?.vat_registered ? 7.5 : 0, wht_rate: c?.wht ? 5 : 0, terms: S.set?.terms || '', reminders: true, notes: {} };
}
function editor(inv) {
  const sp = new URLSearchParams(location.search);
  const id = inv?.id || null;
  // A fresh visit starts a fresh form; re-draws of the same screen keep what's been typed.
  if (W.fresh || !W.edit || W.editId !== id) {
    if (inv) W.edit = { ...inv, items: structuredClone(inv.items || []), newCust: {} };
    else if (sp.get('d') && W.edit && W.editId === null) { /* drafted from a sentence just now */ }
    else if (sp.get('q')) W.edit = fromSentence(sp.get('q'));
    else if (sp.get('from')) { const src = S.inv.find((x) => x.id === sp.get('from')); W.edit = src ? { ...blank(custOf(src).id ? custOf(src) : null), items: structuredClone(src.items || []), vat_rate: src.vat_rate, wht_rate: src.wht_rate, terms: src.terms || S.set?.terms || '', due_date: addDays(today(), Math.max(0, daysBetween(src.issue_date, src.due_date))) } : blank(); }
    else W.edit = blank(S.cust.find((c) => c.id === sp.get('c')) || null);
    W.editId = id;
  }
  const e = W.edit;
  const title = id ? `Edit ${inv.number}` : 'New invoice';
  const sent = inv && inv.status !== 'draft';
  return {
    crumbs: [['Invoices', B()], ...(inv ? [[inv.number, `${B()}${inv.id}/`]] : []), [id ? 'Edit' : 'New invoice']],
    html: `<form class="inv1-ed" data-inved novalidate>
      <div class="inv1-f">
        <div class="inv1-head"><div><h1>${esc(title)}</h1><p>${sent ? 'This invoice was already sent. Saving changes updates the link your customer has.' : 'Your customer gets it by email with a link to view and print it.'}</p></div></div>
        ${id ? '' : describeBox(e.notes?.prompt || '')}
        <div class="cd2"><p class="q">Bill to</p>${custBlock(e)}</div>
        <div class="cd2"><p class="q">Items</p><div class="inv1-items" data-items>${e.items.map(itemRow).join('')}</div>
          <button class="k-btn ghost sm" type="button" data-additem style="align-self:flex-start">${C.ic('Plus', 16)}Add item</button>
          <div class="inv1-tot" data-tot>${totBox(e)}</div></div>
        <div class="cd2"><p class="q">Dates and tax</p>
          <div class="inv1-2">${dateField('Issue date', 'issue_date', e.issue_date)}${dateField('Due date', 'due_date', e.due_date)}</div>
          <div class="inv1-chips" role="group" aria-label="Due in">${[7, 14, 30].map((d) => `<button type="button" class="k-btn secondary sm" data-due="${d}">${d} days</button>`).join('')}<button type="button" class="k-btn secondary sm" data-due="0">On receipt</button></div>
          <div class="inv1-2">${dateField('Supply date (optional)', 'supply_date', e.supply_date || '')}${box('PO number (optional)', 'po', e.po || '', 'maxlength="60"')}</div>
          ${tg('vat', 'Add VAT at 7.5%', S.set?.vat_registered ? 'The invoice is titled “Tax invoice”.' : 'Only if you’re registered for VAT.', Number(e.vat_rate) > 0)}
          ${tg('wht', 'Customer deducts 5% withholding tax', 'Companies paying for services often deduct WHT and give you a credit note.', Number(e.wht_rate) > 0)}
          ${tg('reminders', 'Send reminders by email', '3 days before the due date, on the day and 7 days late, until it’s paid.', e.reminders !== false)}
          <label class="k-ta"><span class="k-label">Terms and notes (optional)</span><textarea name="terms" maxlength="600" placeholder="e.g. Payment due within 14 days. Thank you for your business.">${esc(e.terms || '')}</textarea></label></div>
        <div class="acts1"><a class="k-btn secondary md" href="${inv ? `${B()}${inv.id}/` : B()}" data-link>Cancel</a><span class="sp"></span>${sent ? '' : '<button class="k-btn secondary md" type="submit" name="go" value="draft">Save draft</button>'}<button class="k-btn brand md" type="submit" name="go" value="${sent ? 'save' : 'review'}">${sent ? 'Save changes' : 'Review and send'}</button></div>
        <p class="k-err" role="alert" data-err></p>
      </div>
      <aside class="inv1-pv" aria-label="Preview"><div class="inv1-pvh"><b>Preview</b><small>What your customer sees</small></div><div class="inv1-paper"><div class="inv1-fit" data-fit>${docHTML(docOf({ ...e, number: inv?.number || 'INV-····' }, currentCust(e)))}</div></div></aside>
    </form>`,
    bind: bindEditor,
  };
}
const box = (label, name, v, attrs = '', pre = '') => `<label class="k-field"><span>${label}</span><span class="k-box s">${pre ? `<span class="pre">${pre}</span>` : ''}<input name="${name}" value="${esc(v)}" ${attrs}></span></label>`;
const dateField = (label, name, v) => `<label class="k-field"><span>${label}</span><span class="k-box s"><input type="date" name="${name}" value="${esc(v || '')}"></span></label>`;
const tg = (name, t, sub, on) => `<div class="inv1-tg"><span><b>${t}</b><small>${sub}</small></span><button type="button" class="k-toggle" role="switch" aria-checked="${on}" data-tg="${name}" aria-label="${esc(t)}"></button></div>`;
const itemRow = (x, i) => `<div class="inv1-item" data-item><label class="k-field"><span${i ? ' class="sr"' : ''}>Description</span><span class="k-box s"><input name="desc" value="${esc(x.desc || '')}" maxlength="160" placeholder="What you sold"></span></label><label class="k-field"><span${i ? ' class="sr"' : ''}>Qty</span><span class="k-box s"><input name="qty" value="${esc(x.qty ?? '')}" inputmode="decimal" maxlength="9"></span></label><label class="k-field"><span${i ? ' class="sr"' : ''}>Unit price</span><span class="k-box s"><span class="pre">₦</span><input name="price" value="${esc(fmtNum(x.price))}" inputmode="decimal" maxlength="16" placeholder="0"></span></label><button class="ib1 inv1-del" type="button" data-delitem aria-label="Remove item">${C.ic('Trash', 16)}</button></div>`;
const currentCust = (e) => S.cust.find((c) => c.id === e.customer_id) || { name: e.newCust?.name || 'Customer', ...e.newCust };
function custBlock(e) {
  const c = S.cust.find((x) => x.id === e.customer_id);
  const pick = S.cust.length ? `<label class="k-field"><span>Customer</span><span class="k-box s"><select name="customer_id" data-cust><option value="">+ New customer</option>${S.cust.map((x) => `<option value="${x.id}"${x.id === e.customer_id ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}</select>${C.ic('Chevron down', 16)}</span></label>` : '';
  if (c) return `${pick}<p class="nt1">${C.ic(c.email ? 'Mail' : 'Info', 16)}<span>${c.email ? `Goes to ${esc(c.email)}` : 'No email on file yet. Add one so Encirco can send the invoice.'}</span></p>${c.email ? '' : box('Customer email', 'c_email', '', 'type="email" maxlength="160" placeholder="accounts@company.com"')}`;
  const n = e.newCust || {};
  return `${pick}<div class="inv1-2">${box('Customer name', 'c_name', n.name || '', 'maxlength="160" placeholder="e.g. Kola Logistics Ltd" autocomplete="off"')}${box('Email', 'c_email', n.email || '', 'type="email" maxlength="160" placeholder="accounts@company.com"')}</div>
    <details class="inv1-more"${n.attn || n.rc || n.tin || n.address || n.phone ? ' open' : ''}><summary>More details (optional)</summary><div class="inv1-2">${box('Attention', 'c_attn', n.attn || '', 'maxlength="120" placeholder="e.g. Bola Adeyemi, Finance"')}${box('Phone', 'c_phone', n.phone || '', 'type="tel" maxlength="30"')}</div><div class="inv1-2">${box('RC number', 'c_rc', n.rc || '', 'maxlength="20"')}${box('TIN', 'c_tin', n.tin || '', 'maxlength="20"')}</div>${box('Address', 'c_address', n.address || '', 'maxlength="240"')}</details>`;
}
const totBox = (e) => { const t = totals(e); return `<div class="av2"><span>Subtotal</span><span>${NG(t.sub)}</span></div>${Number(e.vat_rate) ? `<div class="av2"><span>VAT 7.5%</span><span>${NG(t.vat)}</span></div>` : ''}<div class="av2 t"><span>Total</span><b>${NG(t.total)}</b></div>${Number(e.wht_rate) ? `<div class="av2"><span>Less WHT 5%</span><span>${NG(-t.wht)}</span></div><div class="av2 t"><span>You receive</span><b>${NG(t.due)}</b></div>` : ''}`; };
function keep(fm) {
  const e = W.edit, fd = new FormData(fm);
  e.items = [...fm.querySelectorAll('[data-item]')].map((r) => ({ desc: r.querySelector('[name=desc]').value.trim(), qty: num(r.querySelector('[name=qty]').value), price: r.querySelector('[name=price]').value.trim() === '' ? '' : num(r.querySelector('[name=price]').value) }));
  for (const k of ['issue_date', 'due_date']) e[k] = fd.get(k) || e[k];
  e.supply_date = fd.get('supply_date') || null; e.po = String(fd.get('po') || '').trim() || null; e.terms = String(fd.get('terms') || '');
  if (fd.has('customer_id')) e.customer_id = fd.get('customer_id') || null;
  if (!e.customer_id) e.newCust = Object.fromEntries(['name', 'email', 'attn', 'phone', 'rc', 'tin', 'address'].map((k) => [k, String(fd.get(`c_${k}`) ?? e.newCust?.[k] ?? '').trim()]));
  else e.custEmail = String(fd.get('c_email') || '').trim();
  return e;
}
function bindEditor() {
  const fm = document.querySelector('[data-inved]'); if (!fm) return;
  const fit = fm.querySelector('[data-fit]');
  const paint = () => { const e = W.edit; fit.innerHTML = docHTML(docOf({ ...e, number: e.number || 'INV-····' }, currentCust(e))); fitDoc(fit); fm.querySelector('[data-tot]').innerHTML = totBox(e); };
  const upd = () => { keep(fm); paint(); };
  requestAnimationFrame(() => fitDoc(fit));
  const onResize = () => { if (!fit.isConnected) return removeEventListener('resize', onResize); fitDoc(fit); };
  addEventListener('resize', onResize);
  fm.addEventListener('input', upd);
  bindDescribe();
  fm.querySelector('[data-cust]')?.addEventListener('change', (ev) => { keep(fm); const c = S.cust.find((x) => x.id === ev.target.value); W.edit.customer_id = c?.id || null; if (c) W.edit.wht_rate = c.wht ? 5 : W.edit.wht_rate; C.render(); });
  fm.querySelector('[data-additem]').addEventListener('click', () => { keep(fm); W.edit.items.push({ desc: '', qty: 1, price: '' }); const wrap = fm.querySelector('[data-items]'); wrap.insertAdjacentHTML('beforeend', itemRow(W.edit.items.at(-1), W.edit.items.length - 1)); wrap.lastElementChild.querySelector('input').focus(); });
  fm.querySelector('[data-items]').addEventListener('click', (ev) => { const d = ev.target.closest('[data-delitem]'); if (!d) return; const rows = fm.querySelectorAll('[data-item]'); if (rows.length < 2) { rows[0].querySelectorAll('input').forEach((i) => { i.value = i.name === 'qty' ? '1' : ''; }); } else d.closest('[data-item]').remove(); upd(); });
  fm.querySelectorAll('[data-due]').forEach((b) => b.addEventListener('click', () => { keep(fm); W.edit.due_date = addDays(W.edit.issue_date || today(), Number(b.dataset.due)); fm.due_date.value = W.edit.due_date; paint(); }));
  fm.querySelectorAll('[data-tg]').forEach((b) => b.addEventListener('click', () => {
    const on = b.getAttribute('aria-checked') !== 'true'; b.setAttribute('aria-checked', String(on)); keep(fm);
    if (b.dataset.tg === 'vat') W.edit.vat_rate = on ? 7.5 : 0; else if (b.dataset.tg === 'wht') W.edit.wht_rate = on ? 5 : 0; else W.edit.reminders = on;
    paint();
  }));
  fm.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const go = ev.submitter?.value || 'review';
    const e = keep(fm), err = fm.querySelector('[data-err]'), say = (t) => { err.textContent = t; return false; };
    const items = e.items.filter((x) => x.desc || x.price !== '');
    if (!items.length) return say('Add at least one item.');
    if (items.some((x) => !x.desc)) return say('Each item needs a description.');
    if (items.some((x) => !(x.qty > 0))) return say('Each item needs a quantity above zero.');
    if (items.some((x) => x.price === '' || x.price < 0)) return say('Each item needs a price.');
    if (!e.customer_id && (e.newCust?.name || '').length < 2) return say('Enter your customer’s name.');
    const email = e.customer_id ? e.custEmail : e.newCust?.email;
    if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return say('That email address doesn’t look right.');
    if (e.due_date < e.issue_date) return say('The due date is before the issue date.');
    say('');
    const btns = fm.querySelectorAll('button[type=submit]'); btns.forEach((b) => { b.disabled = true; }); ev.submitter?.setAttribute('aria-busy', 'true');
    try {
      const biz = C.curBiz();
      if (!e.customer_id) {
        const n = e.newCust;
        const { data, error } = await C.sb.from('enc_customers').insert({ owner_id: C.D.user.id, business_id: biz?.id || null, name: n.name, email: n.email || null, attn: n.attn || null, phone: n.phone || null, rc: n.rc || null, tin: n.tin || null, address: n.address || null, wht: Number(e.wht_rate) > 0 }).select('*').single();
        if (error) throw error; S.cust.push(data); S.cust.sort((a, b) => a.name.localeCompare(b.name)); e.customer_id = data.id; e.newCust = {};
      } else if (email) {
        const { data, error } = await C.sb.from('enc_customers').update({ email }).eq('id', e.customer_id).select('*').single();
        if (error) throw error; Object.assign(S.cust.find((c) => c.id === data.id), data);
      }
      const row = { customer_id: e.customer_id, items: items.map((x) => ({ desc: x.desc, qty: x.qty, price: x.price })), issue_date: e.issue_date, due_date: e.due_date, supply_date: e.supply_date, po: e.po, vat_rate: e.vat_rate, wht_rate: e.wht_rate, terms: e.terms.trim() || null, reminders: e.reminders !== false };
      let id = e.id;
      if (id) { const { error } = await C.sb.from('enc_invoices').update(row).eq('id', id); if (error) throw error; await refresh(id); }
      else {
        const { data, error } = await C.sb.from('enc_invoices').insert({ ...row, owner_id: C.D.user.id, business_id: biz?.id || null, notes: e.notes || {} }).select('*').single();
        if (error) throw error; S.inv.unshift(data); id = data.id;
      }
      W.edit = null; W.editId = undefined;
      C.toast(go === 'draft' ? 'Draft saved.' : go === 'save' ? 'Changes saved.' : 'Check it over, then send.');
      C.nav(`${B()}${id}/`);
    } catch (x) { btns.forEach((b) => { b.disabled = false; }); ev.submitter?.removeAttribute('aria-busy'); say(C.friendly(x)); }
  });
}

// ---------- Invoice (AI-I2 approve and send, AI-I3 late, AI-I4 paid) ----------
const EV = { sent: ['Send', 'Sent to'], reminder: ['Clock', 'Reminder sent to'], receipt: ['Receipt', 'Receipt sent to'], viewed: ['Eye', 'Opened by your customer'], payment: ['Naira', 'Payment recorded'], auto_reminder: ['Clock', 'Automatic reminder sent to'] };
function detail(inv) {
  const c = custOf(inv), t = totals(inv), st = state(inv), doc = docOf(inv, c);
  const kind = inv.status === 'paid' ? 'receipt' : 'invoice';
  const ev = [{ kind: 'created', at: inv.created_at }, ...(inv.events || [])].sort((a, b) => new Date(b.at) - new Date(a.at));
  const evRow = (x) => { if (x.kind === 'created') return `<div class="inv1-ev"><span>${C.ic('Edit', 16)}</span><span><b>Created</b><small>${dm(x.at)}</small></span></div>`; const [i, l] = EV[x.kind] || ['Info', x.kind]; return `<div class="inv1-ev"><span>${C.ic(i, 16)}</span><span><b>${esc(l)}${x.to ? ` ${esc(x.to)}` : ''}${x.kind === 'payment' ? `: ${N0(x.amount)}${x.ref ? ` · ref ${esc(x.ref)}` : ''}` : ''}</b><small>${dm(x.at)}${x.kind === 'payment' && x.date ? ` · paid ${dm(x.date)}` : ''}</small></span></div>`; };
  const W2 = W.confirm === inv.id;
  const send = inv.status === 'draft' ? `<div class="cd2 inv1-send"><p class="q">Send ${esc(inv.number)}</p>
      ${c.email ? `<p class="lead">Goes to <b>${esc(c.email)}</b> from Encirco in your business’s name. Replies come to ${esc(S.set?.email || C.D.user.email || 'you')}.</p>` : `<label class="k-field"><span>${esc(c.name)}’s email</span><span class="k-box s"><input name="email" type="email" maxlength="160" placeholder="accounts@company.com" data-sendemail></span></label>`}
      <label class="k-ta"><span class="k-label">Add a note (optional)</span><textarea maxlength="1000" placeholder="Thanks for your order." data-sendmsg></textarea></label>
      ${!S.set?.account_no ? `<p class="nt1">${C.ic('Info', 16)}<span>No bank details on the invoice yet. <a href="${B()}settings/" data-link>Add them</a> so ${esc(c.name)} knows where to pay.</span></p>` : ''}
      <button class="k-btn brand md block" type="button" data-send="send">${C.ic('Send', 18)}Send invoice</button>
      <p class="nt1">${C.ic('Clock', 16)}<span>${inv.reminders !== false ? `Reminders go out ${dm(addDays(inv.due_date, -3))}, ${dm(inv.due_date)} and ${dm(addDays(inv.due_date, 7))} if it’s still unpaid.` : 'Automatic reminders are off for this invoice.'}</span></p></div>` : '';
  const pay = isOpen(inv) ? `<form class="cd2 inv1-pay" data-pay novalidate><p class="q">Record a payment</p><p class="lead">${Number(inv.wht_rate) ? `Expect ${N0(t.balance)} after ${N0(t.wht)} WHT.` : `${N0(t.balance)} still to pay.`}</p>
      <div class="inv1-2">${box('Amount received', 'amount', fmtNum(t.balance), 'inputmode="decimal" maxlength="16"', '₦')}${dateField('Date', 'date', today())}</div>
      ${box('Bank reference (optional)', 'ref', '', 'maxlength="80"')}
      <label class="inv1-ck"><input type="checkbox" name="receipt"${c.email ? ' checked' : ' disabled'}><span>Email a receipt to ${esc(c.email || 'the customer')}</span></label>
      <button class="k-btn primary md" type="submit">Record payment</button><p class="k-err" role="alert" data-err></p></form>` : '';
  const status = { draft: 'Draft, not sent yet', sent: dueLine(inv), part: `${N0(t.paid)} received · ${dueLine(inv)}`, overdue: dueLine(inv), paid: `Paid in full ${dm(inv.paid_at)}`, void: 'Cancelled' }[st];
  const late = st === 'overdue' ? `<div class="bnr">${C.ic('Warning circle', 20)}<span class="c"><b>${esc(c.name)} is ${esc(dueLine(inv))}</b><small>${inv.last_reminder_at ? `Last reminder ${dm(inv.last_reminder_at)}.` : 'No reminder sent yet.'} A friendly nudge usually does it.</small></span>${c.email ? `<button class="k-btn brand md" type="button" data-send="reminder">Send reminder</button>` : ''}</div>` : '';
  const paidNote = inv.status === 'paid' ? `<div class="bnr info">${C.ic('Check circle', 20)}<span class="c"><b>Paid. The receipt is ready.</b><small>${[Number(inv.wht_rate) ? `Ask ${esc(c.name)} for the ${N0(t.wht)} WHT credit note so you can use it against your tax.` : '', Number(inv.vat_rate) ? `Include the ${N0(t.vat)} VAT in your VAT return for ${new Date(`${inv.issue_date}T12:00:00`).toLocaleDateString('en-GB', { month: 'long' })}.` : ''].filter(Boolean).join(' ') || 'Send it to your customer for their records.'}</small></span>${c.email ? `<button class="k-btn secondary md" type="button" data-send="receipt">Email receipt</button>` : ''}</div>` : '';
  return {
    crumbs: [['Invoices', B()], [inv.number]],
    html: `<div class="rc1"><div class="rc1-m"><div class="rc1-h"><span class="lg">${esc(C.initials(c.name))}</span><div class="t"><h1>${esc(inv.number)} · ${esc(c.name)}</h1><span class="inv1-hs">${pill(inv)}<small>${esc(status)}</small></span></div>
        <button class="k-btn secondary md" type="button" data-print="${kind}">${C.ic('Download', 18)}${kind === 'receipt' ? 'Receipt PDF' : 'PDF'}</button>${inv.status === 'draft' ? `<a class="k-btn secondary md" href="${B()}${inv.id}/edit/" data-link>${C.ic('Edit', 18)}Edit</a>` : ''}</div>
      <div class="rc1-b">${late}${paidNote}<div class="inv1-paper"><div class="inv1-fit" data-fit>${docHTML(doc, kind)}</div></div></div></div>
      <aside class="rc1-p">
        <div class="inv1-big"><small>${inv.status === 'paid' ? 'Paid' : isOpen(inv) ? 'Balance due' : 'Total'}</small><b>${NG(inv.status === 'paid' ? t.paid : isOpen(inv) ? t.balance : t.due)}</b><span>${esc(c.name)}${c.email ? ` · ${esc(c.email)}` : ''}</span></div>
        ${send}${isOpen(inv) && st !== 'overdue' && c.email ? `<button class="k-btn secondary md block" type="button" data-send="reminder">${C.ic('Send', 18)}Send a reminder now</button>` : ''}${pay}
        ${inv.status !== 'draft' && inv.status !== 'void' ? `<div class="inv1-link"><span><b>Customer link</b><small>${inv.viewed_at ? `Opened ${dm(inv.viewed_at)}` : 'Not opened yet'}</small></span><button class="k-btn secondary sm" type="button" data-copy>${C.ic('Copy', 16)}Copy</button></div>` : ''}
        ${isOpen(inv) ? tg('reminders', 'Automatic reminders', 'Before, on and after the due date.', inv.reminders !== false) : ''}
        <h4>Details</h4>
        <div class="dt1"><span>Issued</span><span>${short(inv.issue_date)}</span></div><div class="dt1"><span>Due</span><span>${short(inv.due_date)}</span></div><div class="dt1"><span>Total</span><span>${NG(t.total)}${Number(inv.vat_rate) ? ` incl. ${NG(t.vat)} VAT` : ''}</span></div>${Number(inv.wht_rate) ? `<div class="dt1"><span>WHT 5%</span><span>${NG(t.wht)}</span></div>` : ''}${t.paid ? `<div class="dt1"><span>Received</span><span>${NG(t.paid)}</span></div>` : ''}
        <h4>Activity</h4><div class="inv1-evs">${ev.map(evRow).join('')}</div>
        <div class="inv1-more2"><a class="k-btn ghost sm" href="${B()}new/?from=${inv.id}" data-link>${C.ic('Copy', 16)}Duplicate</a>${inv.status === 'draft' ? `<button class="k-btn ghost sm" type="button" data-kill="delete">${C.ic('Trash', 16)}${W2 ? 'Tap again to delete' : 'Delete draft'}</button>` : isOpen(inv) && !t.paid ? `<button class="k-btn ghost sm" type="button" data-kill="void">${C.ic('Close', 16)}${W2 ? 'Tap again to cancel it' : 'Cancel invoice'}</button>` : ''}</div>
      </aside></div>`,
    bind: () => bindDetail(inv),
  };
}
function bindDetail(inv) {
  const fit = document.querySelector('[data-fit]');
  requestAnimationFrame(() => fitDoc(fit));
  const onResize = () => { if (!fit?.isConnected) return removeEventListener('resize', onResize); fitDoc(fit); };
  addEventListener('resize', onResize);
  document.querySelector('[data-print]')?.addEventListener('click', (e) => { if (!printDoc(docOf(inv), e.currentTarget.dataset.print)) C.toast('Allow pop-ups to save the PDF.'); });
  document.querySelector('[data-copy]')?.addEventListener('click', async () => { try { await navigator.clipboard.writeText(linkOf(inv)); C.toast('Link copied. Anyone with it can view this invoice.'); } catch { C.toast(linkOf(inv)); } });
  document.querySelectorAll('[data-send]').forEach((b) => b.addEventListener('click', async () => {
    const kind = b.dataset.send, c = custOf(inv);
    b.disabled = true; b.setAttribute('aria-busy', 'true');
    try {
      const em = document.querySelector('[data-sendemail]')?.value.trim();
      if (em !== undefined && !c.email) {
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) throw new Error('Enter your customer’s email address.');
        const { data, error } = await C.sb.from('enc_customers').update({ email: em }).eq('id', c.id).select('*').single(); if (error) throw error; Object.assign(c, data);
      }
      const msg = document.querySelector('[data-sendmsg]')?.value.trim() || null;
      const { data, error } = await C.sb.rpc('enc_invoice_send', { p_id: inv.id, p_kind: kind, p_message: kind === 'send' ? msg : null });
      if (error) throw error;
      await refresh(inv.id);
      C.toast(kind === 'send' ? `${inv.number} sent to ${data?.to || c.email}.` : kind === 'receipt' ? 'Receipt sent.' : 'Reminder sent.');
      C.render();
    } catch (e) { b.disabled = false; b.removeAttribute('aria-busy'); C.toast(C.friendly(e)); }
  }));
  document.querySelector('[data-tg="reminders"]')?.addEventListener('click', async (e) => {
    const b = e.currentTarget, on = b.getAttribute('aria-checked') !== 'true';
    b.setAttribute('aria-checked', String(on));
    const { error } = await C.sb.from('enc_invoices').update({ reminders: on }).eq('id', inv.id);
    if (error) { b.setAttribute('aria-checked', String(!on)); return C.toast(C.friendly(error)); }
    inv.reminders = on; C.toast(on ? 'Reminders on.' : 'Reminders off for this invoice.');
  });
  document.querySelector('[data-kill]')?.addEventListener('click', async (e) => {
    if (W.confirm !== inv.id) { W.confirm = inv.id; C.render(); setTimeout(() => { if (W.confirm === inv.id) { W.confirm = null; C.render(); } }, 4000); return; }
    W.confirm = null; const b = e.currentTarget; b.disabled = true;
    try {
      if (b.dataset.kill === 'delete') { const { error } = await C.sb.from('enc_invoices').delete().eq('id', inv.id); if (error) throw error; S.inv = S.inv.filter((x) => x.id !== inv.id); C.toast('Draft deleted.'); C.nav(B()); }
      else { const { error } = await C.sb.from('enc_invoices').update({ status: 'void' }).eq('id', inv.id); if (error) throw error; await refresh(inv.id); C.toast(`${inv.number} cancelled. Reminders have stopped.`); C.render(); }
    } catch (x) { b.disabled = false; C.toast(C.friendly(x)); }
  });
  const pf = document.querySelector('[data-pay]');
  pf?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(pf), err = pf.querySelector('[data-err]'), amount = num(fd.get('amount'));
    if (!(amount > 0)) { err.textContent = 'Enter the amount you received.'; return; }
    if (fd.get('date') > today()) { err.textContent = 'The date can’t be in the future.'; return; }
    const b = pf.querySelector('button[type=submit]'); b.disabled = true; b.setAttribute('aria-busy', 'true');
    try {
      const { data, error } = await C.sb.rpc('enc_invoice_pay', { p_id: inv.id, p_amount: amount, p_date: fd.get('date') || today(), p_ref: String(fd.get('ref') || '').trim() || null, p_receipt: fd.get('receipt') === 'on' });
      if (error) throw error;
      await refresh(inv.id);
      C.toast(data?.receipt_error ? `Payment recorded. The receipt didn’t send: ${data.receipt_error}` : data?.status === 'paid' ? `${inv.number} is paid${data?.receipt ? ', receipt sent' : ''}.` : 'Part payment recorded.');
      C.render();
    } catch (x) { b.disabled = false; b.removeAttribute('aria-busy'); err.textContent = C.friendly(x); }
  });
}

// ---------- Customers ----------
function customers(sel) {
  const editing = sel === 'new' ? {} : S.cust.find((c) => c.id === sel) || null;
  const stats = (c) => { const xs = (S.inv || []).filter((i) => i.customer_id === c.id); return { n: xs.length, owe: owed(xs) }; };
  const rows = S.cust.map((c) => { const s = stats(c); return `<a class="tr" role="row" href="${B()}customers/${c.id}/" data-link><span class="nm"><span class="k-ibox">${esc(C.initials(c.name))}</span><span style="min-width:0"><b>${esc(c.name)}</b><small>${esc(c.email || 'No email yet')}</small></span></span><span class="hm">${plural(s.n, 'invoice')}</span><span class="inv1-amt">${s.owe ? N0(s.owe) : '—'}</span><span class="inv1-pl">${c.wht ? '<span class="k-pill grey">Deducts WHT</span>' : ''}</span>${C.ic('Chevron right', 16)}</a>`; }).join('')
    || '<div class="tr"><span style="grid-column:1/-1;color:var(--text-tertiary)">No customers yet. They’re added when you create an invoice, or add one here.</span></div>';
  const form = editing ? `<form class="cd2" data-custf novalidate><p class="q">${editing.id ? `Edit ${esc(editing.name)}` : 'New customer'}</p>
      <div class="inv1-2">${box('Name', 'name', editing.name || '', 'maxlength="160" required')}${box('Email', 'email', editing.email || '', 'type="email" maxlength="160"')}</div>
      <div class="inv1-2">${box('Attention', 'attn', editing.attn || '', 'maxlength="120" placeholder="e.g. Bola Adeyemi, Finance"')}${box('Phone', 'phone', editing.phone || '', 'type="tel" maxlength="30"')}</div>
      <div class="inv1-2">${box('RC number', 'rc', editing.rc || '', 'maxlength="20"')}${box('TIN', 'tin', editing.tin || '', 'maxlength="20"')}</div>
      ${box('Address', 'address', editing.address || '', 'maxlength="240"')}
      <label class="inv1-ck"><input type="checkbox" name="wht"${editing.wht ? ' checked' : ''}><span>They deduct 5% withholding tax</span></label>
      <div class="acts1"><a class="k-btn secondary md" href="${B()}customers/" data-link>Cancel</a><span class="sp"></span>${editing.id ? `<a class="k-btn ghost md" href="${B()}new/?c=${editing.id}" data-link>New invoice</a>` : ''}<button class="k-btn brand md" type="submit">Save customer</button></div><p class="k-err" role="alert" data-err></p></form>` : '';
  return {
    crumbs: [['Invoices', B()], ['Customers', editing ? `${B()}customers/` : ''], ...(editing ? [[editing.name || 'New']] : [])],
    html: `<div class="ls1"><div class="inv1-head"><div><h1>Customers</h1><p>Who you invoice, and what each one owes.</p></div><span class="sp"></span>${editing ? '' : `<a class="k-btn brand md" href="${B()}customers/new/" data-link>${C.ic('Plus', 18)}Add customer</a>`}</div>
      ${form}
      <div class="tb2 inv1-tb" role="table"><div class="tr th" role="row"><span>Customer</span><span class="hm">Invoices</span><span>Owes you</span><span></span><span></span></div>${rows}</div></div>`,
    bind: () => {
      const f = document.querySelector('[data-custf]'); if (!f) return;
      f.addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = new FormData(f), err = f.querySelector('[data-err]'), v = (k) => String(fd.get(k) || '').trim() || null;
        const row = { name: v('name'), email: v('email'), attn: v('attn'), phone: v('phone'), rc: v('rc'), tin: v('tin'), address: v('address'), wht: fd.get('wht') === 'on' };
        if (!row.name || row.name.length < 2) { err.textContent = 'Enter the customer’s name.'; return; }
        if (row.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(row.email)) { err.textContent = 'That email address doesn’t look right.'; return; }
        const b = f.querySelector('button[type=submit]'); b.disabled = true;
        const q = editing.id ? C.sb.from('enc_customers').update(row).eq('id', editing.id) : C.sb.from('enc_customers').insert({ ...row, owner_id: C.D.user.id, business_id: C.curBiz()?.id || null });
        const { data, error } = await q.select('*').single();
        if (error) { b.disabled = false; err.textContent = C.friendly(error); return; }
        if (editing.id) Object.assign(editing, data); else S.cust.push(data);
        S.cust.sort((a, b2) => a.name.localeCompare(b2.name));
        C.toast('Customer saved.'); C.nav(`${B()}customers/`);
      });
    },
  };
}

// ---------- Invoice details (seller settings) ----------
function settings() {
  const s = S.set || {};
  return {
    crumbs: [['Invoices', B()], ['Invoice details']],
    html: `<div class="ls1 inv1-narrow"><div class="inv1-head"><div><h1>Invoice details</h1><p>Printed on every invoice and receipt. Your business name, RC number and registered office come from your Encirco records.</p></div></div>
      <form class="cd2" data-setf novalidate>
        <p class="q">Tax</p>
        <div class="inv1-2">${box('TIN', 'tin', s.tin || C.curBiz()?.tin || '', 'maxlength="20" placeholder="12345678-0001" autocomplete="off"')}${box('VAT registration number (optional)', 'vat_no', s.vat_no || '', 'maxlength="30" autocomplete="off"')}</div>
        <label class="inv1-ck"><input type="checkbox" name="vat_registered"${s.vat_registered ? ' checked' : ''}><span>We’re registered for VAT. Add 7.5% VAT to new invoices and title them “Tax invoice”.</span></label>
        <p class="q">How customers pay you</p>
        <div class="inv1-2">${box('Bank', 'bank', s.bank || '', 'maxlength="80" placeholder="e.g. Wema Bank"')}${box('Account number', 'account_no', s.account_no || '', 'inputmode="numeric" maxlength="10" placeholder="10 digits" autocomplete="off"')}</div>
        ${box('Account name', 'account_name', s.account_name || '', 'maxlength="160"')}
        <p class="q">Contact</p>
        <div class="inv1-2">${box('Accounts email', 'email', s.email || C.D.user.email || '', 'type="email" maxlength="160"')}${box('Phone', 'phone', s.phone || C.D.profile?.phone || '', 'type="tel" maxlength="30"')}</div>
        <p class="nt1">${C.ic('Info', 16)}<span>Customers’ replies to invoice emails go to this email.</span></p>
        <label class="k-ta"><span class="k-label">Default terms (optional)</span><textarea name="terms" maxlength="600" placeholder="e.g. Payment due within 14 days.">${esc(s.terms || '')}</textarea></label>
        <div class="acts1"><a class="k-btn secondary md" href="${B()}" data-link>Cancel</a><span class="sp"></span><button class="k-btn brand md" type="submit">Save details</button></div><p class="k-err" role="alert" data-err></p>
      </form></div>`,
    bind: () => {
      const f = document.querySelector('[data-setf]');
      f.addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = new FormData(f), err = f.querySelector('[data-err]'), v = (k) => String(fd.get(k) || '').trim() || null;
        const row = { owner_id: C.D.user.id, tin: v('tin'), vat_no: v('vat_no'), vat_registered: fd.get('vat_registered') === 'on', email: v('email'), phone: v('phone'), bank: v('bank'), account_no: v('account_no'), account_name: v('account_name'), terms: v('terms'), updated_at: new Date().toISOString() };
        if (row.account_no && !/^\d{10}$/.test(row.account_no)) { err.textContent = 'Account numbers have 10 digits.'; return; }
        if (row.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(row.email)) { err.textContent = 'That email address doesn’t look right.'; return; }
        const b = f.querySelector('button[type=submit]'); b.disabled = true;
        const { data, error } = await C.sb.from('enc_invoice_settings').upsert(row, { onConflict: 'owner_id' }).select('*').single();
        if (error) { b.disabled = false; err.textContent = C.friendly(error); return; }
        S.set = data; C.toast('Invoice details saved.'); C.nav(B());
      });
    },
  };
}

addEventListener('popstate', () => { W.confirm = null; });
