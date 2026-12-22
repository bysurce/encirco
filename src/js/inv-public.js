// encir.co/i/?t=… : the invoice a customer of an Encirco user opens from their email.
// Read-only, no sign-in. enc_invoice_public returns the document for a sent invoice (never a draft).
import cfg from './config.js';
import { docHTML, printDoc, fitDoc, totals, NG, short, esc, shortCo } from './inv-doc.js';

const $ = (s) => document.querySelector(s);
const fit = $('[data-fit]'), who = $('[data-who]'), btn = $('[data-print]');
const fail = (t) => { fit.innerHTML = `<p class="ip1-msg">${t}</p>`; who.innerHTML = '<b>Invoice</b><small>Not available</small>'; };
const token = new URLSearchParams(location.search).get('t') || '';

(async () => {
  if (!/^[0-9a-f]{24,64}$/i.test(token)) return fail('This link isn’t complete. Open it again from the email you received.');
  try {
    const hdr = cfg.key.startsWith('sb_') ? { apikey: cfg.key } : { apikey: cfg.key, Authorization: `Bearer ${cfg.key}` };
    const r = await fetch(`${cfg.url}/rest/v1/rpc/enc_invoice_public`, { method: 'POST', headers: { ...hdr, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_token: token }) });
    if (!r.ok) throw new Error(String(r.status));
    const doc = await r.json();
    if (!doc?.invoice) return fail('We couldn’t find this invoice. It may have been withdrawn. Reply to the email you received to ask the sender.');
    const inv = doc.invoice, t = totals(inv);
    const kind = inv.status === 'paid' ? 'receipt' : 'invoice';
    const seller = shortCo(doc.business?.name || '') || doc.owner?.workspace || doc.owner?.name || 'Your supplier';
    document.title = `${inv.number} from ${seller} | Encirco`;
    const line = inv.status === 'void' ? 'Cancelled by the sender' : inv.status === 'paid' ? `Paid in full · ${NG(t.paid)}` : `${NG(t.balance)} due ${short(inv.due_date)}`;
    who.innerHTML = `<b>${esc(inv.number)} from ${esc(seller)}</b><small>${esc(line)}</small>`;
    fit.innerHTML = docHTML(doc, kind);
    btn.hidden = false; btn.textContent = kind === 'receipt' ? 'Download receipt' : 'Download PDF';
    btn.addEventListener('click', () => { if (!printDoc(doc, kind)) window.print(); });
    const go = () => fitDoc(fit); requestAnimationFrame(go); addEventListener('resize', go); document.fonts?.ready.then(go);
  } catch { fail('We couldn’t load the invoice. Check your connection and reload the page.'); }
})();
