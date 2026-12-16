// Flow 06 · Annual returns (Figma A2–A5) and its AI path (AI-A1…AI-A3).
// Years, deadlines and penalties follow CAC's 30 June deadline; Encirco files and records the receipt as registry_ref.
import { kit, registerFlow, wantsAnswer } from './flows.js';
import { C, $, onT, repaint, facts, bizOf, shortCo, rcTxt, num, fmt, dateIn, companyField, payCard, submitAndPay, vat, rvCard, tracker, donePage, paidTxt, doneAt, startTask, sb, esc, di, money, dmy, clock, dlong, W, saveDraft, paint, friendly, ai } from './f-biz.js';

const { field, foot, stepHref, msg, ensureDraft, payMethods } = kit;
const SLUG = 'annual-returns';
const NOW = () => new Date();
const dueOf = (y) => new Date(y + 1, 5, 30, 23, 59);
const late = (y) => dueOf(y) < NOW();
const short = (d) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const SMALL = { turnover: 120000000, assets: 60000000 };

function yearsFor(st, f) {
  const cy = NOW().getFullYear();
  const inc = f?.incorporated ? new Date(f.incorporated).getFullYear() : null;
  const start = inc ? Math.max(inc + 1, cy - 5) : cy - 2;
  const out = [];
  for (let y = cy; y >= start; y--) out.push(y);
  return out;
}
const yearsOf = (st) => [...new Set((st.d.years || []).map(Number))].sort((a, b) => a - b);
function priceOf(st) {
  const ys = yearsOf(st);
  const lines = ys.map((y) => [`Annual returns ${y}`, 5000]);
  ys.filter(late).forEach((y) => lines.push([`Late filing penalty (${y})`, 5000]));
  lines.push(['Encirco service fee', 7500]);
  const sub = lines.reduce((s, [, n]) => s + n, 0);
  lines.push(['VAT (7.5%)', vat(sub)]);
  return { lines, total: sub + vat(sub) };
}
const coName = (st, f) => shortCo(f?.name || bizOf(st)?.name || 'your company');
const yearsTxt = (ys) => ys.map((y) => `${y}${late(y) ? ' (late)' : ''}`).join(ys.length > 2 ? ', ' : ' and ').replace(/, ([^,]+)$/, ' and $1');
const isSmall = (x) => num(x?.turnover) < SMALL.turnover && num(x?.assets) < SMALL.assets;
const finDone = (st) => yearsOf(st).length > 0 && yearsOf(st).every((y) => { const x = st.d.fin?.[y]; return x && x.turnover !== '' && x.turnover != null && x.assets !== '' && x.assets != null && x.madeup; });
const shTxt = (f) => { const t = f?.shareholders?.reduce((s, x) => s + x.shares, 0) || 0; return t ? f.shareholders.map((s) => `${s.name} ${Math.round((s.shares / t) * 100)}%`).join(' · ') : ''; };
const meName = (f) => { const n = C().D.profile.full_name || ''; return (f?.directors || []).find((d) => d.name.toLowerCase() === n.toLowerCase())?.name || n || f?.directors?.[0]?.name || 'a director'; };

