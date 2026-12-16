// Flow 07 · Invoicing (Figma AI-I1…AI-I5 and the invoice documents: tax invoice, business-name invoice, receipt).
// Invoices, customers and seller details are the owner's own rows. Encirco can't send email yet, so "send" opens the
// customer's email with the message ready; payments are recorded by the owner (no automatic bank matching).
import { kit, FLOW_ROUTES } from './flows.js';
import { facts, shortCo, rcTxt, fmt } from './f-biz.js';
import { skeleton } from './sb.js';

const { di, esc, sb, friendly, money, dmy, top, ph, field, inp, spin, W } = kit;
const C = () => kit.C;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const NG = (n, d = 2) => `${n < 0 ? '−' : ''}₦${Math.abs(Number(n) || 0).toLocaleString('en-NG', { minimumFractionDigits: d, maximumFractionDigits: d })}`;
const N0 = (n) => NG(n, 0);
const r2 = (n) => Math.round(n * 100) / 100;
const iso = (d) => new Date(d).toISOString().slice(0, 10);
const today = () => iso(new Date(Date.now() - new Date().getTimezoneOffset() * 6e4));
const addDays = (d, n) => iso(new Date(new Date(d).getTime() + n * 864e5));
const daysBetween = (a, b) => Math.round((new Date(b) - new Date(a)) / 864e5);
const short = (d) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const dm = (d) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const motionOk = () => !matchMedia('(prefers-reduced-motion: reduce)').matches;
// Puts a loaded view in place of its skeleton. When the skeleton was showing, the page plays its entrance again.
function swap(html) { C().view.innerHTML = html; }
const LOADING = (kind) => skeleton(kind);
const failed = (crumbs, what, err) => swap(`${top(crumbs)}<div class="trk"><h1>We couldn’t load ${what}</h1><p>${esc(friendly(err))}</p><button class="b b-line" type="button" data-inv-retry style="align-self:flex-start">Try again</button></div>`);
// A cheap fingerprint of the invoice data, so a background refresh repaints only when something changed.
const sig = () => JSON.stringify([S.inv.map((i) => [i.id, i.status, i.updated_at, i.due_date, i.paid_amount]), S.cust.length, S.set?.updated_at || !!S.set]);

// ---------- Data ----------
const S = { inv: [], cust: [], set: null, loaded: false, loading: null };
async function load(force) {
  if (S.loaded && !force) return S;
  if (S.loading && !force) return S.loading;
  S.loading = (async () => {
    const [a, b, c] = await Promise.all([
      sb.from('enc_invoices').select('*').order('seq', { ascending: false }).limit(500),
      sb.from('enc_customers').select('*').order('name').limit(1000),
      sb.from('enc_invoice_settings').select('*').maybeSingle(),
    ]);
    const err = [a, b, c].find((r) => r.error)?.error; if (err) throw err;
    S.inv = a.data || []; S.cust = b.data || []; S.set = c.data || null; S.loaded = true; S.loading = null;
    return S;
  })();
  return S.loading;
}
const custOf = (inv) => S.cust.find((c) => c.id === inv.customer_id) || { name: 'Customer' };
function totals(inv) {
  const items = inv.items || [];
  const sub = r2(items.reduce((s, x) => s + (Number(x.qty) || 0) * (Number(x.price) || 0), 0));
  const vat = r2((sub * Number(inv.vat_rate || 0)) / 100);
  const total = r2(sub + vat);
  const wht = r2((sub * Number(inv.wht_rate || 0)) / 100);
  return { sub, vat, total, wht, due: r2(total - wht) };
}
const state = (inv) => (inv.status === 'sent' && inv.due_date < today() ? 'overdue' : inv.status);
const PILL = { draft: ['', 'Draft', 'edit'], sent: ['b', 'Sent', 'clock'], overdue: ['r', 'Overdue', 'alert'], paid: ['g', 'Paid', 'checkc'], void: ['', 'Void', 'close'] };
const pill = (inv) => { const [c, t, i] = PILL[state(inv)]; return `<span class="pl ${c}">${di(i, 14)}${t}</span>`; };
const notes = (inv) => inv.notes || {};
async function save(inv, patch) {
  const { data, error } = await sb.from('enc_invoices').update(patch).eq('id', inv.id).select('*').single();
  if (error) throw error;
  Object.assign(inv, data);
  return inv;
}

// ---------- Seller details (company facts + invoice settings) ----------
function seller(inv) {
  const D = C().D;
  const biz = D.businesses?.find((b) => b.id === inv?.business_id) || D.biz || D.businesses?.[0] || null;
  const f = facts({ d: { biz: biz?.id }, f: { business_id: biz?.id } }) || {};
  const s = S.set || {};
  return { name: shortCo(f.name || biz?.name || D.profile.workspace_name || D.profile.full_name || ''), legal: f.name || biz?.name || '', bn: biz?.kind === 'business_name', rc: f.rc || biz?.rc_number || '', address: f.address || '', directors: (f.directors || []).map((x) => x.name), tin: s.tin || '', vatNo: s.vat_no || '', vat: !!s.vat_registered, email: s.email || D.user?.email || '', phone: s.phone || D.profile.phone || '', bank: s.bank || '', acct: s.account_no || '', acctName: s.account_name || '', terms: s.terms || '', ready: !!f.name || !!biz };
}

// Amount in words (naira and kobo)
const ONES = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
function words3(n) { const h = Math.floor(n / 100), r = n % 100; const t = r < 20 ? ONES[r] : `${TENS[Math.floor(r / 10)]}${r % 10 ? '-' + ONES[r % 10] : ''}`; return [h ? `${ONES[h]} hundred` : '', t].filter(Boolean).join(' and '); }
function words(n) {
  n = Math.floor(Math.abs(n)); if (!n) return 'zero';
  const parts = []; const units = ['', ' thousand', ' million', ' billion', ' trillion'];
  let i = 0; while (n > 0) { const c = n % 1000; if (c) parts.unshift(words3(c) + units[i]); n = Math.floor(n / 1000); i++; }
  if (parts.length > 1 && !/hundred/.test(parts.at(-1)) && /^\w/.test(parts.at(-1)) && !parts.at(-1).includes(' thousand')) parts[parts.length - 1] = 'and ' + parts.at(-1);
  return parts.join(', ').replace(', and', ' and');
}
function amountWords(x) { const k = Math.round((x % 1) * 100); const w = `${words(x)} naira${k ? `, ${words(k)} kobo` : ''} only`; return w[0].toUpperCase() + w.slice(1); }

