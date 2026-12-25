// Flow 03 · Business name in AI mode (Figma AI-B1…AI-B7). Same thread shell as AI-C (f-ai.js); cards come from the filing's real state.
import { kit, wantsAnswer } from './flows.js';
import { ai } from './f-ai.js';

const { di, money, dmy, dlong, uid, title, esc, sb, friendly, spin, payMethods, timerBox, saveDraft, loadFiling, precheck, openSheet, closeSheet, ACTIVITIES, STATES, W } = kit;
const C = () => kit.C;
const $ = (s, el = document) => el.querySelector(s);
const SLUG = 'business-name';
const { user, trace, say, card, when, stepIcon } = ai;
const CATS = { logistics: 'delivery', food: 'food', retail: 'retail', fashion: 'fashion', services: 'services', tech: 'tech', property: 'property', agro: 'farming', health: 'health', manufacturing: 'manufacturing', energy: 'energy' };
const price = (st) => st.f.filing_prices?.total_ngn || 16125;
const nm = (st) => title(st.d.reserved_name || st.d.names?.[0] || 'your business');
const me = (st) => { const d = st.d; if (!d.proprietors?.length) { const D = C().D; d.proprietors = [{ id: uid(), me: true, name: D.profile.full_name || '', email: D.user.email || '', phone: D.profile.phone || '' }]; } return d.proprietors[0]; };
const docOf = (st, p, k) => st.docs.filter((x) => x.person === p.id && x.kind === k).pop();
const bnNo = (f) => (f.rc_number ? (/^bn/i.test(f.rc_number) ? f.rc_number : `BN ${f.rc_number}`) : '');
const short = (d) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

function pre(st) {
  const d = st.d; const n = d.names?.[0] || '';
  if (!n || d.precheck_for === n || d.precheck_err_for === n) return;
  const r = precheck(n);
  const err = /\b(limited|ltd|plc)\b\.?$/i.test(n) ? 'Business names can’t end in “Limited” or “Ltd”.' : !r.format ? 'The name has characters CAC doesn’t accept.' : r.consent.length ? `“${title(r.consent[0])}” needs consent from a regulator before CAC accepts it.` : '';
  if (err) Object.assign(d, { precheck_err: err, precheck_err_for: n, prechecked: null, precheck_for: null });
  else Object.assign(d, { precheck_err: null, precheck_err_for: null, precheck_for: n, prechecked: [['Exact match', 'No clash with your filings', 'ok'], ['Similar names', 'The name desk searches the CAC register after payment', 'wait'], ['Restricted words', 'None', 'ok']] });
  if (st.f.status === 'draft') saveDraft(st).catch(() => {});
}
const KEYS = [[/deliver|logistic|haul|courier|dispatch|transport|freight/i, 'Logistics'], [/bak|cake|pastr|bread/i, 'Bakery'], [/restaurant|cater|caf[eé]|kitchen|chop/i, 'Restaurant'], [/food|snack|drink|juice/i, 'Food processing'], [/fashion|cloth|tailor|textile|wear/i, 'Fashion'], [/salon|beauty|hair|cosmetic|makeup|spa\b/i, 'Beauty'], [/software|app\b|website|tech|\bIT\b|digital product/i, 'Software'], [/payment|fintech|wallet/i, 'Fintech'], [/marketing|media|content|advert|design/i, 'Digital marketing'], [/real estate|property|letting|rent/i, 'Real estate'], [/build|construct/i, 'Construction'], [/farm|agro|poultry|crop|fish/i, 'Agriculture'], [/school|tutor|train|educat/i, 'Education'], [/clinic|pharm|health|medic/i, 'Healthcare'], [/event|entertain|music|party/i, 'Events'], [/import|export/i, 'Import'], [/travel|tour/i, 'Travel'], [/oil|gas|energy|solar/i, 'Oil'], [/wholesale|distribut/i, 'Wholesale'], [/shop|store|retail|sell|sale/i, 'Retail'], [/consult|advis|account|legal/i, 'Consulting']];
const guess = (desc) => { const k = KEYS.find(([r]) => r.test(desc)); return (k && ACTIVITIES.find(([t]) => t.startsWith(k[1]))) || ACTIVITIES.find(([t]) => /Consulting/.test(t)); };
const filled = (st) => { const d = st.d, p = me(st); return !!(d.activity && d.description && d.commencement && d.address?.street && d.address?.state && p.occupation); };
const verified = (st) => { const p = me(st); return !!(p.dob && /^\d{11}$/.test(p.nin || '') && docOf(st, p, 'id') && st.d.signed); };

