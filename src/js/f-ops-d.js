// Admin · Discount codes. Admins and finance issue codes; customers and marketers enter one on Review and pay.
// Codes live in enc_discount_codes; each use is an enc_discount_redemptions row, written when payment is requested
// (supabase/migrations/20261221210000_discount_codes.sql).
import { FLOW_ROUTES } from './flows.js';
import { opsKit } from './f-ops.js';

const { B, $, C, sb, esc, di, money, friendly, shell, view, head, kpi, tbl, td, audit, short, N, hasRole } = opsKit;

const SERVICES = [['company', 'Limited company'], ['business-name', 'Business name'], ['scuml', 'SCUML'], ['trademark', 'Trademark'], ['annual-returns', 'Annual returns'], ['plans', 'Plans (Growth, Scale)']];
const off = (c) => (c.kind === 'percent' ? `${c.value}% off` : `${money(c.value)} off`);
const live = (c) => c.active && (!c.ends_at || new Date(c.ends_at) > new Date()) && (!c.starts_at || new Date(c.starts_at) <= new Date());
const pill = (c, used) => {
  if (!c.active) return '<span class="opp-pl">Turned off</span>';
  if (c.ends_at && new Date(c.ends_at) < new Date()) return '<span class="opp-pl">Expired</span>';
  if (c.max_uses && used >= c.max_uses) return '<span class="opp-pl">Used up</span>';
  if (c.starts_at && new Date(c.starts_at) > new Date()) return '<span class="opp-pl b">Starts later</span>';
  return '<span class="opp-pl g">Live</span>';
};

async function list() {
  const [cs, rs] = await Promise.all([
    sb.from('enc_discount_codes').select('*').order('created_at', { ascending: false }).limit(500),
    sb.from('enc_discount_redemptions').select('code_id, amount_ngn').limit(10000),
  ]);
  if (cs.error) throw cs.error;
  const codes = cs.data || [], reds = rs.data || [];
  const used = (id) => reds.filter((r) => r.code_id === id);
  const can = hasRole('finance');
  const rows = codes.map((c) => { const u = used(c.id); return `<tr>${td(`<b class="mono">${esc(c.code)}</b>${c.note ? `<br><small>${esc(c.note)}</small>` : ''}`)}${td(esc(off(c)))}${td(esc(c.applies_to?.length ? c.applies_to.map((s) => (SERVICES.find((x) => x[0] === s) || [s, s])[1]).join(', ') : 'Every service'), 'hm')}${td(`${N(u.length)}${c.max_uses ? ` of ${N(c.max_uses)}` : ''}${u.length ? `<br><small>${money(u.reduce((a, r) => a + r.amount_ngn, 0))} given</small>` : ''}`)}${td(c.ends_at ? `Until ${short(c.ends_at)}` : 'No end date', 'hm')}${td(pill(c, u.length))}${td(can ? `<button class="b b-line b-sm" type="button" data-opd="toggle" data-id="${c.id}" data-v="${c.active ? '0' : '1'}">${c.active ? 'Turn off' : 'Turn on'}</button>` : '')}</tr>`; });
  const today = new Date().toISOString().slice(0, 10);
  shell('discounts', [['Discount codes']], `${head('Discount codes', 'Codes customers and marketers enter on Review and pay. The discount comes off the all-in price.')}
    <div class="op-kpis">${kpi('Live codes', N(codes.filter(live).length), `${N(codes.length)} in total`)}${kpi('Times used', N(reds.length), 'Counted when payment is requested')}${kpi('Discount given', money(reds.reduce((a, r) => a + r.amount_ngn, 0)), 'Across all codes')}</div>
    ${can ? `<form class="op-card" data-opdform novalidate style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:14px;align-items:end;margin-bottom:16px">
      <div class="op-form"><label for="opd-c">Code</label><div class="op-in"><input id="opd-c" name="code" required maxlength="24" placeholder="LAUNCH20" style="text-transform:uppercase" autocomplete="off"></div></div>
      <div class="op-form"><label for="opd-k">Discount</label><div class="op-in" style="display:flex;gap:8px"><select id="opd-k" name="kind" style="max-width:110px"><option value="percent">% off</option><option value="amount">₦ off</option></select><input name="value" type="number" min="1" required placeholder="20" aria-label="Amount"></div></div>
      <div class="op-form"><label for="opd-s">Applies to</label><div class="op-in"><select id="opd-s" name="applies"><option value="">Every service</option>${SERVICES.map(([k, t]) => `<option value="${k}">${t} only</option>`).join('')}</select></div></div>
      <div class="op-form"><label for="opd-m">Most uses (optional)</label><div class="op-in"><input id="opd-m" name="max" type="number" min="1" placeholder="No limit"></div></div>
      <div class="op-form"><label for="opd-e">Ends on (optional)</label><div class="op-in"><input id="opd-e" name="ends" type="date" min="${today}"></div></div>
      <div class="op-form"><label for="opd-n">Note (optional)</label><div class="op-in"><input id="opd-n" name="note" maxlength="200" placeholder="Who it’s for"></div></div>
      <label style="display:flex;gap:8px;align-items:center;font-size:13px"><input type="checkbox" name="once" checked>One use per customer</label>
      <div><button class="b b-blue b-sm" type="submit">Create code</button></div>
      <p class="opp-msg" data-opderr hidden style="grid-column:1/-1"></p></form>` : ''}
    ${tbl([['Code'], ['Discount'], ['Applies to', 'hm'], ['Used'], ['Valid', 'hm'], ['Status'], ['']], rows, `<div class="op-ban grey">${di('info', 16)}<span>No codes yet.${can ? ' Create one above, then share it.' : ''}</span></div>`)}`);
}

