// Company cost calculator (Figma W20). Same totals as the app: one all-in price; plans take 10% (Growth) or 20% (Scale) off it.
// Times match enc_filing_prices.typical_time, which the pricing page, dashboard and Compass also read.
(() => {
  const f = document.querySelector('[data-calc]'); if (!f) return;
  const N = (n) => '₦' + Math.round(n).toLocaleString('en-NG');
  const S = {
    company: { gov: 10000, fee: 37209, time: '2 to 5 working days to your certificate', need: 'company' },
    'business-name': { gov: 5000, fee: 32558, time: '1 to 3 working days to your certificate', need: 'business-name' },
    scuml: { gov: 0, fee: 51163, time: '3 to 5 working days to your certificate', need: 'scuml', govLabel: 'Government fee' },
    trademark: { gov: 12500, fee: 44186, time: '3 to 6 months to your certificate', need: 'trademark', govLabel: 'Registry fees' },
    'annual-returns': { gov: 5000, fee: 8000, time: '1 to 3 working days once filed', need: 'annual-returns' },
    'bank-account': { gov: 0, fee: 0, time: '1 to 3 days to your account number', need: 'bank' },
  };
  const num = (v) => Number(String(v).replace(/[^\d]/g, '')) || 0;
  const say = (n, t, bad) => { const m = f.querySelector(`[data-msg="${n}"]`); if (!m) return; m.dataset.def ??= m.textContent; m.textContent = t || m.dataset.def; m.classList.toggle('err', !!bad); f[n]?.setAttribute('aria-invalid', bad ? 'true' : 'false'); };
  function draw() {
    const k = f.svc.value, s = S[k], off = { growth: 0.1, scale: 0.2 }[f.plan.value] || 0;
    f.querySelectorAll('[data-only]').forEach((el) => { el.hidden = el.dataset.only !== k; });
    // One all-in price per service; the government fee is never shown on its own.
    let gov = s.gov, fee = s.fee; const rows = [];
    let invalid = false;
    if (k === 'company') {
      const raw = String(f.cap.value).trim(), cap = num(raw);
      const bad = !raw ? 'Enter the share capital.' : /[^\d,\s₦.]/.test(raw) ? 'Use numbers only, like 1,000,000.' : cap < 100000 ? 'CAC’s minimum share capital is ₦100,000.' : '';
      say('cap', bad, !!bad); invalid = !!bad;
      gov += 20000 * Math.max(0, Math.ceil((cap >= 100000 ? cap : 1000000) / 1000000) - 1);
    } else if (k === 'trademark') {
      const c = num(f.classes.value), bad = c < 1 || c > 45 ? 'Choose from 1 to 45 classes.' : '';
      say('classes', bad, !!bad); invalid = !!bad;
      const cc = Math.max(1, Math.min(45, c || 1)); fee = s.fee * cc; gov = 60000 + 50000 * (cc - 1) - fee - Math.round(fee * 0.075);
    } else if (k === 'annual-returns') {
      const y = num(f.years.value), bad = y < 1 ? 'Enter at least 1 year.' : y > 10 ? 'This calculator covers up to 10 years. For more, talk to us for a quote.' : '';
      say('years', bad, !!bad); invalid = !!bad;
      const yy = Math.max(1, Math.min(10, y || 1)); gov = s.gov * yy; fee = s.fee * yy;
    }
    const list = gov + fee + Math.round(fee * 0.075);
    // Plans: 10% (Growth) or 20% (Scale) off the full all-in price, the same as the app charges.
    const total = off && fee ? list - Math.round(list * off) : list;
    rows.push(['Price, all in', list]);
    if (list !== total) rows.push([`${f.plan.value === 'scale' ? 'Scale' : 'Growth'} discount`, total - list]);
    f.querySelector('[data-rows]').innerHTML = rows.map(([a, b]) => `<div class="p${b < 0 ? ' g' : ''}"><span>${a}</span><span>${b < 0 ? '−' + N(-b) : N(b)}</span></div>`).join('');
    f.querySelector('[data-total]').textContent = invalid ? '—' : total ? N(total) : 'Free';
    f.querySelector('[data-go]').toggleAttribute('aria-disabled', invalid);
    f.querySelector('[data-time]').textContent = s.time;
    f.querySelector('[data-go]').href = `/signup/?need=${s.need}`;
  }
  f.addEventListener('input', draw); f.addEventListener('change', draw);
  f.cap.addEventListener('blur', () => { const n = num(f.cap.value); f.cap.value = n ? n.toLocaleString('en-NG') : ''; draw(); });
  f.addEventListener('submit', (e) => e.preventDefault());
  draw();
})();
