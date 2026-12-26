import { viewDoc } from './v1-vault.js';
// V1 · 04 SCUML (Figma 412:276) and V1 · 05 Trademarks (Figma 412:282).
// One engine: list with tabs, empty state, numbered steps with an order summary, review and pay,
// submitted, record page (shared with Registrations), reply to a query, certificate.
// The trademark "search" step explains the registry search our agent runs; it never shows invented results.
import { CLASSES as TM_CLASSES } from './f-tm-data.js';
import { NG_STATES } from './v1-people.js';
import { codeOff, codeRows, delBtn, marketer, forCustomer, inPortal, customerBlock, readCustomer, checkCustomer, record, submitted, reply, loadExtra, saveFiling, createFiling, docRow, dt, dm, dmy, N, ic, esc, field, area, select, note, steps, summary, withPlan, hand, actions, bindCommon, payNow } from './v1-flows.js';

let C;
export function install(ctx) {
  C = ctx;
  C.ROUTES.scuml = (p) => engine(SCUML, p);
  C.ROUTES.trademarks = (p) => engine(TM, p);
  C.ROUTES['bank-accounts'] = (p) => engine(BANK, p);
}

const price = (s) => C.D.prices[s] || null; // plan discount applied after per-class pricing below
const OPEN = (f) => !['approved', 'rejected', 'draft'].includes(f.status);
const bizName = (f) => f?.data?.cust_business?.name || C.D.biz.find((b) => b.id === f?.business_id)?.name || C.curBiz()?.name || 'Your business';
// A marketer filing SCUML for a customer (in the Partner portal, or with ?for=customer in the app).
const custMode = (f) => Boolean(marketer()) && (inPortal() || forCustomer(f) || Boolean(f?.data?.customer));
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
// Nigerian commercial, merchant and microfinance banks people actually hold accounts with.
const NG_BANKS = ['Access Bank', 'Citibank Nigeria', 'Ecobank Nigeria', 'Fidelity Bank', 'First Bank of Nigeria', 'First City Monument Bank (FCMB)', 'Globus Bank', 'Guaranty Trust Bank (GTBank)', 'Jaiz Bank', 'Keystone Bank', 'Kuda Microfinance Bank', 'Lotus Bank', 'Moniepoint Microfinance Bank', 'Opay', 'Optimus Bank', 'Palmpay', 'Parallex Bank', 'Polaris Bank', 'PremiumTrust Bank', 'Providus Bank', 'Signature Bank', 'Stanbic IBTC Bank', 'Standard Chartered Bank', 'Sterling Bank', 'SunTrust Bank', 'TAJBank', 'Titan Trust Bank', 'Union Bank of Nigeria', 'United Bank for Africa (UBA)', 'Unity Bank', 'Wema Bank (ALAT)', 'Zenith Bank'];
const SCUML = {
  key: 'scuml', slug: 'scuml', label: 'SCUML', icon: 'Shield', newTitle: 'New SCUML filing', cta: 'New SCUML filing', viewLabel: 'View SCUML filing',
  regulator: 'the SCUML office', role: 'Your agent at Encirco', gov_label: 'Government fee', queryTitle: 'A quick question about your filing', queryFrom: 'From the SCUML office', replyTitle: 'Reply to the question', replyNote: 'No extra fee. Queen sends your answer within 2 working days.',
  tabs: [['all', 'All', () => true], ['open', 'In progress', OPEN], ['done', 'Certified', (f) => f.status === 'approved']],
  cols: ['Business', 'Category', 'Submitted', 'Status'],
  row: (f) => [bizName(f), f.rc_number ? `RC ${f.rc_number}` : C.D.biz.find((b) => b.id === f.business_id)?.rc_number ? `RC ${C.D.biz.find((b) => b.id === f.business_id).rc_number}` : 'RC pending', f.data?.info?.category || '—', f.submitted_at ? dm(f.submitted_at) : f.status === 'draft' ? 'Draft' : '—'],
  empty: { title: 'Get your SCUML certificate', text: 'A certificate that traders, dealers and some professionals need. Banks often ask for it.', btn: 'Start SCUML filing', ask: 'Does my business need SCUML?', foot: (p) => `There is no government fee, and it is ${N(p.total_ngn)} all in.` },
  name: (f) => `SCUML for ${bizName(f)}`,
  sub: (f) => f.data?.info?.category || 'SCUML registration',
  // What the SCUML office needs (Encirco's SCUML form): the business, one director with their NIN, BVN and bank
  // account, the CAC documents, the company TIN slip, the director's NIN slip, and the owner's consent.
  steps: [['need', 'Do I need it'], ['details', 'Business details'], ['director', 'Director'], ['docs', 'Documents'], ['review', 'Review and pay']],
  view: {
    need: (d, f) => {
      const b = C.curBiz(); const cat = sectorOf(`${b?.industry || ''} ${d.info?.activity || ''}`);
      return { title: 'Does your business need SCUML?', body: `<div class="cd2"><p class="lead">You need SCUML if the business does any of these.</p>
        ${['Buys or sells goods, cars, gold or property', 'Runs a hotel, casino or travel agency', 'Is a law, accounting or consulting firm', 'Is an NGO, church or mosque'].map((t) => `<p class="nt1" style="font-size:14px;color:var(--text-primary)">${ic('Check', 16)}<span>${t}</span></p>`).join('')}
        ${cat ? `<div class="bnr info">${ic('Sparkle', 20)}<span class="c"><b>${esc(b?.name || 'Your business')} looks like “${esc(cat)}”, so it likely needs SCUML</b><small>Based on the industry you gave us. Queen confirms before filing.</small></span></div>` : `<div class="bnr info">${ic('Sparkle', 20)}<span class="c"><b>Not sure? Ask Compass or Queen</b><small>We confirm before anything is filed.</small></span><a class="k-btn secondary md" href="${C.BASE}compass/?q=${encodeURIComponent('Does my business need SCUML?')}" data-link>Compass</a></div>`}</div>`, next: 'Start SCUML filing' };
    },
    details: (d, f) => {
      const i = d.info || {}, b = custMode(f) ? null : C.D.biz.find((x) => x.id === (d.business_id || C.curBiz()?.id)) || C.curBiz();
      const addr = i.address || (b?.address && typeof b.address === 'object' ? [b.address.street, b.address.city, b.address.state].filter(Boolean).join(', ') : b?.address) || '';
      const common = `${field('Company TIN (Tax Identification Number)', 'tin', i.tin || b?.tin || '', { attrs: 'required maxlength="20" inputmode="numeric"', ph: '12345678-0001' })}
        ${field('Company address', 'address', addr, { attrs: 'required maxlength="200"', ph: '12 Allen Avenue, Ikeja' })}
        ${select('State', 'state', [['', 'Choose a state'], ...NG_STATES.map((x) => [x, x])], i.state || (custMode(f) ? '' : b?.state) || '')}
        ${field('Nature of business', 'activity', i.activity || b?.industry || '', { ph: 'Trading and retail', attrs: 'required maxlength="160"' })}`;
      if (custMode(f)) return scumlCustomerDetails(d, common);
      return { title: 'Business details', body: `<div class="cd2"><p class="q">Which business is this for?</p><div class="k-tiles">${C.D.biz.map((x) => `<label class="k-tile"><input type="radio" name="biz" value="${x.id}"${(d.business_id || C.curBiz()?.id) === x.id ? ' checked' : ''}>${ic('Building', 18)}${esc(x.name)}${C.bizReady && !C.bizReady(x) ? ' · being verified' : ''}</label>`).join('')}</div>${regBlock(d.cust_business || { name: b?.name || '', number: b?.rc_number || '', kind: b?.kind === 'business-name' ? 'business-name' : 'company' })}${common}</div>` };
    },
    director: (d) => {
      const r = d.director || {};
      return { title: 'Director information', body: `<div class="cd2"><p class="lead">One director’s details. The SCUML office uses them to verify who runs the business.</p>
        ${field('Director’s full name', 'dr_name', r.name || '', { attrs: 'required maxlength="120" autocomplete="off"' })}
        <div class="ob1-row">${field('NIN (National Identification Number)', 'dr_nin', r.nin || '', { attrs: 'required maxlength="11" inputmode="numeric" autocomplete="off"', ph: '11 digits' })}${field('BVN', 'dr_bvn', r.bvn || '', { attrs: 'required maxlength="11" inputmode="numeric" autocomplete="off"', ph: '11 digits' })}</div>
        <div class="ob1-row">${field('Email address', 'dr_email', r.email || '', { type: 'email', attrs: 'required maxlength="120" autocomplete="off"' })}${field('Phone number', 'dr_phone', r.phone || '', { type: 'tel', attrs: 'required maxlength="20" autocomplete="off"' })}</div></div>
        <div class="cd2"><p class="q">Director’s bank account</p>
        ${select('Bank', 'dr_bank', [['', 'Choose a bank'], ...NG_BANKS.map((b) => [b, b]), ...(r.bank && !NG_BANKS.includes(r.bank) ? [[r.bank, r.bank]] : [])], r.bank || '')}
        <div class="ob1-row">${field('Account number', 'dr_acct', r.account || '', { attrs: 'required maxlength="10" inputmode="numeric" autocomplete="off"', ph: '10 digits' })}${field('Account name', 'dr_acct_name', r.account_name || '', { attrs: 'required maxlength="120" autocomplete="off"' })}</div>
        ${note('Lock', 'Kept private. Only Queen sees these, to fill in the SCUML form.')}</div>` };
    },
    docs: (d, f) => scumlDocs(d, f),
  },
  collect: (step, fd, d) => {
    const t = (k) => String(fd.get(k) || '').trim();
    if (step === 'details') {
      if (fd.get('for') === 'customer') d.customer = readCustomer(fd, d.customer);
      if (fd.has('cb_name')) d.cust_business = { name: t('cb_name'), number: t('cb_no').toUpperCase(), kind: fd.get('cb_kind') === 'business-name' ? 'business-name' : 'company' };
      d.info = { ...(d.info || {}), tin: t('tin'), address: t('address'), state: t('state'), activity: t('activity'), category: sectorOf(t('activity')) || 'Other' };
      if (!d.customer) d.business_id = fd.get('biz') || d.business_id;
    }
    if (step === 'director') d.director = { name: t('dr_name'), nin: t('dr_nin').replace(/\D/g, ''), bvn: t('dr_bvn').replace(/\D/g, ''), email: t('dr_email'), phone: t('dr_phone'), bank: t('dr_bank'), account: t('dr_acct').replace(/\D/g, ''), account_name: t('dr_acct_name') };
    return d;
  },
  check: (step, d, f) => {
    if (step === 'details') {
      if (d.customer) { const m = checkCustomer(d.customer); if (m) return m; }
      if ((d.cust_business?.name || '').length < 2) return 'Enter the registered business name.';
      if (!/\d{3,}/.test(d.cust_business?.number || '')) return 'Enter the RC or BN number from the CAC certificate.';
      if (!d.info?.tin) return 'Enter the company TIN.';
      if (!d.info?.address) return 'Enter the company address.';
      if (!d.info?.state) return 'Choose the state.';
      if (!d.info?.activity) return 'Say what the business does.';
    }
    if (step === 'director') {
      const r = d.director || {};
      if (r.name.length < 3) return 'Enter the director’s full name.';
      if (!/^\d{11}$/.test(r.nin)) return 'The NIN is 11 digits.';
      if (!/^\d{11}$/.test(r.bvn)) return 'The BVN is 11 digits.';
      if (!/^\S+@\S+\.\S+$/.test(r.email)) return 'Enter the director’s email address.';
      if (r.phone.replace(/\D/g, '').length < 10) return 'Enter the director’s phone number.';
      if (!r.bank) return 'Choose the director’s bank.';
      if (!/^\d{10}$/.test(r.account)) return 'The account number is 10 digits.';
      if (!r.account_name) return 'Enter the account name.';
    }
    if (step === 'docs') { const miss = scumlNeeded(d).filter(([k]) => !(C.docsCache || []).some((x) => x.kind === k && (!f || x.filing_id === f.id))); if (miss.length) return `Upload: ${miss.map(([, l]) => l).join(', ')}.`; }
    return '';
  },
  review: (d, f) => scumlRows(d, f),
  sections: (d, f) => { const rows = scumlRows(d, f); return [{ title: 'Business details', step: 'details', rows: rows.slice(0, rows.findIndex(([k]) => k === 'Director')) }, { title: 'Director', step: 'director', rows: rows.slice(rows.findIndex(([k]) => k === 'Director')) }]; },
  submission: (d, f) => scumlRows(d, f),
  consent: (d, f) => `By submitting, I consent to Encirco using the information and documents provided to process the SCUML registration for ${bizName(f)}.`,
  reviewNote: ['Clock', 'Usually 3 to 5 working days.'], payLabel: (p) => `Pay ${N(p.total_ngn)} and submit`,
  timeline: (f) => {
    const paid = f.payment_status === 'paid', q = f.status === 'query', ok = f.status === 'approved', inr = f.status === 'in_review' || f.registry_ref;
    return [[paid ? 'done' : 'now', paid ? 'Paid and submitted' : 'Payment requested', paid ? (f.paid_at ? dm(f.paid_at, true) : '') : `${N(f.amount_ngn)} · we start once it lands`],
      [f.data?.docs_checked || inr || ok || q ? 'done' : paid ? 'now' : 'wait', 'Documents checked', f.data?.docs_checked || inr || ok || q ? 'By Queen' : 'Queen checks them first'],
      [q ? 'warn' : ok ? 'done' : inr ? 'now' : 'wait', 'In review', q ? 'Paused, waiting for you' : f.registry_ref ? `Reference ${f.registry_ref}. Usually 3 to 5 days` : 'Usually 3 to 5 days'],
      [ok ? 'done' : 'wait', 'Certificate issued', ok ? 'In your documents' : 'We keep a copy for you']];
  },
  props: (f) => [['Category', f.data?.info?.category || '—'], ['Reference', f.registry_ref || 'After submission'], ['Company TIN', f.data?.info?.tin || '—'], ['Filed', f.submitted_at ? dmy(f.submitted_at) : '—']],
  done: { icon: 'Certificate', title: 'SCUML certificate is ready', doc: 'SCUML certificate', rows: (f) => [['Issued', dmy(f.updated_at)], ['Valid', 'No expiry, update if details change']], extra: `<a class="k-ocard" href="${'/dashboard/bank-accounts/'}" data-link>${'<span></span>'}<span class="t"><b>Send to your bank</b><small>Banks often ask for it before opening an account</small></span></a>` },
};


