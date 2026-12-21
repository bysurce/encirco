// Business name checker (Figma W13). It checks a name against CAC's published naming rules in the browser.
// It cannot see the CAC register, so it never claims a name is free: the official search happens when you register.
(() => {
  const f = document.querySelector('[data-nc]'); if (!f) return;
  const out = f.querySelector('[data-res]');
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const svg = (d) => `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const OK = svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>'), WARN = svg('<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.5v.01"/>'), BAD = svg('<path d="M6 6l12 12M18 6L6 18"/>');
  const CONSENT = ['federal', 'national', 'government', 'state', 'nigeria', 'nigerian', 'bank', 'banking', 'insurance', 'assurance', 'holdings', 'trust', 'university', 'polytechnic', 'college', 'microfinance', 'mortgage', 'pharmacy', 'pharmaceutical', 'chartered', 'stock exchange', 'cooperative', 'investment', 'securities', 'oil', 'petroleum', 'gas', 'municipal', 'council', 'authority', 'commission', 'agency', 'bureau', 'police', 'army', 'navy', 'military', 'presidential', 'royal', 'kingdom', 'church', 'mosque', 'foundation'];
  const MISLEAD = ['efcc', 'cbn', 'cac', 'nnpc', 'nafdac', 'firs', 'inec', 'un ', 'united nations', 'african union', 'ecowas', 'interpol', 'official', 'ministry'];
  const OFFENSIVE = ['fuck', 'shit', 'bitch', 'idiot', 'scam', 'fraud', '419', 'yahoo boy'];
  const norm = (s) => s.toLowerCase().replace(/\b(limited|ltd|plc|nig(eria)?|enterprises?|ventures?|global|international|&|and|co)\b/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
  const words = (s) => ` ${s.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ')} `;
  const has = (list, s) => list.filter((w) => words(s).includes(` ${w.trim()} `) || (w.endsWith(' ') && words(s).includes(` ${w}`)));
  function check(raw, kind) {
    const name = raw.trim().replace(/\s+/g, ' ');
    const core = norm(name);
    const full = (kind === 'co' && !/\b(limited|ltd)\.?$/i.test(name) ? `${name} Limited` : name).toUpperCase();
    const consent = has(CONSENT, name), mislead = has(MISLEAD, name), rude = has(OFFENSIVE, name);
    const short = core.replace(/ /g, '').length < 3;
    const generic = core.split(' ').filter(Boolean).length < 2;
    const rows = [
      [rude.length ? 'bad' : 'ok', rude.length ? 'Offensive word' : 'No offensive words', rude.length ? 'CAC refuses offensive names. Remove it and check again.' : 'Checked against the CAC guidelines'],
      [mislead.length ? 'bad' : 'ok', mislead.length ? `Suggests a link to ${mislead.map((w) => w.trim().toUpperCase()).join(', ')}` : 'Nothing misleading', mislead.length ? 'Names that suggest a link to a government body are refused.' : 'No link to government bodies or public figures'],
      [consent.length ? 'warn' : 'ok', consent.length ? `Needs consent: ${consent.map((w) => w[0].toUpperCase() + w.slice(1)).join(', ')}` : 'No restricted words', consent.length ? 'CAC needs a letter from the right body for this word. Your agent tells you which.' : 'Words like Federal, Bank or Insurance need consent'],
      [short || generic ? 'warn' : 'ok', short ? 'Very short name' : generic ? 'Only one distinctive word' : 'Distinctive enough', short || generic ? 'Single common words are often taken. Adding a second word helps.' : 'Names with two distinctive words pass more often'],
      ['warn', 'Exact and similar names', 'This tool can’t see the CAC register. Your agent runs the official CAC search when you register, before anything is filed.'],
    ];
    const bad = rows.some((r) => r[0] === 'bad'), warns = rows.slice(0, 4).filter((r) => r[0] === 'warn').length;
    const base = name.replace(/\b(limited|ltd)\.?$/i, '').trim();
    const alts = [`${base} Global`, `${base} & Co`, base.split(' ').length > 1 ? `${base.split(' ').map((w) => w.slice(0, 4)).join('')}` : `${base} Group`].filter((a) => a.toLowerCase() !== base.toLowerCase());
    return { full, rows, bad, warns, alts, base };
  }
  function draw(r) {
    const head = r.bad ? [BAD, 'bad', `${esc(r.full)} breaks a CAC rule`] : r.warns ? [WARN, 'warn', `${esc(r.full)} needs a closer look`] : [OK, 'ok', `${esc(r.full)} passes CAC’s naming rules`];
    out.innerHTML = `<div class="l ${head[1]}"><div class="h">${head[0]}<b>${head[2]}</b></div>${r.rows.map(([t, a, b]) => `<div class="row ${t}">${t === 'ok' ? OK : t === 'bad' ? BAD : WARN}<span><b>${esc(a)}</b><small>${esc(b)}</small></span></div>`).join('')}</div>
      <div class="r"><b class="t">Register it with Encirco</b><p>Reserving the name with CAC is the first step of your registration, included in the price.</p><div class="p"><span>${f.kind.value === 'co' ? 'Limited company' : 'Business name'}, all in</span><span>${f.kind.value === 'co' ? '₦50,000' : '₦40,000'}</span></div>
      <a class="w-btn w-btn-acc w-btn-lg" href="/signup/?need=${f.kind.value === 'co' ? 'company' : 'business-name'}&amp;name=${encodeURIComponent(r.base)}">Register this name</a>
      <small>Or try one of these</small><div class="chips">${r.alts.map((a) => `<button type="button" data-alt="${esc(a)}">${esc(a)}</button>`).join('')}</div></div>`;
    out.hidden = false;
  }
  f.addEventListener('submit', (e) => { e.preventDefault(); const q = f.q.value.trim(); if (q.length < 2) { f.q.focus(); return; } draw(check(q, f.kind.value)); });
  out.addEventListener('click', (e) => { const b = e.target.closest('[data-alt]'); if (!b) return; f.q.value = b.dataset.alt; f.requestSubmit(); });
  f.querySelectorAll('[name=kind]').forEach((x) => x.addEventListener('change', () => { if (!out.hidden) f.requestSubmit(); }));
})();