// ---------- A2 · Company & years ----------
function yearsView(st) {
  const f = facts(st);
  const ys = f ? yearsFor(st, f) : [];
  if (f && !st.d.years_init) { st.d.years = ys.filter((y) => !f.arFiled[y]); st.d.years_init = true; }
  const pick = yearsOf(st);
  const pen = pick.filter(late);
  const pill = (y) => f.arFiled[y] ? `<span class="pl g">${di('checkc', 14)}${f.arFiled[y].done ? 'Filed' : 'Filing'}</span>` : late(y) ? `<span class="pl r">${di('alert', 14)}Overdue</span>` : `<span class="pl b">${di('clock', 14)}Due</span>`;
  return { html: `<div class="wz-head"><h1>Which years are you filing?</h1><p>CAC lets you file outstanding years together. Late years attract a penalty, so file the oldest first.</p></div>
  ${field('Company', companyField(st, f))}
  ${!f ? `<p class="ap-loading" style="padding:12px 0">Checking your returns…</p>` : !ys.length ? `<div class="dk-co">${di('calendar', 16)}<span class="t"><b>Nothing to file yet</b><p>${esc(coName(st, f))} was incorporated in ${new Date(f.incorporated).getFullYear()}. The first annual return is due 18 months after incorporation, around ${short(new Date(new Date(f.incorporated).getTime() + 548 * 864e5))}. We’ll remind you.</p></span></div>` : `<div class="dk-card" style="padding:0;gap:0">${ys.map((y, i) => `<label style="display:flex;align-items:center;gap:12px;padding:14px 16px;${i ? 'border-top:1px solid var(--ln2);' : ''}cursor:${f.arFiled[y] ? 'default' : 'pointer'}"><input type="checkbox" name="y" value="${y}"${pick.includes(y) ? ' checked' : ''}${f.arFiled[y] ? ' disabled' : ''} data-ar="year" style="width:16px;height:16px;accent-color:var(--bl)"><span style="display:flex;flex-direction:column;gap:1px;flex:1"><b style="font-size:15px;line-height:22px;font-weight:500;color:${f.arFiled[y] ? 'var(--f)' : 'var(--k)'}">Annual returns ${y}</b><small style="font-size:14px;line-height:20px;color:var(--m)">${f.arFiled[y] ? `${f.arFiled[y].done ? 'Filed' : 'Sent to Encirco'} ${short(f.arFiled[y].at)}` : `${late(y) ? 'Was due' : 'Due'} ${short(dueOf(y))}`}</small></span>${pill(y)}</label>`).join('')}</div>
  ${f.incorporated ? '' : '<p class="dk-hint" style="margin:-8px 0 0">Untick any year you’ve already filed outside Encirco.</p>'}
  ${pen.length ? `<div class="dk-co amber">${di('alert', 16)}<span class="t"><b>Penalty: ${money(5000 * pen.length)} for ${pen.join(' and ')}</b><p>Filing today stops further penalties. Companies more than 10 years overdue can be struck off.</p></span></div>` : ''}`}
  <div class="wz-foot"><span class="sp"></span><span class="msg" data-wmsg role="alert"></span><button class="b b-dark" type="submit"${pick.length ? '' : ' disabled'}>${pick.length ? `Continue with ${pick.length} year${pick.length === 1 ? '' : 's'}` : 'Continue'}</button></div>` };
}