ai.PLANS[SLUG] = (st) => {
  pre(st);
  const d = st.d, f = st.f, s = st.nc?.status;
  const n = title(d.names?.[0] || 'your name');
  const name = d.precheck_err || s === 'queried' ? 'warn' : d.precheck_for ? 'done' : 'now';
  const fill = filled(st) ? 'done' : 'now';
  const sig = verified(st) && fill === 'done' ? 'done' : fill === 'done' ? 'warn' : '';
  return [
    ['Check name on CAC', `Check “${n}” · CAC confirms after payment`, name],
    ['Fill BN 1 from your profile', 'Fill BN 1 from your profile', fill],
    ['Signature and start date', 'Your signature and start date', sig],
    [`Approve and pay ${money(price(st))}`, `Approve and pay ${money(price(st))}`, f.status !== 'draft' ? 'done' : sig === 'done' ? 'warn' : ''],
    ['Submit and track', 'Submit to CAC and track', f.status === 'approved' ? 'done' : f.status === 'query' ? 'warn' : f.status !== 'draft' ? 'now' : ''],
    ['Save certificate to Vault', 'Save certificate to your Vault', f.status === 'approved' ? 'done' : ''],
  ];
};

const radio = (name, v, sel, t, s, form) => `<label class="th-opt"><input class="dk-radio" type="radio" name="${name}" value="${esc(v)}" form="${form}"${sel ? ' checked' : ''}><span class="t"><b>${esc(t)}</b>${s ? `<small>${esc(s)}</small>` : ''}</span></label>`;
function pickCard(st, opts, id, btn) {
  const first = opts[0] || '';
  return card('Pick a name', id === 'aib-pick' ? 'Encirco pre-checked these for restricted words. The name desk confirms on CAC after payment.' : 'Suggestions from the Encirco name desk. Retries are free.', `<div class="th-opts" role="radiogroup" aria-label="Name">${opts.map((o, i) => radio('pick', o, i === 0, title(o), i === 0 ? 'Says what you do' : '', id)).join('')}${radio('pick', '__own', !opts.length, 'Check my own idea', '', id)}</div>
    <div class="dk-in"><input name="own" form="${id}" maxlength="120" placeholder="Type another business name" aria-label="Another business name"></div>`,
  `<form id="${id}" ${id === 'aib-pick' ? 'data-aibname' : 'data-aibretry'}><span class="sp"></span><button class="b b-dark b-sm" type="submit">${esc(btn(title(first)))}</button></form>`, 'ai');
}

