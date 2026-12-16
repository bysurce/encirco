// AI mode for filings (Figma AI-C1…AI-C11, NR4; the same thread layout serves AI-B, AI-S, AI-T and AI-A).
// It is a guided assistant: every card comes from the filing's real state (name desk, payment, documents, CAC status).
// It doesn't invent answers; free-text replies go to the filing agent.
import { kit, FLOWS, FLOW_ROUTES, fTitle, statusPill } from './flows.js';

const { di, money, clock, dmy, esc, sb, friendly, title, x1, DOCS, docState, openSheet, closeSheet, loadFiling, saveDraft, timerBox, payMethods, W } = kit;
const C = () => kit.C;
const $ = (s, el = document) => el.querySelector(s);
const spin = (s) => kit.spin(s);

FLOW_ROUTES.unshift([/^\/dashboard\/t\/([0-9a-f-]{36})(?:\/([a-z]+))?\/?$/, threadView, 'tasks']);

// ---------- Plan per flow (the left-hand plan card and the right-hand Steps panel) ----------
const total = (st) => (st.f.filing_prices?.total_ngn || 0) + (st.d.extras_ngn || 0);
const PLANS = {
  company: (st) => [
    ['Check name availability on CAC', `Check “${title(st.d.names?.[0] || 'your name')}” on the CAC register`, nameState(st)],
    ['Draft MEMART and Form CAC 1.1', 'Draft MEMART, objects clause and Form CAC 1.1', draftState(st)],
    ['Collect director IDs and signatures', `Collect ${others(st)}NIN and ${st.d.directors?.length > 1 ? 'all' : 'your'} signatures`, docsState(st)],
    [`Approve and pay ${money(total(st))}`, `Approve and pay ${money(total(st))}`, payState(st)],
    ['Submit to CAC and track approval', 'Submit to CAC and track approval', ['submitted', 'in_review', 'query'].includes(st.f.status) ? (st.f.status === 'query' ? 'warn' : 'now') : st.f.status === 'approved' ? 'done' : ''],
    ['Save certificate to Vault', 'Save certificate to your Vault', st.f.status === 'approved' ? 'done' : ''],
  ],
};
const FEEDS = {}, PANELS = {};
const others = (st) => { const o = (st.d.directors || []).filter((x) => !x.me); return o.length ? `${o.map((x) => x.first).join(' and ')}’s ` : 'the '; };
function nameState(st) { const s = st.nc?.status; return st.d.reserved_name ? 'done' : s === 'queried' ? 'warn' : s ? 'now' : st.d.ai_plan_ok ? 'now' : 'now'; }
function draftState(st) { const d = st.d; return d.reserved_name && d.activity && (d.address?.street || d.address?.mode === 'virtual') && d.shareholders?.length ? 'done' : d.reserved_name ? 'now' : ''; }
function docsState(st) {
  if (draftState(st) !== 'done') return '';
  const missing = (st.d.directors || []).some((p) => docState(st, p).missing.length);
  return !missing && st.d.signed ? 'done' : 'warn';
}
function payState(st) { return st.f.status !== 'draft' ? 'done' : docsState(st) === 'done' ? 'warn' : ''; }
const stepIcon = (s) => (s === 'done' ? di('checkc', 18, 'ok') : s === 'now' ? spin(18) : s === 'warn' ? di('alert', 18, 'warn') : di('checkc', 18, 'todo'));

// ---------- Thread ----------
function threadView(id, tab) {
  queueMicrotask(async () => {
    try {
      const st = await loadFiling(id, true);
      if (!st) { C().view.innerHTML = `${kit.top([['Tasks', C().BASE + 'tasks/'], ['Not found']])}<div class="trk"><h1>Task not found</h1></div>`; return; }
      W.cur = st; W.tab = tab || 'plan';
      if (st.f.mode !== 'ai') { await sb.from('enc_filings').update({ mode: 'ai' }).eq('id', id); st.f.mode = 'ai'; const r = C().D.filings.find((x) => x.id === id); if (r) r.mode = 'ai'; }
      paintThread();
      if (st.nc && ['queued', 'checking', 'awaiting_payment'].includes(st.nc.status)) pollThread(st);
    } catch (err) { C().view.innerHTML = `${kit.top([['Tasks']])}<div class="trk"><h1>We couldn’t load this task</h1><p>${esc(friendly(err))}</p></div>`; }
  });
  return `${kit.top([['Loading…']])}<div class="mo-sk" role="status" aria-label="Loading"><i class="l1"></i><i class="l2"></i><div class="row"><i></i><i></i><i></i><i></i></div><i class="blk"></i></div>`;
}
function paintThread() {
  const st = W.cur;
  const plan = (PLANS[st.f.filing_slug] || PLANS.company)(st);
  const docs = st.docs.length + (st.d.signed ? 1 : 0);
  C().view.innerHTML = `<header class="dk-top"><div class="dk-crumb"><b>${esc(fTitle(st.f))}</b></div><span class="sp"></span>
      <a class="dk-count" href="${C().BASE}t/${st.f.id}/docs/" data-link aria-label="${docs} documents">${di('file', 14)}${docs}</a>
      <a class="dk-icb" href="${C().BASE}f/${st.f.id}/" data-link aria-label="Open as a form" title="Open as a form">${di('list', 18)}</a>
      <button class="dk-icb" type="button" data-ai="panel" aria-label="Show or hide the side panel">${di('panel', 18)}</button></header>
    <header class="dk-ph"><a class="ap-icbtn" href="${C().BASE}tasks/" data-link aria-label="Back">${di('back', 22)}</a><h1>${esc(fTitle(st.f))}</h1><a class="ap-icbtn" href="${C().BASE}f/${st.f.id}/" data-link aria-label="Open as a form">${di('list', 20)}</a></header>
    <div class="th${W.noPanel ? ' nopanel' : ''}">
      <section class="th-main"><div class="th-feed" aria-live="polite">${(FEEDS[st.f.filing_slug] || feed)(st, plan)}</div>
        <form class="th-comp" data-aicompose><label class="sr" for="th-q">Reply to Encirco</label><textarea id="th-q" name="q" rows="1" maxlength="1500" placeholder="${esc(placeholder(st))}"></textarea>
          <div class="th-tool"><button class="dk-icb" type="button" data-ai="attach" aria-label="Add a document">${di('plus', 18)}</button><span class="th-mode">Default</span><span class="sp"></span><button class="dk-icb" type="button" data-act="soon" data-what="Voice" aria-label="Voice">${di('mic', 18)}</button><button class="th-send" type="submit" aria-label="Send">${di('arrowup', 16)}<i></i>${di('down', 14)}</button></div></form></section>
      <aside class="th-panel" aria-label="Details">${panel(st, plan)}</aside>
    </div>`;
  const pb = PANELS[st.f.filing_slug]?.(st, plan, W.tab || 'plan'); if (pb != null) $('.th-pb').innerHTML = pb;
  if (st.f.status === 'approved') { const d = $('.th-dot'); if (d) { d.innerHTML = '<i style="background:var(--gr)"></i>Done'; d.style.color = 'var(--gr)'; } }
  kit.W.tk && clearInterval(kit.W.tk);
  tickAI();
  C().drawSide?.();
  requestAnimationFrame(() => window.scrollTo(0, document.documentElement.scrollHeight));
}
const placeholder = (st) => (!st.d.ai_plan_ok ? 'Reply to Encirco…' : !st.d.reserved_name && st.f.filing_slug === 'company' ? 'Pick a name or suggest another…' : 'Reply to Encirco…');