// ---------- A3 · Financial summary ----------
function finView(st) {
  const f = facts(st);
  const ys = yearsOf(st);
  const y = ys.includes(Number(W.arYear)) ? Number(W.arYear) : ys[0];
  const x = { madeup: `${y}-12-31`, ...(st.d.fin?.[y] || {}) };
  const small = x.small ?? isSmall(x);
  const tab = (yy) => `<button type="button" role="tab" aria-selected="${yy === y}" data-ar="tab" data-y="${yy}" style="height:30px;padding:0 12px;border:0;border-radius:6px;font:inherit;font-size:14px;cursor:pointer;background:${yy === y ? 'var(--mu)' : 'none'};color:${yy === y ? 'var(--k)' : 'var(--m)'}">${yy}</button>`;
  const money_ = (n, label, v, hint = '') => field(label, `<div class="dk-in"><span class="pre">₦</span><input name="${n}" inputmode="numeric" value="${esc(v === '' || v == null ? '' : fmt(v))}" required data-num></div>`, hint);
  const sh = shTxt(f);
  return { html: `<div class="wz-head"><h1>Financial summary for ${y}</h1><p>Small companies (turnover under ₦120m) can file without audited accounts. Use the figures from your management accounts.</p></div>
  ${ys.length > 1 ? `<div role="tablist" style="display:flex;gap:4px">${ys.map(tab).join('')}</div>` : ''}<input type="hidden" name="year" value="${y}">
  <div class="dk-card">
    <div class="dk-row2">${money_('turnover', 'Turnover', x.turnover)}${money_('assets', 'Net assets', x.assets)}</div>
    <div class="dk-row2">${money_('liabilities', 'Total liabilities', x.liabilities)}${field('Employees', `<div class="dk-in"><input name="employees" inputmode="numeric" value="${esc(x.employees ?? '')}" maxlength="6"></div>`)}</div>
    ${field('Made-up date', dateIn('madeup', x.madeup, 'required'))}
  </div>
  <div class="dk-card muted" style="gap:10px"><label style="display:flex;align-items:center;gap:8px;cursor:pointer"><b style="flex:1;font-size:15px;line-height:22px;font-weight:500">Small company exemption</b><input type="checkbox" name="small" class="dk-switch" role="switch"${small ? ' checked' : ''} style="width:34px;height:20px;accent-color:var(--bl)"></label><p style="margin:0;font-size:14px;line-height:20px;color:var(--m)" data-arsmall>${smallTxt(x)}</p></div>
  ${field('Shareholders at made-up date', `<div class="dk-in"><input name="shareholders" value="${esc(x.shareholders ?? sh)}" maxlength="300" placeholder="e.g. Chidera Okafor 70% · Emeka Okafor 30%">${(x.shareholders ?? sh) === sh && sh ? '<span style="font-size:14px;color:var(--m);white-space:nowrap">Unchanged</span>' : ''}</div>`)}
  ${foot(st)}` };
}
const smallTxt = (x) => (num(x.turnover) || num(x.assets) ? isSmall(x) ? `Turnover ₦${(num(x.turnover) / 1e6).toFixed(1)}m and net assets ₦${(num(x.assets) / 1e6).toFixed(1)}m are below the CAMA 2020 thresholds. No audit needed.` : 'Above the CAMA 2020 small-company thresholds (₦120m turnover, ₦60m net assets). Upload audited accounts in Vault, or ask Encirco.' : 'Companies with turnover under ₦120m and net assets under ₦60m don’t need an audit.');
function keepFin(st, form = $('[data-wform=fin]')) {
  if (!form) return null;
  const fd = new FormData(form), y = Number(fd.get('year'));
  if (!y) return null;
  const v = (k) => String(fd.get(k) ?? '').trim();
  const x = { turnover: v('turnover') === '' ? '' : num(v('turnover')), assets: v('assets') === '' ? '' : num(v('assets')), liabilities: v('liabilities') === '' ? '' : num(v('liabilities')), employees: v('employees').replace(/\D/g, ''), madeup: v('madeup'), small: fd.get('small') === 'on', shareholders: v('shareholders') };
  st.d.fin = { ...(st.d.fin || {}), [y]: x };
  return y;
}
function finCollect(st) {
  keepFin(st);
  for (const y of yearsOf(st)) {
    const x = st.d.fin?.[y];
    if (!x || x.turnover === '' || x.assets === '' || !x.madeup) { W.arYear = y; paint('fin'); return msg(`Add turnover, net assets and the made-up date for ${y}.`); }
  }
  return true;
}