// The business exactly as registered with the Corporate Affairs Commission: the SCUML office checks it against CAC.
const regBlock = (cb = {}) => `${field('Registered business name', 'cb_name', cb.name || '', { attrs: 'required maxlength="160"', ph: 'Adebayo Foods Limited', hint: 'Exactly as it appears on the CAC certificate.' })}
    ${select('Registered as', 'cb_kind', [['company', 'Limited company'], ['business-name', 'Business name']], cb.kind || 'company')}
    ${field('RC or BN number', 'cb_no', cb.number || '', { attrs: 'required maxlength="20"', ph: 'RC 1234567 or BN 1234567' })}`;

// SCUML for a marketer's customer: the customer's business details instead of picking one of the marketer's own.
function scumlCustomerDetails(d, common) {
  const cb = d.cust_business || {};
  return { title: 'Business details', body: `${customerBlock(d.customer)}<div class="cd2"><p class="q">The customer’s business</p>
    ${regBlock(cb)}
    ${common}</div>` };
}
const scumlCo = (d) => (d.cust_business ? d.cust_business.kind !== 'business-name' : (C.D.biz.find((b) => b.id === d.business_id)?.kind || 'company') !== 'business-name');
// The uploads the SCUML office needs: [kind, label, hint].
const scumlNeeded = (d) => [
  ['cac', 'CAC certificate', 'Certificate of incorporation or registration'],
  ['status', scumlCo(d) ? 'CAC status report' : 'CAC registration details', scumlCo(d) ? 'Shows the directors and shareholders' : 'Shows the proprietor'],
  ...(scumlCo(d) ? [['memart', 'Memorandum and articles (MEMART)', 'For limited companies']] : []),
  ['tin_slip', 'Company TIN slip', 'From FIRS or the JTB TIN portal'],
  ['nin_slip', 'Director’s NIN slip', 'Means of identification for the director'],
];
function scumlDocs(d, f) {
  const has = (k) => (C.docsCache || []).find((x) => x.kind === k && (!f || x.filing_id === f.id));
  const up = ([k, label, sub]) => docRow(label, has(k) ? `Uploaded ${dm(has(k).created_at)}` : sub, Boolean(has(k)), `<label class="k-btn secondary md" style="cursor:pointer">${has(k) ? 'Replace' : 'Upload'}<input type="file" accept="image/*,application/pdf" data-up="${k}|${label}" hidden></label>`);
  return { title: 'Required documents', body: `<div class="cd2"><p class="lead">These validate the details you gave. Photos or PDFs, up to 10 MB each.</p>${scumlNeeded(d).map(up).join('')}</div>` };
}
const mask = (v, n = 4) => (v ? `•••• ${String(v).slice(-n)}` : '—');
function scumlRows(d, f) {
  const cb = d.cust_business, i = d.info || {}, r = d.director || {};
  return [['Business', bizName(f)], ...(cb ? [['Type', cb.kind === 'business-name' ? 'Business name' : 'Limited company'], [cb.kind === 'business-name' ? 'BN number' : 'RC number', cb.number || '—']] : []),
    ['Company TIN', i.tin || '—'], ['Company address', [i.address, i.state].filter(Boolean).join(', ') || '—'], ['Nature of business', i.activity || '—'],
    ['Director', r.name || '—'], ['Director’s NIN', mask(r.nin)], ['Director’s BVN', mask(r.bvn)],
    ['Director’s bank account', r.account ? `${r.bank || ''} ${mask(r.account)}, ${r.account_name || ''}`.trim() : '—'], ['Director’s email', r.email || '—'], ['Director’s phone', r.phone || '—']];
}

