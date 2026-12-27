// Admin · Pitch deck. The unlisted deck at encir.co/deck (src/pages/deck/). Admins and content admins upload a new
// PDF here: the browser turns each page into a slide image (pdf.js), then writes 01.webp…NN.webp, og.jpg (the share
// preview), deck.pdf and manifest.json to the private "deck" storage bucket. enc-deck serves them; the link never
// changes. The deck is never stored in the (public) code repository.
import { FLOW_ROUTES } from './flows.js';
import { opsKit } from './f-ops.js';

const { B, $, C, sb, esc, di, friendly, shell, view, head, kpi, audit, N, isAdmin, hasRole } = opsKit;
const LINK = 'https://encir.co/deck';
const PDFJS = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
const MAX_MB = 30, MAX_PAGES = 60;
const canEdit = () => hasRole('content');
const onK = () => /\/dashboard\/ops\/deck\b/.test(location.pathname);

const CSS = '.opk{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);gap:16px;align-items:start}.opk img{display:block;width:100%;height:auto;aspect-ratio:16/9;border-radius:8px;background:var(--ln)}.opk-ln{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px}.opk-up{display:flex;flex-direction:column;gap:12px}.opk-up input[type=file]{font-size:13px}.opk-pr{height:6px;border-radius:3px;background:var(--ln);overflow:hidden}.opk-pr i{display:block;height:100%;width:0;background:#0066ff;transition:width .2s}.opk-st{font-size:13px;color:var(--f);margin:0}.opk-th{display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:8px;margin-top:16px}.opk-th img{border-radius:4px}@media (max-width:900px){.opk{grid-template-columns:1fr}}';
function css() { if (document.getElementById('op-deck-css')) return; const st = document.createElement('style'); st.id = 'op-deck-css'; st.textContent = CSS; document.head.append(st); }
const when = (t) => (t ? new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Lagos' }) : 'Not recorded');

async function page() {
  css();
  const [m, cnt] = await Promise.all([
    fetch('/deck/f/manifest.json', { cache: 'no-store' }).then((r) => r.json()).catch(() => ({ pages: 0 })),
    sb.from('enc_page_counts').select('views, updated_at').eq('key', 'deck').maybeSingle(),
  ]);
  const views = Number(cnt.data?.views) || 0, pages = Number(m.pages) || 0, v = encodeURIComponent(m.updated_at || '');
  const slide = (i) => `/deck/f/${String(i).padStart(2, '0')}.webp${v ? `?v=${v}` : ''}`;
  shell('deck', [['Pitch deck']], `${head('Pitch deck', 'The deck at encir.co/deck. It isn’t linked anywhere on the site and is hidden from Google, so only people with the link see it.')}
    <div class="op-kpis">${kpi('Viewed by', N(views), views === 1 ? 'person' : 'people, each browser counted once')}${kpi('Slides', N(pages), esc(m.pdf_name || ''))}${kpi('Last updated', esc(when(m.updated_at)), 'Upload a new PDF to replace it')}</div>
    <div class="opk">
      <div class="op-card">
        ${pages ? `<img src="${slide(1)}" alt="Slide 1 of the current deck">` : '<p class="op-empty">No deck uploaded yet.</p>'}
        <div class="opk-ln">
          <a class="b b-blue b-sm" href="/deck" target="_blank" rel="noopener">Open the deck</a>
          <button class="b b-ghost b-sm" type="button" data-opk="copy">Copy link</button>
          ${pages ? `<a class="b b-ghost b-sm" href="/deck/f/deck.pdf${v ? `?v=${v}` : ''}" download>Download current PDF</a>` : ''}
          ${isAdmin() && views ? '<button class="b b-ghost b-sm" type="button" data-opk="reset">Reset view count</button>' : ''}
        </div>
        ${pages ? `<div class="opk-th">${Array.from({ length: pages }, (_, k) => `<a href="/deck#${k + 1}" target="_blank" rel="noopener"><img src="${slide(k + 1)}" alt="Slide ${k + 1}" loading="lazy"></a>`).join('')}</div>` : ''}
      </div>
      <div class="op-card">
        <h3 style="margin:0 0 6px;font-size:15px;font-weight:600">Upload a new deck</h3>
        ${canEdit() ? `<form class="opk-up" data-opkform novalidate>
          <p class="opk-st">Choose the PDF. Each page becomes a slide, the first page becomes the share preview, and the PDF is what people download. The link stays ${esc(LINK)} and the view count carries on.</p>
          <input type="file" name="pdf" accept="application/pdf,.pdf" required>
          <div class="opk-pr" hidden><i></i></div>
          <p class="opk-st" data-opkst aria-live="polite"></p>
          <div><button class="b b-blue b-sm" type="submit">Upload and replace</button></div>
        </form>` : '<p class="opk-st">Only admins and content admins can replace the deck.</p>'}
      </div>
    </div>`);
}

FLOW_ROUTES.unshift([/^\/dashboard\/ops\/deck\/?$/, () => view('deck', page), 'more']);

// pdf.js (loaded only when someone uploads)
let lib;
const pdfjs = () => lib || (lib = new Promise((ok, no) => {
  if (window.pdfjsLib) return ok(window.pdfjsLib);
  const s = document.createElement('script'); s.src = `${PDFJS}pdf.min.js`;
  s.onload = () => { window.pdfjsLib.GlobalWorkerOptions.workerSrc = `${PDFJS}pdf.worker.min.js`; ok(window.pdfjsLib); };
  s.onerror = () => { lib = null; no(new Error('Couldn’t load the PDF reader. Check your connection and try again.')); };
  document.head.append(s);
}));
const blob = (canvas, type, q) => new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error('Couldn’t make the slide image.'))), type, q));
async function render(page, width) {
  const base = page.getViewport({ scale: 1 }), vp = page.getViewport({ scale: width / base.width });
  const c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
  const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
  await page.render({ canvasContext: ctx, viewport: vp }).promise;
  return c;
}
async function put(name, body, type) {
  const { error } = await sb.storage.from('deck').upload(name, body, { upsert: true, contentType: type, cacheControl: '60' });
  if (error) throw error;
}