// ---------- A4 · Review & pay ----------
function reviewView(st) {
  const f = facts(st);
  const ys = yearsOf(st), pr = priceOf(st);
  const signer = meName(f);
  const missing = [];
  if (!ys.length) missing.push(['name', 'Years']);
  if (!finDone(st)) missing.push(['fin', 'Financial summary']);
  return { html: `<div class="wz-head"><h1>Review and pay</h1><p>A director must confirm the statement of compliance before we file.</p></div>
  ${missing.length ? `<div class="dk-co amber">${di('alert', 16)}<span class="t"><b>A few things are missing</b><p>${missing.map(([k, n]) => `<a href="${stepHref(st, k)}" data-link>${n}</a>`).join(' · ')}</p></span></div>` : ''}
  ${rvCard('Filing', stepHref(st, 'name'), [['Company', `${coName(st, f)}${f?.rc ? ` · ${rcTxt(f.rc)}` : ''}`], ['Years', yearsTxt(ys)], ['Exemption', ys.every((y) => st.d.fin?.[y]?.small ?? isSmall(st.d.fin?.[y])) ? 'Small company, no audit' : 'Audited accounts needed']])}
  ${ys.map((y) => rvCard(`${y} figures`, stepHref(st, 'fin'), [['Turnover', money(st.d.fin?.[y]?.turnover)], ['Net assets', money(st.d.fin?.[y]?.assets)]])).join('')}
  <div class="dk-card muted" style="gap:10px"><b style="font-size:15px;line-height:22px;font-weight:500">Statement of compliance</b><label class="dk-check"><input type="checkbox" name="declare"${st.d.signed ? ' checked' : ''}>Signed by ${esc(signer)}, Director</label></div>
  ${payCard(st, pr.total)}
  <div class="wz-foot"><a class="b b-line" href="${stepHref(st, 'fin')}" data-link>${di('arrowl', 16)}Back</a><span class="sp"></span><span class="msg" data-wmsg role="alert"></span><button class="b b-blue" type="submit" data-w-sub="pay"${missing.length ? ' disabled' : ''}>${st.f.payment_status === 'unpaid' ? `Pay ${money(pr.total)}` : 'Submit to Encirco'}</button></div>` };
}

// ---------- A5 · after ----------
function after(st) {
  const f = st.f, ff = facts(st) || {};
  const ys = yearsOf(st), name = coName(st, ff);
  const crumb = `Annual returns · ${name.replace(/ Ltd$/, '')}`;
  if (f.status !== 'approved') return tracker(st, { name: 'Annual returns', crumb, what: `Annual returns ${yearsTxt(ys).replace(/ \(late\)/g, '')} for ${name}` });
  const at = doneAt(st), next = Math.max(...ys) + 1;
  return donePage(st, { name: 'Annual returns', crumb, head: 'Annual returns filed', text: `CAC accepted ${yearsTxt(ys).replace(/ \(late\)/g, '')} for ${name}. Your annual returns are up to date.`, rows: [['Receipt', f.registry_ref, true], ['Filed', `${dmy(at)} ${new Date(at).getFullYear()}, ${clock(at)}`], ['Paid', paidTxt(f)], ['Next due', `${short(dueOf(next))} · we’ll remind you`]] });
}