// ---------- Trademarks ----------
// All 45 Nice classes (12th edition): [class, what it covers].
const CLASSES = TM_CLASSES.map(([n, short, ex]) => [n, ex, short]);
const clsName = (n) => (CLASSES.find((c) => c[0] === Number(n)) || [n, ''])[1];
const TM = {
  key: 'trademarks', slug: 'trademark', label: 'Trademarks', icon: 'Trademark', newTitle: 'New trademark', cta: 'New trademark', viewLabel: 'View trademark',
  regulator: 'the Trademarks Registry', role: 'Your agent at Encirco', gov_label: 'Registry fee', queryTitle: 'A quick question about your filing', queryFrom: 'From the examiner', queryDue: 'Reply by the date in the letter to keep your application moving.', replyTitle: 'Reply to the question', replyNote: 'No extra fee. Queen files your answer within 2 working days.',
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
      ${clsPicker(d.classes?.length ? d.classes : [25])}</div>` }),
    search: (d) => ({ title: 'Registry search', body: `<div class="cd2"><div class="bnr info">${ic('Search', 20)}<span class="c"><b>Queen searches the register for “${esc(d.mark || '')}” in ${d.classes?.length > 1 ? `classes ${esc(d.classes.join(', '))}` : `class ${esc(d.classes?.[0] || '')}`}</b><small>Before filing, we check for identical and similar marks and tell you the risk.</small></span></div>
      <p class="lead">If we find a mark that would likely block yours, we stop before filing and you can change the name, protect a logo instead, or talk it through with a trademark agent. You don’t pay twice.</p>
      ${note('Info', 'The search covers the public register. It is not legal advice.')}</div>` }),
    owner: (d) => ({ title: 'Owner and details', body: `<div class="cd2"><p class="q">Who owns the trademark?</p><div class="k-tiles"><label class="k-tile"><input type="radio" name="owner" value="business"${d.owner !== 'me' ? ' checked' : ''}>${ic('Building', 18)}${esc(C.curBiz()?.name || 'My business')}</label><label class="k-tile"><input type="radio" name="owner" value="me"${d.owner === 'me' ? ' checked' : ''}>${ic('User', 18)}Me, personally</label></div>
      ${field('Address on the certificate', 'address', d.address || '', { ph: '12 Allen Avenue, Ikeja', attrs: 'required maxlength="200"' })}
      ${select('State', 'state', [['', 'Choose a state'], ...NG_STATES.map((x) => [x, x])], d.state || C.curBiz()?.state || '')}
      ${field('Goods you sell under this name', 'goods', d.goods || clsName(d.classes?.[0]), { attrs: 'required maxlength="200"' })}
      ${docRow('Logo (optional)', (C.docsCache || []).some((x) => x.kind === 'logo') ? 'Uploaded' : 'PNG or JPG, black and white is best', (C.docsCache || []).some((x) => x.kind === 'logo'), '<label class="k-btn secondary md" style="cursor:pointer">Upload<input type="file" accept="image/png,image/jpeg" data-up="logo|Trademark logo"></label>')}
      ${docRow('Power of attorney', 'We prepare it, you sign it before we file', false, '<span class="k-pill grey">Prepared by us</span>')}</div>` }),
  },
  collect: (step, fd, d) => {
    if (step === 'mark') { d.mark_type = fd.get('mark_type') || 'word'; d.mark = String(fd.get('mark') || '').trim(); d.classes = fd.getAll('cls').map(Number).filter((n) => n >= 1 && n <= 45); if (!d.classes.length) d.classes = []; }
    if (step === 'owner') { d.owner = fd.get('owner') || 'business'; d.address = String(fd.get('address') || '').trim(); d.state = String(fd.get('state') || ''); d.goods = String(fd.get('goods') || '').trim(); }
    return d;
  },
  check: (step, d) => (step === 'mark' && !d.mark ? 'Enter the name to protect.' : step === 'mark' && !d.classes?.length ? 'Pick at least one class.' : step === 'owner' && !d.address ? 'Add the address for the certificate.' : step === 'owner' && !d.state ? 'Choose the state.' : ''),
  review: (d) => [['Mark', `${d.mark} (${d.mark_type === 'logo' ? 'logo' : 'word mark'})`], ['Class', `${d.classes?.[0]}, ${d.goods || clsName(d.classes?.[0])}`], ['Owner', d.owner === 'me' ? (C.D.profile.full_name || 'You') : C.curBiz()?.name || 'Your business'], ['Address', d.address || '—']],
  sections: (d) => [
    { title: 'Your mark', step: 'mark', rows: [['Mark', d.mark || '—'], ['Type', d.mark_type === 'logo' ? 'Logo' : 'Word mark'], ['Classes', (d.classes || []).map((c) => `Class ${c}, ${clsName(c).split(',')[0].toLowerCase()}`).join('; ') || '—']] },
    { title: 'Owner and details', step: 'owner', rows: [['Owner', d.owner === 'me' ? (C.D.profile.full_name || 'You') : C.curBiz()?.name || 'Your business'], ['Address on the certificate', [d.address, d.state].filter(Boolean).join(', ') || '—'], ['Goods sold under this name', d.goods || clsName(d.classes?.[0])]] },
  ],
  filesStep: 'owner',
  reviewNote: ['Clock', 'Registration takes 12 to 18 months. You can use the TM symbol from the day we file.'], payLabel: (p) => `Pay ${N(p.total_ngn)} and file`,
  timeline: (f) => {
    const paid = f.payment_status === 'paid', filed = (Boolean(f.registry_ref) || ['in_review', 'approved'].includes(f.status) || (f.status === 'query' && f.data?.pre_query_status === 'in_review')), q = f.status === 'query', ok = f.status === 'approved';
    return [[paid ? 'done' : 'now', paid ? 'Paid' : 'Payment requested', paid ? (f.paid_at ? dmy(f.paid_at) : '') : `${N(f.amount_ngn)} · we start once it lands`],
      [filed ? 'done' : paid ? 'now' : 'wait', 'Filed', f.registry_ref ? `Application ${f.registry_ref}` : 'After the registry search'],
      [ok ? 'done' : filed && f.data?.ack ? 'done' : filed ? 'now' : 'wait', 'Acknowledgement letter', 'Usually within 5 working days'],
      [q ? 'warn' : ok || f.data?.published ? 'done' : filed ? 'now' : 'wait', 'Examination', q ? 'A quick question, waiting for you' : 'Registry is checking the mark, 2 to 3 months'],
      [ok || f.data?.published ? 'done' : f.data?.ack ? 'now' : 'wait', 'Published in the Trademark Journal', '2 months for anyone to object'],
      [ok ? 'done' : 'wait', 'Certificate', 'Valid 7 years, then renew']];
  },
  props: (f) => [['Mark', f.data?.mark || '—'], ['Type', f.data?.mark_type === 'logo' ? 'Logo' : 'Word mark'], ['Class', String(f.data?.classes?.[0] || '—')], ['Owner', f.data?.owner === 'me' ? 'You' : bizName(f)], ['Application no.', f.registry_ref || 'After filing'], ['Filed', f.submitted_at ? dmy(f.submitted_at) : '—']],
  done: { icon: 'Certificate', title: (f) => `${f.data?.mark || 'Your mark'} is a registered trademark`, doc: 'Certificate of registration', rows: (f) => [['Registered', dmy(f.updated_at)], ['Valid until', dmy(new Date(new Date(f.updated_at).setFullYear(new Date(f.updated_at).getFullYear() + 7)).toISOString())], ['Renewal', 'We remind you 6 months before']], noteTxt: (f) => `You can now use the ® symbol next to ${f.data?.mark || 'your mark'}.` },
};


// ---------- Bank accounts ----------
const BANKS = [['gtbank', 'GTBank', 'Opens in 2 to 3 days. Free.', 'bank-gtbank'], ['moniepoint', 'Moniepoint', 'Opens in 1 day. Free POS available.', 'bank-moniepoint'], ['sterling', 'Sterling', 'Opens in about 2 days. Free.', 'bank-sterling'], ['uba', 'UBA', 'Opens in about 3 days. Free.', 'bank-uba'], ['premiumtrust', 'PremiumTrust', 'Opens in 1 to 2 days. Free.', 'bank-premiumtrust']];
// Banks customers can choose right now (the full list above keeps older filings' names).
const OPEN_BK = ['premiumtrust'];
const openBank = (k) => (OPEN_BK.includes(k) ? k : OPEN_BK[0]);
const bankOf = (k) => BANKS.find((b) => b[0] === k) || [k, k || 'Bank', '', 'bank-gtbank'];
const pn = (p) => [p.first, p.last].filter(Boolean).join(' ') || p.name || '';
function signers(d, f) {
  if (d.signatories?.length) return d.signatories;
  const reg = C.D.filings.find((x) => x.filing_slug === 'company' && x.business_id === (d.business_id || f?.business_id || C.curBiz()?.id));
  const ds = (reg?.data?.directors || []).filter((p) => /director/i.test(p.role || 'Director'));
  return ds.length ? ds.map((p) => ({ name: pn(p), role: 'Director', me: Boolean(p.me) })) : [{ name: C.D.profile.full_name || 'You', role: 'Director', me: true }];
}
const BANK = {
  key: 'bank-accounts', slug: 'bank-account', label: 'Bank accounts', icon: 'Bank', newTitle: 'Open a bank account', cta: 'Open an account', viewLabel: 'Go to bank accounts',
  regulator: 'the bank', role: 'Your agent at Encirco', gov_label: 'Account opening', queryTitle: 'The bank needs something from you', queryFrom: 'From the bank', replyTitle: 'Reply to the bank', replyNote: 'Queen sends it to the bank the same day.',
  tabs: [['all', 'All', () => true], ['open', 'Open', (f) => f.status === 'approved'], ['opening', 'Opening', OPEN]],
  cols: ['Bank', 'Business', 'Requested', 'Status'],
  row: (f) => [bankOf(f.data?.bank)[1], f.data?.account_number || (f.status === 'query' ? 'Waiting for you' : f.status === 'draft' ? 'Draft' : 'Account number pending'), bizName(f), f.submitted_at ? dm(f.submitted_at) : '—'],
  empty: { title: 'Open a business bank account', text: 'Pick a bank and we send your registration documents, director details and board resolution for you. No branch visit for most banks.', btn: 'Open an account', ask: 'Which bank should I open a business account with?', foot: () => 'Free includes 1 account. Growth opens several at once.' },
  name: (f) => `${bankOf(f.data?.bank)[1]} business account`,
  sub: (f) => `Current account / ${bizName(f)}`,
  steps: [['bank', 'Bank'], ['signers', 'Signatories'], ['docs', 'Documents'], ['review', 'Review and submit']],
  view: {
    bank: (d) => ({ title: 'Open a business bank account', body: `<div class="cd2"><p class="q">Choose a bank</p><div class="k-stack">${BANKS.filter((b) => OPEN_BK.includes(b[0])).map(([k, t, s, img]) => `<label class="k-ocard"><input type="radio" name="bank" value="${k}"${openBank(d.bank) === k ? ' checked' : ''}><img src="/assets/img/${img}.png" alt="" width="36" height="36" style="border-radius:8px;flex:none"><span class="t"><b>${t}</b><small>${s}</small></span></label>`).join('')}</div>
      ${select('Which business?', 'biz', C.D.biz.map((b) => [b.id, `${b.name}${C.bizReady && !C.bizReady(b) ? ' (being verified)' : ''}`]), d.business_id || C.curBiz()?.id)}
      ${select('Account type', 'acct', ['Business current account', 'Business savings account', 'Domiciliary account (USD)'], d.account_type || 'Business current account')}</div>` }),
    signers: (d, f) => { const ss = signers(d, f); return { title: 'Who will sign on the account?', body: `<div class="cd2">${ss.map((p, i) => `<div class="pr1"><span class="av1 s36">${esc(C.initials(p.name))}</span><span class="c"><b>${esc(p.name)}</b><small>${esc(p.role || 'Director')}</small></span>${p.bvn ? '<span class="k-pill green">BVN added</span>' : '<span class="k-pill grey">BVN needed</span>'}</div>${field(`BVN for ${esc(p.name)}`, `bvn_${i}`, p.bvn || '', { attrs: 'inputmode="numeric" maxlength="11" autocomplete="off"' })}`).join('')}
      ${ss.length > 1 ? `<p class="q" style="font-size:14px">Signing rule</p><div class="k-tiles"><label class="k-tile"><input type="radio" name="rule" value="either"${d.rule !== 'both' ? ' checked' : ''}>${ic('User', 18)}Either can sign</label><label class="k-tile"><input type="radio" name="rule" value="both"${d.rule === 'both' ? ' checked' : ''}>${ic('Users', 18)}Both must sign</label></div>` : ''}
      ${note('Lock', 'Your bank checks each BVN with NIBSS. Only Queen and the bank see it.')}</div>` }; },
    docs: (d, f) => {
      const reg = C.D.filings.find((x) => ['company', 'business-name'].includes(x.filing_slug) && x.business_id === (d.business_id || f?.business_id) && x.status === 'approved');
      const has = (k) => (C.docsCache || []).find((x) => x.kind === k);
      const up = (k, label, sub) => docRow(label, has(k) ? `Uploaded ${dm(has(k).created_at)}` : sub, Boolean(has(k)), `<label class="k-btn secondary md" style="cursor:pointer">Upload<input type="file" accept="image/*,application/pdf" data-up="${k}|${label}"></label>`);
      return { title: `Documents for ${bankOf(d.bank)[1]}`, body: `<div class="cd2">
        ${docRow('CAC certificate and status report', reg ? 'From your Encirco registration' : 'Upload it, or Queen asks for it', Boolean(reg), reg ? '' : `<label class="k-btn secondary md" style="cursor:pointer">Upload<input type="file" accept="image/*,application/pdf" data-up="cac|CAC certificate"></label>`)}
        ${docRow('Memorandum and articles', reg ? 'From your Encirco registration' : 'Limited companies only', Boolean(reg))}
        ${docRow('Board resolution to open account', 'We draft it, the directors sign it', false, '<span class="k-pill grey">Prepared by us</span>')}
        ${signers(d, f).filter((p) => !p.me).map((p) => up(`id_${p.name}`, `ID for ${p.name}`, 'NIN slip, driver licence or passport')).join('')}
        ${up('address', 'Proof of business address', 'Utility bill from the last 3 months')}
        ${note('Info', 'Files you already gave us are reused, so you only upload what is missing.')}</div>` };
    },
  },
  collect: (step, fd, d) => {
    if (step === 'bank') { d.bank = openBank(fd.get('bank')); d.business_id = fd.get('biz') || d.business_id; d.account_type = fd.get('acct'); }
    if (step === 'signers') { const ss = signers(d); d.signatories = ss.map((p, i) => ({ ...p, bvn: String(fd.get(`bvn_${i}`) || p.bvn || '').replace(/\D/g, '') || null })); d.rule = fd.get('rule') || 'either'; }
    return d;
  },
  check: (step, d) => (step === 'signers' && d.signatories.some((p) => p.bvn && p.bvn.length !== 11) ? 'A BVN has 11 digits.' : ''),
  review: (d, f) => [['Bank', bankOf(d.bank)[1]], ['Business', bizName({ business_id: d.business_id || f?.business_id })], ['Account type', d.account_type || 'Business current account'], ['Signatories', `${(d.signatories || []).map((p) => p.name.split(' ')[0]).join(', ')}${(d.signatories || []).length > 1 ? ` (${d.rule === 'both' ? 'both sign' : 'either signs'})` : ''}`]],
  reviewNote: ['Clock', 'Moniepoint usually opens accounts in 1 to 2 working days. Other banks can take up to 10.'],
  payLabel: () => 'Submit', submitLabel: (d) => `Submit to ${bankOf(d.bank)[1]}`, free: true,
  timeline: (f) => {
    const sent = f.status !== 'draft', q = f.status === 'query', ok = f.status === 'approved', inr = f.status === 'in_review';
    return [[sent ? 'done' : 'now', 'Submitted', f.submitted_at ? dm(f.submitted_at, true) : ''],
      [q ? 'warn' : ok ? 'done' : 'now', 'Bank review', q ? 'Paused, waiting for you' : ok ? 'Approved' : `${bankOf(f.data?.bank)[1]} checks your documents`],
      [ok ? 'done' : inr ? 'now' : 'wait', 'Video call with a director', 'Only if the bank asks'],
      [ok ? 'done' : 'wait', 'Account number issued', ok && f.data?.account_number ? f.data.account_number : 'We show it here']];
  },
  props: (f) => [['Bank', bankOf(f.data?.bank)[1]], ['Type', (f.data?.account_type || 'Business current account').replace('Business ', '')], ...(f.data?.account_number ? [['Account number', f.data.account_number]] : []), ['Signatories', (f.data?.signatories || []).map((p) => p.name.split(' ')[0]).join(', ') || '—'], ['Submitted', f.submitted_at ? dmy(f.submitted_at) : '—']],
  done: { icon: 'Bank', title: (f) => `${bankOf(f.data?.bank)[1]} business account`, doc: 'Account opening letter', rows: (f) => [['Account number', f.data?.account_number || 'Queen adds it shortly'], ['Bank', bankOf(f.data?.bank)[1]], ['Opened', dmy(f.updated_at)]] },
};

// ---------- engine ----------
function engine(cfg, parts) {
  const B = `${C.BASE}${cfg.key}/`;
  const [a, b] = parts;
  if (!a) return list(cfg, B);
  if (a === 'new') {
    const id = new URLSearchParams(location.search).get('id');
    const f = id && C.D.filings.find((x) => x.id === id);
    if (!f && cfg.slug === 'bank-account' && C.plan().slug === 'starter' && C.D.filings.some((x) => x.filing_slug === 'bank-account' && x.status !== 'rejected')) return limit(cfg, B);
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
    <form class="k-tool" data-search role="search"><label class="k-search">${ic('Search', 16)}<input name="q" value="${esc(q)}" placeholder="Search ${esc(cfg.label === 'SCUML' ? 'SCUML filings' : cfg.label.toLowerCase())}…" aria-label="Search"></label><span class="sp"></span><a class="k-btn brand md" href="${B}new/" data-link>${ic('Plus', 18)}<span class="wd">${cfg.cta}</span><span class="nr">New</span></a></form>
    <div class="tb2" role="table"><div class="tr th" role="row">${cfg.cols.map((c, i) => `<span${i && i < 3 ? ' class="hm"' : ''}>${c}</span>`).join('')}<span></span></div>
    ${rows.map((f) => { const [n, s, c, d] = cfg.row(f); return `<a class="tr" role="row" href="${B}${f.id}/" data-link><span class="nm"><span class="k-ibox">${ic(cfg.icon, 18)}</span><span style="min-width:0"><b>${esc(n)}</b><small>${esc(s)}</small></span></span><span class="hm">${esc(c)}</span><span class="hm">${esc(d)}</span><span class="st2">${C.pill(f)}${delBtn(f, B)}</span>${ic('Chevron right', 16)}</a>`; }).join('') || '<div class="tr"><span style="grid-column:1/-1;color:var(--text-secondary)">Nothing here yet.</span></div>'}</div></div>`,
  bind: () => { const f = document.querySelector('[data-search]'); f?.addEventListener('submit', (e) => { e.preventDefault(); const v = f.q.value.trim(); C.nav(`${B}?${new URLSearchParams({ ...(tab !== 'all' ? { t: tab } : {}), ...(v ? { q: v } : {}) })}`); }); } };
}

