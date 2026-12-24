// encir.co/i/?t=… : the invoice a customer of an Encirco user opens from their email (Figma 668:730 pay page,
// 668:835 paying, 668:979 mobile). No sign-in. enc_invoice_public returns the document for a sent invoice.
// Paying is by bank transfer straight to the seller: Encirco shows the details and, when the customer taps
// "I've sent the money", tells the seller (enc_invoice_claim). Encirco never holds the money.
import cfg from './config.js';
import { madeWith } from './book-shared.js';
import { docHTML, printDoc, fitDoc, totals, NG, short, dm, esc, shortCo, styleOf, HEADERS, ensureDocCss } from './inv-doc.js';

const $ = (s) => document.querySelector(s);
const fit = $('[data-fit]'), bar = $('[data-bar]'), pane = $('[data-pay]'), bg = $('[data-bg]'), paper = $('[data-paper]');
const token = new URLSearchParams(location.search).get('t') || '';
const hdr = cfg.key.startsWith('sb_') ? { apikey: cfg.key } : { apikey: cfg.key, Authorization: `Bearer ${cfg.key}` };
const rpc = async (fn, body) => { const r = await fetch(`${cfg.url}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { ...hdr, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); const j = await r.json().catch(() => null); if (!r.ok) throw new Error(j?.message || String(r.status)); return j; };
const fail = (t) => { fit.innerHTML = `<p class="ip1-msg">${t}</p>`; };
const I = {
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  down: '<path d="M12 4v11M7.5 10.5L12 15l4.5-4.5M4 15v2a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3v-2"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  copy: '<rect x="8" y="8" width="13" height="13" rx="3.5"/><path d="M16 8V6.5A3.5 3.5 0 0 0 12.5 3h-6A3.5 3.5 0 0 0 3 6.5v6A3.5 3.5 0 0 0 6.5 16H8"/>',
  lock: '<rect x="4.5" y="10.5" width="15" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
};
const svg = (n, s = 16) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[n]}</svg>`;
// Printer, Encirco Icon/Printer (410:1882), filled.
const printer = '<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M20.1331 6.38H19.13V3.755C19.13 3.45664 19.0115 3.17049 18.8005 2.95951C18.5895 2.74853 18.3034 2.63 18.005 2.63H6.005C5.70664 2.63 5.42049 2.74853 5.20951 2.95951C4.99853 3.17049 4.88 3.45664 4.88 3.755V6.38H3.87688C2.3675 6.38 1.13 7.56125 1.13 9.005V16.505C1.13 16.8034 1.24853 17.0895 1.45951 17.3005C1.67049 17.5115 1.95664 17.63 2.255 17.63H4.88V20.255C4.88 20.5534 4.99853 20.8395 5.20951 21.0505C5.42049 21.2615 5.70664 21.38 6.005 21.38H18.005C18.3034 21.38 18.5895 21.2615 18.8005 21.0505C19.0115 20.8395 19.13 20.5534 19.13 20.255V17.63H21.755C22.0534 17.63 22.3395 17.5115 22.5505 17.3005C22.7615 17.0895 22.88 16.8034 22.88 16.505V9.005C22.88 7.56125 21.6425 6.38 20.1331 6.38ZM7.13 4.88H16.88V6.38H7.13V4.88ZM16.88 19.13H7.13V16.13H16.88V19.13ZM20.63 15.38H19.13V15.005C19.13 14.7066 19.0115 14.4205 18.8005 14.2095C18.5895 13.9985 18.3034 13.88 18.005 13.88H6.005C5.70664 13.88 5.42049 13.9985 5.20951 14.2095C4.99853 14.4205 4.88 14.7066 4.88 15.005V15.38H3.38V9.005C3.38 8.79875 3.605 8.63 3.87688 8.63H20.1331C20.405 8.63 20.63 8.79875 20.63 9.005V15.38ZM19.13 11.255C19.13 11.5517 19.042 11.8417 18.8772 12.0884C18.7124 12.335 18.4781 12.5273 18.204 12.6408C17.9299 12.7544 17.6283 12.7841 17.3374 12.7262C17.0464 12.6683 16.7791 12.5254 16.5693 12.3157C16.3596 12.1059 16.2167 11.8386 16.1588 11.5476C16.1009 11.2567 16.1307 10.9551 16.2442 10.681C16.3577 10.4069 16.55 10.1726 16.7966 10.0078C17.0433 9.84298 17.3333 9.755 17.63 9.755C18.0278 9.755 18.4094 9.91304 18.6907 10.1943C18.972 10.4756 19.13 10.8572 19.13 11.255Z"/></svg>';

(async () => {
  const mw = document.querySelector('.ip1-made'); if (mw) mw.outerHTML = madeWith('ip1-made');
  ensureDocCss();
  if (!/^[0-9a-f]{24,64}$/i.test(token)) return fail('This link isn’t complete. Open it again from the email you received.');
  let doc;
  try { doc = await rpc('enc_invoice_public', { p_token: token }); }
  catch { return fail('We couldn’t load the invoice. Check your connection and reload the page.'); }
  if (!doc?.invoice) return fail('We couldn’t find this invoice. It may have been withdrawn. Reply to the email you received to ask the sender.');
  const inv = doc.invoice, t = totals(inv), st = styleOf(inv), s = doc.seller || {};
  const kind = inv.status === 'paid' ? 'receipt' : 'invoice';
  const seller = shortCo(doc.business?.name || '') || doc.owner?.workspace || doc.owner?.name || 'Your supplier';
  const first = seller.split(/\s+/)[0];
  const ini = seller.split(/\s+/).filter((w) => /[a-z0-9]/i.test(w)).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
  document.title = `${inv.number} from ${seller} | Encirco`;
  const h = HEADERS[st.header];
  if (h) bg.style.setProperty('--ip1-bg', `url('${h.src}')`); else bg.classList.add('plain');
  fit.innerHTML = docHTML(doc, kind);
  const go = () => fitDoc(fit); requestAnimationFrame(go); addEventListener('resize', go); document.fonts?.ready.then(go);
  const open = inv.status === 'sent' && t.balance > 0;
  const chip = inv.status === 'void' ? '<span class="ip1-chip grey">Cancelled</span>' : inv.status === 'paid' ? '<span class="ip1-chip green">Paid</span>' : `<span class="ip1-chip">Due ${esc(dm(inv.due_date))}</span>`;
  const owe = inv.status === 'paid' ? t.paid : t.balance;
  bar.innerHTML = `<span class="lg">${esc(ini)}</span><span class="ar">${svg('arrow', 14)}</span><span class="nm"><b>${kind === 'receipt' ? 'Receipt' : 'Invoice'}</b><small>${esc(inv.number)}</small></span><span class="sp"></span><b class="am">${NG(owe)}</b>${chip}
    <button type="button" class="ib" data-dl aria-label="Download PDF" title="Download PDF">${svg('down')}</button><button type="button" class="ib" data-pr aria-label="Print" title="Print">${printer}</button>${open ? '<button type="button" class="pay" data-open aria-haspopup="dialog">Pay</button>' : ''}`;
  bar.hidden = false;
  bar.querySelector('[data-dl]').addEventListener('click', () => { if (!printDoc(doc, kind)) window.print(); });
  bar.querySelector('[data-pr]').addEventListener('click', () => { if (!printDoc(doc, kind)) window.print(); });
  if (!open) return;

  let tab = 'bank', done = false;
  const row = (k, v, copy) => `<div class="r"><span>${k}</span><b${copy ? ' class="big"' : ''}>${esc(v)}${copy ? `<button type="button" class="cp" data-copy="${esc(v)}" aria-label="Copy ${esc(k.toLowerCase())}">${svg('copy', 14)}</button>` : ''}</b></div>`;
  const paint = () => {
    pane.innerHTML = `<div class="hd"><h2 id="ip1-pay-h">Pay ${esc(seller)}</h2><button type="button" class="ib" data-close aria-label="Close">${svg('close')}</button></div>
      <div class="amt"><small>Amount due</small><b>${NG(t.balance)}</b><span>${esc(inv.number)} · due ${esc(short(inv.due_date))}</span></div>
      ${done ? `<div class="ok">${svg('check', 20)}<span><b>Thanks, we’ve told ${esc(seller)}</b><small>${esc(seller)} will check their account and email you a receipt once it’s confirmed.</small></span></div>` : `
      <div class="seg" role="tablist" aria-label="How to pay"><button type="button" role="tab" aria-selected="${tab === 'bank'}" data-tab="bank">Bank transfer</button><button type="button" role="tab" aria-selected="${tab === 'card'}" data-tab="card">Card</button></div>
      ${tab === 'card' ? `<p class="nt">${esc(seller)} hasn’t turned on card payments yet. Pay by bank transfer and tap “I’ve sent the money”.</p>`
        : s.account_no ? `<div class="box">${row('Bank', s.bank || '')}${row('Account number', s.account_no, true)}${row('Account name', s.account_name || seller)}${row('Transfer note', inv.number)}</div>
        <p class="nt">Add ${esc(inv.number)} as the transfer note. You will get a receipt by email once ${esc(seller)} confirms it.</p>
        <button type="button" class="go" data-claim>I’ve sent the money</button><p class="k-err" role="alert" data-err></p>`
        : `<p class="nt">${esc(seller)} hasn’t added bank details to this invoice. Reply to the email you received to ask how to pay.</p>`}
      <p class="sec">${svg('lock', 14)}You pay ${esc(seller)} directly. Encirco never holds your money.</p>`}`;
    pane.querySelector('[data-close]').addEventListener('click', close);
    pane.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => { tab = b.dataset.tab; paint(); pane.querySelector(`[data-tab="${tab}"]`)?.focus(); }));
    pane.querySelectorAll('[data-copy]').forEach((b) => b.addEventListener('click', async () => { try { await navigator.clipboard.writeText(b.dataset.copy); b.innerHTML = svg('check', 14); setTimeout(() => { b.innerHTML = svg('copy', 14); }, 1500); } catch { /* the number is on screen */ } }));
    pane.querySelector('[data-claim]')?.addEventListener('click', async (e) => {
      const b = e.currentTarget; b.disabled = true; b.setAttribute('aria-busy', 'true');
      try { await rpc('enc_invoice_claim', { p_token: token }); done = true; paint(); }
      catch (x) { b.disabled = false; b.removeAttribute('aria-busy'); pane.querySelector('[data-err]').textContent = /open for payment/.test(x.message) ? 'This invoice isn’t open for payment any more.' : 'That didn’t go through. Check your connection and try again.'; }
    });
  };
  const close = () => { pane.hidden = true; paper.classList.remove('dim'); bar.querySelector('[data-open]')?.focus(); };
  bar.querySelector('[data-open]').addEventListener('click', () => { paint(); pane.hidden = false; paper.classList.add('dim'); pane.querySelector('[data-close]').focus(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !pane.hidden) close(); });
  if (new URLSearchParams(location.search).get('pay') === '1') bar.querySelector('[data-open]').click();
})();