// ---------- Flow ----------
registerFlow({
  slug: SLUG, name: 'Annual returns', crumb: (st) => `Annual returns · ${coName(st, facts(st)).replace(/ Ltd$/, '')}`, suffix: '',
  steps: [['name', 'Company & years'], ['fin', 'Financial summary'], ['payment', 'Review & pay']],
  views: { name: yearsView, fin: finView, payment: reviewView },
  collect: { fin: finCollect },
  state(st, k) {
    st.bz = { keep: (s) => keepFin(s), reset: (s) => { s.d.years_init = false; s.d.years = []; } };
    const ff = facts(st); if (ff && !st.d.years_init) { st.d.years = yearsFor(st, ff).filter((y) => !ff.arFiled[y]); st.d.years_init = true; }
    if (k === 'name') { const pr = priceOf(st); st.f.filing_prices = { ...(st.f.filing_prices || kit.priceOf(SLUG)), lines: pr.lines, total_ngn: pr.total }; }
    switch (k) {
      case 'name': return yearsOf(st).length && st.d.years_init ? 'done' : '';
      case 'fin': return yearsOf(st).length && finDone(st) ? 'done' : '';
      case 'payment': return st.f.payment_status !== 'unpaid' ? 'done' : '';
      default: return '';
    }
  },
  async submit(st, fd, form) {
    if (st.step === 'name') {
      const ys = fd.getAll('y').map(Number);
      if (!ys.length) { msg('Pick at least one year.', form); return true; }
      st.d.years = ys; st.d.years_init = true; st.d.biz = fd.get('biz') || st.d.biz || bizOf(st)?.id;
      const btn = $('button[type=submit]', form); btn.disabled = true;
      try {
        await ensureDraft(st); await saveDraft(st);
        const ttl = `Annual returns for ${coName(st, facts(st)).replace(/ Ltd$/, '')}`;
        await sb.from('enc_filings').update({ title: ttl, business_id: st.d.biz || null }).eq('id', st.f.id); st.f.title = ttl;
        const row = C().D.filings.find((x) => x.id === st.f.id); if (row) row.title = ttl;
      } catch (err) { btn.disabled = false; msg(friendly(err), form); return true; }
      C().go(stepHref(st, 'fin')); return true;
    }
    if (st.step === 'payment') {
      if (fd.get('declare') !== 'on') { msg('Tick the statement of compliance to continue.', form); return true; }
      const btn = $('[data-w-sub=pay]', form); btn.disabled = true;
      const m = fd.get('pay');
      if (st.f.payment_status === 'unpaid' && !m) { btn.disabled = false; msg('Choose how to pay.', form); return true; }
      st.d.signed = { name: meName(facts(st)), at: new Date().toISOString() };
      try { await submitAndPay(st, m); } catch (err) { btn.disabled = false; msg(friendly(err), form); return true; }
      paint(); C().drawSide?.(); C().toast('Submitted. Encirco files with CAC once payment clears.');
      return true;
    }
    return false;
  },
  sumBtn(st, total) {
    if (st.f.payment_status !== 'unpaid') return undefined;
    if (st.step === 'payment') return `<button class="b b-blue b-full" type="button" data-w="paynow">Pay ${money(total)}</button>`;
    return `<button class="b b-soft b-full" type="button" data-w="paynow" style="color:var(--m)"${st.isNew ? ' disabled' : ''}>Pay ${money(total)}</button>`;
  },
  after,
});

const on = () => W.cur?.f?.filing_slug === SLUG;
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-ar=tab]');
  if (!b || !on()) return;
  keepFin(W.cur); W.arYear = Number(b.dataset.y); paint('fin');
});
document.addEventListener('change', (e) => {
  const t = e.target;
  if (!on()) return;
  if (t.matches('[data-ar=year]')) { const fm = t.form; W.cur.d.years = [...fm.querySelectorAll('[data-ar=year]:checked')].map((x) => Number(x.value)); return onT() ? ai.paint() : paint('name'); }
});
document.addEventListener('input', (e) => {
  const t = e.target;
  if (!on() || !t.matches('[data-wform=fin] [name=turnover], [data-wform=fin] [name=assets]')) return;
  const fm = t.form, x = { turnover: num(fm.turnover.value), assets: num(fm.assets.value) };
  const p = $('[data-arsmall]'); if (p) p.textContent = smallTxt(x);
  const sw = fm.querySelector('[name=small]'); if (sw && !sw.dataset.touched) sw.checked = isSmall(x);
});
document.addEventListener('click', (e) => { const sw = e.target.closest?.('[data-wform=fin] [name=small]'); if (sw) sw.dataset.touched = '1'; });