const user = (t) => `<div class="th-user"><p>${esc(t)}</p></div>`;
const trace = (icon, t, extra = '') => `<div class="th-trace">${icon === 'spin' ? spin(16) : di(icon, 16)}<span>${t}</span>${extra}</div>`;
const say = (t, actions) => `<div class="th-say"><p>${t}</p>${actions ? `<div class="th-acts">${di('thumbup', 16)}${di('thumbdown', 16)}${di('copy', 16)}${di('link', 16)}<span>${esc(actions)}</span></div>` : ''}</div>`;
const card = (head, sub, body, foot, cls = '') => `<div class="th-card ${cls}"><div class="th-ch">${di(cls.includes('ai') ? 'spark' : cls.includes('pay') ? 'shield' : 'list', 16)}<span><b>${head}</b>${sub ? `<small>${sub}</small>` : ''}</span></div>${body}${foot ? `<div class="th-cf">${foot}</div>` : ''}</div>`;
const fileCard = (name, sub, path) => `<div class="th-file"><span class="dk-tile">${di('file', 18)}</span><span class="t"><b>${esc(name)}</b><small>${esc(sub)}</small></span>${path ? `<button class="dk-icb" type="button" data-w="opendoc" data-path="${esc(path)}" aria-label="Download ${esc(name)}">${di('download', 18)}</button>` : `<button class="dk-icb" type="button" data-w="memart" aria-label="Preview ${esc(name)}">${di('external', 18)}</button>`}</div>`;
const when = (d) => `${new Date(d).toLocaleDateString('en-GB', { weekday: 'short' })} ${new Date(d).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
export const ai = { PLANS, FEEDS, PANELS, user, trace, say, card, fileCard, when, stepIcon, total, initials: (x) => initials(x), paint: () => paintThread(), poll: (x) => pollThread(x) };

function feed(st, plan) {
  const d = st.d, f = st.f, nc = st.nc;
  const out = [];
  out.push(user(d.prompt || `Register ${title(d.names?.[0] || 'my company')} as an LTD.`));
  // AI-C1 · Plan
  out.push(trace('bulb', 'Thought for 6s'));
  out.push(say(`Here’s my plan. ${C().D.profile.full_name ? 'I already have your details from onboarding, so I only need' : 'I need'} the directors’ IDs and signatures. Nothing is filed until you approve the payment.`));
  const planCard = card(`Plan · ${plan.length} steps`, '', `<ol class="th-steps">${plan.map(([, t, s], i) => `<li class="${s || 'todo'}">${stepIcon(s)}<span>${esc(t)}</span>${i === 0 && !d.reserved_name ? '<small>Now</small>' : ''}</li>`).join('')}</ol>`,
    d.ai_plan_ok ? '' : `<a class="b b-ghost b-sm" href="${C().BASE}f/${f.id}/" data-link>Edit plan</a><span class="sp"></span><button class="b b-dark b-sm" type="button" data-ai="planok">Looks good</button>`);
  out.push(planCard);
  if (!d.ai_plan_ok) return out.join('');

  // AI-C2 · Name decision → NR4 timer → reserved / queried
  if (!nc) {
    const n1 = title(d.names?.[0] || ''), n2 = title(d.names?.[1] || backup(d.names?.[0] || ''));
    out.push(trace('check', `Checked “${esc(n1)}” for restricted words and your other filings`));
    out.push(say(`Before I reserve it, choose how to file the name. ${/lagos|abuja|nigeria/i.test(n1) ? `CAC often queries place names like “${esc(n1.split(' ')[0])}”, so I’d file it with a backup so we don’t lose a day.` : 'Filing a backup means a query doesn’t cost you a day.'}`));
    const sel = W.nameOpt || 'both';
    out.push(card('Choose how to file the name', 'Encirco checked restricted words; the name desk checks the CAC register after payment.', `
      <div class="th-opts" role="radiogroup" aria-label="Name">
        ${opt('both', sel, `${esc(n1)} Ltd + backup “${esc(n2)} Ltd”`, 'Recommended · a query on the first name doesn’t stop the filing')}
        ${opt('one', sel, `${esc(n1)} Ltd only`, 'Faster, small risk of a query')}
        ${opt('else', sel, 'Suggest something else', 'Tell me the vibe and I’ll check new options')}</div>
      ${sel === 'else' ? `<div class="dk-in"><input name="alt" form="th-name" placeholder="e.g. Oke Bakehouse" maxlength="120" aria-label="Another name"><span class="sfx">LIMITED</span></div>` : ''}
      ${W.payOpen ? `<div class="th-pay">${payMethods(st)}<div class="pay-lines"><div><span>Name reservation (CAC)</span><span>included</span></div><div class="t"><span>Due now</span><span>${money(total(st))}</span></div></div></div>` : ''}`,
    `<form id="th-name" data-ainame><span class="sp"></span>${W.payOpen ? `<button class="b b-blue b-sm" type="submit">Pay ${money(total(st))} & start check</button>` : `<button class="b b-dark b-sm" type="submit">Use this</button>`}</form>`, 'ai'));
    return out.join('');
  }
  out.push(trace('check', `Payment ${f.payment_status === 'paid' ? `received · ${money(f.amount_ngn)}` : `requested · ${esc(f.payment_method || '')}`}`));
  if (['awaiting_payment', 'queued', 'checking'].includes(nc.status)) {
    out.push(say(nc.status === 'awaiting_payment' ? 'I’ll start the 5-minute name check the moment Encirco confirms your payment. Meanwhile you can answer the next questions.' : 'Your names are with the Encirco name desk. I’ll tell you here the moment they’re confirmed.'));
    out.push(`<div class="th-timer">${timerBox(st)}</div>`);
  } else if (nc.status === 'queried') {
    out.push(trace('alert', `Name desk: “${esc(nc.names[0])}” isn’t available`));
    out.push(say(`${esc(nc.reason || 'CAC won’t accept this name.')} Retries are free — pick one of these or type another name below.`));
    out.push(card('Pick another name', 'Suggestions were pre-checked by the name desk.', `<div class="nc-chips">${(nc.suggestions || []).map((s) => `<button class="nc-chip ai" type="button" data-ai="retry" data-n="${esc(s.replace(/ LIMITED$/i, ''))}">${di('spark', 14)}${esc(s)}</button>`).join('')}</div>`, '', 'ai'));
    return out.join('');
  }
  if (!d.reserved_name) return out.join('');
  out.push(trace('check', `Name reserved · ${esc(title(d.reserved_name))}${nc.reservation_no ? ` · ${esc(nc.reservation_no)}` : ''}`));

  // Two quick answers if anything basic is missing (AI-B3 pattern)
  if (!d.activity || !(d.address?.street || d.address?.mode === 'virtual') || !d.description) {
    out.push(say('Two quick answers and I can draft your MEMART:'));
    out.push(card('Two quick answers', 'Everything else is pre-filled.', `<form class="th-form" data-aibasics id="th-basics">
        <label class="dk-field"><span class="lb">What does the company do?</span><div class="dk-in"><input name="description" value="${esc(d.description || '')}" maxlength="600" required placeholder="We bake and sell bread and cakes in Lagos"></div></label>
        <label class="dk-field"><span class="lb">Registered office address</span><div class="dk-in"><input name="street" value="${esc(d.address?.street || '')}" maxlength="160" required placeholder="14 Admiralty Way, Lekki Phase 1"></div></label>
        <div class="dk-row2"><label class="dk-field"><span class="lb">City</span><div class="dk-in"><input name="city" value="${esc(d.address?.city || '')}" maxlength="80" required></div></label><label class="dk-field"><span class="lb">State</span>${kit.sel('state', d.address?.state || 'Lagos', kit.STATES)}</label></div></form>`,
      `<span class="sp"></span><button class="b b-dark b-sm" type="submit" form="th-basics">Continue</button>`, 'ai'));
    return out.join('');
  }
  // AI-C3 · Directors & shares
  const ds = kit.ensureDirectors(st);
  const tot = Number(d.shares) || 1000000;
  if (!d.ai_owners_ok) {
    if (!d.shareholders?.length) { const each = Math.floor(tot / ds.length); d.shareholders = ds.map((x, i) => ({ id: kit.uid(), dir: x.id, name: x1(x), kind: 'person', shares: i === 0 ? tot - each * (ds.length - 1) : each })); }
    out.push(say(`Now the owners. I’d set share capital at ${money(d.share_capital || 1000000)} — banks take it more seriously, and stamp duty stays small.`));
    out.push(card('Directors and shareholders', 'Under CAMA 2020 a small company can have one director and no company secretary.', `
      ${ds.map((p) => { const sh = d.shareholders.find((s) => s.dir === p.id); return `<div class="th-person"><span class="dk-av">${esc(initials(x1(p)))}</span><span class="t"><b>${esc(x1(p))}</b><small>Director${sh ? ` · ${Number(sh.shares).toLocaleString('en-NG')} shares (${Math.round((sh.shares / tot) * 100)}%)` : ''}</small></span><a class="dk-icb" href="${C().BASE}f/${f.id}/directors/" data-link aria-label="Edit ${esc(x1(p))}">${di('edit', 16)}</a></div>`; }).join('')}
      <div class="th-kv"><div class="dk-kv"><span>Share capital</span><span>${money(d.share_capital || 1000000)} · ${tot.toLocaleString('en-NG')} ordinary shares at ₦${((d.share_capital || 1000000) / tot).toFixed(0)}</span></div><div class="dk-kv"><span>Company secretary</span><span>${d.secretary?.mode === 'encirco' ? 'Encirco secretary' : 'Not needed — skip'}</span></div></div>`,
      `<a class="b b-ghost b-sm" href="${C().BASE}f/${f.id}/directors/" data-link>Add a person</a><a class="b b-line b-sm" href="${C().BASE}f/${f.id}/shareholders/" data-link>Change split</a><span class="sp"></span><button class="b b-dark b-sm" type="button" data-ai="owners">Confirm owners</button>`, 'ai'));
    return out.join('');
  }
  out.push(trace('check', `MEMART drafted from your answers`, `<span class="th-g">${di('file', 14)}MEMART</span>`));

  // AI-C4/C5 · Verification and documents
  const need = ds.map((p) => [p, docState(st, p)]).filter(([, s]) => s.missing.length);
  if (need.length || !d.signed) {
    out.push(say(need.length ? `Documents are ready. ${need.length === 1 && need[0][0].me ? 'Two things only you can give me:' : 'A few things only the directors can give me:'}` : 'Last thing: sign the MEMART and Form CAC 1.1.'));
    out.push(card(`Encirco needs ${need.reduce((n, [, s]) => n + s.missing.length, 0) + (d.signed ? 0 : 1)} thing${need.length || !d.signed ? 's' : ''}`, 'Everything else is pre-filled.', `
      ${need.map(([p, s]) => s.missing.map((k) => `<label class="up-row drop"><span class="dk-tile">${di('upload', 18)}</span><span class="t"><b>${esc(x1(p))} — ${esc({ nin: 'NIN slip or passport', signature: 'signature', photo: 'passport photo' }[k])}</b><small>PDF, JPG or PNG · up to 10 MB</small></span><span class="b b-line b-sm">Browse</span><input type="file" accept="application/pdf,image/png,image/jpeg,image/webp" data-aiup="${k}" data-person="${p.id}"></label>`).join('')).join('')}
      <div class="sig-row">${di('edit', 18)}<span class="t"><b>Signatures on MEMART and CAC 1.1</b><small>${d.signed ? `${esc(d.signed.name)} ✓ signed` : 'Not signed yet'}${ds.length > 1 ? ' · other directors sign from their links' : ''}</small></span>${d.signed ? '' : '<button class="b b-line b-sm" type="button" data-ai="sign">Sign</button>'}</div>`, '', 'ai'));
    out.push(fileCard('MEMART.pdf', `${title(d.reserved_name)} · drafted by Encirco`));
    return out.join('');
  }
  out.push(trace('check', 'Documents uploaded and signed'));

  // AI-C6/C7 · Approve, submit, track
  if (f.status === 'draft') {
    out.push(say('Everything is ready to file. Approve and I’ll submit to CAC straight away.'));
    const lines = (f.filing_prices?.lines || []).map(([t, n]) => `<div class="dk-kv"><span>${esc(t)}</span><span>${money(n)}</span></div>`).join('');
    out.push(card('Approve and submit', 'Nothing is submitted until you approve.', `${lines}<div class="dk-kv"><span>Payment</span><span>${f.payment_status === 'paid' ? `Paid · ${money(f.amount_ngn)}` : `Requested by ${esc(f.payment_method || 'transfer')} · Encirco confirms it`}</span></div><div class="dk-div"></div><div class="dk-kv tot"><span>Total</span><span>${money(total(st))}</span></div>`,
      `<span class="th-wa">${di('message', 14)}or reply YES here</span><span class="sp"></span><button class="b b-ghost b-sm" type="button" data-ai="later">Not now</button><button class="b b-blue b-sm" type="button" data-ai="approve">Approve & submit</button>`, 'pay'));
    return out.join('');
  }
  out.push(card(`Approved by ${esc(C().D.profile.full_name?.split(' ')[0] || 'you')} · ${clock(f.submitted_at || f.updated_at)}`, 'Nothing is submitted until you approve.', `<div class="dk-kv"><span>${f.payment_status === 'paid' ? 'Paid' : 'Payment requested'}</span><span>${money(f.amount_ngn || total(st))}</span></div>`, `<span class="sp"></span><button class="b b-soft b-sm" type="button" disabled>Approved ✓</button>`, 'pay'));
  for (const e of st.ev.filter((x) => !['payment', 'name'].includes(x.kind))) out.push(trace(e.kind === 'query' ? 'alert' : 'check', esc(e.title) + (e.detail ? ` · ${esc(e.detail)}` : '')));
  if (f.status === 'query') {
    out.push(trace('bulb', 'CAC raised a query'));
    out.push(say(`CAC queried the filing: “${esc(f.query_text || 'they asked for a change')}”. This is common and quick to fix.`));
    out.push(card('Answer the query', 'Resubmitting doesn’t cost anything.', `<div class="th-ba"><small>CAC SAID</small><p>${esc(f.query_text || '')}</p></div><form id="th-q2" data-aiquery><div class="dk-in"><textarea name="answer" rows="3" maxlength="2000" required placeholder="Your fix or the corrected wording"></textarea></div></form>`, `<span class="sp"></span><button class="b b-dark b-sm" type="submit" form="th-q2">Resubmit to CAC</button>`, 'ai'));
    return out.join('');
  }
  if (f.status !== 'approved') {
    out.push(trace('spin', f.status === 'in_review' ? 'CAC examiner reviewing MEMART…' : 'Encirco is filing with CAC…'));
    out.push(say('Filed. I’ll check CAC and message you here the moment it’s approved. Want me to start SCUML or a trademark search meanwhile? Both reuse these documents.', when(f.updated_at)));
    return out.join('');
  }
  // AI-C9 / C10 / C11
  out.push(trace('check', `CAC approved${f.rc_number ? ` · RC ${esc(f.rc_number)}` : ''}`));
  out.push(say(`${esc(title(d.reserved_name))} is official. Your documents are in Vault as soon as Encirco uploads them.`, when(f.updated_at)));
  for (const x of st.docs.filter((x) => /cert|memart|status/i.test(x.kind || x.name))) out.push(fileCard(x.name, 'Saved to Vault', x.path));
  out.push(card('Recommended next', 'Same documents, no extra forms.', `<div class="th-chips"><a class="b b-line b-sm" href="${C().BASE}new/scuml/" data-link>Start SCUML</a><a class="b b-line b-sm" href="${C().BASE}new/trademark/" data-link>Search “${esc(title(d.reserved_name).split(' ')[0])}” trademark</a><a class="b b-line b-sm" href="${C().BASE}banks/" data-link>Open a bank account</a></div>`, '', 'ai'));
  return out.join('');
}
const backup = (n) => { const w = n.trim().split(/\s+/); return w.length === 2 ? `${w[1]} ${w[0]}` : `${n} Ventures`; };
const opt = (k, sel, t, s) => `<label class="th-opt"><input class="dk-radio" type="radio" name="nameopt" value="${k}" form="th-name"${sel === k ? ' checked' : ''}><span class="t"><b>${t}</b><small>${s}</small></span></label>`;
const initials = (s) => s.split(/\s+/).filter(Boolean).map((w) => w[0]).join('').slice(0, 2).toUpperCase();

// ---------- Right panel (Plan / Documents / Filing / Preview) ----------
function panel(st, plan) {
  const t = W.tab || 'plan';
  const tabs = [['plan', 'list', 'Plan'], ['docs', 'folder', 'Documents'], ['filing', 'shield', 'Filing'], ['preview', 'eye', 'Preview']];
  const f = st.f;
  let body = '';
  const steps = `<ol class="th-steps">${plan.map(([t_, , s]) => `<li class="${s || 'todo'}">${stepIcon(s)}<span>${esc(t_)}</span></li>`).join('')}</ol>`;
  if (t === 'plan') {
    const sh = st.d.shareholders || [], tot = Number(st.d.shares) || 1;
    body = `<h2>Steps</h2>${steps}${sh.length > 1 ? `<h3>Ownership</h3><div class="sh-split">${sh.map((s, i) => `<i style="width:${(s.shares / tot) * 100}%;background:${['var(--bl)', 'var(--amb)', 'var(--gr)', 'var(--pu)'][i % 4]}"></i>`).join('')}</div><p class="th-mut">${sh.map((s) => `${esc(s.name.split(' ')[0])} ${Math.round((s.shares / tot) * 100)}%`).join(' · ')}</p>` : ''}`;
  } else if (t === 'docs') {
    const rows = [['MEMART.pdf', st.d.reserved_name ? 'Ready' : 'After the name', st.d.reserved_name ? 'g' : 'm'], ['Form CAC 1.1.pdf', st.d.reserved_name ? 'Ready' : 'After the name', st.d.reserved_name ? 'g' : 'm'],
      ...(st.d.directors || []).flatMap((p) => { const s = docState(st, p); return [[`${x1(p)} — ID`, s.missing.length ? 'Missing' : s.verified ? 'Verified' : 'Uploaded', s.missing.length ? 'a' : 'g']]; }),
      ['Signatures', st.d.signed ? 'Signed' : '0 of ' + (st.d.directors?.length || 1), st.d.signed ? 'g' : 'a'], ...st.docs.filter((x) => x.folder === 'Certificates').map((x) => [x.name, 'In Vault', 'g'])];
    body = `<h2>Steps</h2>${steps}<h3>Documents</h3><div class="th-docs">${rows.map(([n, s, c]) => `<div>${di('file', 16)}<span>${esc(n)}</span><small class="${c}">${esc(s)}</small></div>`).join('')}</div>`;
  } else if (t === 'filing') {
    const head = f.status === 'approved' ? 'Incorporated' : f.status === 'query' ? 'CAC query' : f.status === 'draft' ? 'Draft' : 'With CAC';
    body = `<h2>${head}</h2><p class="th-mut">${f.registry_ref ? `Reference ${esc(f.registry_ref)} · ` : f.rc_number ? `RC ${esc(f.rc_number)} · ` : ''}${f.status === 'draft' ? 'Not submitted yet' : 'usually 24–48 hours'}</p><ol class="th-steps">${st.ev.map((e) => `<li class="${e.kind === 'query' ? 'warn' : 'done'}">${stepIcon(e.kind === 'query' ? 'warn' : 'done')}<span>${esc(e.title)}</span><small>${dmy(e.created_at)}</small></li>`).join('') || '<li class="todo"><span>Nothing filed yet</span></li>'}</ol>`;
  } else {
    body = `<h2>MEMART preview</h2><div class="doc-card"><div class="pv" style="max-height:none">${st.d.reserved_name ? kit.VIEWS.review ? memartLines(st) : '' : '<p>Your MEMART appears here once the name is reserved.</p>'}</div></div>`;
  }
  const pct = Math.round((plan.filter(([, , s]) => s === 'done').length / plan.length) * 100);
  return `<nav class="th-tabs" aria-label="Panel">${tabs.map(([k, i, n]) => `<a href="${C().BASE}t/${f.id}/${k}/" data-link${k === t ? ' aria-current="page"' : ''}>${di(i, 15)}${n}</a>`).join('')}</nav>
    <div class="th-pb">${body}</div>
    <div class="th-live"><span class="th-dot"><i></i>Live</span><span class="th-bar"><i style="width:${Math.max(6, pct)}%"></i></span></div>`;
}
function memartLines(st) {
  // reuse the wizard's MEMART: render the review step off-screen and lift the preview text
  const tmp = document.createElement('div');
  tmp.innerHTML = kit.VIEWS.review(st).html;
  return tmp.querySelector('.pv')?.innerHTML || '';
}

// ---------- Timer + polling in AI mode (NR4) ----------
function tickAI() {
  const box = $('.th-timer [data-timer]');
  if (!box || !box.dataset.timer) return;
  const start = new Date(box.dataset.timer).getTime();
  const upd = () => { const el = $('[data-tleft]', box); if (!el) return clearInterval(W.tk); const left = Math.max(0, 300 - (Date.now() - start) / 1000); el.textContent = left > 0 ? `${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}` : 'Soon'; $('[data-ringfg]', box)?.setAttribute('stroke-dashoffset', (207.3 * (1 - left / 300)).toFixed(1)); };
  upd(); W.tk = setInterval(upd, 1000);
}
function pollThread(st) {
  clearTimeout(W.apl);
  W.apl = setTimeout(async () => {
    if (W.cur !== st || !location.pathname.includes(st.f.id)) return;
    const before = `${st.nc?.status}|${st.f.payment_status}|${st.f.status}`;
    const fresh = await loadFiling(st.f.id, true).catch(() => null);
    if (!fresh) return;
    W.cur = fresh;
    if (`${fresh.nc?.status}|${fresh.f.payment_status}|${fresh.f.status}` !== before) paintThread();
    if (fresh.nc && ['queued', 'checking', 'awaiting_payment'].includes(fresh.nc.status) || ['submitted', 'in_review'].includes(fresh.f.status)) pollThread(fresh);
  }, 8000);
}

// ---------- Start an AI task from a sentence (Ask / AI mode) ----------
// "Register Lagos Bakehouse as an LTD. Me and Amaka Eze are directors, 60/40 split."
export function parsePrompt(q) {
  const s = q.replace(/\s+/g, ' ').trim();
  const kind = /\bbusiness name\b|\b(bn|enterprise|ventures)\b/i.test(s) && !/\bltd|limited|company\b/i.test(s) ? 'business-name' : /scuml/i.test(s) ? 'scuml' : /trade ?mark/i.test(s) ? 'trademark' : /annual return/i.test(s) ? 'annual-returns' : /\bregister|incorporat|\bltd\b|limited|company/i.test(s) ? 'company' : null;
  const nm = s.match(/(?:register|incorporate|call it|named?)\s+["“]?([A-Z][\w&' .-]{1,60}?)["”]?(?=\s+(?:as|ltd|limited|for|with|\.|,)|[.,]|$)/i);
  const dirs = [...s.matchAll(/(?:\band\b|,)\s*([A-Z][a-z]+(?:\s[A-Z][a-z]+)?)/g)].map((m) => m[1]).filter((n) => !/^(Me|I|We|Ltd|Limited|The)$/.test(n));
  const split = s.match(/(\d{1,2})\s*\/\s*(\d{1,2})/);
  return { kind, name: nm?.[1]?.replace(/\s+(ltd|limited)$/i, '').trim(), others: [...new Set(dirs)].slice(0, 3), split: split ? [Number(split[1]), Number(split[2])] : null, prompt: s };
}
export async function startFromPrompt(q) {
  const p = parsePrompt(q);
  if (!p.kind || !FLOWS[p.kind]) return null;
  const D = C().D;
  const [first, ...rest] = (D.profile.full_name || '').split(/\s+/);
  const me = { id: kit.uid(), me: true, first: first || '', last: rest.join(' '), role: 'Managing director', email: D.user.email, phone: D.profile.phone || '' };
  const others = p.others.map((n) => { const [a, ...b] = n.split(' '); return { id: kit.uid(), first: a, last: b.join(' '), role: 'Director', invited: true }; });
  const directors = [me, ...others];
  const tot = 1000000;
  const shareholders = p.split && directors.length === 2 ? directors.map((x, i) => ({ id: kit.uid(), dir: x.id, name: x1(x), kind: 'person', shares: (p.split[i] / (p.split[0] + p.split[1])) * tot })) : undefined;
  const data = { prompt: p.prompt, names: p.name ? [p.name] : [], directors, shareholders, share_capital: tot, shares: tot, secretary: { mode: 'skip' } };
  const { data: f, error } = await sb.from('enc_filings').insert({ filing_slug: p.kind, status: 'draft', mode: 'ai', step: 'name', data, business_id: D.biz?.id || null, title: p.name ? `Register ${title(p.name)}${p.kind === 'company' ? ' Ltd' : ''}` : null })
    .select('id, business_id, filing_slug, status, notes, title, mode, step, payment_status, created_at, updated_at, filing_prices:enc_filing_prices(service,total_ngn,gov_fee_ngn,encirco_fee_ngn,vat_ngn,typical_time), businesses:enc_businesses(name)').single();
  if (error) throw error;
  D.filings.unshift(f);
  return f;
}

// ---------- Events ----------
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-ai]');
  if (!b || !W.cur) return;
  const st = W.cur;
  const a = b.dataset.ai;
  try {
    if (a === 'panel') { W.noPanel = !W.noPanel; return paintThread(); }
    if (a === 'attach') return C().go(`${C().BASE}vault/`);
    if (a === 'planok') { st.d.ai_plan_ok = true; await saveDraft(st); return paintThread(); }
    if (a === 'owners') { st.d.ai_owners_ok = true; await saveDraft(st); return paintThread(); }
    if (a === 'later') return C().toast('Saved. Come back to this task any time.');
    if (a === 'retry') {
      b.disabled = true;
      st.d.names = [b.dataset.n];
      await saveDraft(st);
      const { error } = await sb.rpc('enc_request_name_check', { p_filing: st.f.id, p_names: st.d.names }); if (error) throw error;
      W.cur = await loadFiling(st.f.id, true); paintThread(); return pollThread(W.cur);
    }
    if (a === 'approve') {
      b.disabled = true;
      if (st.f.payment_status === 'unpaid') { const { error } = await sb.rpc('enc_request_payment', { p_filing: st.f.id, p_method: st.d.pay_method || 'transfer' }); if (error) throw error; }
      const { error } = await sb.rpc('enc_submit_filing', { p_filing: st.f.id }); if (error) throw error;
      W.cur = await loadFiling(st.f.id, true); paintThread(); pollThread(W.cur);
      return C().toast('Approved. Encirco files with CAC as soon as payment clears.');
    }
  } catch (err) { b.disabled = false; C().toast(friendly(err)); }
});
document.addEventListener('change', async (e) => {
  const t = e.target;
  if (t.name === 'nameopt' && W.cur) { W.nameOpt = t.value; return paintThread(); }
  if (t.matches('[data-aiup]') && W.cur) {
    const file = t.files[0]; if (!file) return;
    const row = t.closest('.up-row'); row.innerHTML = `<span class="dk-tile">${spin(18)}</span><span class="t"><b>${esc(file.name)}</b><small>Uploading…</small></span>`;
    try {
      const st = W.cur;
      if (file.size > 10485760) throw new Error('That file is over 10 MB.');
      const ext = { 'application/pdf': 'pdf', 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }[file.type]; if (!ext) throw new Error('Upload a PDF, JPG or PNG.');
      const path = `${C().D.user.id}/filings/${st.f.id}/${t.dataset.aiup}-${t.dataset.person}-${Date.now()}.${ext}`;
      const up = await sb.storage.from('enc-vault').upload(path, file, { contentType: file.type }); if (up.error) throw up.error;
      const { data, error } = await sb.from('enc_documents').insert({ filing_id: st.f.id, business_id: st.f.business_id, folder: 'Directors & IDs', name: file.name.slice(0, 200), path, size_bytes: file.size, mime: file.type, kind: t.dataset.aiup, person: t.dataset.person }).select('id, name, kind, person, size_bytes, mime, path, verified, folder, created_at').single();
      if (error) throw error;
      st.docs.push(data); paintThread();
    } catch (err) { row.innerHTML = `<span class="dk-tile">${di('alert', 18)}</span><span class="t"><b>${esc(file.name)}</b><small class="dk-red">${esc(friendly(err))}</small></span>`; }
  }
});
document.addEventListener('submit', async (e) => {
  const f = e.target;
  if (!W.cur || !f.matches('[data-ainame],[data-aibasics],[data-aiquery],[data-aicompose]')) return;
  e.preventDefault();
  const st = W.cur;
  const btn = e.submitter || $('button[type=submit]', f);
  try {
    if (f.matches('[data-ainame]')) {
      const fd = new FormData(f);
      const o = fd.get('nameopt') || W.nameOpt || 'both';
      if (o === 'else') { const alt = (fd.get('alt') || '').trim(); if (!alt) return C().toast('Type the name you want.'); st.d.names = [alt]; }
      else if (o === 'one') st.d.names = [st.d.names[0]];
      else st.d.names = [st.d.names[0], st.d.names[1] || backup(st.d.names[0])];
      const bad = st.d.names.map(kit.precheck).find((r) => !r.format || r.consent.length);
      if (bad) return C().toast(bad.consent.length ? `“${title(bad.consent[0])}” needs a regulator’s consent. Try another name.` : 'Leave out “Limited” and use letters and numbers only.');
      if (!W.payOpen) { W.payOpen = true; await saveDraft(st); return paintThread(); }
      btn.disabled = true;
      st.d.pay_method = fd.get('pay') || 'transfer'; await saveDraft(st);
      let r = await sb.rpc('enc_request_payment', { p_filing: st.f.id, p_method: st.d.pay_method }); if (r.error) throw r.error;
      r = await sb.rpc('enc_request_name_check', { p_filing: st.f.id, p_names: st.d.names }); if (r.error) throw r.error;
      W.payOpen = false;
      W.cur = await loadFiling(st.f.id, true); paintThread(); return pollThread(W.cur);
    }
    if (f.matches('[data-aibasics]')) {
      const fd = new FormData(f);
      const desc = fd.get('description').trim();
      if (desc.length < 10 || !fd.get('street').trim() || !fd.get('city').trim()) return C().toast('Answer both questions.');
      const act = kit.ACTIVITIES.find(([t, , , l]) => new RegExp(t.split(' ')[0], 'i').test(desc) || new RegExp(l.split(' ').slice(-2).join('|'), 'i').test(desc)) || kit.ACTIVITIES.find(([t]) => /Consulting/.test(t));
      Object.assign(st.d, { description: desc, activity: st.d.activity || act[0], category: st.d.category || act[2], address: { mode: 'own', street: fd.get('street').trim(), city: fd.get('city').trim(), state: fd.get('state'), lga: st.d.address?.lga || '' } });
      btn.disabled = true; await saveDraft(st); return paintThread();
    }
    if (f.matches('[data-aiquery]')) {
      btn.disabled = true;
      const { error } = await sb.rpc('enc_answer_query', { p_filing: st.f.id, p_answer: new FormData(f).get('answer') }); if (error) throw error;
      W.cur = await loadFiling(st.f.id, true); paintThread(); return C().toast('Sent back to CAC.');
    }
    if (f.matches('[data-aicompose]')) {
      const q = f.elements.q.value.trim(); if (!q) return;
      if (/^(yes|approve|ok|okay|go ahead)\b/i.test(q) && $('[data-ai=approve]')) { $('[data-ai=approve]').click(); f.reset(); return; }
      const notes = [st.f.notes, q].filter(Boolean).join('\n\n').slice(-4000);
      const { error } = await sb.from('enc_filings').update({ notes }).eq('id', st.f.id); if (error) throw error;
      st.f.notes = notes; f.reset();
      $('.th-feed').insertAdjacentHTML('beforeend', user(q) + say('Got it — I’ve passed this to your filing agent. They reply here.'));
      $('.th-feed').scrollTop = 1e9;
    }
  } catch (err) { if (btn) btn.disabled = false; C().toast(friendly(err)); }
});
// Signing in the thread (same declaration as the form's Review step)
function signSheet(st) {
  const me = (st.d.directors || []).find((x) => x.me);
  openSheet(`<form class="dk-sheet" data-aisign novalidate><div class="h"><h2>Sign the MEMART and CAC 1.1</h2><button class="dk-icb" type="button" data-w="closesheet" aria-label="Close">${di('close', 20)}</button></div>
    <div class="doc-card"><div class="pv" style="max-height:340px">${memartLines(st)}</div></div>
    <label class="dk-field"><span class="lb">Type your full name to sign</span><div class="dk-in"><input name="signame" value="${esc(me ? x1(me) : C().D.profile.full_name || '')}" required maxlength="120" autocomplete="name"></div></label>
    <label class="dk-check"><input type="checkbox" name="agree" required>I confirm the details are correct and I agree to sign electronically as a director and subscriber.</label>
    <div class="ft"><button class="b b-line" type="button" data-w="closesheet">Cancel</button><button class="b b-blue" type="submit">Sign</button></div></form>`);
}
document.addEventListener('click', (e) => { if (e.target.closest('[data-ai=sign]') && W.cur) signSheet(W.cur); });
document.addEventListener('submit', async (e) => {
  if (!e.target.matches('[data-aisign]')) return;
  e.preventDefault();
  const fd = new FormData(e.target); const st = W.cur;
  if (!fd.get('signame')?.trim() || fd.get('agree') !== 'on') return C().toast('Type your name and tick the box to sign.');
  st.d.signed = { name: fd.get('signame').trim(), at: new Date().toISOString() };
  try { await saveDraft(st); } catch (err) { return C().toast(friendly(err)); }
  closeSheet(); paintThread();
});

// "Ask Encirco" on a form opens the same filing in AI mode
document.addEventListener('click', (e) => {
  const a = e.target.closest('.dk-ask');
  if (!a || !W.cur?.f?.id || !/\/dashboard\/f\//.test(location.pathname)) return;
  e.preventDefault(); e.stopImmediatePropagation();
  C().go(`${C().BASE}t/${W.cur.f.id}/`);
}, true);

// A question ("How much is...?", "What do I need to register...?") goes to Compass; an instruction starts a task.
const isQuestion = (q) => /\?\s*$/.test(q) || /^(what|how|why|when|where|which|who|do|does|did|can|could|should|is|are|will|would|explain|tell me)\b/i.test(q.trim());
// AI mode composer: a sentence that names a filing starts it as a task (AI-C1)
document.addEventListener('submit', async (e) => {
  const f = e.target;
  if (!f.matches('[data-compose]')) return;
  const q = f.elements.q.value.trim();
  if (f.elements.mode?.value === 'ask' || !parsePrompt(q).kind || isQuestion(q)) return; // app.js (Compass) answers questions and everything else
  e.preventDefault(); e.stopImmediatePropagation();
  const btn = f.querySelector('button[type=submit]'); btn.disabled = true;
  try { const fl = await startFromPrompt(q); C().go(`${C().BASE}t/${fl.id}/`); } catch (err) { btn.disabled = false; C().toast(friendly(err)); }
}, true);

// Tasks (sidebar): every filing as a task, newest first
FLOW_ROUTES.unshift([/^\/dashboard\/tasks\/?$/, tasks, 'tasks']);
function tasks() {
  const fs = C().D.filings;
  const href = (f) => `${C().BASE}${f.mode === 'ai' ? 't' : 'f'}/${f.id}/`;
  return `${kit.top([['Tasks']], `<a class="b b-blue" href="${C().BASE}ask/" data-link>${di('spark', 15)}New task</a>`)}
  <header class="dk-ph"><h1>Tasks</h1></header>
  <div class="tk">${fs.length ? `<div class="dh-card dh-apps"><table><thead><tr><th>Task</th><th>Mode</th><th>Status</th><th>Updated</th></tr></thead><tbody>${fs.map((f) => `<tr><td><a href="${href(f)}" data-link><span class="dh-ic">${di(f.mode === 'ai' ? 'spark' : 'list', 16)}</span>${esc(fTitle(f))}</a></td><td>${f.mode === 'ai' ? 'AI' : 'Form'}</td><td>${statusPill(f)}</td><td>${esc(C().ago(f.updated_at))}</td></tr>`).join('')}</tbody></table></div>`
    : `<div class="dh-card"><div class="dh-empty"><p>Tell Encirco what you need in a sentence — “Register Lagos Bakehouse as an LTD. Me and Amaka Eze are directors, 60/40 split.” — and it becomes a task here.</p><a class="b b-dark" href="${C().BASE}ask/" data-link>Start a task</a></div></div>`}</div>`;
}