// ---------- Document (tax invoice / invoice / receipt) ----------
function docHTML(inv, kind = 'invoice') {
  const s = seller(inv), c = custOf(inv), t = totals(inv), n = notes(inv);
  const receipt = kind === 'receipt';
  const vatOn = Number(inv.vat_rate) > 0;
  const ttl = receipt ? 'RECEIPT' : vatOn ? 'TAX INVOICE' : 'INVOICE';
  const no = receipt ? inv.number.replace('INV', 'RCT') : inv.number;
  const L = (t_) => `<span style="font-size:10px;line-height:14px;font-weight:500;letter-spacing:.04em;color:#a0a0a0">${t_}</span>`;
  const meta = [['ISSUE DATE', short(inv.issue_date)], inv.supply_date && ['SUPPLY DATE', short(inv.supply_date)], ['DUE DATE', short(inv.due_date)], ['TERMS', `Net ${Math.max(0, daysBetween(inv.issue_date, inv.due_date))}`], inv.po && ['PO NUMBER', inv.po]].filter(Boolean);
  const MONO = 'font-family:"JetBrains Mono",ui-monospace,monospace;font-size:12px';
  const kv = (k, v, st_ = '') => `<div style="display:flex;justify-content:space-between;align-items:baseline;gap:12px;font-size:13px;line-height:18px;${st_}"><span>${k}</span><span style="${MONO}">${v}</span></div>`;
  return `<div class="inv-doc" style="display:flex;flex-direction:column;gap:22px;width:794px;min-height:1123px;padding:48px 57px;box-sizing:border-box;background:#fff;color:#1a1a1a;font-size:13px;line-height:18px">
  <div style="display:flex;justify-content:space-between;gap:16px"><div style="display:flex;gap:14px"><span style="display:grid;place-items:center;flex:none;width:48px;height:48px;border-radius:10px;background:#262626"><i style="width:20px;height:20px;border-radius:50%;background:#f59e0b"></i></span><span style="display:flex;flex-direction:column;gap:2px"><b style="font-size:16px;line-height:22px;font-weight:400">${esc(s.name || 'Your business')}</b><span style="color:#737373">${s.bn ? `Business name${s.rc ? ` · ${esc(s.rc)}` : ''}` : `${s.rc ? `${esc(rcTxt(s.rc))} · ` : ''}Private company limited by shares`}</span>${s.address ? `<span style="color:#737373">${esc(s.address)}</span>` : ''}</span></div>
    <div style="text-align:right"><b style="display:block;font-size:26px;line-height:34px;font-weight:600">${ttl}</b><span style="color:#737373;${MONO}">${esc(no)}</span></div></div>
  <div style="display:flex;gap:16px;flex-wrap:wrap;padding:12px 16px;border-radius:8px;background:#f0f0f0">${meta.map(([k, v]) => `<span style="display:flex;flex-direction:column;gap:2px;min-width:110px">${L(k)}<b style="font-weight:500">${esc(v)}</b></span>`).join('')}</div>
  <div style="display:flex;gap:20px"><div style="flex:1;display:flex;flex-direction:column;gap:2px">${L('FROM')}<b style="font-weight:500">${esc(s.name || '—')}</b>${s.tin ? `<span>TIN ${esc(s.tin)}</span>` : ''}${vatOn && s.vatNo ? `<span>VAT reg. ${esc(s.vatNo)}</span>` : ''}${s.email ? `<span>${esc(s.email)}</span>` : ''}${s.phone ? `<span>${esc(s.phone)}</span>` : ''}</div>
    <div style="flex:1;display:flex;flex-direction:column;gap:2px">${L('BILL TO')}<b style="font-weight:500">${esc(c.name)}</b>${c.rc || c.tin ? `<span>${[c.rc && rcTxt(c.rc), c.tin && `TIN ${c.tin}`].filter(Boolean).map(esc).join(' · ')}</span>` : ''}${c.attn ? `<span>Attn: ${esc(c.attn)}</span>` : ''}${c.address ? `<span>${esc(c.address)}</span>` : ''}${c.email ? `<span>${esc(c.email)}</span>` : ''}</div>
    <div style="flex:1;display:flex;flex-direction:column;gap:2px">${n.delivered_to ? `${L('DELIVERED TO')}<b style="font-weight:500">${esc(n.delivered_to)}</b>` : ''}</div></div>
  <div><div style="display:grid;grid-template-columns:24px 1fr 48px 110px ${vatOn ? '48px ' : ''}120px;gap:8px;padding:8px 12px;border-radius:6px;background:#f0f0f0">${['#', 'DESCRIPTION', 'QTY', 'UNIT PRICE', ...(vatOn ? ['VAT'] : []), 'AMOUNT'].map((h, i) => `<span style="${i > 1 ? 'text-align:right;' : ''}">${L(h)}</span>`).join('')}</div>
    ${(inv.items || []).map((x, i) => `<div style="display:grid;grid-template-columns:24px 1fr 48px 110px ${vatOn ? '48px ' : ''}120px;gap:8px;padding:12px;border-bottom:1px solid #efefef;font-size:12px"><span style="color:#a0a0a0">${i + 1}</span><span style="display:flex;flex-direction:column;gap:2px"><b style="font-size:13px;font-weight:500">${esc(x.desc || '')}</b>${x.note ? `<span style="color:#737373">${esc(x.note)}</span>` : ''}</span><span style="text-align:right;${MONO}">${esc(fmt(x.qty))}</span><span style="text-align:right;${MONO}">${NG(x.price)}</span>${vatOn ? `<span style="text-align:right;${MONO}">${Number(inv.vat_rate)}%</span>` : ''}<span style="text-align:right;${MONO}">${NG((Number(x.qty) || 0) * (Number(x.price) || 0))}</span></div>`).join('')}</div>
  <div style="display:flex;gap:28px;align-items:flex-start"><div style="flex:1;display:flex;flex-direction:column;gap:14px"><div style="display:flex;flex-direction:column;gap:2px">${L('AMOUNT IN WORDS')}<span>${esc(amountWords(receipt ? Number(inv.paid_amount || t.due) : t.total))}</span></div>
      ${receipt ? `<div style="display:flex;flex-direction:column;gap:2px;padding:14px;border:1px solid #e5e5e5;border-radius:8px">${L('PAYMENT')}<span>Received ${short(inv.paid_at || today())}${inv.paid_ref ? ` · ref ${esc(inv.paid_ref)}` : ''}</span></div>`
        : `<div style="display:flex;flex-direction:column;gap:2px;padding:14px;border:1px solid #e5e5e5;border-radius:8px">${L('HOW TO PAY')}${s.acct ? `<span>${esc(s.bank)} · ${esc(s.acct)}</span><span>Account name: ${esc(s.acctName || s.name)}</span><span>Use ${esc(inv.number)} as your transfer reference</span>` : '<span style="color:#a0a0a0">Add your bank details in invoice settings</span>'}</div>`}</div>
    <div style="width:270px;display:flex;flex-direction:column;gap:8px">${kv('Subtotal', NG(t.sub))}${vatOn ? kv(`VAT ${Number(inv.vat_rate)}%`, NG(t.vat)) : ''}${kv('<b style="font-weight:600">Total</b>', NG(t.total), 'padding:6px 0;border-top:1px solid #e5e5e5;border-bottom:1px solid #e5e5e5')}${t.wht ? kv(`${receipt ? 'WHT' : 'Less WHT'} ${Number(inv.wht_rate)}% ${receipt ? 'withheld' : `(on ${N0(t.sub)})`}`, NG(-t.wht), 'color:#737373') : ''}${receipt ? kv(`Received ${dm(inv.paid_at || today())}`, NG(-(Number(inv.paid_amount) || t.due)), 'color:#737373') : ''}
      <div style="display:flex;justify-content:space-between;padding:10px 12px;border-radius:8px;background:#262626;color:#fff;font-size:14px"><b style="font-weight:600">${receipt ? 'Balance' : 'Balance due'}</b><span style="${MONO};font-size:14px">${receipt ? NG(Math.max(0, t.due - (Number(inv.paid_amount) || t.due))) : NG(t.due)}</span></div>
      ${t.wht && !receipt ? `<span style="font-size:12px;color:#a0a0a0">WHT is deducted and remitted by the customer. Please send your WHT credit note${s.email ? ` to ${esc(s.email)}` : ''}.</span>` : ''}</div></div>
  ${inv.terms || s.terms ? `<div style="display:flex;flex-direction:column;gap:2px">${L('TERMS')}<span style="font-size:12px;color:#737373">${esc(inv.terms || s.terms)}</span></div>` : ''}
  <span style="flex:1"></span>
  <div style="display:flex;flex-direction:column;gap:4px;padding-top:14px;border-top:1px solid #e5e5e5;font-size:12px;color:#737373"><span>${esc(s.legal ? shortCo(s.legal) : s.name)}${s.rc ? ` · ${esc(rcTxt(s.rc))}` : ''}${s.address ? ` · Registered office: ${esc(s.address)}` : ''}</span>${!s.bn && s.directors.length ? `<span>Directors: ${esc(s.directors.join(', '))}</span>` : s.bn && s.directors.length ? `<span>Proprietor: ${esc(s.directors[0])}</span>` : ''}${s.tin || s.vatNo ? `<span>${[s.tin && `TIN ${s.tin}`, vatOn && s.vatNo && `VAT reg. ${s.vatNo}`].filter(Boolean).map(esc).join(' · ')}</span>` : ''}<span style="display:flex;justify-content:space-between;color:#a0a0a0"><span>Generated by Encirco · encir.co</span><span>Page 1 of 1</span></span></div></div>`;
}
// The compact invoice in the side panel (Figma AI-I1…AI-I4 "Invoice" card): header, dates, bill-to, items, totals,
// how to pay (or the payment, on a receipt) and the statutory lines. The full A4 document is docHTML above.
function miniHTML(inv, kind = 'invoice') {
  const s = seller(inv), c = custOf(inv), t = totals(inv), n = notes(inv);
  const receipt = kind === 'receipt', vatOn = Number(inv.vat_rate) > 0;
  const paid = Number(inv.paid_amount) || t.due;
  const meta = [['Issued', dm(inv.issue_date)], inv.supply_date && ['Supplied', dm(inv.supply_date)], ['Due', dm(inv.due_date)], inv.po && ['PO', inv.po]].filter(Boolean);
  const row = (k, v, cls = '') => `<div class="r${cls}"><span>${k}</span><span>${v}</span></div>`;
  const qty = (x) => (Number(x.qty) === 1 ? '1' : `${esc(fmt(x.qty))} × ${N0(x.price)}`);
  const lines = receipt
    ? `${row(vatOn ? `Total incl. VAT ${Number(inv.vat_rate)}%` : 'Total', NG(t.total, 0))}${t.wht ? row(`WHT ${Number(inv.wht_rate)}% withheld`, NG(-t.wht, 0)) : ''}${row(`Received ${dm(inv.paid_at || today())}`, NG(-paid, 0))}${row('Balance', NG(Math.max(0, t.due - paid), 0), ' bal ok')}`
    : `${row('Subtotal', NG(t.sub, 0))}${vatOn ? row(`VAT ${Number(inv.vat_rate)}%`, NG(t.vat, 0)) : ''}${row('Total', NG(t.total, 0))}${t.wht ? row(`Less WHT ${Number(inv.wht_rate)}%`, NG(-t.wht, 0)) : ''}${row('Balance due', NG(t.due, 0), ' bal')}`;
  const pay = receipt ? `<p class="ok">Paid ${dm(inv.paid_at || today())}${inv.paid_ref ? ` · ref ${esc(inv.paid_ref)}` : ''}</p>` : s.acct ? `<p class="ac">Pay: ${esc(s.bank)} ${esc(s.acct)}${s.acctName ? ` · ${esc(s.acctName)}` : ''}</p>` : '';
  const ft = [s.address && `Registered office: ${esc(s.address)}`, s.directors.length && `${s.bn ? 'Proprietor' : 'Directors'}: ${esc(s.bn ? s.directors[0] : s.directors.join(', '))}`].filter(Boolean);
  return `<div class="inv-mini">
    <div class="h"><span class="lg" aria-hidden="true"><i></i></span><span class="l"><b>${esc(s.name || 'Your business')}</b><small>${[s.rc && rcTxt(s.rc), s.tin && `TIN ${s.tin}`].filter(Boolean).map(esc).join(' · ') || (s.bn ? 'Business name' : 'Company')}</small></span><span class="rt"><small>${receipt ? 'RECEIPT' : vatOn ? 'TAX INVOICE' : 'INVOICE'}</small><b>${esc(receipt ? inv.number.replace('INV', 'RCT') : inv.number)}</b></span></div>
    <div class="meta">${meta.map(([k, v]) => `<span><small>${k}</small>${esc(v)}</span>`).join('')}</div>
    <div class="bill"><small>Bill to</small><b>${esc(c.name)}${c.rc ? ` · ${esc(rcTxt(c.rc))}` : ''}</b>${c.tin || c.attn ? `<span>${[c.tin && `TIN ${esc(c.tin)}`, c.attn && `Attn: ${esc(c.attn)}`].filter(Boolean).join(' · ')}</span>` : ''}${n.delivered_to ? `<span>Delivered to ${esc(n.delivered_to)}</span>` : ''}</div>
    <div class="items"><div class="r hd"><span>Item</span><span>Qty</span><span>Amount</span></div>${(inv.items || []).map((x) => `<div class="r"><span>${esc(x.desc || '')}</span><span>${qty(x)}</span><span>${NG((Number(x.qty) || 0) * (Number(x.price) || 0), 0)}</span></div>`).join('')}</div>
    <div class="tot">${lines}</div>
    ${pay ? `<div class="pay"><small>${receipt ? 'Payment' : 'How to pay'}</small>${pay}</div>` : ''}
    ${ft.length ? `<div class="ft">${ft.map((x) => `<p>${x}</p>`).join('')}</div>` : ''}
  </div>`;
}
function printDoc(inv, kind) {
  const w = window.open('', '_blank');
  if (!w) return C().toast('Allow pop-ups to save the PDF.');
  w.document.write(`<!doctype html><meta charset="utf-8"><title>${esc(kind === 'receipt' ? inv.number.replace('INV', 'Receipt RCT') : inv.number)}</title><style>@page{size:A4;margin:0}body{margin:0;font-family:Calamantus,system-ui,sans-serif}</style>${docHTML(inv, kind)}`);
  w.document.close(); w.focus(); setTimeout(() => w.print(), 300);
}

