// Invoice documents (Figma 105:1044 tax invoice, 105:1878 receipt, 105:2233 business-name invoice).
// Pure rendering from one "doc" object, the same shape the database builds for the customer's link
// (enc_invoice_doc): { invoice, customer, business, seller, owner }. Used by the app and by encir.co/i/.

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
export const NG = (n, d = 2) => `${n < 0 ? '−' : ''}₦${Math.abs(Number(n) || 0).toLocaleString('en-NG', { minimumFractionDigits: d, maximumFractionDigits: d })}`;
export const N0 = (n) => NG(n, 0);
const at = (d) => new Date(String(d).length === 10 ? `${d}T12:00:00` : d);
export const short = (d) => (d ? at(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '');
export const dm = (d) => (d ? at(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : '');
export const daysBetween = (a, b) => Math.round((at(b) - at(a)) / 864e5);
const qtyTxt = (q) => (Number(q) % 1 ? String(Number(q)) : Number(q || 0).toLocaleString('en-NG'));
export const shortCo = (n) => { const v = String(n || ''); return (v && v === v.toUpperCase() ? v.toLowerCase().replace(/\b\w/g, (m) => m.toUpperCase()) : v).replace(/ Limited$/i, ' Ltd'); };
export const rcTxt = (rc) => (rc ? (/^[a-z]/i.test(rc) ? String(rc).toUpperCase() : `RC ${rc}`) : '');
const addr = (a) => (!a ? '' : typeof a === 'string' ? a : [a.street || a.line1, a.city, a.state].filter(Boolean).join(', '));

// Subtotal, VAT on it, total, WHT on the subtotal, amount due after WHT, paid so far and the balance.
export function totals(inv) {
  const sub = r2((inv.items || []).reduce((s, x) => s + (Number(x.qty) || 0) * (Number(x.price) || 0), 0));
  const vat = r2((sub * Number(inv.vat_rate || 0)) / 100);
  const total = r2(sub + vat);
  const wht = r2((sub * Number(inv.wht_rate || 0)) / 100);
  const due = r2(total - wht), paid = r2(inv.paid_amount);
  return { sub, vat, total, wht, due, paid, balance: Math.max(0, r2(due - paid)) };
}

// Amount in words, naira and kobo.
const ONES = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const w3 = (n) => { const h = Math.floor(n / 100), r = n % 100; const t = r < 20 ? ONES[r] : `${TENS[Math.floor(r / 10)]}${r % 10 ? '-' + ONES[r % 10] : ''}`; return [h ? `${ONES[h]} hundred` : '', t].filter(Boolean).join(' and '); };
function words(n) {
  n = Math.floor(Math.abs(n)); if (!n) return 'zero';
  const parts = [], units = ['', ' thousand', ' million', ' billion', ' trillion'];
  let i = 0; while (n > 0) { const c = n % 1000; if (c) parts.unshift(w3(c) + units[i]); n = Math.floor(n / 1000); i++; }
  if (parts.length > 1 && !/hundred|thousand|million|billion/.test(parts.at(-1))) parts[parts.length - 1] = 'and ' + parts.at(-1);
  return parts.join(', ').replace(', and', ' and');
}
export function amountWords(x) { const k = Math.round((x % 1) * 100); const w = `${words(x)} naira${k ? `, ${words(k)} kobo` : ''} only`; return w[0].toUpperCase() + w.slice(1); }

// Who's selling: the business on the invoice, its invoice settings and the owner as a fallback.
export function sellerOf(doc) {
  const b = doc.business || {}, s = doc.seller || {}, o = doc.owner || {};
  return { name: shortCo(b.name || o.workspace || o.name || ''), legal: b.name || '', bn: b.kind === 'business_name' || b.kind === 'business-name', rc: b.rc || '', address: addr(b.address), tin: s.tin || b.tin || '', vatNo: s.vat_no || '', email: s.email || '', phone: s.phone || '', bank: s.bank || '', acct: s.account_no || '', acctName: s.account_name || '', terms: s.terms || '' };
}

// The full A4 document. kind: 'invoice' or 'receipt'.
export function docHTML(doc, kind = 'invoice') {
  const inv = doc.invoice, s = sellerOf(doc), c = doc.customer || { name: 'Customer' }, t = totals(inv), n = inv.notes || {};
  const receipt = kind === 'receipt', vatOn = Number(inv.vat_rate) > 0;
  const ttl = receipt ? 'RECEIPT' : vatOn ? 'TAX INVOICE' : 'INVOICE';
  const no = receipt ? String(inv.number || '').replace('INV', 'RCT') : inv.number || 'Draft';
  const L = (x) => `<span style="font-size:10px;line-height:14px;font-weight:500;letter-spacing:.04em;color:#8a8a8a">${x}</span>`;
  const meta = [['ISSUE DATE', short(inv.issue_date)], inv.supply_date && ['SUPPLY DATE', short(inv.supply_date)], ['DUE DATE', short(inv.due_date)], ['TERMS', `Net ${Math.max(0, daysBetween(inv.issue_date, inv.due_date))}`], inv.po && ['PO NUMBER', inv.po]].filter(Boolean);
  const MONO = 'font-family:"JetBrains Mono",ui-monospace,monospace;font-size:12px';
  const kv = (k, v, st = '') => `<div style="display:flex;justify-content:space-between;align-items:baseline;gap:12px;font-size:13px;line-height:18px;${st}"><span>${k}</span><span style="${MONO}">${v}</span></div>`;
  const cols = `24px 1fr 48px 110px ${vatOn ? '48px ' : ''}120px`;
  const initials = esc((s.name || 'E').split(/\s+/).filter((w) => /[a-z0-9]/i.test(w)).slice(0, 2).map((w) => w[0].toUpperCase()).join(''));
  return `<div class="inv-doc" style="display:flex;flex-direction:column;gap:22px;width:794px;min-height:1123px;padding:48px 57px;box-sizing:border-box;background:#fff;color:#1a1a1a;font-size:13px;line-height:18px;font-family:Calamantus,Inter,system-ui,sans-serif">
  <div style="display:flex;justify-content:space-between;gap:16px"><div style="display:flex;gap:14px"><span style="display:grid;place-items:center;flex:none;width:48px;height:48px;border-radius:10px;background:#262626;color:#fff;font-size:16px">${initials}</span><span style="display:flex;flex-direction:column;gap:2px"><b style="font-size:16px;line-height:22px;font-weight:500">${esc(s.name || 'Your business')}</b><span style="color:#737373">${s.bn ? `Business name${s.rc ? ` · ${esc(rcTxt(s.rc))}` : ''}` : `${s.rc ? `${esc(rcTxt(s.rc))} · ` : ''}Private company limited by shares`}</span>${s.address ? `<span style="color:#737373">${esc(s.address)}</span>` : ''}</span></div>
    <div style="text-align:right"><b style="display:block;font-size:26px;line-height:34px;font-weight:500">${ttl}</b><span style="color:#737373;${MONO}">${esc(no)}</span></div></div>
  <div style="display:flex;gap:16px;flex-wrap:wrap;padding:12px 16px;border-radius:8px;background:#f2f2f2">${meta.map(([k, v]) => `<span style="display:flex;flex-direction:column;gap:2px;min-width:110px">${L(k)}<b style="font-weight:500">${esc(v)}</b></span>`).join('')}</div>
  <div style="display:flex;gap:20px"><div style="flex:1;display:flex;flex-direction:column;gap:2px">${L('FROM')}<b style="font-weight:500">${esc(s.name || '—')}</b>${s.tin ? `<span>TIN ${esc(s.tin)}</span>` : ''}${vatOn && s.vatNo ? `<span>VAT reg. ${esc(s.vatNo)}</span>` : ''}${s.email ? `<span>${esc(s.email)}</span>` : ''}${s.phone ? `<span>${esc(s.phone)}</span>` : ''}</div>
    <div style="flex:1;display:flex;flex-direction:column;gap:2px">${L('BILL TO')}<b style="font-weight:500">${esc(c.name || 'Customer')}</b>${c.rc || c.tin ? `<span>${[c.rc && rcTxt(c.rc), c.tin && `TIN ${c.tin}`].filter(Boolean).map(esc).join(' · ')}</span>` : ''}${c.attn ? `<span>Attn: ${esc(c.attn)}</span>` : ''}${c.address ? `<span>${esc(c.address)}</span>` : ''}${c.email ? `<span>${esc(c.email)}</span>` : ''}</div>
    <div style="flex:1;display:flex;flex-direction:column;gap:2px">${n.delivered_to ? `${L('DELIVERED TO')}<b style="font-weight:500">${esc(n.delivered_to)}</b>` : ''}</div></div>
  <div><div style="display:grid;grid-template-columns:${cols};gap:8px;padding:8px 12px;border-radius:6px;background:#f2f2f2">${['#', 'DESCRIPTION', 'QTY', 'UNIT PRICE', ...(vatOn ? ['VAT'] : []), 'AMOUNT'].map((h, i) => `<span style="${i > 1 ? 'text-align:right;' : ''}">${L(h)}</span>`).join('')}</div>
    ${(inv.items || []).map((x, i) => `<div style="display:grid;grid-template-columns:${cols};gap:8px;padding:12px;border-bottom:1px solid #efefef;font-size:12px"><span style="color:#8a8a8a">${i + 1}</span><span style="display:flex;flex-direction:column;gap:2px;min-width:0"><b style="font-size:13px;font-weight:500;overflow-wrap:anywhere">${esc(x.desc || '')}</b>${x.note ? `<span style="color:#737373">${esc(x.note)}</span>` : ''}</span><span style="text-align:right;${MONO}">${esc(qtyTxt(x.qty))}</span><span style="text-align:right;${MONO}">${NG(x.price)}</span>${vatOn ? `<span style="text-align:right;${MONO}">${Number(inv.vat_rate)}%</span>` : ''}<span style="text-align:right;${MONO}">${NG((Number(x.qty) || 0) * (Number(x.price) || 0))}</span></div>`).join('')}</div>
  <div style="display:flex;gap:28px;align-items:flex-start"><div style="flex:1;display:flex;flex-direction:column;gap:14px"><div style="display:flex;flex-direction:column;gap:2px">${L('AMOUNT IN WORDS')}<span>${esc(amountWords(receipt ? t.paid : t.total))}</span></div>
      ${receipt ? `<div style="display:flex;flex-direction:column;gap:2px;padding:14px;border:1px solid #e5e5e5;border-radius:8px">${L('PAYMENT')}<span>Received ${short(inv.paid_at)}${inv.paid_ref ? ` · ref ${esc(inv.paid_ref)}` : ''}</span></div>`
        : `<div style="display:flex;flex-direction:column;gap:2px;padding:14px;border:1px solid #e5e5e5;border-radius:8px">${L('HOW TO PAY')}${s.acct ? `<span>${esc(s.bank)} · ${esc(s.acct)}</span><span>Account name: ${esc(s.acctName || s.name)}</span><span>Use ${esc(no)} as your transfer reference</span>` : '<span style="color:#8a8a8a">Bank details not added yet</span>'}</div>`}</div>
    <div style="width:270px;display:flex;flex-direction:column;gap:8px">${kv('Subtotal', NG(t.sub))}${vatOn ? kv(`VAT ${Number(inv.vat_rate)}%`, NG(t.vat)) : ''}${kv('<b style="font-weight:500">Total</b>', NG(t.total), 'padding:6px 0;border-top:1px solid #e5e5e5;border-bottom:1px solid #e5e5e5')}${t.wht ? kv(`${receipt ? 'WHT' : 'Less WHT'} ${Number(inv.wht_rate)}%${receipt ? ' withheld' : ''}`, NG(-t.wht), 'color:#737373') : ''}${t.paid ? kv(`Received${inv.paid_at ? ` ${dm(inv.paid_at)}` : ''}`, NG(-t.paid), 'color:#737373') : ''}
      <div style="display:flex;justify-content:space-between;padding:10px 12px;border-radius:8px;background:#262626;color:#fff;font-size:14px"><b style="font-weight:500">${receipt || t.paid ? 'Balance' : 'Balance due'}</b><span style="${MONO};font-size:14px">${NG(t.balance)}</span></div>
      ${t.wht && !receipt ? `<span style="font-size:12px;color:#8a8a8a">WHT is deducted and remitted by the customer. Please send your WHT credit note${s.email ? ` to ${esc(s.email)}` : ''}.</span>` : ''}</div></div>
  ${inv.terms || s.terms ? `<div style="display:flex;flex-direction:column;gap:2px">${L('TERMS')}<span style="font-size:12px;color:#737373;white-space:pre-line">${esc(inv.terms || s.terms)}</span></div>` : ''}
  <span style="flex:1"></span>
  <div style="display:flex;flex-direction:column;gap:4px;padding-top:14px;border-top:1px solid #e5e5e5;font-size:12px;color:#737373"><span>${esc(s.legal ? shortCo(s.legal) : s.name)}${s.rc ? ` · ${esc(rcTxt(s.rc))}` : ''}${s.address ? ` · Registered office: ${esc(s.address)}` : ''}</span>${s.tin || (vatOn && s.vatNo) ? `<span>${[s.tin && `TIN ${s.tin}`, vatOn && s.vatNo && `VAT reg. ${s.vatNo}`].filter(Boolean).map(esc).join(' · ')}</span>` : ''}<span style="display:flex;justify-content:space-between;color:#8a8a8a"><span>Made with Encirco · encir.co</span><span>Page 1 of 1</span></span></div></div>`;
}

// Print or save as PDF in a new window, with the document at A4 size.
export function printDoc(doc, kind = 'invoice') {
  const w = window.open('', '_blank');
  if (!w) return false;
  const no = String(doc.invoice.number || 'Invoice');
  w.document.write(`<!doctype html><meta charset="utf-8"><title>${esc(kind === 'receipt' ? no.replace('INV', 'Receipt RCT') : no)}</title><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500&family=JetBrains+Mono:wght@400&display=swap" rel="stylesheet"><style>@font-face{font-family:Calamantus;src:url(/fonts/Calamantus-Regular.woff2) format("woff2");font-weight:400}@font-face{font-family:Calamantus;src:url(/fonts/Calamantus-Medium.woff2) format("woff2");font-weight:500}@page{size:A4;margin:0}body{margin:0}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}</style>${docHTML(doc, kind)}`);
  w.document.close(); w.focus();
  const go = () => setTimeout(() => w.print(), 150);
  if (w.document.fonts?.ready) w.document.fonts.ready.then(go); else setTimeout(go, 500);
  return true;
}

// Fits the 794px document into its container, scaling down on narrow screens.
export function fitDoc(wrap) {
  if (!wrap) return;
  const doc = wrap.querySelector('.inv-doc'); if (!doc) return;
  const sc = Math.min(1, wrap.clientWidth / 794);
  doc.style.transformOrigin = '0 0'; doc.style.transform = sc < 1 ? `scale(${sc})` : '';
  wrap.style.height = `${doc.offsetHeight * sc}px`;
}