function feed(st, plan) {
  const d = st.d, f = st.f, nc = st.nc, p = me(st);
  pre(st);
  const out = [user(d.prompt || `Register ${nm(st)} as a business name.`)];
  if (d.precheck_err) {
    out.push(trace('alert', `“${esc(title(d.names[0]))}” can’t be filed as it is`));
    out.push(say(`${esc(d.precheck_err)} These are close to what you want and likely to pass:`));
    out.push(pickCard(st, kit.suggest(d.names[0], d.category).map((x) => x.replace(/ Limited$/i, '')), 'aib-pick', (n) => n ? `Use ${n}` : 'Check this name'));
    return out.join('');
  }
  out.push(trace('check', `Checked “${esc(title(d.names?.[0] || ''))}” for restricted words and your other filings`));
  out.push(say(`Good news, nothing in the name blocks it. A business name suits a ${d.bn_type === 'partnership' ? 'partnership' : 'solo owner'} and costs ${money(price(st))} all-in. I’ve started the BN 1 form from your profile; the Encirco name desk confirms the name on the CAC register after payment.`));
  out.push(card(`Plan · ${plan.length} steps`, '', `<ol class="th-steps">${plan.map(([, t, s]) => `<li class="${s || 'todo'}">${stepIcon(s)}<span>${esc(t)}</span>${s === 'now' && !d.ai_plan_ok ? '<small>Now</small>' : ''}</li>`).join('')}</ol>`,
    d.ai_plan_ok ? '' : `<a class="b b-ghost b-sm" href="${C().BASE}f/${f.id}/" data-link>Edit plan</a><span class="sp"></span><button class="b b-dark b-sm" type="button" data-ai="planok">Looks good</button>`));
  if (!d.ai_plan_ok) return out.join('');

  // AI-B3 · the answers a profile can't give
  const known = [d.names?.[0], d.bn_type, p.name, p.email, p.phone, d.email || p.email, C().D.biz?.name].filter(Boolean).length + 8;
  out.push(trace('check', `Filled BN 1 · ${known} fields from your profile`));
  if (!filled(st)) {
    const asks = [!d.commencement, !d.description, !d.address?.street, !p.occupation].filter(Boolean).length;
    const next1 = new Date(); next1.setMonth(next1.getMonth() + 1, 1);
    out.push(say(`${asks === 1 ? 'One quick thing' : asks === 2 ? 'Two quick things' : 'A few quick things'} and we’re ready:`));
    out.push(card(`Encirco needs ${asks} answer${asks === 1 ? '' : 's'}`, '', `<form class="th-form" id="aib-basics" data-aibbasics>
      ${!d.commencement ? `<div class="dk-field"><label>When did (or will) the business start?</label><div class="th-chips">${[['today', 'Today'], ['next', short(next1)]].map(([v, t], i) => `<label class="b b-line b-sm"><input type="radio" name="start" value="${v}"${i ? '' : ' checked'} style="margin:0 6px 0 0">${t}</label>`).join('')}<label class="b b-line b-sm"><input type="radio" name="start" value="pick" style="margin:0 6px 0 0">Pick a date <input type="date" name="startdate" aria-label="Start date" style="border:0;background:none;font:inherit;color:inherit;margin-left:6px"></label></div></div>` : ''}
      ${!d.description ? `<label class="dk-field"><span class="lb">What does the business do?</span><div class="dk-in"><input name="description" maxlength="600" required placeholder="Same-day parcel delivery for online stores in Lagos"></div></label>` : ''}
      ${!d.address?.street ? `<label class="dk-field"><span class="lb">Where does it operate?</span><div class="dk-in"><input name="street" maxlength="160" required placeholder="3 Creek Road, Apapa"></div></label><div class="dk-row2"><label class="dk-field"><span class="lb">LGA</span><div class="dk-in"><input name="lga" maxlength="60" required></div></label><label class="dk-field"><span class="lb">State</span>${kit.sel('state', 'Lagos', STATES)}</label></div>` : ''}
      ${!p.occupation ? `<label class="dk-field"><span class="lb">Your occupation</span><div class="dk-in"><input name="occupation" maxlength="80" required placeholder="e.g. Logistics manager"></div></label>` : ''}</form>`,
    `<span class="th-wa">${di('home', 14)}We record your home address as the same, change it in the form</span><span class="sp"></span><button class="b b-dark b-sm" type="submit" form="aib-basics">Continue</button>`, 'ai'));
    return out.join('');
  }
  out.push(trace('check', 'BN 1 filled from your profile'));

  // AI-B4 · proprietor verification + signature
  if (!verified(st)) {
    const id = docOf(st, p, 'id');
    const ninOk = /^\d{11}$/.test(p.nin || '') && p.dob;
    out.push(say('Last thing before payment: CAC needs to confirm it’s really you. Encirco checks your NIN with NIMC before filing.'));
    out.push(card(`Verify ${esc(p.name || 'yourself')}`, 'Takes about a minute.', `<div class="th-person" style="flex-direction:column;align-items:stretch;gap:6px"><div style="display:flex;gap:10px;align-items:center"><span class="dk-av">${esc(ai.initials(p.name || '?'))}</span><span class="t"><b>${esc(p.name)}</b><small>${d.bn_type === 'partnership' ? 'Managing partner' : 'Sole proprietor'}</small></span></div>
      <ol class="th-steps">
        <li class="${ninOk ? 'done' : 'warn'}">${stepIcon(ninOk ? 'done' : 'warn')}<span>${ninOk ? `NIN ${esc(p.nin.slice(0, 4))}•••••${esc(p.nin.slice(-2))} added · Encirco verifies it with NIMC` : 'NIN and date of birth'}</span></li>
        <li class="${id ? 'done' : 'warn'}">${stepIcon(id ? 'done' : 'warn')}<span>${id ? esc(id.name) : 'Passport photo or NIN slip'}</span><small>${id ? (id.verified ? 'Verified' : 'Uploaded') : 'Plain white background'}</small></li>
        <li class="${d.signed ? 'done' : 'warn'}">${stepIcon(d.signed ? 'done' : 'warn')}<span>Signature on the BN 1 declaration</span><small>${d.signed ? `Signed by ${esc(d.signed.name)}` : 'Type to sign'}</small></li></ol>
      ${ninOk ? '' : `<form id="aib-nin" data-aibnin class="dk-row2"><label class="dk-field"><span class="lb">NIN</span><div class="dk-in mono"><input name="nin" inputmode="numeric" maxlength="11" pattern="[0-9]{11}" required value="${esc(p.nin || '')}" autocomplete="off"></div></label><label class="dk-field"><span class="lb">Date of birth</span><div class="dk-in"><input type="date" name="dob" required value="${esc(p.dob || '')}"></div></label></form>`}</div>`,
    `${ninOk ? '' : `<button class="b b-line b-sm" type="submit" form="aib-nin">Save NIN</button>`}<span class="sp"></span>${id ? '' : `<label class="b b-line b-sm" style="position:relative">Upload photo<input type="file" accept="application/pdf,image/png,image/jpeg,image/webp" data-aibup="id" style="position:absolute;opacity:0;width:1px;height:1px"></label>`}${d.signed ? '' : '<button class="b b-dark b-sm" type="button" data-aib="sign">Sign</button>'}`, 'ai'));
    return out.join('');
  }
  out.push(trace('check', `Signed by ${esc(d.signed.name)}`));

  // AI-B5 · approve and pay
  const lines = (f.filing_prices?.lines || []).map(([t, n]) => `<div class="dk-kv"><span>${esc(t)}</span><span>${money(n)}</span></div>`).join('');
  if (f.status === 'draft') {
    out.push(say('Ready to file. Approve and I’ll submit to CAC, most business names are approved in 1–3 working days.'));
    out.push(card('Approve and pay', 'Nothing is submitted until you approve.', `${lines}<div class="dk-kv"><span>Pay from</span><span></span></div>${payMethods(st)}<div class="dk-div"></div><div class="dk-kv tot"><span>Total</span><span>${money(price(st))}</span></div>`,
      `<span class="th-wa">${di('message', 14)}or reply YES here</span><span class="sp"></span><button class="b b-ghost b-sm" type="button" data-ai="later">Not now</button><button class="b b-blue b-sm" type="button" data-aib="approve">Approve & pay ${money(price(st))}</button>`, 'pay'));
    return out.join('');
  }
  out.push(card(`Approved by ${esc(C().D.profile.full_name?.split(' ')[0] || 'you')}`, 'Nothing is submitted until you approve.', `<div class="dk-kv"><span>${f.payment_status === 'paid' ? 'Paid' : `Payment requested · ${esc(f.payment_method || '')}`}</span><span>${money(f.amount_ngn || price(st))}</span></div>`, `<span class="sp"></span><button class="b b-soft b-sm" type="button" disabled>Approved ✓</button>`, 'pay'));

  // Name desk after payment (NR4) and AI-B2 when the name isn't available
  if (nc && ['awaiting_payment', 'queued', 'checking'].includes(nc.status)) {
    out.push(say(nc.status === 'awaiting_payment' ? 'I’ll start the 5-minute CAC name check the moment Encirco confirms your payment.' : 'Your name is with the Encirco name desk. I’ll tell you here the moment it’s confirmed.'));
    out.push(`<div class="th-timer">${timerBox(st)}</div>`);
    return out.join('');
  }
  if (nc?.status === 'queried') {
    out.push(trace('alert', `Name desk: “${esc(title(nc.names[0]))}” isn’t available`));
    out.push(say(`${esc(nc.reason || 'CAC would reject it.')} These are close to what you want and likely to pass:`));
    out.push(pickCard(st, nc.suggestions || [], 'aib-retry', (n) => n ? `Reserve ${n}` : 'Check this name'));
    return out.join('');
  }
  if (nc?.status === 'reserved') out.push(trace('check', `Name confirmed · ${esc(title(nc.reserved_name))}${nc.reservation_no ? ` · ${esc(nc.reservation_no)}` : ''}`));
  for (const e of st.ev.filter((x) => !['payment', 'name'].includes(x.kind))) out.push(trace(e.kind === 'query' ? 'alert' : 'check', esc(e.title) + (e.detail ? ` · ${esc(e.detail)}` : '')));
  if (f.status === 'query') {
    out.push(say(`CAC queried the filing: “${esc(f.query_text || 'they asked for a change')}”. This is common and quick to fix.`));
    out.push(card('Answer the query', 'Resubmitting doesn’t cost anything.', `<div class="th-ba"><small>CAC SAID</small><p>${esc(f.query_text || '')}</p></div><form id="th-q2" data-aiquery><div class="dk-in"><textarea name="answer" rows="3" maxlength="2000" required placeholder="Your fix or the corrected wording"></textarea></div></form>`, `<span class="sp"></span><button class="b b-dark b-sm" type="submit" form="th-q2">Resubmit to CAC</button>`, 'ai'));
    return out.join('');
  }
  if (f.status !== 'approved') {
    out.push(trace('spin', f.status === 'in_review' ? 'CAC examiner reviewing BN 1…' : 'Encirco is filing with CAC…'));
    out.push(say('Filed. I’ll check CAC and message you here the moment it’s approved.', when(f.updated_at)));
    return out.join('');
  }
  // AI-B6 · registered, AI-B7 · what's next
  const at = st.ev.filter((e) => e.kind === 'approved').pop()?.created_at || f.updated_at;
  const bn = bnNo(f);
  const nx = new Date(at); nx.setFullYear(nx.getFullYear() + 1);
  out.push(trace('check', `CAC approved${bn ? ` · ${esc(bn)}` : ''}`));
  out.push(say(`${esc(nm(st))} is registered. Your certificate goes into the Vault as soon as Encirco uploads it, and I’ll remind you about annual returns from ${nx.getFullYear()}.`, when(f.updated_at)));
  const certs = st.docs.filter((x) => x.folder === 'Certificates' || /cert|status/i.test(x.kind || x.name));
  out.push(certs.length ? certs.map((x) => ai.fileCard(x.name, `${bn ? bn + ' · ' : ''}saved to Vault`, x.path)).join('')
    : `<div class="th-file"><span class="dk-tile">${di('file', 18)}</span><span class="t"><b>Certificate of registration.pdf</b><small>${bn ? bn + ' · ' : ''}arriving in your Vault</small></span></div>`);
  const kind = CATS[d.category] || 'new';
  const word = esc(nm(st).split(' ')[0]);
  out.push(card(`Next for a ${kind} business`, 'Most businesses like yours also need these.', `<div class="th-chips"><a class="b b-line b-sm" href="${C().BASE}ask/" data-link>Get TIN</a><a class="b b-line b-sm" href="${C().BASE}banks/" data-link>Open a business account</a><a class="b b-line b-sm" href="${C().BASE}new/trademark/" data-link>Register “${word}” trademark</a></div>`, '', 'ai'));
  const li = (href, t, s, st_ = '') => `<li class="${st_ || 'todo'}">${stepIcon(st_)}<span><a href="${href}" data-link style="color:inherit;text-decoration:none">${t}</a></span><small>${s}</small></li>`;
  out.push(card(`Next for ${esc(nm(st))}`, `${bn ? esc(bn) + ' · ' : ''}registered ${dlong(at)}`, `<ol class="th-steps">
    ${li(`${C().BASE}banks/`, 'Business bank account', 'Partner banks · 1 day')}
    ${li(`${C().BASE}ask/`, 'TIN from FIRS', 'Free · 2 days')}
    ${li(`${C().BASE}invoices/`, 'Invoice template with your BN', '1 minute')}
    ${li(`${C().BASE}new/annual-returns/`, 'Annual returns', `Reminder · due ${short(nx)}`)}
    ${li(`${C().BASE}new/company/`, 'Upgrade to a company (Ltd)', 'When turnover passes ₦25M')}</ol>`,
  `<span class="sp"></span><button class="b b-ghost b-sm" type="button" data-ai="later">Not now</button><a class="b b-dark b-sm" href="${C().BASE}invoices/" data-link>Start invoices</a>`));
  return out.join('');
}
ai.FEEDS[SLUG] = feed;