// ---------- Messages (sent from the owner's own email) ----------
function message(inv, kind) {
  const s = seller(inv), c = custOf(inv), t = totals(inv);
  const who = (c.attn || '').split(/[ ,]/)[0] || c.name.split(' ')[0];
  const pay = s.acct ? ` You can pay to ${s.bank} ${s.acct} (${s.acctName || s.name}) with ${inv.number} as the reference.` : '';
  if (kind === 'send') return `Hi ${who}, please find ${inv.number} for ${N0(t.total)}, due ${short(inv.due_date)}.${pay} Thank you — ${s.name}`;
  const late = daysBetween(inv.due_date, today());
  if (kind === 'firm') return `Hi ${who}, ${inv.number} (${N0(t.total)}) is now ${late} day${late === 1 ? '' : 's'} overdue. Please arrange payment this week or let me know when to expect it.${pay} — ${s.name}`;
  return `Hi ${who}, a quick reminder that ${inv.number} (${N0(t.total)}) was due on ${short(inv.due_date)}.${pay} Let me know if anything’s holding it up. — ${s.name}`;
}
const mailto = (inv, text) => `mailto:${encodeURIComponent(custOf(inv).email || '')}?subject=${encodeURIComponent(`${inv.number} from ${seller(inv).name}`)}&body=${encodeURIComponent(text)}`;

// ---------- Invoices list ----------
function listView() {
  const path = location.pathname;
  queueMicrotask(async () => {
    const had = S.loaded ? sig() : null;
    if (had) paintList();
    try { await load(true); } catch (err) { if (!had) failed([['Invoices']], 'your invoices', err); return; }
    if (location.pathname === path && sig() !== had) paintList();
  });
  return `${top([['Invoices']])}${ph('Invoices', C().BASE)}${LOADING('list')}`;
}
function paintList() {
  const open = S.inv.filter((i) => ['sent'].includes(i.status));
  const late = open.filter((i) => state(i) === 'overdue');
  const owed = open.reduce((s, i) => s + totals(i).due, 0);
  const m0 = today().slice(0, 7);
  const paidM = S.inv.filter((i) => i.status === 'paid' && String(i.paid_at || '').startsWith(m0)).reduce((s, i) => s + Number(i.paid_amount || 0), 0);
  const tile = (k, v, sub, c = '', cls = '') => `<div class="dk-card inv-tile${cls}" style="gap:4px;flex:1 1 200px"><span style="font-size:14px;color:var(--m)">${k}</span><b style="font-size:24px;line-height:32px;font-weight:500;${c}">${v}</b><small class="inv-dk" style="font-size:13px;color:var(--m)">${sub}</small></div>`;
  swap(`${top([['Invoices']], `<a class="b b-line" href="${C().BASE}invoices/settings/" data-link>${di('gear', 15)}Invoice details</a><a class="b b-dark" href="${C().BASE}inv/new/" data-link>${di('plus', 15)}New invoice</a>`)}${ph('Invoices', C().BASE)}
  <div class="inv-wrap" style="display:flex;flex-direction:column;gap:18px;width:960px;max-width:calc(100% - 32px);margin:0 auto;padding:32px 0 64px">
    ${!S.set ? `<div class="dk-co amber">${di('alert', 16)}<span class="t"><b>Add your invoice details</b><p>Your TIN, VAT registration and bank account appear on every invoice. <a href="${C().BASE}invoices/settings/" data-link>Add them now</a>.</p></span></div>` : ''}
    <div style="display:flex;gap:12px;flex-wrap:wrap">${tile('Outstanding', N0(owed), `${open.length} open invoice${open.length === 1 ? '' : 's'} · ${new Set(open.map((i) => i.customer_id)).size} customer${new Set(open.map((i) => i.customer_id)).size === 1 ? '' : 's'}`)}${tile('Overdue', N0(late.reduce((s, i) => s + totals(i).due, 0)), late.length ? `${late.length} late · <a href="${C().BASE}inv/owed/" data-link>see who</a>` : 'Nothing late', late.length ? 'color:var(--rd)' : '')}${tile('Paid this month', N0(paidM), new Date().toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }), '', ' inv-dk')}</div>
    ${S.inv.length ? `<div class="inv-ph">${S.inv.map((i) => { const [c_, t_] = PILL[state(i)]; return `<a href="${C().BASE}inv/${i.id}/" data-link><span class="ic">${di('invoices', 18)}</span><span class="c"><b>${esc(custOf(i).name)}</b><small>${esc(i.number)} · due ${dm(i.due_date)}</small></span><span class="r"><b>${N0(totals(i).due)}</b><i class="${c_}">${t_}</i></span></a>`; }).join('')}</div>
      <div class="dk-card inv-dk" style="padding:0;gap:0;overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:14px;line-height:20px"><thead><tr style="color:var(--m);text-align:left">${['Invoice', 'Customer', 'Issued', 'Due', 'Status', 'Amount'].map((h, i) => `<th style="font-weight:500;padding:12px 16px;${i === 5 ? 'text-align:right' : ''}">${h}</th>`).join('')}</tr></thead><tbody>
      ${S.inv.map((i) => `<tr style="border-top:1px solid var(--ln2);cursor:pointer" data-invrow="${i.id}"><td style="padding:12px 16px"><a href="${C().BASE}inv/${i.id}/" data-link style="color:inherit;text-decoration:none;font-weight:500">${esc(i.number)}</a></td><td style="padding:12px 16px">${esc(custOf(i).name)}</td><td style="padding:12px 16px;color:var(--m);white-space:nowrap">${dm(i.issue_date)}</td><td style="padding:12px 16px;color:var(--m);white-space:nowrap">${dm(i.due_date)}</td><td style="padding:12px 16px">${pill(i)}</td><td style="padding:12px 16px;text-align:right;white-space:nowrap">${N0(totals(i).total)}</td></tr>`).join('')}</tbody></table></div>`
      : `<div class="ap-empty" style="padding:48px 0"><span class="ap-ri">${di('invoices', 22)}</span><b>No invoices yet</b><p>Create one here, or just tell Encirco: “Invoice Kola Logistics for 40 cakes at ₦8,500 each, due in 2 weeks.”</p><a class="b b-dark" href="${C().BASE}inv/new/" data-link>Create your first invoice</a></div>`}
  </div>${S.inv.length ? `<a class="inv-fab" href="${C().BASE}inv/new/" data-link>${di('plus', 18)}New invoice</a>` : ''}`);
  C().drawSide?.();
}

