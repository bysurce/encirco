// V1 · 04 SCUML (Figma 412:276) and V1 · 05 Trademarks (Figma 412:282).
// One engine: list with tabs, empty state, numbered steps with an order summary, review and pay,
// submitted, record page (shared with Registrations), reply to a query, certificate.
// The trademark "search" step explains the registry search our agent runs; it never shows invented results.
import { record, submitted, reply, loadExtra, saveFiling, createFiling, docRow, dt, dm, dmy, N, ic, esc, field, area, select, note, steps, summary, hand, actions, bindCommon } from './v1-flows.js';

let C;
export function install(ctx) {
  C = ctx;
  C.ROUTES.scuml = (p) => engine(SCUML, p);
  C.ROUTES.trademarks = (p) => engine(TM, p);
}

const price = (s) => C.D.prices[s] || null;
const OPEN = (f) => !['approved', 'rejected', 'draft'].includes(f.status);
const bizName = (f) => C.D.biz.find((b) => b.id === f.business_id)?.name || C.curBiz()?.name || 'Your business';
const upd = (iso) => { if (!iso) return '—'; const d = new Date(iso); return d.toDateString() === new Date().toDateString() ? 'Today' : dm(d); };

// ---------- SCUML ----------
const TURNOVER = ['Under ₦10M', '₦10M to ₦50M', '₦50M to ₦250M', 'Over ₦250M'];
const SCUML_SECTORS = [
  [/trad|retail|sell|shop|fashion|cloth|car|motor|gold|jewel|real estate|property|estate agent|dealer|import|export|merchand/i, 'Trader or dealer'],
  [/hotel|casino|travel|tour|lottery|betting/i, 'Hotel, casino or travel'],
  [/law|legal|account|audit|consult|tax/i, 'Professional services'],
  [/ngo|church|mosque|charity|foundation|non-profit/i, 'NGO or religious body'],
];
const sectorOf = (txt) => (SCUML_SECTORS.find(([re]) => re.test(txt || '')) || [null, ''])[1];
const SCUML = {
  key: 'scuml', slug: 'scuml', label: 'SCUML', icon: 'Shield', newTitle: 'New SCUML filing', cta: 'New SCUML filing', viewLabel: 'View SCUML filing',
  regulator: 'EFCC', role: 'SCUML agent', gov_label: 'EFCC fee', queryTitle: 'EFCC needs something from you', queryFrom: 'From EFCC', replyTitle: 'Reply to EFCC', replyNote: 'No extra fee. Your agent sends it to EFCC within 2 working days.',
  tabs: [['all', 'All', () => true], ['open', 'In progress', OPEN], ['done', 'Certified', (f) => f.status === 'approved']],
  cols: ['Business', 'Category', 'Submitted', 'Status'],
  row: (f) => [bizName(f), f.rc_number ? `RC ${f.rc_number}` : C.D.biz.find((b) => b.id === f.business_id)?.rc_number ? `RC ${C.D.biz.find((b) => b.id === f.business_id).rc_number}` : 'RC pending', f.data?.info?.category || '—', f.submitted_at ? dm(f.submitted_at) : f.status === 'draft' ? 'Draft' : '—'],
  empty: { title: 'Get your SCUML certificate', text: 'EFCC requires traders, dealers and some professionals to register with SCUML. Banks often ask for it before opening an account.', btn: 'Start SCUML filing', ask: 'Does my business need SCUML?', foot: (p) => `${N(p.total_ngn)} including VAT. EFCC charges nothing.` },
  name: (f) => `SCUML for ${bizName(f)}`,
  sub: (f) => f.data?.info?.category || 'SCUML registration',
  steps: [['need', 'Do I need it'], ['details', 'Details'], ['docs', 'Documents'], ['review', 'Review and pay']],
  view: {
    need: (d, f) => {
      const b = C.curBiz(); const cat = sectorOf(`${b?.industry || ''} ${d.info?.activity || ''}`);
      return { title: 'Does your business need SCUML?', body: `<div class="cd2"><p class="lead">You need SCUML if the business does any of these.</p>
        ${['Buys or sells goods, cars, gold or property', 'Runs a hotel, casino or travel agency', 'Is a law, accounting or consulting firm', 'Is an NGO, church or mosque'].map((t) => `<p class="nt1" style="font-size:14px;color:var(--text-primary)">${ic('Check', 16)}<span>${t}</span></p>`).join('')}
        ${cat ? `<div class="bnr info">${ic('Sparkle', 20)}<span class="c"><b>${esc(b?.name || 'Your business')} looks like “${esc(cat)}”, so it likely needs SCUML</b><small>Based on the industry you gave us. Your agent confirms before filing.</small></span></div>` : `<div class="bnr info">${ic('Sparkle', 20)}<span class="c"><b>Not sure? Ask Compass or your agent</b><small>We confirm before anything is filed.</small></span><a class="k-btn secondary md" href="${C.BASE}compass/?q=${encodeURIComponent('Does my business need SCUML?')}" data-link>Compass</a></div>`}</div>`, next: 'Start SCUML filing' };
    },
    details: (d) => ({ title: 'New SCUML filing', body: `<div class="cd2"><p class="q">Which business is this for?</p><div class="k-tiles">${C.D.biz.map((b) => `<label class="k-tile"><input type="radio" name="biz" value="${b.id}"${(d.business_id || C.curBiz()?.id) === b.id ? ' checked' : ''}>${ic('Building', 18)}${esc(b.name)}</label>`).join('')}</div>
      ${field('What does the business do?', 'activity', d.info?.activity || C.curBiz()?.industry || '', { ph: 'Trading and retail', attrs: 'required maxlength="160"' })}
      ${select('Expected yearly turnover', 'turnover', TURNOVER, d.info?.turnover || TURNOVER[1])}
      ${field('Best day for an EFCC visit', 'visit', d.info?.visit || '', { type: 'date', attrs: `min="${new Date().toISOString().slice(0, 10)}"` })}
      ${note('Info', 'EFCC may visit the address. Pick a weekday when someone can let them in.')}</div>` }),
    docs: (d, f) => {
      const reg = C.D.filings.find((x) => ['company', 'business-name'].includes(x.filing_slug) && x.business_id === f?.business_id && x.status === 'approved');
      const sign = (C.docsCache || []).find((x) => x.kind === 'signboard');
      return { title: 'Documents for EFCC', body: `<div class="cd2">
        ${docRow('CAC certificate and status report', reg ? 'From your Encirco registration' : 'Your agent asks for it if we did not register you', Boolean(reg))}
        ${docRow('Memorandum and articles', reg ? 'From your Encirco registration' : 'Needed for limited companies', Boolean(reg))}
        ${docRow('Director IDs', reg ? 'From your registration' : 'Your agent collects them', Boolean(reg))}
        ${docRow('Photo of your shop or office signboard', sign ? `Uploaded ${dm(sign.created_at)}` : 'Clear, in daylight, with the address visible', Boolean(sign), '<label class="k-btn secondary md" style="cursor:pointer">Upload<input type="file" accept="image/*" data-up="signboard|Signboard photo"></label>')}
        ${docRow('SCUML form', 'We fill it in, you sign it before we submit', false, '<span class="k-pill grey">Prepared by us</span>')}
        ${note('Location', 'EFCC may visit the address. Make sure someone can let them in during work hours.')}</div>` };
    },
  },
  collect: (step, fd, d) => { if (step === 'details') { d.info = { ...(d.info || {}), activity: String(fd.get('activity') || '').trim(), turnover: fd.get('turnover'), visit: fd.get('visit') || null, category: sectorOf(fd.get('activity')) || 'Other' }; d.business_id = fd.get('biz') || d.business_id; } return d; },
  check: (step, d) => (step === 'details' && !d.info?.activity ? 'Say what the business does.' : ''),
  review: (d, f) => [['Business', bizName(f)], ['Category', d.info?.category || '—'], ['Turnover', `${d.info?.turnover || '—'} a year`], ['Documents', `${(C.docsCache || []).some((x) => x.kind === 'signboard') ? 'Signboard photo added' : 'Signboard photo still needed'}`]],
  reviewNote: ['Clock', 'Usually 5 to 10 working days.'], payLabel: (p) => `Pay ${N(p.total_ngn)} and submit`,
  timeline: (f) => {
    const paid = f.payment_status === 'paid', q = f.status === 'query', ok = f.status === 'approved', inr = f.status === 'in_review' || f.registry_ref;
    return [[paid ? 'done' : 'now', paid ? 'Paid and submitted' : 'Payment requested', paid ? (f.paid_at ? dm(f.paid_at, true) : '') : `${N(f.amount_ngn)} · we start once it lands`],
      [inr || ok || q ? 'done' : paid ? 'now' : 'wait', 'Documents checked', inr || ok || q ? 'By your agent' : 'Your agent checks them first'],
      [q ? 'warn' : ok ? 'done' : inr ? 'now' : 'wait', 'With EFCC for review', q ? 'Paused, waiting for you' : f.registry_ref ? `Reference ${f.registry_ref}. Usually 5 to 10 days` : 'Usually 5 to 10 days'],
      [ok ? 'done' : 'wait', 'Certificate issued', ok ? 'In your documents' : 'We keep a copy for you']];
  },
  props: (f) => [['Category', f.data?.info?.category || '—'], ['Reference', f.registry_ref || 'After submission'], ['Turnover', f.data?.info?.turnover || '—'], ['Filed', f.submitted_at ? dmy(f.submitted_at) : '—']],
  done: { icon: 'Certificate', title: 'SCUML certificate is ready', doc: 'SCUML certificate', rows: (f) => [['Issued', dmy(f.updated_at)], ['Valid', 'No expiry, update if details change']], extra: `<a class="k-ocard" href="${'/dashboard/bank-accounts/'}" data-link>${'<span></span>'}<span class="t"><b>Send to your bank</b><small>Banks often ask for it before opening an account</small></span></a>` },
};