// Right panel for a business name (Plan / Documents / Filing / Preview)
function bn1(st) {
  const d = st.d, p = me(st);
  const res = p.residence?.same || !p.residence ? d.address : p.residence;
  return ['APPLICATION FOR REGISTRATION OF BUSINESS NAME (FORM BN 1)',
    `1. Business name: ${(d.reserved_name || d.names?.[0] || '—').toUpperCase()}`,
    `2. Type: ${d.bn_type === 'partnership' ? 'Partnership' : 'Sole proprietorship'}`,
    `3. General nature of business: ${d.activity || '—'}${d.description ? `, ${d.description}` : ''}`,
    `4. Principal place of business: ${[d.address?.street, d.address?.lga, d.address?.state].filter(Boolean).join(', ') || '—'}`,
    `5. Date of commencement: ${d.commencement ? dlong(d.commencement) : '—'}`,
    `6. Proprietor: ${p.name || '—'}${p.occupation ? `, ${p.occupation}` : ''}${p.dob ? `, born ${dlong(p.dob)}` : ''}${p.nin ? `, NIN ${p.nin.slice(0, 4)}•••••${p.nin.slice(-2)}` : ''}`,
    `   Residential address: ${[res?.street, res?.lga, res?.state].filter(Boolean).join(', ') || '—'}`,
    `Declaration: ${d.signed ? `signed electronically by ${d.signed.name} on ${dmy(d.signed.at)}` : 'not signed yet'}`];
}
ai.PANELS[SLUG] = (st, plan, tab) => {
  const f = st.f, p = me(st);
  const steps = `<ol class="th-steps">${plan.map(([t, , s]) => `<li class="${s || 'todo'}">${stepIcon(s)}<span>${esc(t)}</span></li>`).join('')}</ol>`;
  if (tab === 'plan') {
    if (f.status === 'approved') { const at = st.ev.filter((e) => e.kind === 'approved').pop()?.created_at || f.updated_at; return `<h2>Registered</h2><p class="th-mut">${bnNo(f) ? esc(bnNo(f)) + ' · ' : ''}${short(at)}</p>${steps}`; }
    return `<h2>Steps</h2>${steps}${st.nc?.status === 'queried' ? `<h3>Why it was flagged</h3><p class="th-mut">${esc(st.nc.reason || 'CAC rejects names that differ only by words like Services, Ventures, Global or Nigeria.')}</p>` : ''}`;
  }
  if (tab === 'docs') {
    const id = docOf(st, p, 'id');
    const rows = [['Form BN 1.pdf', filled(st) ? 'Ready' : 'Drafting', filled(st) ? 'g' : 'm'], [`${p.name || 'Proprietor'}, ID`, id ? (id.verified ? 'Verified' : 'Uploaded') : 'Missing', id ? 'g' : 'a'], ['Signature', st.d.signed ? 'Signed' : 'Not yet', st.d.signed ? 'g' : 'a'],
      ...st.docs.filter((x) => x.folder === 'Certificates').map((x) => [x.name, 'In Vault', 'g'])];
    return `<h2>Steps</h2>${steps}<h3>Documents</h3><div class="th-docs">${rows.map(([n, s, c]) => `<div>${di('file', 16)}<span>${esc(n)}</span><small class="${c}">${esc(s)}</small></div>`).join('')}</div>`;
  }
  if (tab === 'filing') {
    const head = f.status === 'approved' ? 'Registered' : f.status === 'query' ? 'CAC query' : f.status === 'draft' ? 'Draft' : 'With CAC';
    return `<h2>${head}</h2><p class="th-mut">${f.registry_ref ? `Reference ${esc(f.registry_ref)} · ` : bnNo(f) ? `${esc(bnNo(f))} · ` : ''}${f.status === 'draft' ? 'Not submitted yet' : 'usually 1–3 working days'}</p><ol class="th-steps">${st.ev.map((e) => `<li class="${e.kind === 'query' ? 'warn' : 'done'}">${stepIcon(e.kind === 'query' ? 'warn' : 'done')}<span>${esc(e.title)}</span><small>${dmy(e.created_at)}</small></li>`).join('') || '<li class="todo"><span>Nothing filed yet</span></li>'}</ol>`;
  }
  return `<h2>BN 1 preview</h2><div class="doc-card"><div class="pv" style="max-height:none">${bn1(st).map((l) => `<p>${esc(l)}</p>`).join('')}</div></div>`;
};