// ---------- Invoice settings ----------
function settingsView() {
  queueMicrotask(async () => { try { await load(); } catch (err) { return failed([['Invoices', C().BASE + 'invoices/'], ['Invoice details']], 'your invoice details', err); } const s = S.set || {}; const D = C().D;
    swap(`${top([['Invoices', C().BASE + 'invoices/'], ['Invoice details']])}${ph('Invoice details', C().BASE + 'invoices/')}
    <form class="trk" data-invset novalidate style="gap:16px"><h1>Invoice details</h1><p>Printed on every invoice and receipt. Your company name, RC number, registered office and directors come from your Encirco records.</p>
      <div class="dk-card" style="padding:20px;gap:14px">
        <div class="dk-row2">${field('TIN', inp('tin', s.tin, 'maxlength="20" placeholder="12345678-0001" autocomplete="off"'))}${field('VAT registration number', inp('vat_no', s.vat_no, 'maxlength="30" autocomplete="off"'))}</div>
        <label class="dk-check"><input type="checkbox" name="vat_registered"${s.vat_registered ? ' checked' : ''}>We’re registered for VAT — add 7.5% VAT and title invoices “Tax invoice”</label>
        <div class="dk-row2">${field('Accounts email', inp('email', s.email || D.user?.email, 'type="email" maxlength="160"'))}${field('Phone', inp('phone', s.phone || D.profile.phone, 'type="tel" maxlength="30"'))}</div>
        <div class="dk-row2">${field('Bank', inp('bank', s.bank, 'maxlength="80" placeholder="e.g. Wema Bank"'))}${field('Account number', `<div class="dk-in mono"><input name="account_no" value="${esc(s.account_no || '')}" inputmode="numeric" maxlength="10" placeholder="10 digits" autocomplete="off"></div>`)}</div>
        ${field('Account name', inp('account_name', s.account_name, 'maxlength="160"'))}
        ${field('Default terms', `<div class="dk-in"><textarea name="terms" rows="2" maxlength="600" placeholder="e.g. Payment due within 14 days.">${esc(s.terms || '')}</textarea></div>`)}
      </div>
      <div class="wz-foot" style="width:100%"><a class="b b-line" href="${C().BASE}invoices/" data-link>Cancel</a><span class="sp"></span><span class="msg" data-wmsg role="alert"></span><button class="b b-dark" type="submit">Save details</button></div></form>`);
    C().drawSide?.(); });
  return `${top([['Invoices', C().BASE + 'invoices/'], ['Invoice details']])}${LOADING()}`;
}