// Trademarks are priced per class (and per mark when a word and logo are filed together), the same as enc_trademark_total.
// Trademark: ₦60,000 for the first class, ₦50,000 for each extra class (same as enc_trademark_total).
function perClass(slug, p, d) {
  if (slug !== 'trademark' || !p) return p;
  const k = Math.max(1, Math.min(45, Array.isArray(d.classes) ? d.classes.length : 1)), m = d.mark_type === 'combined' ? 2 : 1;
  const total = (60000 + 50000 * (k - 1)) * m, fee = p.encirco_fee_ngn * k * m, vat = Math.round(fee * 0.075);
  return { ...p, encirco_fee_ngn: fee, vat_ngn: vat, gov_fee_ngn: total - fee - vat, total_ngn: total, classes: k * m };
}
// Pick every class the mark should cover, from all 45, with a search box.
function clsPicker(sel) {
  const on = new Set(sel.map(Number));
  return `<div class="tc1" data-cls><div class="tc1-h"><span class="k-label">Trademark classes<span class="req" aria-hidden="true">*</span></span><small data-clsn>${on.size} selected</small></div>
    <p class="tc1-x">A class is a group of goods or services. Your trademark only protects you in the classes you pick, so choose every one you sell in. The first class is ₦60,000 and each extra class adds ₦50,000.</p>
    <div class="k-box tc1-q">${ic('Search', 16)}<input type="search" placeholder="Search classes, like “shoes” or “software”" aria-label="Search classes" data-clsq></div>
    <div class="tc1-l" role="group" aria-label="Trademark classes">${CLASSES.map(([n, ex, short]) => `<label class="tc1-i" data-t="${esc(`${n} ${short} ${ex}`.toLowerCase())}"><input type="checkbox" name="cls" value="${n}"${on.has(n) ? ' checked' : ''}><span class="n">${n}</span><span class="c"><b>${esc(short)}</b><small>${esc(ex)}</small></span></label>`).join('')}</div></div>`;
}

