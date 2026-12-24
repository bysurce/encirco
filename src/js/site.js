(() => {
  const path = location.pathname;

  // ---------- Nav ----------
  document.querySelectorAll('[data-nav]').forEach((el) => {
    const keys = el.getAttribute('data-nav').split(' ');
    if (keys.some((k) => path.startsWith('/' + k))) el.setAttribute('aria-current', 'page');
  });

  const dds = [...document.querySelectorAll('[data-dd]')];
  const setDD = (dd, open) => {
    dd.toggleAttribute('data-open', open);
    dd.querySelector('button')?.setAttribute('aria-expanded', String(open));
  };
  const closeAll = (except) => dds.forEach((dd) => dd !== except && setDD(dd, false));
  const hoverable = window.matchMedia('(hover: hover) and (min-width: 1081px)');
  dds.forEach((dd) => {
    const btn = dd.querySelector('button');
    let t;
    btn.addEventListener('click', (e) => { e.stopPropagation(); const open = !dd.hasAttribute('data-open'); closeAll(dd); setDD(dd, open); });
    dd.addEventListener('mouseenter', () => { if (!hoverable.matches) return; clearTimeout(t); closeAll(dd); setDD(dd, true); });
    dd.addEventListener('mouseleave', () => { if (!hoverable.matches) return; t = setTimeout(() => setDD(dd, false), 120); });
    dd.addEventListener('focusout', (e) => { if (!dd.contains(e.relatedTarget)) setDD(dd, false); });
    dd.querySelector('.w-menu')?.addEventListener('click', (e) => e.stopPropagation());
  });
  document.addEventListener('click', () => closeAll());

  const nav = document.querySelector('[data-wnav]');
  const burger = nav?.querySelector('.w-burger');
  const setMenu = (open) => {
    if (!burger) return;
    if (open) nav.style.setProperty('--mnav-top', Math.max(0, Math.round(nav.getBoundingClientRect().bottom)) + 'px');
    nav.toggleAttribute('data-menu', open);
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    document.documentElement.style.overflow = open ? 'hidden' : '';
  };
  // Phones (Figma WM2): each accordion shows the same items as the desktop menu, with icons, notes and the feature card.
  nav?.querySelectorAll('.w-mnav details').forEach((d, i) => {
    const src = nav.querySelectorAll('.w-dd .w-menu')[i];
    if (!src) return;
    const body = document.createElement('div'); body.className = 'w-mnav-b';
    src.querySelectorAll('.w-menu-b > *, .w-menu-f').forEach((n) => body.appendChild(n.cloneNode(true)));
    body.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'));
    d.querySelectorAll(':scope > a').forEach((a) => a.remove());
    d.appendChild(body);
  });
  nav?.querySelectorAll('.w-mnav details').forEach((d) => d.addEventListener('toggle', () => { if (d.open) nav.querySelectorAll('.w-mnav details').forEach((o) => { if (o !== d) o.open = false; }); }));
  burger?.addEventListener('click', () => setMenu(!nav.hasAttribute('data-menu')));
  nav?.querySelectorAll('.w-mnav a').forEach((a) => a.addEventListener('click', () => setMenu(false)));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { closeAll(); setMenu(false); } });

  // ---------- Clean URLs: in-page links scroll to their section without adding #… to the address ----------
  const initialHash = decodeURIComponent(location.hash.slice(1));
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const goTo = (id, smooth) => {
    const t = id && document.getElementById(id);
    if (!t) return false;
    t.scrollIntoView({ behavior: smooth && !calm ? 'smooth' : 'auto', block: 'start' });
    if (!t.matches('a,button,input,select,textarea,[tabindex]')) t.setAttribute('tabindex', '-1');
    t.focus({ preventScroll: true });
    return true;
  };
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href*="#"]');
    if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target === '_blank') return;
    const u = new URL(a.href, location.href);
    if (u.origin !== location.origin || u.pathname !== location.pathname || u.search !== location.search || !u.hash) return;
    if (goTo(decodeURIComponent(u.hash.slice(1)), true)) e.preventDefault();
  }, true); // capture: the nav menus stop click propagation
  if (initialHash) {
    // Arrived with a section link (e.g. /pricing/#filings): drop the fragment, then jump once the layout has settled.
    history.replaceState(null, '', location.pathname + location.search);
    if (document.readyState === 'complete') goTo(initialHash, false);
    else addEventListener('load', () => goTo(initialHash, false), { once: true });
  }

  // ---------- Home: sticky product scroll ("What you can do", Encircode) ----------
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const desktop = window.matchMedia('(min-width: 961px)');
  document.querySelectorAll('[data-scrolly]').forEach((root) => {
    const items = [...root.querySelectorAll('.w-split-p > .w-pt')];
    if (!items.length) return;
    items.forEach((it) => { const b = document.createElement('span'); b.className = 'bar'; b.setAttribute('aria-hidden', 'true'); it.prepend(b); });
    const first = root.querySelector('[data-state-img]');
    const cap = root.querySelector('[data-state-cap]');
    // One stacked image per state, cross-faded.
    let imgs = [];
    if (first) {
      imgs = items.map((it, i) => {
        if (i === 0) { first.classList.add('on'); return first; }
        const im = new Image();
        im.src = it.dataset.img; im.alt = it.dataset.alt || ''; im.loading = 'lazy'; im.decoding = 'async';
        im.width = first.width; im.height = first.height;
        im.setAttribute('aria-hidden', 'true');
        first.parentElement.append(im);
        return im;
      });
    }
    let active = -1;
    const set = (i) => {
      if (i === active) return;
      active = i;
      items.forEach((x, j) => {
        x.classList.toggle('on', j === i);
        x.querySelector('h3 button')?.setAttribute('aria-pressed', String(j === i));
      });
      imgs.forEach((im, j) => { im.classList.toggle('on', j === i); if (j === i) { im.removeAttribute('aria-hidden'); im.loading = 'eager'; } else im.setAttribute('aria-hidden', 'true'); });
      if (cap && items[i].dataset.cap) {
        cap.classList.add('swap');
        setTimeout(() => { cap.textContent = items[i].dataset.cap; cap.classList.remove('swap'); }, reduce ? 0 : 180);
      }
    };
    set(0);
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        if (!desktop.matches) {
          items.forEach((x) => x.style.removeProperty('--p'));
          // Without a pinned screen there is nothing to switch, so show every point as active.
          if (!imgs.length) { items.forEach((x) => x.classList.add('on')); active = -1; }
          return;
        }
        const mid = innerHeight * 0.5;
        let best = 0, dist = Infinity;
        items.forEach((x, j) => {
          const r = x.getBoundingClientRect();
          const d = Math.abs(r.top + r.height / 2 - mid);
          if (d < dist) { dist = d; best = j; }
          x.style.setProperty('--p', Math.min(1, Math.max(0, (mid - r.top) / r.height)).toFixed(3));
        });
        set(best);
      });
    };
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', onScroll);
    onScroll();
    items.forEach((it, i) => it.querySelector('h3 button')?.addEventListener('click', () => {
      if (desktop.matches) {
        const r = it.getBoundingClientRect();
        scrollTo({ top: scrollY + r.top + r.height / 2 - innerHeight / 2, behavior: reduce ? 'auto' : 'smooth' });
      }
      set(i);
    }));
  });

  // ---------- Nav state on scroll ----------
  if (nav) {
    const mark = () => nav.toggleAttribute('data-scrolled', scrollY > 8);
    addEventListener('scroll', mark, { passive: true });
    mark();
  }

  // ---------- Page load: hero words slide up one after another, then the rest of the hero fades in ----------
  const hero = document.querySelector('.w1-hero, .w-hero');
  if (hero && !reduce) {
    const h1 = hero.querySelector('.w1-h1, h1');
    let n = 0;
    if (h1 && !h1.dataset.split) {
      h1.dataset.split = '1';
      const words = (node) => [...node.childNodes].forEach((c) => {
        if (c.nodeType === 3) {
          const frag = document.createDocumentFragment();
          c.textContent.split(/(\s+)/).forEach((w) => {
            if (!w) return;
            if (/^\s+$/.test(w)) { frag.append(document.createTextNode(' ')); return; }
            const o = document.createElement('span'); o.className = 'wd';
            const i = document.createElement('span'); i.textContent = w; i.style.setProperty('--d', `${120 + n++ * 55}ms`);
            o.append(i); frag.append(o);
          });
          c.replaceWith(frag);
        } else if (c.nodeType === 1 && c.tagName !== 'BR') words(c);
      });
      h1.classList.add('w1-h1'); words(h1);
    }
    const after = 120 + Math.min(n, 8) * 55 + 100;
    [...hero.children].filter((el) => el !== h1).forEach((el, i) => { el.classList.add('ld'); if (el.matches('.w1-shot, .w-hero-v')) el.classList.add('ld-s'); el.style.setProperty('--d', `${(el.matches('.w1-mcp') ? 0 : after) + i * 90}ms`); });
    requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.remove('pre')));
  } else document.documentElement.classList.remove('pre');

  // ---------- Reveals ----------
  if (!reduce && 'IntersectionObserver' in window && document.body.classList.contains('w')) {
    const groups = [
      ['.w-hero-t > *', 0, 90], ['.w-hero-v', 'rv-r', 0], ['.w-logos > p', 0, 0], ['.w-logos-row > *', 0, 70],
      ['.w-center > *', 0, 80], ['.w-intro > *', 0, 80], ['.w-split-v', 'rv-s', 0],
      ['.w-faq-l > *', 0, 80], ['.w-faq-r details', 0, 50],
      ['.w-nl > :not(.globe)', 0, 80],
      ['.w-phero > *', 0, 80], ['.w-plan', 0, 100], ['.w-ent', 0, 0], ['.w-fp .head > *', 0, 80], ['.w-table-wrap', 0, 0], ['.w-fp .note', 0, 0],
      ['.w-inc > div', 0, 70], ['.w-cta-t > *', 0, 100],
      ['.w-bhero > *', 0, 80], ['.w-bfeat', 0, 0], ['.w-bgrid > .w-card', 0, 90], ['.w-ahead > *', 0, 70], ['.w-acover', 'rv-s', 0],
      ['.w-dhead', 0, 0], ['.w-dmain > *', 0, 30], ['.w-lhead > *', 0, 70],
      ['.w1-logos', 0, 0], ['.w1-ov article', 0, 110], ['.w1-reviews > h2', 0, 0], ['.w1-reviews > .w1-btns', 0, 0], ['.w1-reviews .col', 0, 120], ['.w1-reviews > .w1-btn', 0, 0],
      ['.w1-simple > *', 0, 80], ['.w1-simple .cards > div', 0, 90], ['.w1-hl article', 'rv-s', 120],
      ['.w-foot-cta > *', 0, 100],
      // Everything else in a section rises in too, one after another, unless something inside already does
      ['main section:not(.w1-hero):not(.w-hero) > *', 0, 70], ['.w-foot-cols > div', 0, 60], ['.w-foot-soc .banks img', 0, 60],
    ];
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    const watch = () => groups.forEach(([sel, extra, step]) => {
      document.querySelectorAll(sel).forEach((el, i) => {
        if (el.classList.contains('rv') || el.closest('.rv') || el.querySelector('.rv') || el.closest('.w1-hero, .w-hero')) return;
        el.classList.add('rv'); if (extra) el.classList.add(extra);
        el.style.setProperty('--d', Math.min(el.parentElement ? [...el.parentElement.children].indexOf(el) : i, 6) * step + 'ms');
        io.observe(el);
      });
    });
    document.documentElement.classList.add('anim');
    watch();
    document.addEventListener('content:updated', watch);
  }

  // ---------- Tabs, copy ----------
  document.querySelectorAll('[data-tabs]').forEach((group) => {
    const tabs = [...group.querySelectorAll('[role=tab]')];
    tabs.forEach((tab) => tab.addEventListener('click', () => {
      tabs.forEach((t) => {
        const on = t === tab;
        t.setAttribute('aria-selected', String(on));
        const panel = document.getElementById(t.getAttribute('aria-controls'));
        if (panel) panel.hidden = !on;
      });
    }));
  });
  document.querySelectorAll('[data-copy]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const target = document.querySelector(btn.getAttribute('data-copy'));
      try { await navigator.clipboard.writeText(target.innerText.trim()); } catch {}
      const label = [...btn.childNodes].find((n) => n.nodeType === 3 && n.textContent.trim());
      if (!label) return;
      const prev = label.textContent; label.textContent = 'Copied';
      setTimeout(() => (label.textContent = prev), 1400);
    });
  });

  // ---------- Pricing billing toggle ----------
  document.querySelectorAll('[data-billing]').forEach((seg) => {
    const btns = [...seg.querySelectorAll('button')];
    btns.forEach((b) => b.addEventListener('click', () => {
      btns.forEach((x) => x.setAttribute('aria-selected', String(x === b)));
      const p = b.dataset.period;
      document.querySelectorAll('[data-' + p + ']').forEach((el) => (el.textContent = el.dataset[p]));
    }));
  });

  // ---------- Docs ----------
  const docs = document.querySelector('[data-docpage]');
  if (docs) {
    document.querySelector(`[data-dside] [data-page="${docs.dataset.docpage}"]`)?.setAttribute('aria-current', 'page');
    const side = document.querySelector('[data-dside]');
    side?.querySelector('.w-dmenu')?.addEventListener('click', (e) => {
      const open = !side.hasAttribute('data-open');
      side.toggleAttribute('data-open', open);
      e.currentTarget.setAttribute('aria-expanded', String(open));
    });
    const search = document.querySelector('[data-docsearch]');
    document.addEventListener('keydown', (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); search?.focus(); }
    });
    // Simple in-page search: jump to the first heading or paragraph that matches.
    search?.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      const q = search.value.trim().toLowerCase();
      if (!q) return;
      const hit = [...document.querySelectorAll('.w-dmain h2, .w-dmain h3, .w-dmain p, .w-dmain li, .w-dmain td')].find((n) => n.textContent.toLowerCase().includes(q));
      if (hit) { hit.scrollIntoView({ behavior: 'smooth', block: 'center' }); hit.animate?.([{ background: '#f5f8ff' }, { background: 'transparent' }], { duration: 1600 }); }
    });
  }

  // On-this-page scroll spy (docs + legal)
  const toc = [...document.querySelectorAll('.w-toc-in a')];
  if (toc.length && 'IntersectionObserver' in window) {
    const targets = toc.map((a) => document.querySelector(a.getAttribute('href'))).filter(Boolean);
    const set = (id) => toc.forEach((a) => a.classList.toggle('on', a.getAttribute('href') === '#' + id));
    set(targets[0]?.id);
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) set(e.target.id); }), { rootMargin: '-90px 0px -70% 0px' });
    targets.forEach((t) => io.observe(t));
  }

  // ---------- Legal ----------
  const legal = document.querySelector('[data-legalpage]');
  if (legal) document.querySelector(`[data-legal="${legal.dataset.legalpage}"]`)?.setAttribute('aria-current', 'page');
  const prefs = document.querySelector('[data-cookie-prefs]');
  if (prefs) {
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem('enc-cookie-prefs') || '{}'); } catch {}
    prefs.querySelectorAll('input[type=checkbox]').forEach((c) => {
      if (c.name in saved) c.checked = Boolean(saved[c.name]);
      c.addEventListener('change', () => {
        const v = Object.fromEntries([...prefs.querySelectorAll('input[type=checkbox]')].map((x) => [x.name, x.checked]));
        try { localStorage.setItem('enc-cookie-prefs', JSON.stringify(v)); } catch {}
      });
    });
  }

  // ---------- Blog filter ----------
  document.querySelectorAll('[data-filter]').forEach((group) => {
    const btns = [...group.querySelectorAll('button')];
    const empty = document.querySelector('.w-empty[hidden], .w-empty');
    let current = 'all';
    const apply = (cat) => {
      current = btns.some((b) => b.dataset.cat === cat) ? cat : 'all';
      btns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.cat === current)));
      let shown = 0;
      document.querySelectorAll('[data-posts] [data-cat]').forEach((el) => {
        const on = current === 'all' || el.dataset.cat === current;
        el.hidden = !on;
        el.closest('section')?.toggleAttribute('data-filtered', true);
        if (on) shown++;
      });
      if (empty) empty.hidden = shown > 0;
    };
    // Each category has its own address: /blog/guides/, /blog/tax/ …
    const url = (cat) => (cat === 'all' ? '/blog/' : `/blog/${cat}/`);
    btns.forEach((b) => b.addEventListener('click', () => { apply(b.dataset.cat); history.replaceState(null, '', url(current)); }));
    document.querySelector('[data-reset]')?.addEventListener('click', () => { apply('all'); history.replaceState(null, '', '/blog/'); });
    document.addEventListener('content:updated', () => apply(current));
    const fromPath = location.pathname.split('/').filter(Boolean)[1];
    if (initialHash && btns.some((b) => b.dataset.cat === initialHash)) { apply(initialHash); history.replaceState(null, '', url(current)); }
    else if (fromPath) apply(fromPath);
  });
})();
