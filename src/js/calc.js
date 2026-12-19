// Company cost calculator (Figma W20). Same fees as the order summary in the app: government fees at cost,
// plan discount on Encirco's fee, and VAT at 7.5% on Encirco's fee.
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
    let gov = s.gov, fee = s.fee; const rows = [];
    if (k === 'company') { const cap = num(f.cap.value); if (cap > 1000000) { const duty = Math.round((cap - 1000000) * 0.0075); rows.push(['Stamp duty on share capital', duty]); gov += 0; rows.unshift(['CAC filing fee', s.gov]); gov += duty; } else rows.unshift(['CAC filing fee', s.gov]); }
    else if (k === 'trademark') { const c = Math.max(1, Math.min(10, num(f.classes.value) || 1)); gov = s.gov * c; fee = s.fee * c; rows.push([`${s.govLabel}${c > 1 ? `, ${c} classes` : ''}`, gov]); }
    else if (k === 'annual-returns') { const y = Math.max(1, Math.min(10, num(f.years.value) || 1)); gov = s.gov * y; fee = s.fee * y; rows.push([`CAC fee${y > 1 ? `, ${y} years` : ''}`, gov]); }
    else rows.push([s.govLabel || (k === 'bank-account' ? 'Bank fee' : 'CAC filing fee'), gov]);
    rows.push(['Encirco fee', fee]);
    // Growth: 10% off our fee and its VAT, the same as the app charges.
    const off = growth ? Math.round(fee * 0.1) : 0;
    if (off) rows.push(['Growth discount', -off]);
    const vat = growth ? Math.round((fee + Math.round(fee * 0.075)) * 0.9) - (fee - off) : Math.round(fee * 0.075);
    rows.push(['VAT 7.5%', vat]);
    const total = gov + fee - off + vat;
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