FLOW_ROUTES.unshift([/^\/dashboard\/ops\/discounts\/?$/, () => view('discounts', list), 'more']);

const onD = () => /\/dashboard\/ops\/discounts\b/.test(location.pathname);
document.addEventListener('submit', async (e) => {
  const fm = e.target; if (!fm.matches?.('form[data-opdform]') || !onD()) return;
  e.preventDefault();
  const er = $('[data-opderr]'), say = (m) => { er.textContent = m; er.hidden = !m; };
  const code = fm.code.value.trim().toUpperCase().replace(/\s+/g, '-'), value = Number(fm.value.value), kind = fm.kind.value;
  if (!/^[A-Z0-9-]{3,24}$/.test(code)) return say('Codes are 3 to 24 letters, numbers or dashes.');
  if (!value || value < 1 || (kind === 'percent' && value > 100)) return say(kind === 'percent' ? 'Enter a percentage from 1 to 100.' : 'Enter an amount in naira.');
  const row = { code, kind, value, applies_to: fm.applies.value ? [fm.applies.value] : [], max_uses: Number(fm.max.value) || null, once_per_customer: fm.once.checked, ends_at: fm.ends.value ? new Date(`${fm.ends.value}T23:59:59+01:00`).toISOString() : null, note: fm.note.value.trim() || null };
  const btn = $('button[type=submit]', fm); btn.disabled = true;
  const { error } = await sb.from('enc_discount_codes').insert(row);
  btn.disabled = false;
  if (error) return say(/duplicate|unique/i.test(error.message) ? 'That code already exists.' : friendly(error));
  await audit(`Created discount code ${code} (${off(row)})`, null, code);
  C().toast(`Code ${code} created.`); C().render?.();
});
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-opd]'); if (!b || !onD()) return;
  b.disabled = true;
  const on = b.dataset.v === '1';
  const { data, error } = await sb.from('enc_discount_codes').update({ active: on }).eq('id', b.dataset.id).select('code').single();
  if (error) { b.disabled = false; return C().toast(friendly(error)); }
  await audit(`Discount code ${data.code} turned ${on ? 'on' : 'off'}`, null, data.code);
  C().toast(`${data.code} turned ${on ? 'on' : 'off'}.`); C().render?.();
});
