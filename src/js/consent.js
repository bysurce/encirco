// Cookie consent: first-visit banner and the preferences window (Figma "Cookies · Banner" / "Cookies · Preferences").
// The choice is stored in this browser under the same key the Cookie policy page uses, and is published as
// window.encConsent plus a "consent:change" event so analytics or ad tags can wait for permission before loading.
(() => {
  const KEY = 'enc-cookie-prefs';
  const OPTIONAL = ['analytics', 'preferences', 'marketing'];
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; } };
  const write = (v) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch {} };
  const publish = (v) => {
    window.encConsent = { necessary: true, analytics: !!v?.analytics, preferences: !!v?.preferences, marketing: !!v?.marketing, decided: !!v };
    document.dispatchEvent(new CustomEvent('consent:change', { detail: window.encConsent }));
  };
  const save = (choices) => { const v = { ...choices, at: new Date().toISOString() }; write(v); publish(v); syncPolicyForm(v); };
  const ico = (name, size = 16) => `<i class="i${size === 16 ? '' : ' i-' + size}" style="--i:url(/assets/icons/${name}.svg)" aria-hidden="true"></i>`;
  const svg = (d) => `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const INFO = svg('<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>');
  const CLOSE = svg('<path d="M18 6 6 18M6 6l12 12"/>');

  // Keep the switches on the Cookie policy page in step with choices made here.
  function syncPolicyForm(v) {
    document.querySelectorAll('[data-cookie-prefs] input[type=checkbox]').forEach((c) => { if (c.name in v) c.checked = !!v[c.name]; });
  }

  // ---------- Banner ----------
  let banner;
  function showBanner() {
    if (banner) return;
    banner = document.createElement('section');
    banner.className = 'w-ck';
    banner.setAttribute('aria-label', 'Cookie consent');
    banner.innerHTML = `
      <div class="w-ck-h"><span class="ic">${ico('shield')}</span><h2>This website uses cookies</h2></div>
      <p>We use essential cookies to keep encir.co working and secure. With your OK, we also use analytics to improve the site. We never sell your data. Read our <a href="/cookies/">Cookie Policy</a>.</p>
      <div class="w-ck-b"><button type="button" class="w-btn w-btn-dark" data-ck="accept">Accept all</button><button type="button" class="w-btn w-btn-white" data-ck="reject">Reject all</button></div>
      <button type="button" class="w-ck-m" data-ck="manage">${ico('settings', 14)}Manage preferences</button>`;
    banner.addEventListener('click', (e) => {
      const a = e.target.closest('[data-ck]')?.dataset.ck;
      if (a === 'accept') { save({ analytics: true, preferences: true, marketing: true }); hideBanner(); }
      if (a === 'reject') { save({ analytics: false, preferences: false, marketing: false }); hideBanner(); }
      if (a === 'manage') openPrefs(e.target.closest('button'));
    });
    document.body.append(banner);
    requestAnimationFrame(() => banner.classList.add('in'));
  }
  function hideBanner() {
    if (!banner) return;
    const b = banner; banner = null;
    b.classList.remove('in');
    setTimeout(() => b.remove(), 250);
  }

  // ---------- Preferences window ----------
  const ROWS = [
    ['necessary', 'Strictly necessary', 'Sign-in, security, load balancing and remembering this choice. Always on.', ico('lock')],
    ['analytics', 'Analytics', 'Anonymous usage stats so we can see which pages help founders most.', INFO],
    ['preferences', 'Preferences', 'Remember your language, theme and recently viewed guides.', ico('settings')],
    ['marketing', 'Marketing', 'Measure our ads on Google, Meta and LinkedIn. Never sold to anyone.', ico('globe')],
  ];
  let modal, returnFocus;
  function openPrefs(from) {
    returnFocus = from || document.activeElement;
    // Until someone chooses, optional cookies start switched off.
    const cur = read() || {};
    modal = document.createElement('div');
    modal.className = 'w-ckm';
    modal.innerHTML = `
      <div class="w-ckm-p" role="dialog" aria-modal="true" aria-labelledby="ckm-t" aria-describedby="ckm-d">
        <header><div><h2 id="ckm-t">Cookie preferences</h2><p id="ckm-d">Choose what we can use. You can change this anytime from the footer.</p></div>
          <button type="button" class="x" data-ck="close" aria-label="Close">${CLOSE}</button></header>
        <ul>${ROWS.map(([k, t, d, ic]) => {
          const fixed = k === 'necessary', on = fixed || !!cur[k];
          return `<li><span class="ic">${ic}</span><span class="c"><span class="t">${t}${fixed ? '<span class="al">Always on</span>' : ''}</span><span class="d" id="ck-${k}">${d}</span></span>
            <button type="button" role="switch" class="sw" data-k="${k}" aria-checked="${on}" aria-label="${t}" aria-describedby="ck-${k}"${fixed ? ' disabled' : ''}></button></li>`;
        }).join('')}</ul>
        <footer><span class="nd">${ico('shield', 14)}NDPA &amp; GDPR compliant</span>
          <button type="button" class="w-btn w-btn-ghost" data-ck="reject">Reject all</button>
          <button type="button" class="w-btn w-btn-white" data-ck="save">Save choices</button>
          <button type="button" class="w-btn w-btn-dark" data-ck="accept">Accept all</button></footer>
      </div>`;
    const panel = modal.querySelector('[role=dialog]');
    const pick = () => Object.fromEntries(OPTIONAL.map((k) => [k, modal.querySelector(`[data-k="${k}"]`).getAttribute('aria-checked') === 'true']));
    modal.addEventListener('click', (e) => {
      if (e.target === modal) return closePrefs();
      const sw = e.target.closest('.sw:not([disabled])');
      if (sw) return sw.setAttribute('aria-checked', String(sw.getAttribute('aria-checked') !== 'true'));
      const a = e.target.closest('[data-ck]')?.dataset.ck;
      if (a === 'close') return closePrefs();
      if (a === 'accept') save({ analytics: true, preferences: true, marketing: true });
      if (a === 'reject') save({ analytics: false, preferences: false, marketing: false });
      if (a === 'save') save(pick());
      if (a) { closePrefs(); hideBanner(); }
    });
    modal.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.stopPropagation(); closePrefs(); }
      if (e.key !== 'Tab') return;
      const f = [...panel.querySelectorAll('button:not([disabled]), a[href]')];
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
    document.body.append(modal);
    document.documentElement.classList.add('w-ck-lock');
    requestAnimationFrame(() => { modal.classList.add('in'); modal.querySelector('.sw:not([disabled])').focus(); });
  }
  function closePrefs() {
    if (!modal) return;
    const m = modal; modal = null;
    m.classList.remove('in');
    document.documentElement.classList.remove('w-ck-lock');
    setTimeout(() => m.remove(), 200);
    if (returnFocus && document.contains(returnFocus)) returnFocus.focus();
  }

  // Footer "Cookie settings" (and any other [data-cookie-settings] button) reopens the window.
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-cookie-settings]');
    if (t) { e.preventDefault(); openPrefs(t); }
  });

  const saved = read();
  publish(saved);
  if (!saved) showBanner();
})();
