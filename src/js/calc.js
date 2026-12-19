// Company cost calculator (Figma W20). Same totals as the app: one all-in price, Growth discount on our fee and its VAT.
(() => {
  const f = document.querySelector('[data-calc]'); if (!f) return;
  const N = (n) => '₦' + Math.round(n).toLocaleString('en-NG');
  const S = {
    company: { gov: 10000, fee: 37209, time: 'About 48 hours to your certificate', need: 'company' },
    'business-name': { gov: 5000, fee: 32558, time: 'About 3 days to your certificate', need: 'business-name' },
    scuml: { gov: 0, fee: 51163, time: '3 to 5 days to your certificate', need: 'scuml', govLabel: 'Government fee' },
    trademark: { gov: 12500, fee: 44186, time: '3 to 6 months to your certificate', need: 'trademark', govLabel: 'Registry fees' },
    'annual-returns': { gov: 5000, fee: 8000, time: '1 to 2 days once filed', need: 'annual-returns' },
    'bank-account': { gov: 0, fee: 0, time: '1 to 3 days to your account number', need: 'bank' },
  };
  const num = (v) => Number(String(v).replace(/[^\d]/g, '')) || 0;
  function draw() {
    const k = f.svc.value, s = S[k], growth = f.plan.value === 'growth';
    f.querySelectorAll('[data-only]').forEach((el) => { el.hidden = el.dataset.only !== k; });
    // One all-in price per service; the government fee is never shown on its own.
    let gov = s.gov, fee = s.fee; const rows = [];
    if (k === 'company') { const cap = num(f.cap.value); gov += 20000 * Math.max(0, Math.ceil((cap || 1000000) / 1000000) - 1); }
    else if (k === 'trademark') { const c = Math.max(1, Math.min(45, num(f.classes.value) || 1)); fee = s.fee * c; gov = 60000 + 50000 * (c - 1) - fee - Math.round(fee * 0.075); }
    else if (k === 'annual-returns') { const y = Math.max(1, Math.min(10, num(f.years.value) || 1)); gov = s.gov * y; fee = s.fee * y; }
    const list = gov + fee + Math.round(fee * 0.075);
    // Growth: 10% off our fee and its VAT, the same as the app charges.
    const total = growth ? gov + Math.round((fee + Math.round(fee * 0.075)) * 0.9) : list;
    rows.push(['Price, all in', list]);
    if (list !== total) rows.push(['Growth discount', total - list]);
    f.querySelector('[data-rows]').innerHTML = rows.map(([a, b]) => `<div class="p${b < 0 ? ' g' : ''}"><span>${a}</span><span>${b < 0 ? '−' + N(-b) : N(b)}</span></div>`).join('');
    f.querySelector('[data-total]').textContent = total ? N(total) : 'Free';
    f.querySelector('[data-time]').textContent = s.time;
    f.querySelector('[data-go]').href = `/signup/?need=${s.need}`;
  }
  f.addEventListener('input', draw); f.addEventListener('change', draw);
  f.cap.addEventListener('blur', () => { const n = num(f.cap.value); f.cap.value = n ? n.toLocaleString('en-NG') : ''; draw(); });
  f.addEventListener('submit', (e) => e.preventDefault());
  draw();
})();