function flow(cfg, B, f, step) {
  const d = f?.data || {};
  const S = cfg.steps, idx = S.findIndex((s) => s[0] === step);
  const doneUpto = f ? S.findIndex((s) => s[0] === f.step) : 0;
  const href = (k) => `${B}new/${k === S[0][0] ? '' : k + '/'}${f ? `?id=${f.id}` : ''}`;
  const p = withPlan(perClass(cfg.slug, price(cfg.slug), d), cfg.slug);
  const crumbs = [[cfg.label, B], [cfg.newTitle]];
  const rail = steps(cfg.newTitle, S, step, (k, i) => i < Math.max(doneUpto, idx), f ? href : null);
  const side = (withSum = true) => `<aside class="sd1">${withSum ? summary(p ? { ...p, gov_label: cfg.gov_label } : null) : ''}${hand()}</aside>`;
  if (step === 'review') {
    const pay = f?.payment_status && f.payment_status !== 'unpaid';
    const sec = (title, st, body) => `<section class="cd2 rv1"><div class="rv1-h"><b>${esc(title)}</b>${pay || !st ? '' : `<a class="k-btn ghost sm" href="${href(st)}" data-link>${ic('Edit', 14)}Edit</a>`}</div>${body}</section>`;
    const files = f ? (C.docsCache || []).filter((y) => y.filing_id === f.id) : [];
    const secs = cfg.sections ? cfg.sections(d, f) : [{ title: 'Details', step: S[1]?.[0], rows: (cfg.submission || cfg.review)(d, f) }];
    const fileStep = cfg.filesStep || S.find((x) => x[0] === 'docs')?.[0] || null;
    const confirmTxt = cfg.consent ? cfg.consent(d, f) : 'I’ve checked these details and they’re correct.';
    return { crumbs, html: `<div class="fl1">${rail}<form class="fm1" novalidate data-flow><h1>Review and pay</h1><p class="lead">Check everything below before you pay. This is exactly what Queen files.</p>
      ${d.customer?.email ? sec('Customer', S[1]?.[0], `${dt('Name', esc(d.customer.name || '—'))}${dt('Email', esc(d.customer.email))}${d.customer.phone ? dt('Phone', esc(d.customer.phone)) : ''}`) : ''}
      ${secs.map((x) => sec(x.title, x.step, x.rows.map(([k, v]) => dt(k, esc(v))).join(''))).join('')}
      ${files.length || fileStep ? sec('Files', fileStep, files.map((y) => `<div class="dr1"><span class="ic">${ic('File text', 18)}</span><span class="c"><b>${esc(y.name)}</b><small>Uploaded ${esc(dm(y.created_at))}</small></span><button class="k-btn secondary md" type="button" data-open="${esc(y.path)}">Open</button></div>`).join('') || '<p class="lead">No files uploaded.</p>') : ''}
      <section class="cd2 rv1"><div class="rv1-h"><b>Payment</b></div>
      ${cfg.free ? `<div class="av2"><span style="color:var(--text-secondary)">Account opening</span><span>Free on your plan</span></div><div class="av2"><span style="color:var(--text-secondary)">Opening deposit</span><span>Confirmed with ${esc(bankOf(d.bank)[1])}</span></div>` : p ? `<div class="av2"><span style="color:var(--text-secondary)">Price, all in</span><span>${N(p.list_ngn ?? p.total_ngn)}</span></div>${p.discount_ngn ? `<div class="av2"><span style="color:var(--text-secondary)">${esc(p.discount_label)}</span><span style="color:var(--text-success)">−${N((p.list_ngn ?? p.total_ngn) - p.total_ngn)}</span></div>` : ''}${codeRows(f, p.total_ngn, pay)}<div class="av2" style="font-size:16px;font-weight:500"><span>Total</span><span>${N(p.total_ngn - codeOff(f, p.total_ngn))}</span></div>` : ''}
      ${!pay ? `<label class="ck1"><input type="checkbox" name="consent"${d.consent_at ? ' checked' : ''}>${esc(confirmTxt)}</label>` : ''}
      ${note(cfg.reviewNote[0], cfg.reviewNote[1])}${!cfg.free && C.D.payMode === 'test' ? note('Info', 'Test mode: no real money is taken. Pay with a Paystack test card.') : ''}${cfg.free ? '' : pay ? C.payBox(f) : note('Lock', 'You pay on the next screen by card, bank transfer or USSD, secured by Paystack. Queen files as soon as it is paid.')}</section>
      <div class="acts1">${idx > 0 ? `<a class="k-btn secondary md" href="${href(S[idx - 1][0])}" data-link>Back</a>` : ''}<span class="sp"></span>${delBtn(f, B, true)}<button class="k-btn brand md" type="submit"${pay && !cfg.free ? ' disabled' : ''}>${cfg.free ? cfg.submitLabel(d) : f?.payment_status === 'paid' ? 'Paid' : pay ? 'Payment requested' : p ? cfg.payLabel({ ...p, total_ngn: p.total_ngn - codeOff(f, p.total_ngn) }) : 'Pay and submit'}</button></div><p class="k-err" role="alert" data-err></p></form>${side(!cfg.free)}</div>`, bind: () => bind(cfg, B, f, step) };
  }
  const v = cfg.view[step](d, f);
  return { crumbs, html: `<div class="fl1">${rail}<form class="fm1" novalidate data-flow><h1>${esc(v.title)}</h1>${v.body}${actions({ back: idx > 0 ? href(S[idx - 1][0]) : null, draft: Boolean(f), next: v.next || 'Continue', extra: delBtn(f, B, true) })}</form>${side()}</div>`, bind: () => bind(cfg, B, f, step) };
}