// ======================= AI path (AI-A1…AI-A3) =======================
const { user, trace, say, card, when, stepIcon } = ai;
ai.PLANS[SLUG] = (st) => {
  st.bz = { keep: () => {} };
  const f = facts(st), d = st.d, ff = st.f;
  if (f && !d.years_init) { d.years = yearsFor(st, f).filter((y) => !f.arFiled[y]); d.years_init = true; }
  const confirmed = yearsOf(st).length && yearsOf(st).every((y) => d.ai_ok?.[y]);
  return [
    ['Find outstanding years', 'Find outstanding years', f ? 'done' : 'now'],
    ['Collect figures', 'Collect figures', !f ? '' : finDone(st) ? 'done' : 'warn'],
    ['Confirm figures', 'Confirm figures', !f ? '' : confirmed ? 'done' : finDone(st) ? 'warn' : ''],
    [`Approve and pay ${money(priceOf(st).total)}`, 'Approve and pay', ff.status !== 'draft' ? 'done' : confirmed ? 'warn' : ''],
    ['File with CAC', 'File with CAC', ff.status === 'approved' ? 'done' : ff.status === 'query' ? 'warn' : ff.status !== 'draft' ? 'now' : ''],
    ['Save receipt to Vault', 'Save receipt to Vault', ff.status === 'approved' ? 'done' : ''],
  ];
};
function aiFeed(st) {
  const f = facts(st), d = st.d, ff = st.f;
  const name = coName(st, f);
  const out = [user(d.prompt || `File annual returns for ${name}.`)];
  if (!f) { out.push(trace('spin', `Checking CAC returns for ${esc(name)}…`)); return out.join(''); }
  const ys = yearsFor(st, f).filter((y) => !f.arFiled[y]);
  if (!d.years_init) { d.years = ys; d.years_init = true; }
  const pick = yearsOf(st);
  out.push(trace('check', `Checked annual returns for ${esc(name)}`));
  if (!pick.length) { out.push(say(`${esc(name)} has no outstanding annual returns on Encirco’s records. Next one is due ${short(dueOf(NOW().getFullYear()))}.`)); return out.join(''); }
  const pen = pick.filter(late);
  // AI-A1 · Confirm figures year by year
  const y = pick.find((yy) => !d.ai_ok?.[yy]);
  if (ff.status === 'draft' && y) {
    if (y === pick[0]) out.push(say(`${esc(name)} has ${pick.length} outstanding return${pick.length === 1 ? '' : 's'}: ${yearsTxt(pick).replace(/ \(late\)/g, '')}.${pen.length ? ` ${yearsTxt(pen).replace(/ \(late\)/g, '')} ${pen.length > 1 ? 'are' : 'is'} late, so a ₦5,000 penalty applies to ${pen.length > 1 ? 'each' : 'it'}.` : ''} I need a few figures from your accounts for each year. If turnover is under ₦120m and net assets under ₦60m, no audit is needed.`));
    else out.push(trace('check', `${pick.filter((yy) => d.ai_ok?.[yy]).join(' and ')} figures confirmed`));
    const x = { madeup: `${y}-12-31`, ...(d.fin?.[y] || {}) };
    const sh = shTxt(f);
    const inp_ = (n, l, v) => `<label class="dk-field"><span class="lb">${l}</span><div class="dk-in"><span class="pre">₦</span><input name="${n}" inputmode="numeric" value="${esc(v === '' || v == null ? '' : fmt(v))}" required data-num></div></label>`;
    out.push(card(`Confirm ${y} figures`, 'From your management accounts.', `<form class="th-form" id="ar-fin" data-arai="fin" data-y="${y}" novalidate><div class="dk-row2">${inp_('turnover', 'Turnover', x.turnover)}${inp_('assets', 'Net assets', x.assets)}</div><div class="dk-row2">${inp_('liabilities', 'Total liabilities', x.liabilities)}<label class="dk-field"><span class="lb">Made-up date</span>${dateIn('madeup', x.madeup, 'required')}</label></div>${sh ? `<div class="dk-kv"><span>Shareholders</span><span>Unchanged · ${esc(sh)}</span></div>` : ''}</form>`,
      `<a class="b b-ghost b-sm" href="${C().BASE}f/${ff.id}/fin/" data-link>Edit in the form</a><span class="sp"></span><button class="b b-dark b-sm" type="submit" form="ar-fin">Looks right</button>`, 'ai'));
    return out.join('');
  }
  out.push(trace('check', `Figures confirmed by ${esc(C().D.profile.full_name?.split(' ')[0] || 'you')}`));
  const pr = priceOf(st);
  // AI-A2 · Approve
  if (ff.status === 'draft') {
    out.push(say(`${pick.length > 2 ? `All ${pick.length} years are` : pick.length > 1 ? 'Both years are' : 'It’s'} ready. ${pen.length ? `Filing now stops further penalties for ${pen.join(' and ')}.` : ''}`));
    out.push(card('Approve and pay', `Includes the statement of compliance signed as ${esc(meName(f))}, Director.`, `${pr.lines.map(([t, n]) => `<div class="dk-kv"><span>${esc(t.replace('Late filing penalty', 'Late penalty'))}</span><span>${money(n)}</span></div>`).join('')}<div class="dk-kv"><span>Pay from</span><span></span></div>${payMethods(st)}<div class="dk-div"></div><div class="dk-kv tot"><span>Total</span><span>${money(pr.total)}</span></div>`,
      `<span class="th-wa">${di('message', 14)}or reply YES here</span><span class="sp"></span><button class="b b-ghost b-sm" type="button" data-ai="later">Not now</button><button class="b b-blue b-sm" type="button" data-arai="approve">Approve & pay ${money(pr.total)}</button>`, 'pay'));
    return out.join('');
  }
  out.push(card(`Approved by ${esc(C().D.profile.full_name?.split(' ')[0] || 'you')}`, 'Nothing is submitted until you approve.', `<div class="dk-kv"><span>${ff.payment_status === 'paid' ? 'Paid' : `Payment requested · ${esc(ff.payment_method || '')}`}</span><span>${when(d.signed?.at || ff.submitted_at || ff.updated_at)}</span></div><div class="dk-div"></div><div class="dk-kv tot"><span>Total</span><span>${money(ff.amount_ngn || pr.total)}</span></div>`, `<span class="sp"></span><button class="b b-soft b-sm" type="button" disabled>Approved ✓</button>`, 'pay'));
  if (ff.status === 'query') {
    out.push(say(`CAC asked: “${esc(ff.query_text || 'for more information')}”.`));
    out.push(card('Answer CAC', 'Encirco sends it back for you.', `<form id="ar-q" data-aiquery><div class="dk-in"><textarea name="answer" rows="3" maxlength="2000" required placeholder="Your answer"></textarea></div></form>`, `<span class="sp"></span><button class="b b-dark b-sm" type="submit" form="ar-q">Send</button>`, 'ai'));
    return out.join('');
  }
  if (ff.status !== 'approved') { out.push(trace('spin', ff.registry_ref ? 'CAC is processing the returns…' : 'Encirco is filing with CAC…')); return out.join(''); }
  // AI-A3 · Filed
  out.push(trace('check', `CAC accepted ${pick.join(' and ')}`));
  out.push(say(`Done, ${esc(name)}’s annual returns are up to date on the CAC register. The next return is due ${short(dueOf(Math.max(...pick) + 1))}; I’ll remind you a month before.`, when(doneAt(st))));
  const docs = st.docs.filter((x) => x.folder === 'Certificates' || /receipt/i.test(x.kind || x.name));
  out.push(docs.length ? docs.map((x) => ai.fileCard(x.name, `${ff.registry_ref ? `${ff.registry_ref} · ` : ''}saved to Vault`, x.path)).join('') : `<div class="th-file"><span class="dk-tile">${di('file', 18)}</span><span class="t"><b>Annual returns receipt.pdf</b><small>${ff.registry_ref ? `${esc(ff.registry_ref)} · ` : ''}arriving in your Vault</small></span></div>`);
  return out.join('');
}
ai.FEEDS[SLUG] = aiFeed;
ai.PANELS[SLUG] = (st, plan, tab) => {
  const ff = st.f;
  const steps = `<ol class="th-steps">${plan.map(([t, , k]) => `<li class="${k || 'todo'}">${stepIcon(k)}<span>${esc(t)}</span></li>`).join('')}</ol>`;
  if (tab === 'docs') return `<h2>Documents</h2><div class="th-docs">${st.docs.map((x) => `<div>${di('file', 16)}<span>${esc(x.name)}</span><small class="g">In Vault</small></div>`).join('') || '<p class="th-mut">Your CAC receipt lands here once the returns are filed.</p>'}</div>`;
  if (tab === 'preview') { const ys = yearsOf(st); return `<h2>Returns preview</h2><div class="doc-card"><div class="pv" style="max-height:none">${ys.map((y) => { const x = st.d.fin?.[y] || {}; return `<p><b>${y}</b> · turnover ${x.turnover !== '' && x.turnover != null ? money(x.turnover) : '—'} · net assets ${x.assets !== '' && x.assets != null ? money(x.assets) : '—'} · made up to ${x.madeup ? dlong(x.madeup) : '—'}</p>`; }).join('') || '<p>—</p>'}</div></div>`; }
  if (ff.status === 'approved') return `<h2>Filed</h2><p class="th-mut">${ff.registry_ref ? `Receipt ${esc(ff.registry_ref)} · ` : ''}returns up to date</p>${steps}`;
  if (tab === 'filing' || ff.status !== 'draft') return `<h2>${ff.status === 'draft' ? 'Draft' : ff.status === 'query' ? 'CAC query' : 'With CAC'}</h2><p class="th-mut">${yearsTxt(yearsOf(st)) || '—'}</p>${steps}`;
  return `<h2>Steps</h2>${steps}`;
};
document.addEventListener('submit', async (e) => {
  const fm = e.target;
  if (!on() || !onT() || !fm.matches('[data-arai=fin]')) return;
  e.preventDefault();
  const st = W.cur, y = Number(fm.dataset.y), fd = new FormData(fm);
  const v = (k) => String(fd.get(k) ?? '').trim();
  if (v('turnover') === '' || v('assets') === '' || !v('madeup')) return C().toast('Add turnover, net assets and the made-up date.');
  const x = { turnover: num(v('turnover')), assets: num(v('assets')), liabilities: v('liabilities') === '' ? '' : num(v('liabilities')), madeup: v('madeup') };
  x.small = isSmall(x);
  st.d.fin = { ...(st.d.fin || {}), [y]: { ...(st.d.fin?.[y] || {}), ...x } };
  st.d.ai_ok = { ...(st.d.ai_ok || {}), [y]: true };
  try { await saveDraft(st); } catch (err) { return C().toast(friendly(err)); }
  ai.paint();
});
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-arai=approve]');
  if (!b || !on() || !onT()) return;
  const st = W.cur; b.disabled = true;
  try { st.d.signed = { name: meName(facts(st)), at: new Date().toISOString(), via: 'ai-approval' }; await submitAndPay(st, $('.th-feed [name=pay]:checked')?.value || 'transfer'); ai.paint(); ai.poll(W.cur); C().toast('Approved. Encirco files with CAC once payment clears.'); }
  catch (err) { b.disabled = false; C().toast(friendly(err)); }
});
window.addEventListener('submit', (e) => {
  const f = e.target;
  if (!f.matches?.('[data-compose]')) return;
  const q = (f.elements.q?.value || '').replace(/\s+/g, ' ').trim();
  if (!/annual returns?\b/i.test(q) || wantsAnswer(f)) return;
  e.preventDefault(); e.stopImmediatePropagation();
  const btn = f.querySelector('button[type=submit]'); if (btn) btn.disabled = true;
  const D = C().D;
  startTask(SLUG, { prompt: q, biz: D.biz?.id || null }, `Annual returns for ${shortCo(D.biz?.name || D.profile.workspace_name || 'your company').replace(/ Ltd$/, '')}`, btn);
}, true);