// ---------- Trademarks ----------
const CLASSES = [[25, 'Clothing, footwear, headwear'], [35, 'Advertising and retail services'], [3, 'Cosmetics and cleaning'], [29, 'Meat, fish and processed food'], [30, 'Coffee, tea, bakery and snacks'], [43, 'Restaurants, catering and hotels'], [41, 'Education and entertainment'], [42, 'Software and technology'], [9, 'Electronics and apps'], [36, 'Finance, insurance and real estate'], [44, 'Health and beauty services'], [32, 'Drinks and juices'], [5, 'Pharmaceuticals'], [16, 'Paper and printed goods'], [20, 'Furniture'], [14, 'Jewellery and watches']];
const clsName = (n) => (CLASSES.find((c) => c[0] === Number(n)) || [n, ''])[1];
const TM = {
  key: 'trademarks', slug: 'trademark', label: 'Trademarks', icon: 'Trademark', newTitle: 'New trademark', cta: 'New trademark', viewLabel: 'View trademark',
  regulator: 'the Trademarks Registry', role: 'Trademark agent', gov_label: 'Registry fee', queryTitle: 'The registry has a question', queryFrom: 'Query from the examiner', queryDue: 'Reply by the date in the query or the application lapses.', replyTitle: 'Respond to the registry', replyNote: 'No extra fee. Our agent files the response within 2 working days.',
  tabs: [['all', 'All', () => true], ['word', 'Word marks', (f) => (f.data?.mark_type || 'word') === 'word'], ['logo', 'Logos', (f) => f.data?.mark_type === 'logo']],
  cols: ['Mark', 'Class', 'Filed', 'Status'],
  row: (f) => [f.data?.mark || 'Untitled mark', f.data?.mark_type === 'logo' ? 'Logo' : 'Word mark', f.data?.classes?.[0] ? `Class ${f.data.classes[0]}, ${clsName(f.data.classes[0]).split(',')[0].toLowerCase()}` : '—', f.submitted_at ? dm(f.submitted_at) : '—'],
  empty: { title: 'Protect your brand name', text: 'Register your name or logo with the Trademarks Registry so nobody else in Nigeria can use it for what you sell.', btn: 'New trademark', ask: 'Should I trademark my business name?', foot: (p) => `From ${N(p.total_ngn)} per class, including registry fees and VAT.` },
  name: (f) => f.data?.mark || 'Trademark',
  sub: (f) => `${f.data?.mark_type === 'logo' ? 'Logo' : 'Word mark'} / Class ${f.data?.classes?.[0] || '—'}, ${clsName(f.data?.classes?.[0]).split(',')[0].toLowerCase()}`,
  steps: [['mark', 'Your mark'], ['search', 'Search'], ['owner', 'Owner and details'], ['review', 'Review and pay']],
  view: {
    mark: (d) => ({ title: 'New trademark', body: `<div class="cd2"><p class="q">What do you want to protect?</p><div class="k-tiles"><label class="k-tile"><input type="radio" name="mark_type" value="word"${d.mark_type !== 'logo' ? ' checked' : ''}>${ic('Type', 18)}Word mark</label><label class="k-tile"><input type="radio" name="mark_type" value="logo"${d.mark_type === 'logo' ? ' checked' : ''}>${ic('Image', 18)}Logo</label></div>
      ${field('Name to protect', 'mark', d.mark || (C.curBiz()?.name || '').replace(/\s+(ltd|limited)\.?$/i, ''), { attrs: 'required maxlength="80"' })}
      ${select('What you sell', 'cls', CLASSES.map(([n, t]) => [String(n), `${t} (class ${n})`]), String(d.classes?.[0] || 25))}</div>` }),
    search: (d) => ({ title: 'Registry search', body: `<div class="cd2"><div class="bnr info">${ic('Search', 20)}<span class="c"><b>Your agent searches the register for “${esc(d.mark || '')}” in class ${esc(d.classes?.[0] || '')}</b><small>Before filing, we check for identical and similar marks and tell you the risk.</small></span></div>
      <p class="lead">If we find a mark that would likely block yours, we stop before filing and you can change the name, protect a logo instead, or talk it through with a trademark agent. You don’t pay twice.</p>
      ${note('Info', 'The search covers the public register. It is not legal advice.')}</div>` }),
    owner: (d) => ({ title: 'Owner and details', body: `<div class="cd2"><p class="q">Who owns the trademark?</p><div class="k-tiles"><label class="k-tile"><input type="radio" name="owner" value="business"${d.owner !== 'me' ? ' checked' : ''}>${ic('Building', 18)}${esc(C.curBiz()?.name || 'My business')}</label><label class="k-tile"><input type="radio" name="owner" value="me"${d.owner === 'me' ? ' checked' : ''}>${ic('User', 18)}Me, personally</label></div>
      ${field('Address on the certificate', 'address', d.address || '', { ph: '12 Allen Avenue, Ikeja, Lagos', attrs: 'required maxlength="200"' })}
      ${field('Goods you sell under this name', 'goods', d.goods || clsName(d.classes?.[0]), { attrs: 'required maxlength="200"' })}
      ${docRow('Logo (optional)', (C.docsCache || []).some((x) => x.kind === 'logo') ? 'Uploaded' : 'PNG or JPG, black and white is best', (C.docsCache || []).some((x) => x.kind === 'logo'), '<label class="k-btn secondary md" style="cursor:pointer">Upload<input type="file" accept="image/png,image/jpeg" data-up="logo|Trademark logo"></label>')}
      ${docRow('Power of attorney', 'We prepare it, you sign it before we file', false, '<span class="k-pill grey">Prepared by us</span>')}</div>` }),
  },
  collect: (step, fd, d) => {
    if (step === 'mark') { d.mark_type = fd.get('mark_type') || 'word'; d.mark = String(fd.get('mark') || '').trim(); d.classes = [Number(fd.get('cls')) || 25]; }
    if (step === 'owner') { d.owner = fd.get('owner') || 'business'; d.address = String(fd.get('address') || '').trim(); d.goods = String(fd.get('goods') || '').trim(); }
    return d;
  },
  check: (step, d) => (step === 'mark' && !d.mark ? 'Enter the name to protect.' : step === 'owner' && !d.address ? 'Add the address for the certificate.' : ''),
  review: (d) => [['Mark', `${d.mark} (${d.mark_type === 'logo' ? 'logo' : 'word mark'})`], ['Class', `${d.classes?.[0]}, ${d.goods || clsName(d.classes?.[0])}`], ['Owner', d.owner === 'me' ? (C.D.profile.full_name || 'You') : C.curBiz()?.name || 'Your business'], ['Address', d.address || '—']],
  reviewNote: ['Clock', 'Registration takes 12 to 18 months. You can use the TM symbol from the day we file.'], payLabel: (p) => `Pay ${N(p.total_ngn)} and file`,
  timeline: (f) => {
    const paid = f.payment_status === 'paid', filed = Boolean(f.registry_ref) || ['in_review', 'query', 'approved'].includes(f.status), q = f.status === 'query', ok = f.status === 'approved';
    return [[paid ? 'done' : 'now', paid ? 'Paid' : 'Payment requested', paid ? (f.paid_at ? dmy(f.paid_at) : '') : `${N(f.amount_ngn)} · we start once it lands`],
      [filed ? 'done' : paid ? 'now' : 'wait', 'Filed', f.registry_ref ? `Application ${f.registry_ref}` : 'After the registry search'],
      [ok ? 'done' : filed && f.data?.ack ? 'done' : filed ? 'now' : 'wait', 'Acknowledgement letter', 'Usually within 5 working days'],
      [q ? 'warn' : ok ? 'done' : filed ? 'now' : 'wait', 'Examination', q ? 'Query raised, waiting for you' : 'Registry is checking the mark, 2 to 3 months'],
      [ok ? 'done' : 'wait', 'Published in the Trademark Journal', '2 months for anyone to object'],
      [ok ? 'done' : 'wait', 'Certificate', 'Valid 7 years, then renew']];
  },
  props: (f) => [['Mark', f.data?.mark || '—'], ['Type', f.data?.mark_type === 'logo' ? 'Logo' : 'Word mark'], ['Class', String(f.data?.classes?.[0] || '—')], ['Owner', f.data?.owner === 'me' ? 'You' : bizName(f)], ['Application no.', f.registry_ref || 'After filing'], ['Filed', f.submitted_at ? dmy(f.submitted_at) : '—']],
  done: { icon: 'Certificate', title: (f) => `${f.data?.mark || 'Your mark'} is a registered trademark`, doc: 'Certificate of registration', rows: (f) => [['Registered', dmy(f.updated_at)], ['Valid until', dmy(new Date(new Date(f.updated_at).setFullYear(new Date(f.updated_at).getFullYear() + 7)).toISOString())], ['Renewal', 'We remind you 6 months before']], noteTxt: (f) => `You can now use the ® symbol next to ${f.data?.mark || 'your mark'}.` },
};