// ---------- Events ----------
const on = () => W.cur?.f?.filing_slug === SLUG && /\/dashboard\/t\//.test(location.pathname);
const repaint = async (st) => { W.cur = await loadFiling(st.f.id, true); ai.paint(); };
document.addEventListener('submit', async (e) => {
  const f = e.target;
  if (!on() || !f.matches('[data-aibname],[data-aibretry],[data-aibbasics],[data-aibnin],[data-aibsign]')) return;
  e.preventDefault();
  const st = W.cur, d = st.d, p = me(st);
  const btn = e.submitter || $(`[form="${f.id}"][type=submit]`) || $('button[type=submit]', f);
  const fd = new FormData(f);
  try {
    if (f.matches('[data-aibname],[data-aibretry]')) {
      const pick = fd.get('pick'); const n = (pick === '__own' || !pick ? fd.get('own') || '' : pick).trim().replace(/ LIMITED$/i, '');
      if (n.length < 2) return C().toast('Type the name you want.');
      const r = precheck(n);
      if (!r.format || r.consent.length) return C().toast(r.consent.length ? `“${title(r.consent[0])}” needs a regulator’s consent. Try another name.` : 'Use letters, numbers and & . , ( ) - only.');
      if (btn) btn.disabled = true;
      if (f.matches('[data-aibname]')) { d.names = [n]; d.precheck_for = null; d.precheck_err_for = null; pre(st); await saveDraft(st); return ai.paint(); }
      const { error } = await sb.rpc('enc_request_name_check', { p_filing: st.f.id, p_names: [n] }); if (error) throw error;
      await repaint(st); return ai.poll(W.cur);
    }
    if (f.matches('[data-aibbasics]')) {
      if (!d.commencement) {
        const s = fd.get('start'); const t = new Date();
        if (s === 'next') t.setMonth(t.getMonth() + 1, 1);
        d.commencement = s === 'pick' ? fd.get('startdate') : t.toISOString().slice(0, 10);
        if (!d.commencement) { d.commencement = null; return C().toast('Pick the start date.'); }
      }
      if (fd.has('description')) {
        const desc = fd.get('description').trim(); if (desc.length < 10) return C().toast('Describe the business in a sentence.');
        const act = guess(desc);
        Object.assign(d, { description: desc, activity: d.activity || act[0], category: d.category || act[2] });
      }
      if (fd.has('street')) { const a = { street: fd.get('street').trim(), lga: fd.get('lga').trim(), state: fd.get('state') }; if (!a.street || !a.lga) return C().toast('Fill in the street and LGA.'); d.address = a; }
      if (fd.has('occupation')) { p.occupation = fd.get('occupation').trim(); if (!p.occupation) return C().toast('Enter your occupation.'); }
      p.residence = p.residence || { same: true };
      d.email = d.email || p.email;
      if (btn) btn.disabled = true; await saveDraft(st); return ai.paint();
    }
    if (f.matches('[data-aibnin]')) {
      const nin = (fd.get('nin') || '').trim(); if (!/^\d{11}$/.test(nin)) return C().toast('A NIN has 11 digits.');
      if (!fd.get('dob')) return C().toast('Enter your date of birth.');
      Object.assign(p, { nin, dob: fd.get('dob') }); await saveDraft(st); return ai.paint();
    }
    if (f.matches('[data-aibsign]')) {
      if (!fd.get('signame')?.trim() || fd.get('agree') !== 'on') return C().toast('Type your name and tick the box to sign.');
      d.signed = { name: fd.get('signame').trim(), at: new Date().toISOString() };
      await saveDraft(st); closeSheet(); return ai.paint();
    }
  } catch (err) { if (btn) btn.disabled = false; C().toast(friendly(err)); }
});
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-aib]');
  if (!b || !on()) return;
  const st = W.cur;
  if (b.dataset.aib === 'sign') {
    return openSheet(`<form class="dk-sheet" data-aibsign novalidate><div class="h"><h2>Sign the BN 1 declaration</h2><button class="dk-icb" type="button" data-w="closesheet" aria-label="Close">${di('close', 20)}</button></div>
      <div class="doc-card"><div class="pv" style="max-height:340px">${bn1(st).map((l) => `<p>${esc(l)}</p>`).join('')}</div></div>
      <label class="dk-field"><span class="lb">Type your full name to sign</span><div class="dk-in"><input name="signame" value="${esc(me(st).name || '')}" required maxlength="120" autocomplete="name"></div></label>
      <label class="dk-check"><input type="checkbox" name="agree" required>I declare that the particulars above are true and I agree to sign electronically as the ${st.d.bn_type === 'partnership' ? 'managing partner' : 'proprietor'}.</label>
      <div class="ft"><button class="b b-line" type="button" data-w="closesheet">Cancel</button><button class="b b-blue" type="submit">Sign</button></div></form>`);
  }
  if (b.dataset.aib === 'approve') {
    b.disabled = true;
    try {
      if (st.f.payment_status === 'unpaid') { const m = $('.th-feed [name=pay]:checked')?.value || 'transfer'; st.d.pay_method = m; await saveDraft(st); const { error } = await sb.rpc('enc_request_payment', { p_filing: st.f.id, p_method: m }); if (error) throw error; }
      if (!st.nc || st.nc.status === 'queried') { const { error } = await sb.rpc('enc_request_name_check', { p_filing: st.f.id, p_names: st.d.names }); if (error) throw error; }
      const { error } = await sb.rpc('enc_submit_filing', { p_filing: st.f.id }); if (error) throw error;
      await repaint(st); ai.poll(W.cur);
      C().toast('Approved. The name desk starts as soon as payment clears.');
    } catch (err) { b.disabled = false; C().toast(friendly(err)); }
  }
});
document.addEventListener('change', async (e) => {
  const t = e.target;
  if (!t.matches('[data-aibup]') || !on()) return;
  const file = t.files[0]; if (!file) return;
  const st = W.cur, p = me(st);
  try {
    if (file.size > 10485760) throw new Error('That file is over 10 MB.');
    const ext = { 'application/pdf': 'pdf', 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }[file.type]; if (!ext) throw new Error('Upload a PDF, JPG or PNG.');
    C().toast('Uploading…');
    const path = `${C().D.user.id}/filings/${st.f.id}/id-${p.id}-${Date.now()}.${ext}`;
    const up = await sb.storage.from('enc-vault').upload(path, file, { contentType: file.type }); if (up.error) throw up.error;
    const { data, error } = await sb.from('enc_documents').insert({ filing_id: st.f.id, business_id: st.f.business_id, folder: 'Directors & IDs', name: file.name.slice(0, 200), path, size_bytes: file.size, mime: file.type, kind: 'id', person: p.id }).select('id, name, kind, person, size_bytes, mime, path, verified, folder, created_at').single();
    if (error) throw error;
    st.docs.push(data); await saveDraft(st).catch(() => {}); ai.paint();
  } catch (err) { C().toast(friendly(err)); }
});

