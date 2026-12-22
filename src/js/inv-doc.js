// Invoice documents in the four layouts from Figma "V1 · 10 Invoices" → Invoice styles (667:2490):
// Studio, Statement, Display and Ledger. Pure rendering from one "doc" object, the same shape the database
// builds for the customer's link (enc_invoice_doc): { invoice, customer, business, seller, owner }.
// The invoice's own style (invoice.style) picks the layout, accent colour, header image and what shows.
// With { edit: true } the items and notes become inputs, for the editor canvas (667:2491).

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
export const NG = (n, d = 0) => `${n < 0 ? '−' : ''}₦${Math.abs(Number(n) || 0).toLocaleString('en-NG', { minimumFractionDigits: d, maximumFractionDigits: Math.max(d, Number(n) % 1 ? 2 : 0) })}`;
export const N0 = (n) => NG(n, 0);
const at = (d) => new Date(String(d).length === 10 ? `${d}T12:00:00` : d);
export const short = (d) => (d ? at(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '');
export const dm = (d) => (d ? at(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : '');
export const daysBetween = (a, b) => Math.round((at(b) - at(a)) / 864e5);
const qtyTxt = (q) => (Number(q) % 1 ? String(Number(q)) : Number(q || 0).toLocaleString('en-NG'));
export const shortCo = (n) => { const v = String(n || ''); return (v && v === v.toUpperCase() ? v.toLowerCase().replace(/\b\w/g, (m) => m.toUpperCase()) : v).replace(/ Limited$/i, ' Ltd'); };
export const rcTxt = (rc) => (rc ? (/^[a-z]/i.test(rc) ? String(rc).toUpperCase() : `RC ${rc}`) : '');
const addr = (a) => (!a ? '' : typeof a === 'string' ? a : [a.street || a.line1, a.city, a.state].filter(Boolean).join(', '));
const initialsOf = (n) => (String(n || 'E').split(/\s+/).filter((w) => /[a-z0-9]/i.test(w)).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || 'E');

// Subtotal, VAT on it, total, WHT on the subtotal, amount due after WHT, paid so far and the balance.
export function totals(inv) {
  const sub = r2((inv.items || []).reduce((s, x) => s + (Number(x.qty) || 0) * (Number(x.price) || 0), 0));
  const vat = r2((sub * Number(inv.vat_rate || 0)) / 100);
  const total = r2(sub + vat);
  const wht = r2((sub * Number(inv.wht_rate || 0)) / 100);
  const due = r2(total - wht), paid = r2(inv.paid_amount);
  return { sub, vat, total, wht, due, paid, balance: Math.max(0, r2(due - paid)) };
}

// The layouts and accent colours offered in the style picker (Figma swatches).
export const LAYOUTS = [['studio', 'Studio'], ['statement', 'Statement'], ['display', 'Display'], ['ledger', 'Ledger']];
export const ACCENTS = [['#121212', 'Black'], ['#52525B', 'Slate'], ['#7A2E2A', 'Oxblood'], ['#2F4A3A', 'Forest'], ['#9A5B34', 'Clay'], ['#B8A88A', 'Sand']];
export const HEADERS = { hibiscus: { name: 'Hibiscus', src: '/assets/inv/hibiscus.jpg' } };
export const STYLE0 = { layout: 'studio', accent: '#121212', header: 'hibiscus', logo: true, tin: true, late_fee: false };
export const styleOf = (inv) => ({ ...STYLE0, ...(inv?.style || {}) });
export const layoutName = (l) => (LAYOUTS.find((x) => x[0] === l) || LAYOUTS[0])[1];
export const accentName = (a) => (ACCENTS.find((x) => x[0].toLowerCase() === String(a).toLowerCase()) || [a, 'Custom'])[1];

// Who's selling: the business on the invoice, its invoice settings and the owner as a fallback.
export function sellerOf(doc) {
  const b = doc.business || {}, s = doc.seller || {}, o = doc.owner || {};
  return { name: shortCo(b.name || o.workspace || o.name || ''), legal: b.name || '', bn: b.kind === 'business_name' || b.kind === 'business-name', rc: b.rc || '', address: addr(b.address), tin: s.tin || b.tin || '', vatNo: s.vat_no || '', email: s.email || '', phone: s.phone || '', bank: s.bank || '', acct: s.account_no || '', acctName: s.account_name || '', terms: s.terms || '', owner: o.name || '' };
}

// Styles for every layout. Injected once into a page (ensureDocCss) and written into the print window.
export const DOC_CSS = `@import url('https://fonts.googleapis.com/css2?family=Pixelify+Sans:wght@500&display=swap');
.ivd{--a:#121212;box-sizing:border-box;width:680px;background:#fff;color:#121212;font-family:Calamantus,Inter,system-ui,sans-serif;font-size:12px;line-height:17px;text-align:left;overflow-wrap:anywhere}
.ivd *{box-sizing:border-box}.ivd p{margin:0}.ivd b{font-weight:600}
.ivd .k{font-size:9px;line-height:14px;font-weight:500;letter-spacing:.6px;color:#9b9b9b;text-transform:uppercase}
.ivd .m2{color:#616161}.ivd .m3{color:#9b9b9b}.ivd .r{text-align:right}.ivd .sp{flex:1}
.ivd .col{display:flex;flex-direction:column;gap:2px;min-width:0}
.ivd .logo{display:grid;place-items:center;flex:none;border-radius:50%;background:var(--a);color:#fff;font-weight:600}
.ivd .it{display:flex;gap:12px;align-items:center}.ivd .it>.d{flex:1;min-width:0}.ivd .it>.q{width:56px;text-align:right;flex:none}.ivd .it>.p,.ivd .it>.a{width:96px;text-align:right;flex:none}
.ivd .tl{display:flex;justify-content:space-between;gap:12px}
.ivd input,.ivd textarea{all:unset;box-sizing:border-box;width:100%;font:inherit;color:inherit;line-height:inherit;text-align:inherit;cursor:text}
.ivd textarea{display:block;white-space:pre-wrap;resize:none;field-sizing:content;min-height:17px}
.ivd .it.ed{position:relative;border:1px solid transparent;border-radius:4px;margin:0 -9px;padding-left:8px!important;padding-right:8px!important}
.ivd .it.ed:hover{background:#fafafa}.ivd .it.ed:focus-within{background:#fafafa;border-color:#121212}
.ivd .it .x{all:unset;position:absolute;right:-30px;top:50%;translate:0 -50%;width:22px;height:22px;display:grid;place-items:center;border-radius:4px;color:#9b9b9b;cursor:pointer;opacity:0}
.ivd .it.ed:hover .x,.ivd .it.ed:focus-within .x{opacity:1}.ivd .it .x:hover{background:#f2f2f2;color:#121212}
.ivd .add{display:flex;gap:6px;align-items:center;padding:12px 0;font-size:13px;line-height:19px}
.ivd .add button{all:unset;cursor:pointer;display:inline-flex;gap:6px;align-items:center;font-weight:500}.ivd .add button.ghost{font-weight:400;color:#9b9b9b}.ivd .add button.ghost:hover{color:#121212}
.ivd .add button:focus-visible,.ivd .it .x:focus-visible{outline:2px solid #0061fe;outline-offset:2px}
/* Studio */
.ivd-studio{padding:24px;border-radius:14px;border:1px solid #f2f2f2}
.ivd-studio .hd{height:150px;border-radius:10px;background:#ede5e0 center/cover no-repeat}
.ivd-studio .bd{display:flex;flex-direction:column;gap:32px;padding:36px 24px 24px}
.ivd-studio .top{display:flex;align-items:center}.ivd-studio h1{margin:0;font-size:22px;line-height:28px;font-weight:600;letter-spacing:0}
.ivd-studio .no{font-size:11px;font-weight:500;color:#616161}.ivd-studio .top .logo{width:56px;height:56px;font-size:19px}
.ivd-studio .pts{display:flex;gap:24px}.ivd-studio .pts>.col{flex:1}.ivd-studio .pts>.dt{flex:none;width:120px;align-items:flex-end}
.ivd-studio .rule{height:1px;background:#ececec}
.ivd-studio .ih{padding-bottom:8px;border-bottom:1px solid #ececec}.ivd-studio .ir{padding:10px 0}.ivd-studio .ir+.ir{border-top:1px solid #ececec}.ivd-studio .ir.ed+.ir.ed{border-top-color:transparent}
.ivd-studio .tots{display:flex;flex-direction:column;gap:8px;width:240px;margin-left:auto}.ivd-studio .tots .rule{margin:0}
/* Statement */
.ivd-statement{display:flex;flex-direction:column;min-height:940px;padding:48px}
.ivd-statement .co{font-size:26px;line-height:32px}.ivd-statement .logo{width:44px;height:44px;font-size:15px}
.ivd-statement .k2{font-size:11px;line-height:17px;font-weight:500}.ivd-statement .s11{font-size:11px;line-height:17px}
.ivd-statement .two{display:flex;gap:40px;margin-top:44px}.ivd-statement .two>.col{flex:1;gap:2px}
.ivd-statement .rule{height:1px;background:#ececec;margin:18px 0}.ivd-statement .ih{padding-bottom:8px}.ivd-statement .ir{padding:2px 0}
.ivd-statement .it>.q{text-align:left}.ivd-statement .tots{display:flex;flex-direction:column;gap:2px}
.ivd-statement .foot{display:flex;gap:40px;margin-top:32px}.ivd-statement .foot>.col{flex:1}
/* Display */
.ivd-display{display:flex;flex-direction:column;min-height:940px;padding:48px}
.ivd-display h1{margin:0;font-family:"Pixelify Sans",Calamantus,sans-serif;font-weight:500;font-size:52px;line-height:60px;color:var(--a);letter-spacing:0}
.ivd-display .s11{font-size:11px;line-height:17px}.ivd-display .k2{font-size:11px;line-height:17px;font-weight:500}
.ivd-display .two{display:flex;gap:40px;margin-top:18px}.ivd-display .two>.col{flex:1}
.ivd-display .ih{padding-bottom:8px}.ivd-display .ir{padding:2px 0}.ivd-display .it>.q{text-align:left}
.ivd-display .rule{height:1px;background:#ececec;margin:18px 0}
.ivd-display .tots{display:flex;flex-direction:column;gap:2px;width:50%;margin-left:auto}
.ivd-display .foot{display:flex;gap:40px;align-items:flex-end;margin-top:28px}.ivd-display .foot>.col{flex:1}
.ivd-display .logo{width:40px;height:40px;font-size:14px;border-radius:8px}
/* Ledger */
.ivd-ledger{display:flex;flex-direction:column;min-height:940px}
.ivd-ledger .row{display:flex;gap:24px;padding:14px 32px;border-top:1px solid #121212}.ivd-ledger .row>.col{flex:1}
.ivd-ledger .co{padding:22px 32px 88px;font-size:30px;line-height:36px;color:var(--a);text-transform:uppercase;letter-spacing:0}
.ivd-ledger .ih{padding:12px 32px;border-top:1px solid #121212;font-size:11px;line-height:17px;font-weight:500}
.ivd-ledger .items{background:#f2f2f2;padding:12px 32px 64px;border-top:1px solid #121212}.ivd-ledger .ir{padding:4px 0}
.ivd-ledger .it>.q{text-align:left}.ivd-ledger .ed:hover,.ivd-ledger .ed:focus-within{background:#fff!important}
.ivd-ledger .tots{display:flex;flex-direction:column;gap:2px;width:50%;margin-left:auto}
.ivd-ledger .big{display:flex;justify-content:space-between;align-items:flex-end;padding:20px 32px 22px;border-top:1px solid #121212;font-size:46px;line-height:50px;color:var(--a)}
.ivd-ledger .sp{min-height:24px}`;

export function ensureDocCss() {
  if (document.getElementById('ivd-css')) return;
  const st = document.createElement('style'); st.id = 'ivd-css'; st.textContent = DOC_CSS; document.head.appendChild(st);
}

// The document. kind: 'invoice' or 'receipt'. opts: { edit, logoUrl }.
export function docHTML(doc, kind = 'invoice', opts = {}) {
  const inv = doc.invoice, s = sellerOf(doc), c = doc.customer || { name: 'Customer' }, t = totals(inv), st = styleOf(inv);
  const E = !!opts.edit, receipt = kind === 'receipt', vatOn = Number(inv.vat_rate) > 0;
  const no = receipt ? String(inv.number || '').replace('INV', 'RCT') : inv.number || 'Draft';
  const title = receipt ? 'Receipt' : vatOn && s.vatNo ? 'Tax invoice' : 'Invoice';
  const accent = /^#[0-9a-f]{6}$/i.test(st.accent) ? st.accent : '#121212';
  const logo = (cls = '') => (st.logo ? `<span class="logo ${cls}">${opts.logoUrl ? `<img src="${esc(opts.logoUrl)}" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:inherit">` : esc(initialsOf(s.name))}</span>` : '');
  const ids = st.tin ? [s.rc && rcTxt(s.rc), s.tin && `TIN ${s.tin}`].filter(Boolean) : [];
  const custIds = st.tin ? [c.rc && rcTxt(c.rc), c.tin && `TIN ${c.tin}`].filter(Boolean) : [];
  const items = inv.items?.length ? inv.items : (E ? [{ desc: '', qty: 1, price: '' }] : []);
  const amt = (x) => (Number(x.qty) || 0) * (Number(x.price) || 0);
  const num = (v) => (v === '' || v == null ? '' : Number(v).toLocaleString('en-NG', { maximumFractionDigits: 2 }));
  const row = (x, i, cls = 'ir') => E
    ? `<div class="it ${cls} ed" data-item><span class="d"><input name="desc" value="${esc(x.desc || '')}" maxlength="160" placeholder="What you sold" aria-label="Item ${i + 1} description"></span><span class="q"><input name="qty" value="${esc(x.qty ?? '')}" inputmode="decimal" maxlength="9" aria-label="Quantity"></span><span class="p m2"><input name="price" value="${esc(num(x.price))}" inputmode="decimal" maxlength="16" placeholder="₦0" aria-label="Price"></span><b class="a">${NG(amt(x))}</b><button type="button" class="x" data-delitem aria-label="Remove item"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>`
    : `<div class="it ${cls}"><span class="d">${esc(x.desc || '')}</span><span class="q">${esc(qtyTxt(x.qty))}</span><span class="p m2">${NG(x.price)}</span><b class="a">${NG(amt(x))}</b></div>`;
  const add = E ? `<div class="add"><button type="button" data-additem><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>Add item</button><button type="button" class="ghost" data-saveditems>or pick from saved items</button></div>` : '';
  const tl = (k, v, b) => `<div class="tl">${b ? `<b>${k}</b><b>${v}</b>` : `<span class="m2">${k}</span><span>${v}</span>`}</div>`;
  const totRows = (rule) => [tl('Subtotal', NG(t.sub)), vatOn ? tl(`VAT (${Number(inv.vat_rate)}%)`, NG(t.vat)) : '', rule, tl('Total', NG(t.total), true),
    t.wht ? tl(`Less WHT (${Number(inv.wht_rate)}%)`, NG(-t.wht)) : '', t.paid ? tl(receipt ? 'Paid' : 'Paid so far', NG(-t.paid)) : '',
    t.wht || t.paid ? tl(receipt && !t.balance ? 'Balance' : 'Balance due', NG(t.balance), true) : ''].join('');
  const payLines = s.acct ? ['Bank transfer', `Bank: ${s.bank}`, `Account: ${s.acct} · ${s.acctName || s.name}`] : ['Bank details not added yet'];
  const lateTxt = st.late_fee ? `A 2% late fee applies if unpaid 14 days after the due date.` : '';
  const notesTxt = inv.terms ?? s.terms ?? '';
  const notes = E ? `<textarea data-notes name="terms" maxlength="600" placeholder="Thank you for your business!" aria-label="Notes">${esc(notesTxt)}</textarea>` : `<span style="white-space:pre-line">${esc(notesTxt || 'Thank you for your business!')}</span>`;
  const paidLine = receipt ? `Received ${short(inv.paid_at)}${inv.paid_ref ? ` · ref ${inv.paid_ref}` : ''}` : '';
  const head = (h, q = 'QTY', p = 'PRICE', a = 'AMOUNT', cls = 'k') => `<div class="it ih ${cls}"><span class="d">${h}</span><span class="q">${q}</span><span class="p">${p}</span><span class="a">${a}</span></div>`;
  const wrap = (cls, body) => `<div class="inv-doc ivd ivd-${cls}" style="--a:${accent}">${body}</div>`;

  if (st.layout === 'statement') {
    return wrap('statement', `<div style="display:flex;align-items:flex-start;gap:16px"><div class="col co"><span>${esc(s.name || 'Your business')}</span>${st.tin && s.rc ? `<span>RC: ${esc(String(s.rc).replace(/^RC\s*/i, ''))}</span>` : ''}${st.tin && s.tin ? `<span>TIN: ${esc(s.tin)}</span>` : ''}${s.address ? `<span>${esc(s.address.split(',').slice(0, 2).join(','))}</span>` : ''}</div><span class="sp"></span>${logo()}</div>
      <div class="two s11"><div class="col"><span class="k2">${title}</span><span style="height:6px"></span><span>${receipt ? 'Receipt' : 'Invoice'} no.: ${esc(no)}</span><span>Invoice date: ${short(inv.issue_date)}</span><span>${receipt ? esc(paidLine) : `Due date: ${short(inv.due_date)}`}</span>${s.acct && !receipt ? `<span>${esc(s.bank)}</span><span>${esc(s.acct)}</span>` : ''}${inv.po ? `<span>PO: ${esc(inv.po)}</span>` : ''}</div>
        <div class="col"><span class="k2">Recipient</span><span style="height:6px"></span><span>${esc(c.name || 'Customer')}</span>${c.attn ? `<span>${esc(c.attn)}</span>` : ''}${c.email ? `<span>${esc(c.email)}</span>` : ''}${c.address ? `<span>${esc(c.address)}</span>` : ''}${custIds.length ? `<span>${esc(custIds.join(' · '))}</span>` : ''}</div></div>
      <span class="sp" style="min-height:40px"></span><div class="rule" style="margin-top:0"></div>
      ${head('Item', 'Qty', 'Rate', 'Amount', 'k2')}<div data-items>${items.map((x, i) => row(x, i)).join('')}</div>${add}
      <div class="rule"></div><div class="tots">${totRows('')}</div>
      ${lateTxt ? `<p class="m2" style="margin-top:12px">${esc(lateTxt)}</p>` : ''}
      <span class="sp" style="min-height:40px"></span>
      <div class="foot s11"><div class="col m3">${s.email ? `<span>${esc(s.email)}</span>` : ''}${s.phone ? `<span>${esc(s.phone)}</span>` : ''}${ids.length ? `<span>${esc(ids.join(' · '))}</span>` : ''}</div><div class="col">${notes}${s.owner ? `<span>Issued by ${esc(s.owner)}</span>` : ''}</div></div>`);
  }
  if (st.layout === 'display') {
    return wrap('display', `<h1>${title}</h1>
      <div class="two s11"><div class="col"><span>${receipt ? 'Receipt' : 'Invoice'} no.: ${esc(no)}</span><span>Invoice date: ${short(inv.issue_date)}</span><span>${receipt ? esc(paidLine) : `Due date: ${short(inv.due_date)}`}</span>${s.acct && !receipt ? `<span>${esc(s.bank)}</span><span>${esc(s.acct)}</span>` : ''}</div><div class="col">${notes}${s.owner ? `<span>Issued by ${esc(s.owner)}</span>` : ''}</div></div>
      <span class="sp" style="min-height:64px"></span>
      ${head('Item', 'Qty', 'Rate', 'Amount', 'k2')}<div data-items>${items.map((x, i) => row(x, i)).join('')}</div>${add}
      <div class="rule"></div><div class="tots">${totRows('')}</div>
      ${lateTxt ? `<p class="m2" style="margin-top:12px">${esc(lateTxt)}</p>` : ''}
      <span class="sp" style="min-height:56px"></span>
      <div class="two s11"><div class="col"><span class="k2">Seller</span><span style="height:6px"></span><span>${esc(s.name || 'Your business')}</span>${st.tin && s.rc ? `<span>${esc(rcTxt(s.rc))}</span>` : ''}${st.tin && s.tin ? `<span>TIN: ${esc(s.tin)}</span>` : ''}${s.address ? `<span>${esc(s.address)}</span>` : ''}</div>
        <div class="col"><span class="k2">Recipient</span><span style="height:6px"></span><span>${esc(c.name || 'Customer')}</span>${c.attn ? `<span>${esc(c.attn)}</span>` : ''}${c.email ? `<span>${esc(c.email)}</span>` : ''}${c.address ? `<span>${esc(c.address)}</span>` : ''}${custIds.length ? `<span>${esc(custIds.join(' · '))}</span>` : ''}</div></div>
      <div class="foot s11">${logo() || '<span></span>'}<div class="col">${s.email ? `<span>${esc(s.email)}</span>` : ''}${s.phone ? `<span>${esc(s.phone)}</span>` : ''}</div></div>`);
  }
  if (st.layout === 'ledger') {
    return wrap('ledger', `<div class="co">${esc(s.name || 'Your business')}</div>
      <div class="row"><div class="col"><span>${short(inv.issue_date)}</span><span>${esc(c.name || 'Customer')}</span>${c.attn ? `<span>${esc(c.attn)}</span>` : ''}${inv.po ? `<span>PO ${esc(inv.po)}</span>` : ''}${custIds.length ? `<span>${esc(custIds.join(' · '))}</span>` : ''}</div><div class="col">${c.address ? String(c.address).split(',').map((l) => `<span>${esc(l.trim())}</span>`).join('') : ''}${c.email ? `<span>${esc(c.email)}</span>` : ''}</div></div>
      ${head('Service', 'Qty', 'Unit cost', 'Subtotal', '')}
      <div class="items"><div data-items>${items.map((x, i) => row(x, i)).join('')}</div>${add}</div>
      <div class="row" style="padding-top:20px;padding-bottom:28px"><div class="tots">${totRows('')}</div></div>
      <div class="row"><div class="col">${receipt ? `<span>${esc(paidLine)}</span>` : `<span>Payment terms&nbsp;&nbsp;Due ${short(inv.due_date)}</span>${s.acct ? `<span>Pay to&nbsp;&nbsp;${esc(`${s.bank} ${s.acct}`)}</span>` : ''}`}${lateTxt ? `<span class="m2">${esc(lateTxt)}</span>` : ''}</div><div class="col">${notes}</div></div>
      <div class="row"><div class="col">${s.address ? `<span>${esc(s.address)}</span>` : '<span></span>'}</div><div class="col">${s.email ? `<span>${esc(s.email)}</span>` : ''}${s.phone ? `<span>${esc(s.phone)}</span>` : ''}</div></div>
      ${st.tin && (s.tin || s.rc) ? `<div class="row"><div class="col"><span>${s.tin ? `TIN ${esc(s.tin)}` : ''}</span></div><div class="col"><span>${esc(rcTxt(s.rc))}</span></div></div>` : ''}
      <span class="sp"></span><div class="big"><span>${receipt ? 'RECEIPT' : 'INVOICE'}</span><span>${esc(String(no).replace(/^[A-Z]+-/, ''))}</span></div>`);
  }
  // Studio (default)
  const hdr = HEADERS[st.header];
  return wrap('studio', `${hdr ? `<div class="hd" style="background-image:url('${hdr.src}')" role="img" aria-label=""></div>` : ''}
    <div class="bd"><div class="top"><div class="col"><h1>${title.toUpperCase()}</h1><span class="no">${esc(no)}</span></div><span class="sp"></span>${logo()}</div>
    <div class="pts"><div class="col"><span class="k">From</span><b>${esc(s.name || 'Your business')}</b>${s.email ? `<span class="m2">${esc(s.email)}</span>` : ''}${s.address ? `<span class="m2">${esc(s.address)}</span>` : ''}${s.phone ? `<span class="m2">${esc(s.phone)}</span>` : ''}${ids.length ? `<span class="m2">${esc(ids.join(' · '))}</span>` : ''}</div>
      <div class="col"><span class="k">Bill to</span><b>${esc(c.name || 'Customer')}</b>${c.attn ? `<span class="m2">${esc(c.attn)}</span>` : ''}${c.email ? `<span class="m2">${esc(c.email)}</span>` : ''}${c.address ? `<span class="m2">${esc(c.address)}</span>` : ''}${custIds.length ? `<span class="m2">${esc(custIds.join(' · '))}</span>` : ''}</div>
      <div class="col dt"><span class="k">Issue date</span><b style="font-weight:500">${short(inv.issue_date)}</b><span style="height:6px"></span><span class="k">${receipt ? 'Paid' : 'Due date'}</span><b style="font-weight:500">${short(receipt ? inv.paid_at : inv.due_date)}</b>${inv.po ? `<span style="height:6px"></span><span class="k">PO number</span><b style="font-weight:500">${esc(inv.po)}</b>` : ''}</div></div>
    <div class="rule"></div>
    <div>${head('Description')}<div data-items>${items.map((x, i) => row(x, i)).join('')}</div>${add}</div>
    <div class="tots">${totRows('<div class="rule"></div>')}</div>
    <div class="col"><span class="k">${receipt ? 'Payment' : 'Payment details'}</span>${(receipt ? [paidLine] : payLines).map((l) => `<span class="m2">${esc(l)}</span>`).join('')}${lateTxt ? `<span class="m2">${esc(lateTxt)}</span>` : ''}</div>
    <div class="col"><span class="k">Notes</span><span class="m2">${notes}</span></div></div>`);
}

// Print or save as PDF in a new window, the 680px document scaled to fill an A4 page.
export function printDoc(doc, kind = 'invoice', opts = {}) {
  const w = window.open('', '_blank');
  if (!w) return false;
  const no = String(doc.invoice.number || 'Invoice');
  w.document.write(`<!doctype html><meta charset="utf-8"><title>${esc(kind === 'receipt' ? no.replace('INV', 'Receipt RCT') : no)}</title><style>@font-face{font-family:Calamantus;src:url(/fonts/Calamantus-Regular.woff2) format("woff2");font-weight:400}@font-face{font-family:Calamantus;src:url(/fonts/Calamantus-Medium.woff2) format("woff2");font-weight:500}@font-face{font-family:Calamantus;src:url(/fonts/Calamantus-SemiBold.woff2) format("woff2");font-weight:600}@page{size:A4;margin:0}body{margin:0}.inv-doc{zoom:1.1676;border:0!important;border-radius:0!important}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}${DOC_CSS}</style>${docHTML(doc, kind, opts)}`);
  w.document.close(); w.focus();
  const go = () => setTimeout(() => w.print(), 250);
  if (w.document.fonts?.ready) w.document.fonts.ready.then(go); else setTimeout(go, 600);
  return true;
}

// Fits the 680px document into its container, scaling down on narrow screens.
export function fitDoc(wrap) {
  if (!wrap) return;
  const doc = wrap.querySelector('.inv-doc'); if (!doc) return;
  const sc = Math.min(1, wrap.clientWidth / 680);
  doc.style.transformOrigin = '0 0'; doc.style.transform = sc < 1 ? `scale(${sc})` : '';
  wrap.style.height = `${doc.offsetHeight * sc}px`;
}

// A small, non-interactive thumbnail of a layout, for the style pickers.
export function thumbHTML(doc, style, w = 148, h = 92) {
  const sc = w / 680;
  return `<span class="ivt" style="display:block;position:relative;width:${w}px;height:${h}px;overflow:hidden;background:#ececee" aria-hidden="true"><span style="position:absolute;left:0;top:0;width:680px;transform:scale(${sc});transform-origin:0 0;pointer-events:none">${docHTML({ ...doc, invoice: { ...doc.invoice, style } })}</span></span>`;
}