function bind(cfg, B, f, step) {
  const fm = document.querySelector('[data-flow]'); if (!fm) return;
  bindCommon(fm);
  // SCUML for your own business: picking a business fills in its registered name and number.
  fm.querySelectorAll('[name=biz]').forEach((r) => r.addEventListener('change', () => {
    const b = C.D.biz.find((x) => x.id === r.value); if (!b) return;
    const n = fm.querySelector('[name=cb_name]'), no = fm.querySelector('[name=cb_no]'), k = fm.querySelector('[name=cb_kind]');
    if (n) n.value = b.name || ''; if (no) no.value = b.rc_number || ''; if (k) k.value = b.kind === 'business-name' ? 'business-name' : 'company';
  }));
  // Trademark classes: search, count and live price
  const box = fm.querySelector('[data-cls]');
  if (box) {
    const upd = () => {
      const n = box.querySelectorAll('input[name=cls]:checked').length; box.querySelector('[data-clsn]').textContent = `${n} selected`;
      const os = document.querySelector('.sd1 .os1'), mt = fm.querySelector('input[name=mark_type]:checked')?.value || 'word';
      const p = withPlan(perClass('trademark', price('trademark'), { classes: Array(Math.max(1, n)).fill(0), mark_type: mt }), 'trademark');
      if (os && p) os.outerHTML = summary(p);
    };
    box.addEventListener('change', upd);
    box.querySelector('[data-clsq]').addEventListener('input', (e) => { const q = e.target.value.trim().toLowerCase(); box.querySelectorAll('.tc1-i').forEach((l) => { l.hidden = Boolean(q) && !l.dataset.t.includes(q); }); });
  }
  const S = cfg.steps, idx = S.findIndex((s) => s[0] === step);
  const err = (t) => { const e = fm.querySelector('[data-err]'); if (e) e.textContent = t || ''; };
  const busy = async (fn) => { const b = fm.querySelector('[type=submit]'); const t = b.textContent; b.disabled = true; try { await fn(); } catch (e) { err(C.friendly(e)); } finally { if (b.isConnected) { b.disabled = false; b.textContent = t; } } };
  if (f && !C.docsCache?.some((x) => x.filing_id === f.id)) C.sb.from('enc_documents').select('*').eq('filing_id', f.id).then(({ data }) => { if (data?.length) { C.docsCache = data; C.render(); } });
  fm.querySelectorAll('[data-open]').forEach((b) => b.addEventListener('click', () => viewDoc(b.dataset.open, b.dataset.oname || b.closest('.dr1,.rv1-p,.rv1-r,[data-docrow]')?.querySelector('b,span')?.textContent || 'Document', b)));
  fm.querySelector('[data-draft]')?.addEventListener('click', () => busy(async () => { await saveFiling(f, { data: cfg.collect(step, new FormData(fm), { ...f.data }) }); C.toast('Draft saved.'); }));
  fm.querySelectorAll('[data-up]').forEach((inp) => inp.addEventListener('change', () => busy(async () => {
    const file = inp.files?.[0]; if (!file) return;
    if (file.size > 10 * 1024 * 1024) return err('Files up to 10 MB.');
    let ff = f; if (!ff) { const d0 = cfg.collect(step, new FormData(fm), {}); ff = await createFiling(cfg.slug, d0, cfg.newTitle, Boolean(d0.customer)); }
    const [kind, label] = inp.dataset.up.split('|');
    const path = `${C.D.user.id}/${ff.id}/${kind}-${Date.now()}-${file.name.replace(/[^\w.-]+/g, '_')}`;
    const { error } = await C.sb.storage.from('enc-vault').upload(path, file, { contentType: file.type, upsert: false }); if (error) throw error;
    const { data: doc, error: e2 } = await C.sb.from('enc_documents').insert({ owner_id: C.D.user.id, business_id: ff.business_id, filing_id: ff.id, folder: cfg.label, name: label, path, size_bytes: file.size, mime: file.type, kind }).select('*').single(); if (e2) throw e2;
    // Replacing a file: the new one takes the old one's place.
    const prev = (C.docsCache || []).filter((x) => x.filing_id === ff.id && x.kind === kind && x.id !== doc.id);
    if (prev.length) { await C.sb.storage.from('enc-vault').remove(prev.map((x) => x.path)); await C.sb.from('enc_documents').delete().in('id', prev.map((x) => x.id)); }
    C.docsCache = [...(C.docsCache || []).filter((x) => x.filing_id === ff.id && !prev.includes(x)), doc];
    if (!f) C.nav(`${B}new/${step}/?id=${ff.id}`); else C.render();
  })));
  fm.addEventListener('submit', (e) => {
    e.preventDefault(); err('');
    if (step === 'review') return busy(async () => {
      if (!fm.consent?.checked && f.payment_status === 'unpaid') throw new Error(cfg.consent ? 'Tick the consent box to continue.' : 'Tick the box to confirm the details are correct.');
      if (f.payment_status === 'unpaid') await saveFiling(f, { data: { ...f.data, consent_at: new Date().toISOString() } });
      if (f.payment_status === 'unpaid') { const r1 = await C.sb.rpc('enc_request_payment', { p_filing: f.id, p_method: 'card' }); if (r1.error) throw r1.error; }
      const r3 = await C.sb.rpc('enc_submit_filing', { p_filing: f.id }); if (r3.error) throw r3.error;
      await C.reload(); await payNow(B, f.id);
    });
    const d = cfg.collect(step, new FormData(fm), { ...(f?.data || {}) });
    // A business brought to Encirco can't be used for filings until Queen has verified it (v1-kyb.js).
    const nb = !d.customer && !d.cust_business && C.D.biz.find((x) => x.id === d.business_id);
    if (nb && C.bizReady && !C.bizReady(nb)) return err(`${nb.name} is still being verified. You can start this once Queen has checked its CAC documents, usually within 1 working day.`);
    const m = cfg.check(step, d, f); if (m) return err(m);
    busy(async () => {
      let ff = f;
      const title = cfg.slug === 'bank-account' ? `${bankOf(d.bank)[1]} business account` : cfg.slug === 'trademark' ? `Trademark ${d.mark || ''}`.trim() : d.cust_business?.name ? `SCUML for ${d.cust_business.name}` : `SCUML for ${C.D.biz.find((b) => b.id === (d.business_id || C.curBiz()?.id))?.name || 'your business'}`;
      if (!ff) ff = await createFiling(cfg.slug, d, title, Boolean(d.customer));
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
    ${docs.map((d) => `<div class="dr1"><span class="ic">${ic('File text', 18)}</span><span class="c"><b>${esc(String(d.name || '').replace(/\.(pdf|png|jpe?g|webp)$/i, ''))}</b><small>${esc(/pdf/i.test(d.mime || d.path || '') ? 'PDF' : ((String(d.path || '').match(/\.(png|jpe?g|webp)$/i) || [])[1] || 'File').toUpperCase().replace('JPEG', 'JPG'))}${d.size_bytes ? `, ${Math.round(d.size_bytes / 1024)} KB` : ''}</small></span><button class="k-btn secondary md" type="button" data-open="${esc(d.path)}">Open</button></div>`).join('') || `<p class="lead">Your ${esc(cfg.done.doc.toLowerCase())} appears here once Queen uploads it.</p>`}
    <div>${cfg.done.rows(f).map(([k, v]) => dt(k, esc(v))).join('')}</div>${cfg.done.noteTxt ? note('Info', esc(cfg.done.noteTxt(f))) : ''}</div>
    <div class="acts1"><span class="sp"></span><a class="k-btn secondary md" href="${B}" data-link>Done</a><a class="k-btn brand md" href="${B}${f.id}/documents/" data-link>See documents</a></div></div><aside class="sd1">${hand()}</aside></div>`,
  bind: () => document.querySelectorAll('[data-open]').forEach((b) => b.addEventListener('click', () => viewDoc(b.dataset.open, b.dataset.oname || b.closest('.dr1,.rv1-p,.rv1-r,[data-docrow]')?.querySelector('b,span')?.textContent || 'Document', b))) };
}

function limit(cfg, B) {
  const l = list(cfg, B);
  return { crumbs: l.crumbs, html: `${l.html}<div class="k-ov" data-ovl><div class="k-modal" role="dialog" aria-modal="true" aria-labelledby="lim-h"><a class="k-close" href="${B}" data-link aria-label="Close">${ic('Close', 20)}</a><span class="okb" style="background:var(--bg-accent-subtle)">${ic('Bank', 28).replace('k-i', 'k-i" style="color:var(--icon-accent)')}</span><h2 id="lim-h">Open more accounts on Growth</h2><p style="font-size:15px;color:var(--text-secondary)">Free includes 1 business bank account. Growth lets you open accounts at several banks at once and adds Compass, your AI business advisor.</p>
    <label class="k-ocard"><input type="radio" checked>${ic('Arrow up circle', 22)}<span class="t"><b>Growth</b><small>Several bank accounts, unlimited Compass, 10% off every filing</small></span></label>
    ${note('Info', 'Start with a 14-day free trial. Payments for plans are arriving soon.')}<div class="acts1"><a class="k-btn ghost md" href="${B}" data-link>Not now</a><span class="sp"></span><a class="k-btn brand md" href="${C.BASE}settings/billing/" data-link>Upgrade to Growth</a></div></div></div>`, bind: l.bind };
}