// ---------- engine ----------
function engine(cfg, parts) {
  const B = `${C.BASE}${cfg.key}/`;
  const [a, b] = parts;
  if (!a) return list(cfg, B);
  if (a === 'new') {
    const id = new URLSearchParams(location.search).get('id');
    const f = id && C.D.filings.find((x) => x.id === id);
    const step = b && cfg.steps.some((s) => s[0] === b) ? b : cfg.steps[0][0];
    return flow(cfg, B, f, step);
  }
  const f = C.D.filings.find((x) => x.id === a && x.filing_slug === cfg.slug);
  if (!f) return list(cfg, B);
  if (f.status === 'draft') return flow(cfg, B, f, cfg.steps.some((s) => s[0] === f.step) ? f.step : cfg.steps[0][0]);
  if (b === 'submitted') return submitted(B, f, cfg);
  if (b === 'reply') return reply(B, f, cfg);
  if (b === 'done' || (f.status === 'approved' && !b)) return done(cfg, B, f);
  return record(B, f, b || 'overview', cfg);
}

function list(cfg, B) {
  const sp = new URLSearchParams(location.search);
  const tab = sp.get('t') || 'all', q = (sp.get('q') || '').toLowerCase();
  const all = C.D.filings.filter((f) => f.filing_slug === cfg.slug);
  const p = price(cfg.slug);
  if (!all.length) return { crumbs: [[cfg.label]], html: `<div class="ls1"><div class="ep2"><span class="bg">${ic(cfg.icon, 32)}</span><h1>${cfg.empty.title}</h1><p>${cfg.empty.text}</p><div class="row"><a class="k-btn brand md" href="${B}new/" data-link>${cfg.empty.btn}</a><a class="k-btn secondary md" href="${C.BASE}compass/?q=${encodeURIComponent(cfg.empty.ask)}" data-link>Compass</a></div>${p ? `<small>${cfg.empty.foot(p)}</small>` : ''}</div></div>` };
  const fn = (cfg.tabs.find((t) => t[0] === tab) || cfg.tabs[0])[2];
  const rows = all.filter((f) => fn(f) && (!q || cfg.row(f).join(' ').toLowerCase().includes(q)));
  return { crumbs: [[cfg.label]], html: `<div class="ls1"><nav class="k-tabs" aria-label="Filter">${cfg.tabs.map(([k, t]) => `<a href="${B}${k === 'all' ? '' : `?t=${k}`}" data-link${k === tab ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</nav>
    <form class="k-tool" data-search role="search"><label class="k-search">${ic('Search', 16)}<input name="q" value="${esc(q)}" placeholder="Search ${esc(cfg.label === 'SCUML' ? 'SCUML filings' : cfg.label.toLowerCase())}…" aria-label="Search"></label><span class="sp"></span><a class="k-btn brand md" href="${B}new/" data-link>${cfg.cta}</a></form>
    <div class="tb2" role="table"><div class="tr th" role="row">${cfg.cols.map((c, i) => `<span${i && i < 3 ? ' class="hm"' : ''}>${c}</span>`).join('')}<span></span></div>
    ${rows.map((f) => { const [n, s, c, d] = cfg.row(f); return `<a class="tr" role="row" href="${B}${f.id}/" data-link><span class="nm"><span class="k-ibox">${ic(cfg.icon, 18)}</span><span style="min-width:0"><b>${esc(n)}</b><small>${esc(s)}</small></span></span><span class="hm">${esc(c)}</span><span class="hm">${esc(d)}</span><span>${C.pill(f)}</span>${ic('Chevron right', 16)}</a>`; }).join('') || '<div class="tr"><span style="grid-column:1/-1;color:var(--text-secondary)">Nothing here yet.</span></div>'}</div></div>`,
  bind: () => { const f = document.querySelector('[data-search]'); f?.addEventListener('submit', (e) => { e.preventDefault(); const v = f.q.value.trim(); C.nav(`${B}?${new URLSearchParams({ ...(tab !== 'all' ? { t: tab } : {}), ...(v ? { q: v } : {}) })}`); }); } };
}

function flow(cfg, B, f, step) {
  const d = f?.data || {};
  const S = cfg.steps, idx = S.findIndex((s) => s[0] === step);
  const doneUpto = f ? S.findIndex((s) => s[0] === f.step) : 0;
  const href = (k) => `${B}new/${k === S[0][0] ? '' : k + '/'}${f ? `?id=${f.id}` : ''}`;
  const p = price(cfg.slug);
  const crumbs = [[cfg.label, B], [cfg.newTitle]];
  const rail = steps(cfg.newTitle, S, step, (k, i) => i < Math.max(doneUpto, idx), f ? href : null);
  const side = (withSum = true) => `<aside class="sd1">${withSum ? summary(p ? { ...p, gov_label: cfg.gov_label } : null) : ''}${hand()}</aside>`;
  if (step === 'review') {
    const pay = f?.payment_status && f.payment_status !== 'unpaid';
    return { crumbs, html: `<div class="fl1">${rail}<form class="fm1" novalidate data-flow><h1>Review and pay</h1><div class="cd2"><div>${cfg.review(d, f).map(([k, v]) => dt(k, esc(v))).join('')}</div><hr>
      ${p ? `<div class="av2"><span style="color:var(--text-secondary)">${cfg.gov_label}</span><span>${p.gov_fee_ngn ? N(p.gov_fee_ngn) : 'Free'}</span></div><div class="av2"><span style="color:var(--text-secondary)">Encirco service fee</span><span>${N(p.encirco_fee_ngn)}</span></div><div class="av2"><span style="color:var(--text-secondary)">VAT</span><span>${N(p.vat_ngn)}</span></div><div class="av2" style="font-size:16px;font-weight:500"><span>Total</span><span>${N(p.total_ngn)}</span></div>` : ''}
      ${note(cfg.reviewNote[0], cfg.reviewNote[1])}${note('Info', 'Card and bank payments aren’t automatic yet. When you pay, we record the payment and your agent sends the account to pay into.')}</div>
      <div class="acts1">${idx > 0 ? `<a class="k-btn secondary md" href="${href(S[idx - 1][0])}" data-link>Back</a>` : ''}<span class="sp"></span><button class="k-btn brand md" type="submit"${pay ? ' disabled' : ''}>${pay ? 'Payment requested' : p ? cfg.payLabel(p) : 'Pay and submit'}</button></div><p class="k-err" role="alert" data-err></p></form>${side(false)}</div>`, bind: () => bind(cfg, B, f, step) };
  }
  const v = cfg.view[step](d, f);
  return { crumbs, html: `<div class="fl1">${rail}<form class="fm1" novalidate data-flow><h1>${esc(v.title)}</h1>${v.body}${actions({ back: idx > 0 ? href(S[idx - 1][0]) : null, draft: Boolean(f), next: v.next || 'Continue' })}</form>${side()}</div>`, bind: () => bind(cfg, B, f, step) };
}

function bind(cfg, B, f, step) {
  const fm = document.querySelector('[data-flow]'); if (!fm) return;
  bindCommon(fm);
  const S = cfg.steps, idx = S.findIndex((s) => s[0] === step);
  const err = (t) => { const e = fm.querySelector('[data-err]'); if (e) e.textContent = t || ''; };
  const busy = async (fn) => { const b = fm.querySelector('[type=submit]'); const t = b.textContent; b.disabled = true; try { await fn(); } catch (e) { err(C.friendly(e)); } finally { if (b.isConnected) { b.disabled = false; b.textContent = t; } } };
  if (f && !C.docsCache?.some((x) => x.filing_id === f.id)) C.sb.from('enc_documents').select('*').eq('filing_id', f.id).then(({ data }) => { if (data?.length) { C.docsCache = data; C.render(); } });
  fm.querySelector('[data-draft]')?.addEventListener('click', () => busy(async () => { await saveFiling(f, { data: cfg.collect(step, new FormData(fm), { ...f.data }) }); C.toast('Draft saved.'); }));
  fm.querySelectorAll('[data-up]').forEach((inp) => inp.addEventListener('change', () => busy(async () => {
    const file = inp.files?.[0]; if (!file) return;
    if (file.size > 10 * 1024 * 1024) return err('Files up to 10 MB.');
    let ff = f; if (!ff) { ff = await createFiling(cfg.slug, cfg.collect(step, new FormData(fm), {}), cfg.newTitle); }
    const [kind, label] = inp.dataset.up.split('|');
    const path = `${C.D.user.id}/${ff.id}/${kind}-${Date.now()}-${file.name.replace(/[^\w.-]+/g, '_')}`;
    const { error } = await C.sb.storage.from('enc-vault').upload(path, file, { contentType: file.type, upsert: false }); if (error) throw error;
    const { data: doc, error: e2 } = await C.sb.from('enc_documents').insert({ owner_id: C.D.user.id, business_id: ff.business_id, filing_id: ff.id, folder: cfg.label, name: label, path, size_bytes: file.size, mime: file.type, kind }).select('*').single(); if (e2) throw e2;
    C.docsCache = [...(C.docsCache || []).filter((x) => x.filing_id === ff.id), doc];
    if (!f) C.nav(`${B}new/${step}/?id=${ff.id}`); else C.render();
  })));
  fm.addEventListener('submit', (e) => {
    e.preventDefault(); err('');
    if (step === 'review') return busy(async () => {
      const r1 = await C.sb.rpc('enc_request_payment', { p_filing: f.id, p_method: 'transfer' }); if (r1.error) throw r1.error;
      const r3 = await C.sb.rpc('enc_submit_filing', { p_filing: f.id }); if (r3.error) throw r3.error;
      await C.reload(); C.nav(`${B}${f.id}/submitted/`);
    });
    const d = cfg.collect(step, new FormData(fm), { ...(f?.data || {}) });
    const m = cfg.check(step, d); if (m) return err(m);
    busy(async () => {
      let ff = f;
      const title = cfg.slug === 'trademark' ? `Trademark ${d.mark || ''}`.trim() : `SCUML for ${C.D.biz.find((b) => b.id === (d.business_id || C.curBiz()?.id))?.name || 'your business'}`;
      if (!ff) ff = await createFiling(cfg.slug, d, title);
      ff.data = d; ff.title = title; ff.step = S[idx + 1][0];
      await saveFiling(ff, { data: d, ...(d.business_id ? { business_id: d.business_id } : {}) });
      C.nav(`${B}new/${S[idx + 1][0]}/?id=${ff.id}`);
    });
  });
}

function done(cfg, B, f) {
  const X = C.extra?.[f.id];
  if (!X) loadExtra(f).then((x) => { C.extra = { ...(C.extra || {}), [f.id]: x }; C.render(); });
  const docs = X?.docs || [];
  const title = typeof cfg.done.title === 'function' ? cfg.done.title(f) : cfg.done.title;
  return { crumbs: [[cfg.label, B], [title]], html: `<div class="fl1 wide" style="padding-left:48px"><div class="fm1"><span class="okb">${ic(cfg.done.icon, 28)}</span><h1>${esc(title)}</h1><div class="cd2">
    ${docs.map((d) => `<div class="dr1"><span class="ic">${ic('File text', 18)}</span><span class="c"><b>${esc(d.name)}</b><small>${esc(d.mime?.includes('pdf') ? 'PDF' : 'File')}${d.size_bytes ? `, ${Math.round(d.size_bytes / 1024)} KB` : ''}</small></span><button class="k-btn secondary md" type="button" data-open="${esc(d.path)}">Open</button></div>`).join('') || `<p class="lead">Your ${esc(cfg.done.doc.toLowerCase())} appears here once your agent uploads it.</p>`}
    <div>${cfg.done.rows(f).map(([k, v]) => dt(k, esc(v))).join('')}</div>${cfg.done.noteTxt ? note('Info', esc(cfg.done.noteTxt(f))) : ''}</div>
    <div class="acts1"><span class="sp"></span><a class="k-btn secondary md" href="${B}" data-link>Done</a><a class="k-btn brand md" href="${B}${f.id}/documents/" data-link>See documents</a></div></div><aside class="sd1">${hand()}</aside></div>`,
  bind: () => document.querySelectorAll('[data-open]').forEach((b) => b.addEventListener('click', async () => { const { data, error } = await C.sb.storage.from('enc-vault').createSignedUrl(b.dataset.open, 120); if (error) return C.toast(C.friendly(error)); window.open(data.signedUrl, '_blank', 'noopener'); })) };
}