// ---------- New / edit invoice ----------
function editorView(id) {
  queueMicrotask(async () => {
    try { await load(); } catch (err) { return failed([['Invoices', C().BASE + 'invoices/'], [id ? 'Edit invoice' : 'New invoice']], 'this invoice', err); }
    const inv = id ? S.inv.find((i) => i.id === id) : null;
    if (id && !inv) { swap(`${top([['Invoices', C().BASE + 'invoices/'], ['Not found']])}<div class="trk"><h1>Invoice not found</h1></div>`); return; }
    W.invEdit = inv ? { ...inv, items: structuredClone(inv.items || []) } : { items: [{ desc: '', qty: 1, price: '' }], issue_date: today(), due_date: addDays(today(), 14), vat_rate: S.set?.vat_registered ? 7.5 : 0, wht_rate: 0 };
    paintEditor();
  });
  return `${top([['Invoices', C().BASE + 'invoices/'], [id ? 'Edit invoice' : 'New invoice']])}${LOADING()}`;
}
function paintEditor() {
  const e = W.invEdit, c = S.cust.find((x) => x.id === e.customer_id) || e.newCust || {};
  const t = totals(e);
  const row = (x, i) => `<div class="dk-row2" style="grid-template-columns:minmax(0,3fr) 80px 140px 32px;align-items:start" data-item="${i}"><div class="dk-field"><label>${i ? '' : 'Item'}</label><div class="dk-in"><input name="desc" value="${esc(x.desc || '')}" maxlength="160" placeholder="What you sold"></div><div class="dk-in" style="margin-top:6px;height:32px"><input name="note" value="${esc(x.note || '')}" maxlength="200" placeholder="Details (optional)" style="font-size:13px"></div></div><div class="dk-field"><label>${i ? '' : 'Qty'}</label><div class="dk-in"><input name="qty" value="${esc(x.qty ?? '')}" inputmode="decimal" maxlength="8"></div></div><div class="dk-field"><label>${i ? '' : 'Unit price'}</label><div class="dk-in"><span class="pre">₦</span><input name="price" value="${esc(x.price === '' || x.price == null ? '' : fmt(x.price))}" inputmode="decimal" maxlength="14"></div></div><button class="dk-icb" type="button" data-inv="delitem" data-i="${i}" aria-label="Remove item" style="margin-top:${i ? 3 : 25}px"${e.items.length < 2 ? ' disabled' : ''}>${di('trash', 16)}</button></div>`;
  // Keep the page where it is: repainting the form (adding an item, picking a customer) shouldn't jump to the top.
  const y = scrollY;
  swap(`${top([['Invoices', C().BASE + 'invoices/'], [e.id ? `Edit ${e.number}` : 'New invoice']])}${ph(e.id ? `Edit ${e.number}` : 'New invoice', C().BASE + 'invoices/')}
  <form class="trk" data-inved novalidate style="gap:16px;width:720px"><h1>${e.id ? `Edit ${esc(e.number)}` : 'New invoice'}</h1>
    <div class="dk-card" style="padding:20px;gap:12px"><b style="font-size:15px;font-weight:500">Customer</b>
      ${S.cust.length ? field('Bill to', `<div class="dk-in"><select name="customer_id" data-inv="cust"><option value="">New customer…</option>${S.cust.map((x) => `<option value="${x.id}"${x.id === e.customer_id ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}</select>${di('updown', 14)}</div>`) : ''}
      ${!e.customer_id ? `<div class="dk-row2">${field('Customer name', inp('c_name', c.name, 'maxlength="160" placeholder="e.g. Kola Logistics Ltd" autocomplete="off"'))}${field('Attention (optional)', inp('c_attn', c.attn, 'maxlength="120" placeholder="e.g. Bola Adeyemi, Finance"'))}</div>
      <div class="dk-row2">${field('Email', inp('c_email', c.email, 'type="email" maxlength="160"'))}${field('Phone', inp('c_phone', c.phone, 'type="tel" maxlength="30"'))}</div>
      <div class="dk-row2">${field('RC number (optional)', inp('c_rc', c.rc, 'maxlength="20"'))}${field('TIN (optional)', inp('c_tin', c.tin, 'maxlength="20"'))}</div>
      ${field('Address (optional)', inp('c_address', c.address, 'maxlength="240"'))}` : `<p class="dk-hint" style="margin:0">${esc([c.email, c.phone].filter(Boolean).join(' · ') || 'No email or phone on file')}</p>`}</div>
    <div class="dk-card" style="padding:20px;gap:12px"><b style="font-size:15px;font-weight:500">Items</b>${e.items.map(row).join('')}<button class="b b-ghost b-sm" type="button" data-inv="additem" style="align-self:flex-start">${di('plus', 14)}Add item</button></div>
    <div class="dk-card" style="padding:20px;gap:12px">
      <div class="dk-row2">${field('Issue date', `<div class="dk-in"><input type="date" name="issue_date" value="${esc(e.issue_date)}"></div>`)}${field('Due date', `<div class="dk-in"><input type="date" name="due_date" value="${esc(e.due_date)}"></div>`)}</div>
      <div class="dk-row2">${field('Supply date (optional)', `<div class="dk-in"><input type="date" name="supply_date" value="${esc(e.supply_date || '')}"></div>`)}${field('PO number (optional)', inp('po', e.po, 'maxlength="60"'))}</div>
      <label class="dk-check"><input type="checkbox" name="vat"${Number(e.vat_rate) > 0 ? ' checked' : ''}>Add VAT at 7.5%${S.set?.vat_registered ? '' : ' (only if you’re VAT-registered)'}</label>
      <label class="dk-check"><input type="checkbox" name="wht"${Number(e.wht_rate) > 0 ? ' checked' : ''}>Note that the customer deducts 5% withholding tax</label>
    </div>
    <div class="dk-card muted" style="gap:6px" data-invtot>${totBox(t, e)}</div>
    <div class="wz-foot" style="width:100%"><a class="b b-line" href="${e.id ? `${C().BASE}inv/${e.id}/` : `${C().BASE}invoices/`}" data-link>Cancel</a><span class="sp"></span><span class="msg" data-wmsg role="alert"></span><button class="b b-dark" type="submit">${e.id ? 'Save changes' : 'Create draft'}</button></div></form>`);
  if (y) scrollTo(0, y);
  C().drawSide?.();
}
const totBox = (t, e) => `<div class="dk-kv"><span>Subtotal</span><span>${NG(t.sub)}</span></div>${Number(e.vat_rate) ? `<div class="dk-kv"><span>VAT 7.5%</span><span>${NG(t.vat)}</span></div>` : ''}<div class="dk-kv tot"><span>Total</span><span>${NG(t.total)}</span></div>${Number(e.wht_rate) ? `<div class="dk-kv"><span>Less WHT 5%</span><span>${NG(-t.wht)}</span></div><div class="dk-kv"><span>Balance due</span><span>${NG(t.due)}</span></div>` : ''}`;
function keepEditor(fm = $('[data-inved]')) {
  const e = W.invEdit; if (!fm) return e;
  const fd = new FormData(fm);
  e.items = $$('[data-item]', fm).map((r) => ({ desc: $('[name=desc]', r).value.trim(), note: $('[name=note]', r).value.trim(), qty: Number(String($('[name=qty]', r).value).replace(/[^\d.]/g, '')) || 0, price: $('[name=price]', r).value === '' ? '' : Number(String($('[name=price]', r).value).replace(/[^\d.-]/g, '')) || 0 }));
  for (const k of ['issue_date', 'due_date', 'supply_date', 'po']) e[k] = fd.get(k) || (k === 'supply_date' || k === 'po' ? null : e[k]);
  e.vat_rate = fd.get('vat') === 'on' ? 7.5 : 0; e.wht_rate = fd.get('wht') === 'on' ? 5 : 0;
  if (fd.has('customer_id')) e.customer_id = fd.get('customer_id') || null;
  if (!e.customer_id) e.newCust = Object.fromEntries(['name', 'attn', 'email', 'phone', 'rc', 'tin', 'address'].map((k) => [k, String(fd.get(`c_${k}`) || '').trim()]));
  return e;
}
async function saveEditor(fm) {
  const e = keepEditor(fm), m = $('[data-wmsg]', fm);
  const say_ = (t) => { m.textContent = t; return false; };
  const items = e.items.filter((x) => x.desc || x.price);
  if (!items.length) return say_('Add at least one item.');
  if (items.some((x) => !x.desc || !(x.qty > 0) || x.price === '')) return say_('Each item needs a description, quantity and price.');
  if (!e.customer_id && (e.newCust?.name || '').length < 2) return say_('Enter the customer’s name.');
  if (e.due_date < e.issue_date) return say_('The due date is before the issue date.');
  const btn = $('button[type=submit]', fm); btn.disabled = true; btn.setAttribute('aria-busy', 'true');
  try {
    if (!e.customer_id) {
      const nc = e.newCust; const D = C().D;
      const { data, error } = await sb.from('enc_customers').insert({ business_id: D.biz?.id || null, name: nc.name, attn: nc.attn || null, email: nc.email || null, phone: nc.phone || null, rc: nc.rc || null, tin: nc.tin || null, address: nc.address || null, wht: e.wht_rate > 0 }).select('*').single();
      if (error) throw error; S.cust.push(data); e.customer_id = data.id;
    }
    const row = { customer_id: e.customer_id, items, issue_date: e.issue_date, due_date: e.due_date, supply_date: e.supply_date || null, po: e.po || null, vat_rate: e.vat_rate, wht_rate: e.wht_rate, terms: e.terms ?? S.set?.terms ?? null };
    let id = e.id;
    if (id) { const inv = S.inv.find((i) => i.id === id); await save(inv, row); }
    else { const { data, error } = await sb.from('enc_invoices').insert({ ...row, business_id: C().D.biz?.id || null, notes: {} }).select('*').single(); if (error) throw error; S.inv.unshift(data); id = data.id; }
    C().go(`${C().BASE}inv/${id}/`);
  } catch (err) { btn.disabled = false; btn.removeAttribute('aria-busy'); say_(friendly(err)); }
}

// ---------- Invoice workspace (AI-I1…AI-I4) ----------
const user = (t) => `<div class="th-user"><p>${esc(t)}</p></div>`;
const trace = (icon, t, extra = '') => `<div class="th-trace">${icon === 'spin' ? spin(16) : di(icon, 16)}<span>${t}</span>${extra}</div>`;
const say = (t) => `<div class="th-say"><p>${t}</p></div>`;
const card = (icon, head, sub, body, foot) => `<div class="th-card${icon === 'spark' ? ' ai' : ''}"><div class="th-ch">${di(icon, 16)}<span><b>${head}</b>${sub ? `<small>${sub}</small>` : ''}</span></div>${body}${foot ? `<div class="th-cf">${foot}</div>` : ''}</div>`;
const kvr = (k, v) => `<div class="dk-kv"><span>${k}</span><span>${v}</span></div>`;
function workView(id, tab) {
  queueMicrotask(async () => {
    try { await load(); } catch (err) { return failed([['Invoices', C().BASE + 'invoices/']], 'this invoice', err); }
    const inv = S.inv.find((i) => i.id === id);
    if (!inv) { swap(`${top([['Invoices', C().BASE + 'invoices/'], ['Not found']])}<div class="trk"><h1>Invoice not found</h1></div>`); return; }
    W.inv = inv; W.invTab = tab || 'preview'; paintWork();
  });
  return `${top([['Invoices', C().BASE + 'invoices/'], ['Loading…']])}${LOADING()}`;
}
function steps(inv) {
  const n = notes(inv), st = state(inv);
  const S_ = (ok, now) => (ok ? 'done' : now ? 'warn' : 'todo');
  return [['Find customer and prices', 'done'], [`Draft invoice${Number(inv.vat_rate) ? ' with VAT' : ''}`, 'done'], ['Send by email', S_(inv.status !== 'draft', inv.status === 'draft')], ['Follow up until paid', S_(inv.status === 'paid', st === 'overdue')], [`Record payment${Number(inv.vat_rate) ? ' and VAT' : ''}`, S_(inv.status === 'paid', false)]];
}
// Figma check circle: accent fill with a white tick when done, an empty muted circle when still to do.
const stepIc = (k) => (k === 'done' ? `<span class="inv-ck on">${di('check', 11)}</span>` : k === 'warn' ? di('alert', 18) : '<span class="inv-ck"></span>');
const stepList = (inv) => `<ol class="th-steps inv-steps">${steps(inv).map(([t_, k]) => `<li class="${k}">${stepIc(k)}<span>${esc(t_)}</span></li>`).join('')}</ol>`;
function paintWork() {
  const inv = W.inv, c = custOf(inv), t = totals(inv), n = notes(inv), st = state(inv), s = seller(inv);
  if (!s.ready && !W.invRetry) { W.invRetry = setTimeout(() => { W.invRetry = null; if (W.inv === inv && location.pathname.includes(inv.id)) paintWork(); }, 600); }
  const out = [];
  if (n.prompt) out.push(user(n.prompt));
  const prev = S.inv.filter((i) => i.customer_id === inv.customer_id && i.id !== inv.id && i.seq < inv.seq);
  out.push(trace('chevron', prev.length ? `Found ${esc(c.name)} in your customers · last invoice ${esc(prev[0].number)}` : n.newCustomer ? `Added ${esc(c.name)} to your customers` : `Customer · ${esc(c.name)}`));
  const paidPrev = prev.find((i) => i.status === 'paid' && i.paid_at);
  if (inv.status === 'draft') {
    out.push(say(`Draft ${esc(inv.number)} is ready: ${N0(t.total)}${Number(inv.vat_rate) ? `, including ${N0(t.vat)} VAT at 7.5%` : ''}, due ${short(inv.due_date)}.${paidPrev ? ` ${esc(c.name.split(' ')[0])} paid ${esc(paidPrev.number)} in ${daysBetween(paidPrev.issue_date, paidPrev.paid_at)} days.` : ''}`));
    if (!n.checked) {
      out.push(card('spark', 'Before you send it', 'Two quick checks.', `${c.email || c.phone ? kvr('Send to', esc([c.email, c.phone].filter(Boolean).join(' · '))) : `<div class="dk-row2"><label class="dk-field"><span class="lb">${esc(c.name.split(' ')[0])}’s email</span><div class="dk-in"><input name="c_email" type="email" maxlength="160" data-invc></div></label><label class="dk-field"><span class="lb">Phone</span><div class="dk-in"><input name="c_phone" type="tel" maxlength="30" data-invc placeholder="+234…"></div></label></div>`}${kvr('Withholding tax', Number(inv.wht_rate) ? `WHT note added · ${N0(t.wht)} expected to be deducted` : c.rc ? `${esc(c.name.split(' ')[0])} is a company and may deduct 5% WHT — note it?` : 'No WHT note')}`,
        `<a class="b b-ghost b-sm" href="${C().BASE}inv/${inv.id}/edit/" data-link>Edit invoice</a><span class="sp"></span>${Number(inv.wht_rate) ? `<button class="b b-line b-sm" type="button" data-inv="wht" data-v="0">Remove WHT note</button>` : `<button class="b b-line b-sm" type="button" data-inv="wht" data-v="5">Add WHT note</button>`}<button class="b b-dark b-sm" type="button" data-inv="checked">Looks right</button>`));
    } else {
      if (Number(inv.wht_rate)) out.push(trace('check', `WHT note added · ${N0(t.wht)} expected to be deducted`));
      const text = message(inv, 'send');
      out.push(say(`Ready to go. Download the PDF, then send it from your own email — I’ve written the message. Encirco’s own email sending is paused for now.`));
      out.push(card('message', `Send ${esc(inv.number)}`, 'Nothing goes out until you send it.', `${kvr('To', esc(c.email || '—'))}${kvr('Amount', N0(t.total))}${kvr('Due', short(inv.due_date))}${kvr('Reminders', `I’ll prompt you ${dm(addDays(inv.due_date, -3))} · ${dm(inv.due_date)} · ${dm(addDays(inv.due_date, 7))}`)}<div class="dk-in" style="height:auto;padding:10px 12px"><textarea readonly rows="3" style="resize:none;font-size:14px" aria-label="Message">${esc(text)}</textarea></div>`,
        `<button class="b b-ghost b-sm" type="button" data-inv="pdf">${di('download', 14)}PDF</button>${c.email ? `<a class="b b-line b-sm" href="${esc(mailto(inv, text))}" data-inv="out">Email</a>` : ''}<span class="sp"></span><button class="b b-blue b-sm" type="button" data-inv="sent">Mark as sent</button>`));
    }
  } else if (inv.status === 'sent') {
    out.push(trace('check', `Sent ${dm(inv.sent_at || inv.issue_date)}${n.via ? ` · by ${esc(n.via)}` : ''}`));
    for (const r of n.reminders || []) out.push(trace('check', `Reminder sent ${dm(r.at)}`));
    if (st === 'overdue' && !(n.snooze && n.snooze > today())) {
      const late = daysBetween(inv.due_date, today());
      const firm = n.tone === 'firm';
      const text = message(inv, firm ? 'firm' : 'gentle');
      out.push(say(`${esc(inv.number)} is ${late} day${late === 1 ? '' : 's'} overdue. I drafted a reminder${c.attn ? ` to ${esc(c.attn.split(',')[0])}` : ''}.`));
      out.push(card('spark', 'Follow up', 'Pick a tone — I’ll write it.', `<p class="inv-quote">“${esc(text)}”</p>`,
        `<button class="b b-ghost b-sm" type="button" data-inv="snooze">Wait 3 more days</button><button class="b b-line b-sm" type="button" data-inv="tone">${firm ? 'Make it gentler' : 'Make it firmer'}</button><span class="sp"></span>${c.email ? `<a class="b b-dark b-sm" href="${esc(mailto(inv, text))}" data-inv="remind">Email</a>` : ''}`));
    } else out.push(say(`Due ${short(inv.due_date)}${st === 'overdue' ? ' — you asked me to wait a few days' : ''}. When ${esc(c.name.split(' ')[0])} pays, record it here and I’ll make the receipt.`));
    out.push(card('wallet', 'Record a payment', Number(inv.wht_rate) ? `Expect ${N0(t.due)} after ${N0(t.wht)} WHT.` : `Expect ${N0(t.due)}.`, `<form class="th-form" id="inv-pay" data-invpay novalidate><div class="dk-row2"><label class="dk-field"><span class="lb">Amount received</span><div class="dk-in"><span class="pre">₦</span><input name="amount" inputmode="decimal" value="${esc(fmt(t.due))}"></div></label><label class="dk-field"><span class="lb">Date</span><div class="dk-in"><input type="date" name="date" value="${today()}" max="${today()}"></div></label></div><label class="dk-field"><span class="lb">Bank reference (optional)</span><div class="dk-in"><input name="ref" maxlength="80"></div></label></form>`,
      `<span class="sp"></span><button class="b b-dark b-sm" type="submit" form="inv-pay">Mark as paid</button>`));
  } else if (inv.status === 'paid') {
    out.push(trace('check', `${N0(inv.paid_amount)} received${inv.paid_ref ? ` · ref ${esc(inv.paid_ref)}` : ''} · ${dm(inv.paid_at)}`));
    if (Number(inv.wht_rate)) out.push(trace('check', `${N0(t.wht)} WHT deducted as expected`));
    out.push(say(`${esc(c.name)} paid. ${esc(inv.number)} is marked as paid and the receipt is ready to send.${Number(inv.wht_rate) ? ` Ask ${esc(c.name.split(' ')[0])} for the WHT credit note so you can use it against your tax.` : ''}${Number(inv.vat_rate) ? ` Include the ${N0(t.vat)} VAT in your VAT return for ${new Date(inv.issue_date).toLocaleDateString('en-GB', { month: 'long' })}.` : ''}`));
    out.push(`<div class="th-file"><span class="dk-tile">${di('file', 18)}</span><span class="t"><b>Receipt ${esc(inv.number)}.pdf</b><small>Print or save as PDF, then send it to ${esc(c.name.split(' ')[0])}</small></span><button class="dk-icb" type="button" data-inv="rcpt" aria-label="Download receipt">${di('download', 18)}</button></div>`);
    out.push(card('spark', `Invoice ${esc(c.name.split(' ')[0])} again?`, 'Starts a new draft with the same items.', '', `<span class="sp"></span><button class="b b-dark b-sm" type="button" data-inv="again">New invoice like this</button>`));
  }
  // Panel tabs as in AI-I1…AI-I4: Plan (steps and timeline) and Preview (steps and the invoice), with a full-size link.
  const tabs = [['activity', 'list', 'Plan'], ['preview', 'eye', 'Preview']];
  const tl = [[inv.issue_date, 'Created'], inv.sent_at && [inv.sent_at, notes(inv).via && notes(inv).via !== 'you' ? `Sent by ${notes(inv).via}` : 'Sent'], ...(n.reminders || []).map((r) => [r.at, 'Reminder sent']), [inv.due_date, 'Due'], inv.paid_at && [inv.paid_at, `Paid ${N0(inv.paid_amount)}`], st === 'overdue' && [today(), `${daysBetween(inv.due_date, today())} days overdue`]].filter(Boolean).sort((a, b) => String(a[0]).localeCompare(String(b[0])));
  const panel = W.invTab === 'activity' ? `<h2>Activity</h2>${stepList(inv)}<h3>Timeline</h3><div class="inv-tl">${tl.map(([d, t_]) => `<span>${dm(d)}</span><span>${esc(t_)}</span>`).join('')}</div>`
    : `${stepList(inv)}${miniHTML(inv, inv.status === 'paid' ? 'receipt' : 'invoice')}`;
  const ttl = `${inv.status === 'draft' ? 'Draft invoice' : 'Invoice'} for ${c.name}`;
  // New steps in the conversation rise in; steps already on screen stay still when the invoice repaints.
  const seen = W.invFeed?.id === inv.id ? W.invFeed.n : null;
  const y = scrollY;
  swap(`<header class="dk-top"><div class="dk-crumb"><a href="${C().BASE}invoices/" data-link>Invoices</a><i>/</i><b>${esc(ttl)}</b></div><span class="sp"></span>${pill(inv)}${inv.status === 'draft' ? `<a class="dk-icb" href="${C().BASE}inv/${inv.id}/edit/" data-link aria-label="Edit invoice">${di('edit', 18)}</a>` : ''}<button class="dk-icb" type="button" data-inv="${inv.status === 'paid' ? 'rcpt' : 'pdf'}" aria-label="Download PDF">${di('download', 18)}</button></header>
  ${ph(ttl, C().BASE + 'invoices/')}
  <div class="th"><section class="th-main"><div class="th-feed" aria-live="polite">${out.join('')}</div></section>
    <aside class="th-panel" aria-label="Invoice"><nav class="th-tabs" aria-label="Panel">${tabs.map(([k, i, nm]) => `<a href="${C().BASE}inv/${inv.id}/${k}/" data-link${k === W.invTab ? ' aria-current="page"' : ''}>${di(i, 16)}${nm}</a>`).join('')}<a class="inv-max" href="${C().BASE}inv/${inv.id}/doc/" data-link aria-label="Open full size" title="Open full size">${di('maximize', 16)}</a></nav><div class="th-pb">${panel}</div>
      <div class="th-live"><span class="th-dot" style="color:${inv.status === 'paid' ? 'var(--gr)' : 'var(--m)'}"><i style="background:${inv.status === 'paid' ? 'var(--gr)' : st === 'overdue' ? 'var(--rd)' : 'var(--bl)'}"></i>${inv.status === 'paid' ? 'Paid' : st === 'overdue' ? 'Late' : inv.status === 'sent' ? 'Sent' : 'Draft'}</span><span class="th-bar"><i style="width:${{ draft: 30, sent: 65, overdue: 75, paid: 100, void: 100 }[st]}%${inv.status === 'paid' ? ';background:var(--gr)' : ''}"></i></span></div></aside></div>`);
  if (seen != null) { $$('.th-feed > *').slice(seen).forEach((el) => el.classList.add('mo-new')); scrollTo(0, y); }
  W.invFeed = { id: inv.id, n: out.length };
  C().drawSide?.();
}
function docView(id, kind) {
  queueMicrotask(async () => {
    try { await load(); } catch (err) { return failed([['Invoices', C().BASE + 'invoices/']], 'this invoice', err); }
    const inv = S.inv.find((i) => i.id === id);
    if (!inv) { swap(`${top([['Invoices', C().BASE + 'invoices/'], ['Not found']])}<div class="trk"><h1>Invoice not found</h1></div>`); return; }
    W.inv = inv; const k = inv.status === 'paid' ? 'receipt' : 'invoice';
    const paint = () => { swap(`${top([['Invoices', C().BASE + 'invoices/'], [inv.number, `${C().BASE}inv/${inv.id}/`], [k === 'receipt' ? 'Receipt' : 'Document']], `<button class="b b-dark" type="button" data-inv="${k === 'receipt' ? 'rcpt' : 'pdf'}">${di('download', 15)}Print or save as PDF</button>`)}${ph(inv.number, `${C().BASE}inv/${inv.id}/`)}<div class="ph-only" style="padding:16px 16px 0"><button class="b b-dark" type="button" data-inv="${k === 'receipt' ? 'rcpt' : 'pdf'}">${di('download', 15)}Print or save as PDF</button></div><div data-invfit style="padding:32px 16px 64px;overflow:hidden"><div data-invfit-box style="margin:0 auto;overflow:hidden"><div data-invfit-doc style="width:794px;transform-origin:0 0;box-shadow:0 10px 30px rgba(0,0,0,.08);border:1px solid var(--ln)">${docHTML(inv, k)}</div></div></div>`); fit(); };
    const fit = () => { const w = $('[data-invfit]'), box = $('[data-invfit-box]'), d = $('[data-invfit-doc]'); if (!w || !d) return; const sc = Math.min(1, (w.clientWidth - 32) / 796); d.style.transform = sc < 1 ? `scale(${sc})` : ''; box.style.width = `${796 * sc}px`; box.style.height = `${d.offsetHeight * sc}px`; };
    if (!window.__invFit) { window.__invFit = 1; addEventListener('resize', () => window.__invFitFn?.()); } window.__invFitFn = fit;
    paint(); if (!seller(inv).ready) setTimeout(paint, 700);
    C().drawSide?.();
  });
  return `${top([['Invoices', C().BASE + 'invoices/']])}${LOADING()}`;
}

// ---------- Who owes me? (AI-I5) ----------
function owedView() {
  queueMicrotask(async () => {
    try { await load(true); } catch (err) { return failed([['Invoices', C().BASE + 'invoices/']], 'your invoices', err); }
    const open = S.inv.filter((i) => i.status === 'sent').sort((a, b) => a.due_date.localeCompare(b.due_date));
    const late = open.filter((i) => state(i) === 'overdue');
    const total = open.reduce((s, i) => s + totals(i).due, 0);
    const lateTxt = late.map((i) => `${esc(custOf(i).name)} (${daysBetween(i.due_date, today())} days, ${N0(totals(i).due)})`);
    const custN = new Set(open.map((i) => i.customer_id)).size;
    swap(`<header class="dk-top"><div class="dk-crumb"><a href="${C().BASE}invoices/" data-link>Invoices</a><i>/</i><b>Who owes me money?</b></div></header>${ph('Who owes me?', C().BASE + 'invoices/')}
    <div class="th"><section class="th-main"><div class="th-feed">${user(W.owedQ || 'Who owes me money right now?')}${trace('chevron', `Checked ${open.length} open invoice${open.length === 1 ? '' : 's'}`)}
      ${say(open.length ? `${N0(total)} is outstanding.${late.length ? ` ${late.length === 1 ? 'One customer is' : `${late.length === 2 ? 'Two' : late.length} customers are`} late: ${lateTxt.join(' and ')}.` : ' Nobody is late.'}` : 'Nobody owes you anything on Encirco right now.')}
      ${late.length ? card('spark', 'Chase the late ones?', 'Each opens with a reminder written for you — send it from your email.', late.map((i) => `<div class="dk-kv"><span>${esc(custOf(i).name)} · ${esc(i.number)}</span><a href="${C().BASE}inv/${i.id}/" data-link>Remind</a></div>`).join(''), '') : ''}</div></section>
      <aside class="th-panel" aria-label="Open invoices"><div class="th-pb"><h2>Open invoices</h2><p class="th-mut">${N0(total)} outstanding across ${custN} customer${custN === 1 ? '' : 's'}</p>
        <ol class="th-steps inv-steps">${['Check open invoices', 'Sort by how late', 'Suggest follow-ups'].map((t_) => `<li class="done">${stepIc('done')}<span>${t_}</span></li>`).join('')}</ol>
        ${open.length ? `<div class="inv-owe">${open.map((i) => { const d = daysBetween(today(), i.due_date); return `<a href="${C().BASE}inv/${i.id}/" data-link><b>${esc(custOf(i).name)}</b><small${d < 0 ? ' class="late"' : ''}>${d < 0 ? `${-d} day${d === -1 ? '' : 's'} late` : d === 0 ? 'Due today' : `Due in ${d} day${d === 1 ? '' : 's'}`}</small><span>${N0(totals(i).due)}</span></a>`; }).join('')}</div>` : '<p class="th-mut">No open invoices.</p>'}</div>
        <div class="th-live"><span class="th-dot" style="color:var(--gr)"><i style="background:var(--gr)"></i>Done</span><span class="th-bar"><i style="width:100%;background:var(--gr)"></i></span></div></aside></div>`);
    C().drawSide?.();
  });
  return `${top([['Invoices', C().BASE + 'invoices/']])}${LOADING('list')}`;
}

// ---------- Routes ----------
FLOW_ROUTES.unshift(
  [/^\/dashboard\/invoices\/?$/, listView, 'invoices'],
  [/^\/dashboard\/invoices\/settings\/?$/, settingsView, 'invoices'],
  [/^\/dashboard\/inv\/new\/?$/, () => editorView(null), 'invoices'],
  [/^\/dashboard\/inv\/owed\/?$/, owedView, 'invoices'],
  [/^\/dashboard\/inv\/([0-9a-f-]{36})\/edit\/?$/, (id) => editorView(id), 'invoices'],
  [/^\/dashboard\/inv\/([0-9a-f-]{36})\/doc\/?$/, (id) => docView(id), 'invoices'],
  [/^\/dashboard\/inv\/([0-9a-f-]{36})(?:\/(preview|activity))?\/?$/, workView, 'invoices'],
);

// ---------- Events ----------
const onInv = () => /\/dashboard\/(inv|invoices)\b/.test(location.pathname);
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-inv]');
  if (!b || !onInv()) return;
  const a = b.dataset.inv, inv = W.inv;
  if (a === 'additem') { keepEditor(); W.invEdit.items.push({ desc: '', qty: 1, price: '' }); paintEditor(); const rows = $$('[data-item]'); rows.at(-1)?.classList.add('mo-in'); return $('[name=desc]', rows.at(-1))?.focus({ preventScroll: true }); }
  if (a === 'delitem') {
    keepEditor(); const i = Number(b.dataset.i);
    const done = () => { W.invEdit.items.splice(i, 1); paintEditor(); };
    const r = b.closest('[data-item]');
    if (r && motionOk()) { r.classList.add('mo-out'); b.disabled = true; return setTimeout(done, 200); }
    return done();
  }
  if (a === 'pdf') return printDoc(inv, 'invoice');
  if (a === 'rcpt') return printDoc(inv, 'receipt');
  if (a === 'out') { inv.notes = { ...notes(inv), via: 'email' }; return; }
  if (a === 'remind') { const r = [...(notes(inv).reminders || []), { at: today(), via: b.textContent.trim() }]; save(inv, { notes: { ...notes(inv), reminders: r, snooze: addDays(today(), 3) } }).then(paintWork).catch((err) => C().toast(friendly(err))); return; }
  b.disabled = true; b.setAttribute('aria-busy', 'true');
  try {
    if (a === 'wht') { const c = custOf(inv); await save(inv, { wht_rate: Number(b.dataset.v) }); if (c.id) await sb.from('enc_customers').update({ wht: Number(b.dataset.v) > 0 }).eq('id', c.id); }
    if (a === 'checked') {
      const em = $('[data-invc][name=c_email]')?.value.trim(), phn = $('[data-invc][name=c_phone]')?.value.trim(), c = custOf(inv);
      if ((em || phn) && c.id) { const { data, error } = await sb.from('enc_customers').update({ email: em || c.email || null, phone: phn || c.phone || null }).eq('id', c.id).select('*').single(); if (error) throw error; Object.assign(c, data); }
      await save(inv, { notes: { ...notes(inv), checked: true } });
    }
    if (a === 'sent') { await save(inv, { status: 'sent', sent_at: new Date().toISOString(), notes: { ...notes(inv), via: notes(inv).via || 'you' } }); C().toast(`${inv.number} marked as sent.`); }
    if (a === 'snooze') await save(inv, { notes: { ...notes(inv), snooze: addDays(today(), 3) } });
    if (a === 'tone') await save(inv, { notes: { ...notes(inv), tone: notes(inv).tone === 'firm' ? 'gentle' : 'firm' } });
    if (a === 'again') {
      const { data, error } = await sb.from('enc_invoices').insert({ business_id: inv.business_id, customer_id: inv.customer_id, items: inv.items, vat_rate: inv.vat_rate, wht_rate: inv.wht_rate, terms: inv.terms, issue_date: today(), due_date: addDays(today(), Math.max(1, daysBetween(inv.issue_date, inv.due_date))), notes: {} }).select('*').single();
      if (error) throw error; S.inv.unshift(data); return C().go(`${C().BASE}inv/${data.id}/`);
    }
    paintWork();
  } catch (err) { b.disabled = false; b.removeAttribute('aria-busy'); C().toast(friendly(err)); }
});
document.addEventListener('click', (e) => { if (e.target.closest('[data-inv-retry]')) C().go(location.pathname); });
document.addEventListener('click', (e) => { const r = e.target.closest('[data-invrow]'); if (r && !e.target.closest('a')) C().go(`${C().BASE}inv/${r.dataset.invrow}/`); });
document.addEventListener('change', (e) => {
  if (!onInv()) return;
  if (e.target.matches('[data-inv=cust]')) { keepEditor(); W.invEdit.customer_id = e.target.value || null; const c = S.cust.find((x) => x.id === W.invEdit.customer_id); if (c) W.invEdit.wht_rate = c.wht ? 5 : 0; return paintEditor(); }
  if (e.target.closest('[data-inved]') && e.target.matches('[name=vat],[name=wht]')) { keepEditor(); const box = $('[data-invtot]'); if (box) box.innerHTML = totBox(totals(W.invEdit), W.invEdit); }
});
document.addEventListener('input', (e) => {
  if (!onInv() || !e.target.closest('[data-inved]') || !e.target.matches('[name=qty],[name=price]')) return;
  keepEditor(); const box = $('[data-invtot]'); if (!box) return;
  const before = box.textContent; box.innerHTML = totBox(totals(W.invEdit), W.invEdit);
  if (box.textContent !== before) { box.classList.add('mo-bump'); clearTimeout(box._t); box._t = setTimeout(() => box.classList.remove('mo-bump'), 500); }
});
document.addEventListener('submit', async (e) => {
  const fm = e.target;
  if (fm.matches('[data-inved]')) { e.preventDefault(); return saveEditor(fm); }
  if (fm.matches('[data-invset]')) {
    e.preventDefault();
    const fd = new FormData(fm), m = $('[data-wmsg]', fm), v = (k) => String(fd.get(k) || '').trim() || null;
    const row = { tin: v('tin'), vat_no: v('vat_no'), vat_registered: fd.get('vat_registered') === 'on', email: v('email'), phone: v('phone'), bank: v('bank'), account_no: v('account_no'), account_name: v('account_name'), terms: v('terms'), updated_at: new Date().toISOString() };
    if (row.account_no && !/^\d{10}$/.test(row.account_no)) { m.textContent = 'Account numbers have 10 digits.'; return; }
    const btn = $('button[type=submit]', fm); btn.disabled = true; btn.setAttribute('aria-busy', 'true');
    const q = S.set ? sb.from('enc_invoice_settings').update(row).eq('owner_id', C().D.user.id) : sb.from('enc_invoice_settings').insert(row);
    const { data, error } = await q.select('*').single();
    if (error) { btn.disabled = false; btn.removeAttribute('aria-busy'); m.textContent = friendly(error); return; }
    S.set = data; C().toast('Invoice details saved.'); return C().go(`${C().BASE}invoices/`);
  }
  if (fm.matches('[data-invpay]')) {
    e.preventDefault();
    const inv = W.inv, fd = new FormData(fm);
    const amount = Number(String(fd.get('amount') || '').replace(/[^\d.]/g, ''));
    if (!(amount > 0)) return C().toast('Enter the amount you received.');
    const btn = $('button[form=inv-pay]'); if (btn) { btn.disabled = true; btn.setAttribute('aria-busy', 'true'); }
    try { await save(inv, { status: 'paid', paid_amount: amount, paid_at: fd.get('date') || today(), paid_ref: String(fd.get('ref') || '').trim() || null }); C().toast(`${inv.number} marked as paid.`); paintWork(); }
    catch (err) { if (btn) { btn.disabled = false; btn.removeAttribute('aria-busy'); } C().toast(friendly(err)); }
  }
});

// ---------- Ask: "Invoice Kola Logistics for 40 cakes at ₦8,500 each, due in 2 weeks" / "Who owes me?" ----------
function parseInvoice(q) {
  const m = q.match(/\b(?:invoice|bill)\s+(.+?)\s+(?:for|₦)/i);
  const cust = (m?.[1] || '').replace(/^(?:to\s+)/i, '').trim();
  const qtyM = q.match(/\bfor\s+(?:the\s+)?(\d[\d,]*)\s+([^.,₦]+?)(?:\s+(?:we|that|which|at|@)\b|[.,₦]|$)/i);
  const priceM = q.match(/₦\s?([\d,]+(?:\.\d+)?)\s*(?:k\b)?\s*(each|per|a piece|apiece)?/i) || q.match(/\bN\s?([\d,]+)\b/);
  const price = priceM ? Number(priceM[1].replace(/,/g, '')) * (/k\b/i.test(priceM[0]) ? 1000 : 1) : '';
  const each = priceM && /(each|per|a piece|apiece)/i.test(priceM[0] + q.slice(q.indexOf(priceM[0]) + priceM[0].length, q.indexOf(priceM[0]) + priceM[0].length + 8));
  const qty = qtyM && each ? Number(qtyM[1].replace(/,/g, '')) : 1;
  const desc = qtyM && each ? qtyM[2].trim().replace(/^the\s+/i, '') : (q.match(/\bfor\s+(?:the\s+)?([^.₦]+?)(?:[.,₦]|\s+due\b|$)/i)?.[1] || 'Goods and services').trim();
  const dueM = q.match(/due\s+in\s+(\d+|a|one|two|three|four)\s+(day|week|month)s?/i);
  const nmap = { a: 1, one: 1, two: 2, three: 3, four: 4 };
  const dn = dueM ? (Number(dueM[1]) || nmap[dueM[1].toLowerCase()] || 1) * { day: 1, week: 7, month: 30 }[dueM[2].toLowerCase()] : 14;
  return { cust, desc: desc.charAt(0).toUpperCase() + desc.slice(1), qty, price, due: dn };
}
window.addEventListener('submit', async (e) => {
  const f = e.target;
  if (!f.matches?.('[data-compose]')) return;
  const q = (f.elements.q?.value || '').replace(/\s+/g, ' ').trim();
  if (/who owes|owes me|owe me|unpaid invoices|outstanding invoices|who hasn.?t paid/i.test(q)) { e.preventDefault(); e.stopImmediatePropagation(); W.owedQ = q; return C().go(`${C().BASE}inv/owed/`); }
  if (!/^\s*(please\s+)?(invoice|bill)\s+\S|\b(send|raise|create|draft|make)\s+(an?\s+)?invoice\b/i.test(q)) return;
  e.preventDefault(); e.stopImmediatePropagation();
  const btn = f.querySelector('button[type=submit]'); if (btn) { btn.disabled = true; btn.setAttribute('aria-busy', 'true'); }
  try {
    await load();
    const p = parseInvoice(q);
    if (!p.cust) { if (btn) btn.disabled = false; W.invEdit = null; return C().go(`${C().BASE}inv/new/`); }
    const key = p.cust.toLowerCase().replace(/\b(ltd|limited|plc|nig|nigeria)\b\.?/g, '').trim();
    let c = S.cust.find((x) => x.name.toLowerCase().replace(/\b(ltd|limited|plc|nig|nigeria)\b\.?/g, '').trim() === key) || S.cust.find((x) => x.name.toLowerCase().startsWith(key));
    let isNew = false;
    if (!c) { const { data, error } = await sb.from('enc_customers').insert({ business_id: C().D.biz?.id || null, name: p.cust.replace(/\b\w/g, (m) => m.toUpperCase()) }).select('*').single(); if (error) throw error; S.cust.push(data); c = data; isNew = true; }
    const last = S.inv.find((i) => i.customer_id === c.id);
    const items = [{ desc: p.desc, qty: p.qty, price: p.price || 0 }];
    const { data, error } = await sb.from('enc_invoices').insert({ business_id: C().D.biz?.id || null, customer_id: c.id, items, vat_rate: S.set?.vat_registered ? 7.5 : 0, wht_rate: c.wht ? 5 : 0, issue_date: today(), due_date: addDays(today(), p.due), terms: S.set?.terms || last?.terms || null, notes: { prompt: q, newCustomer: isNew } }).select('*').single();
    if (error) throw error;
    S.inv.unshift(data);
    C().go(`${C().BASE}inv/${data.id}/`);
  } catch (err) { if (btn) btn.disabled = false; C().toast(friendly(err)); }
}, true);

// ---------- Dashboard home: the invoice cards show real numbers once invoices load ----------
addEventListener('enc:home', async () => {
  const stat = $('[data-dh-inv]'), recent = $('[data-dh-recent]');
  if (!stat && !recent) return;
  try { await load(); } catch { return; }
  const open = S.inv.filter((i) => i.status === 'sent'), late = open.filter((i) => state(i) === 'overdue');
  const owed = open.reduce((n, i) => n + totals(i).due, 0);
  const st = $('[data-dh-inv]');
  if (st && S.inv.length) { $('b', st).textContent = N0(owed); $('span', st).textContent = late.length ? `${late.length} overdue · ${open.length} open` : open.length ? `${open.length} open invoice${open.length === 1 ? '' : 's'}` : 'Nothing outstanding'; if (motionOk()) st.classList.add('mo-in'); }
  const rc = $('[data-dh-recent]');
  if (rc && S.inv.length) {
    rc.innerHTML = `<div class="dh-ch"><h2>Recent invoices</h2><a href="${C().BASE}invoices/" data-link>View all</a></div>${S.inv.slice(0, 3).map((i) => `<a class="dk-kv dh-inv" href="${C().BASE}inv/${i.id}/" data-link><span><b>${esc(custOf(i).name)}</b><small>${esc(i.number)} · ${N0(totals(i).total)}</small></span>${pill(i)}</a>`).join('')}`;
    if (motionOk()) rc.classList.add('mo-in');
  }
});