document.addEventListener('submit', async (e) => {
  const fm = e.target; if (!fm.matches?.('form[data-opkform]') || !onK()) return;
  e.preventDefault();
  const st = $('[data-opkst]', fm), bar = $('.opk-pr', fm), btn = $('button[type=submit]', fm);
  const say = (t, p) => { st.textContent = t; if (p != null) { bar.hidden = false; bar.firstElementChild.style.width = `${Math.round(p * 100)}%`; } };
  const file = fm.pdf.files?.[0];
  if (!file) return say('Choose the PDF first.');
  if (!/pdf$/i.test(file.type) && !/\.pdf$/i.test(file.name)) return say('Choose a PDF file.');
  if (file.size > MAX_MB * 1024 * 1024) return say(`The PDF is over ${MAX_MB} MB. Export it smaller and try again.`);
  btn.disabled = true; fm.pdf.disabled = true;
  try {
    say('Reading the PDF…', 0.02);
    // pdf.js may take over the buffer it reads, so it gets a copy and the original goes to storage untouched
    const bytes = await file.arrayBuffer();
    const doc = await (await pdfjs()).getDocument({ data: bytes.slice(0) }).promise;
    const n = doc.numPages;
    if (n > MAX_PAGES) throw new Error(`The PDF has ${n} pages. A deck can have up to ${MAX_PAGES}.`);
    for (let i = 1; i <= n; i++) {
      say(`Making slide ${i} of ${n}…`, 0.05 + 0.75 * ((i - 1) / n));
      const pg = await doc.getPage(i), c = await render(pg, 1920);
      await put(`${String(i).padStart(2, '0')}.webp`, await blob(c, 'image/webp', 0.82), 'image/webp');
      if (i === 1) {
        // Share preview: the top of the cover, 1200 × 630
        const og = document.createElement('canvas'); og.width = 1200; og.height = 630;
        const s = 1200 / c.width; og.getContext('2d').drawImage(c, 0, 0, c.width, Math.min(c.height, 630 / s), 0, 0, 1200, Math.min(630, c.height * s));
        await put('og.jpg', await blob(og, 'image/jpeg', 0.86), 'image/jpeg');
      }
      pg.cleanup();
    }
    say('Uploading the PDF…', 0.85);
    await put('deck.pdf', new Blob([bytes], { type: 'application/pdf' }), 'application/pdf');
    // Remove slides left over from a longer deck
    const { data: list } = await sb.storage.from('deck').list('', { limit: 200 });
    const extra = (list || []).map((o) => o.name).filter((x) => /^\d\d\.webp$/.test(x) && Number(x.slice(0, 2)) > n);
    if (extra.length) await sb.storage.from('deck').remove(extra);
    // Publish last, so visitors switch to the new deck only once every slide is in place
    const pdfName = file.name.replace(/[^\w.\- ]/g, '').replace(/\s+/g, '-') || 'Encirco-Deck.pdf';
    await put('manifest.json', new Blob([JSON.stringify({ pages: n, pdf_name: pdfName, updated_at: new Date().toISOString(), by: opsKit.O.me?.name || null })], { type: 'application/json' }), 'application/json');
    await audit(`Replaced the pitch deck (${n} slides, ${pdfName})`, null, 'deck');
    say(`Done. The deck now has ${n} slides.`, 1);
    C().toast('Pitch deck updated. encir.co/deck shows the new version.');
    setTimeout(() => C().render?.(), 600);
  } catch (err) {
    say(friendly(err) || String(err.message || err));
    btn.disabled = false; fm.pdf.disabled = false;
  }
});

document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-opk]'); if (!b || !onK()) return;
  if (b.dataset.opk === 'copy') {
    try { await navigator.clipboard.writeText(LINK); C().toast('Link copied.'); } catch { C().toast(LINK); }
    return;
  }
  if (b.dataset.opk === 'reset') {
    if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Click again to reset to 0'; setTimeout(() => { b.dataset.sure = ''; b.textContent = 'Reset view count'; }, 4000); return; }
    b.disabled = true;
    const { error } = await sb.from('enc_page_counts').update({ views: 0, updated_at: new Date().toISOString() }).eq('key', 'deck');
    if (error) { b.disabled = false; return C().toast(friendly(error)); }
    await audit('Reset the pitch deck view count', null, 'deck');
    C().toast('View count reset to 0.'); C().render?.();
  }
});