// A sentence that asks for a business name starts this flow as an AI task (runs before f-ai's company parser)
export function bnIntent(q) {
  const s = q.replace(/\s+/g, ' ').trim();
  if (/\?\s*$/.test(s) || /^(what|how|why|when|where|which|who|do|does|did|can|could|should|is|are|will|would|explain|tell me)\b/i.test(s)) return null; // questions go to Compass
  if (/\b(ltd|limited|plc|incorporat|company)\b/i.test(s)) return null;
  if (!/\bbusiness name\b|\bBN\b|\benterprise\b|sole (prop|owner|trader)|no partners|just me\b|\bmy [a-z ]{0,30}business as\b|\bpartnership\b/i.test(s)) return null;
  const m = s.match(/\b(?:as|called|named|register)\s+[“"]?([A-Z0-9][\w&' .-]{1,60}?)[”"]?(?=\s*(?:[.,!;]|—|-\s|$|\s+(?:with|for|as|in)\b))/);
  const name = m?.[1]?.trim();
  if (!name || /^(my|a|the|our)\b/i.test(name)) return null;
  return { name, partnership: /\bpartner(ship|s)\b/i.test(s) && !/no partners/i.test(s), prompt: s };
}
window.addEventListener('submit', async (e) => {
  const f = e.target;
  if (!f.matches?.('[data-compose]')) return;
  const p = wantsAnswer(f) ? null : bnIntent(f.elements.q?.value || '');
  if (!p) return;
  e.preventDefault(); e.stopImmediatePropagation();
  const btn = f.querySelector('button[type=submit]'); if (btn) btn.disabled = true;
  try {
    const D = C().D;
    const data = { prompt: p.prompt, names: [p.name], bn_type: p.partnership ? 'partnership' : 'sole', proprietors: [{ id: uid(), me: true, name: D.profile.full_name || '', email: D.user.email || '', phone: D.profile.phone || '' }], email: D.user.email || '' };
    const { data: row, error } = await sb.from('enc_filings').insert({ filing_slug: SLUG, status: 'draft', mode: 'ai', step: 'name', data, business_id: D.biz?.id || null, title: `Register ${title(p.name)}` })
      .select('id, business_id, filing_slug, status, notes, title, mode, step, payment_status, created_at, updated_at, filing_prices:enc_filing_prices(service,total_ngn,gov_fee_ngn,encirco_fee_ngn,vat_ngn,typical_time), businesses:enc_businesses(name)').single();
    if (error) throw error;
    D.filings.unshift(row);
    C().go(`${C().BASE}t/${row.id}/`);
  } catch (err) { if (btn) btn.disabled = false; C().toast(friendly(err)); }
}, true);
