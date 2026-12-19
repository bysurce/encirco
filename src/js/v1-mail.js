// V1 · 07 Business email (Figma 412:292): empty state, four-step setup (domain, plan, mailboxes, review and pay),
// records for a domain you own, setting up, and the workspace tabs (Mailboxes, Domain, DNS records, Setup, Billing).
// Google Workspace is set up by our email agent. Nothing here pretends to check a registry or DNS live:
// availability, records and mailbox status come from Queen, through the filing and its messages.
import { createFiling, saveFiling, loadExtra, field, select, note, steps, hand, dt, dm, dmy, N, ic, esc, bindCommon } from './v1-flows.js';

let C;
export function install(ctx) { C = ctx; C.ROUTES['business-email'] = route; }

const B = () => `${C.BASE}business-email/`;
const S = [['domain', 'Domain'], ['plan', 'Plan'], ['mailboxes', 'Mailboxes'], ['review', 'Review and pay']];
const ALLOW = { starter: 0, growth: 2, firms: 20, enterprise: 20 };
const allow = () => ALLOW[C.plan().slug] ?? 0;
const tldPrice = (d) => (/\.(com|org)\.ng$/i.test(d) ? 9500 : /\.ng$/i.test(d) ? 15000 : 18000);
const clean = (d) => String(d || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, '');
const validDomain = (d) => /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9-]{2,63})+$/.test(d);
const tag = (tone, t) => `<span class="k-tag ${tone}">${esc(t)}</span>`;
const btn = (style, label, href = '', attrs = '') => (href ? `<a class="k-btn ${style} md" href="${href}"${href.startsWith('/dashboard/') ? ' data-link' : ''} ${attrs}>${label}</a>` : `<button class="k-btn ${style} md" type="button" ${attrs}>${label}</button>`);

// Same formula as enc_email_total in the database, which sets the amount you are asked to pay.
function cost(d) {
  const n = Math.max(1, (d.mailboxes || []).length || 1), months = d.billing === 'monthly' ? 1 : 12, disc = months === 12 ? 0.85 : 1;
  const dom = (d.domain_mode || 'new') === 'new' && d.domain ? tldPrice(d.domain) : 0;
  const extra = Math.max(0, n - allow()) * 4500 * months * disc;
  const std = d.tier === 'standard' ? n * 4500 * months * disc : 0;
  const sub = dom + extra + std;
  return { dom, n, extra, std, months, vat: Math.round(sub * 0.075), total: Math.round(sub * 1.075) };
}
function orderSummary(d) {
  const c = cost(d), inc = Math.min(c.n, allow());
  return `<div class="os1"><b>Order summary</b>
    ${(d.domain_mode || 'new') === 'new' ? `<div class="r"><span>Domain, 1 year</span><span style="color:var(--text-primary)">${d.domain ? N(c.dom) : 'From ₦9,500'}</span></div>` : `<div class="r"><span>Your own domain</span><span style="color:var(--text-primary)">Free</span></div>`}
    ${inc ? `<div class="r"><span>${inc} ${inc === 1 ? 'mailbox' : 'mailboxes'}, in your ${C.plan().name} plan</span><span style="color:var(--text-primary)">Included</span></div>` : ''}
    ${c.extra ? `<div class="r"><span>${c.n - inc} ${c.n - inc === 1 ? 'mailbox' : 'mailboxes'} × ${c.months === 12 ? '12 months, 15% off' : '1 month'}</span><span style="color:var(--text-primary)">${N(c.extra)}</span></div>` : ''}
    ${c.std ? `<div class="r"><span>Business Standard upgrade</span><span style="color:var(--text-primary)">${N(c.std)}</span></div>` : ''}
    <div class="r"><span>Setup</span><span style="color:var(--text-primary)">Free</span></div><div class="r"><span>VAT 7.5%</span><span style="color:var(--text-primary)">${N(c.vat)}</span></div><hr><div class="r t"><span>Total</span><b>${N(c.total)}</b></div></div>`;
}
const mine = () => C.D.filings.filter((f) => f.filing_slug === 'business-email');
const live = () => mine().find((f) => f.status !== 'draft' && f.status !== 'rejected');

function route(p) {
  const [a = '', b = ''] = p;
  const id = new URLSearchParams(location.search).get('id');
  if (a === 'new') { const f = id ? mine().find((x) => x.id === id) : mine().find((x) => x.status === 'draft'); return flow(f || null, S.some((s) => s[0] === b) ? b : 'domain'); }
  const f = live();
  if (!f) return empty();
  return space(f, a || (f.status === 'approved' ? 'mailboxes' : 'setup'), b);
}

function empty() {
  const draft = mine().find((x) => x.status === 'draft');
  return { crumbs: [['Business email']], html: `<div class="ls1"><div class="ep2"><span class="bg">${ic('Mail', 32)}</span><h1>Get email at your own domain</h1><p>Gmail addresses like you@yourbusiness.ng. We buy the domain, create the mailboxes and connect everything for you.</p>
    <div class="bf1">${[['Globe', 'Your own domain', '.ng, .com.ng or .com'], ['Mail', 'Gmail, Meet and Drive', 'From Google Workspace'], ['Settings', 'We do the setup', 'DNS, security, logins']].map(([i, t, s]) => `<div><span class="k-ibox">${ic(i, 20)}</span><b>${t}</b><small>${s}</small></div>`).join('')}</div>
    <div class="row">${btn('brand', draft ? 'Continue setup' : 'Set up business email', `${B()}new/${draft ? `${draft.step && S.some((s) => s[0] === draft.step) ? draft.step + '/' : ''}?id=${draft.id}` : ''}`)}${btn('secondary', 'Use a domain I own', `${B()}new/?own=1`)}</div>
    <small>${allow() ? `${allow()} mailboxes included in ${C.plan().name}.` : '₦4,500 a mailbox a month on Free, or included in Growth and Scale.'} Domain from ₦9,500 a year.</small></div></div>` };
}

// ---------- setup flow ----------
function flow(f, step) {
  const d = { domain_mode: new URLSearchParams(location.search).get('own') ? 'own' : 'new', billing: 'yearly', tier: 'starter', ...(f?.data || {}) };
  const idx = S.findIndex((s) => s[0] === step), doneUpto = f ? S.findIndex((s) => s[0] === f.step) : 0;
  const href = (k) => `${B()}new/${k === 'domain' ? '' : k + '/'}${f ? `?id=${f.id}` : ''}`;
  const rail = steps('Set up business email', S, step, (k, i) => i < Math.max(doneUpto, idx), f ? href : null);
  const crumbs = [['Business email', B()], ['Set up business email']];
  const biz = C.D.biz.find((b) => b.id === (f?.business_id || C.curBiz()?.id));
  const guess = clean(biz?.name || '').replace(/\b(ltd|limited|plc|enterprises?)\b/g, '').replace(/[^a-z0-9]/g, '');
  const me = C.D.profile?.full_name || '';
  if (!d.domain && d.domain_mode === 'new' && guess) d.domain = `${guess}.ng`;
  let body, title = 'Set up business email', next = 'Continue';
  if (step === 'domain') {
    const own = d.domain_mode === 'own';
    title = own ? 'Use a domain you already own' : 'Set up business email';
    body = `<div class="cd2">${field(own ? 'Your domain' : 'Domain', 'domain', d.domain || (own ? '' : guess ? `${guess}.ng` : ''), { attrs: 'required maxlength="80" autocapitalize="off" spellcheck="false"', ph: 'yourbusiness.ng' })}
      <div class="k-stack" role="radiogroup" aria-label="Domain">${[['new', 'Register a new domain', 'We buy it in your business’s name'], ['own', 'Use a domain I already own', 'We show you the records to add']].map(([k, t, s]) => `<label class="k-ocard"><input type="radio" name="mode" value="${k}"${d.domain_mode === k ? ' checked' : ''}>${ic(k === 'new' ? 'Globe' : 'Link', 22)}<span class="t"><b>${t}</b><small>${s}</small></span></label>`).join('')}</div>
      ${own ? `<p class="q">How do you want to connect it?</p><div class="k-stack" role="radiogroup">${[['us', 'Connect it for me', 'Queen adds the records with you on a short call.'], ['self', 'I will add the records myself', 'We show you the 4 records to copy into your domain settings.']].map(([k, t, s]) => `<label class="k-ocard"><input type="radio" name="connect" value="${k}"${(d.connect || 'self') === k ? ' checked' : ''}>${ic(k === 'us' ? 'Headphones' : 'Settings', 22)}<span class="t"><b>${t}</b><small>${s}</small></span></label>`).join('')}</div>${note('Info', 'Your website keeps working. We only change email records.')}`
      : note('Info', 'We check the domain is free before we buy it. If it is taken, Queen suggests the closest match before you pay anything. .ng and .com.ng domains are registered with NiRA in your company name.')}
      ${field('First mailbox', 'first', (d.mailboxes?.[0]?.local) || C.first(me).toLowerCase() || 'hello', { attrs: 'required maxlength="40" autocapitalize="off"', ph: 'you', pre: '', hint: 'The part before the @' })}
      ${note('Credit card', 'You see the exact price for your domain and mailboxes before you pay.')}</div>`;
  } else if (step === 'plan') {
    title = 'Choose a plan';
    body = `<div class="cd2"><div class="k-stack" role="radiogroup" aria-label="Plan">${[['starter', 'Business Starter', `30 GB per mailbox, Gmail, Meet and Drive · ${allow() ? `${allow()} included in your ${C.plan().name} plan` : '₦4,500 a mailbox a month'}`], ['standard', 'Business Standard', '2 TB per mailbox, Meet recordings, shared drives · ₦4,500 extra a mailbox a month']].map(([k, t, s]) => `<label class="k-ocard"><input type="radio" name="tier" value="${k}"${d.tier === k ? ' checked' : ''}>${ic('Mail', 22)}<span class="t"><b>${t}</b><small>${s}</small></span></label>`).join('')}</div>
      ${field('How many mailboxes?', 'count', String(Math.max(1, (d.mailboxes || []).length || 1)), { type: 'number', attrs: 'min="1" max="50" required' })}
      <p class="q">Billing</p><div class="k-seg" role="radiogroup" aria-label="Billing">${[['monthly', 'Monthly'], ['yearly', 'Yearly, save 15%']].map(([k, t]) => `<label class="sg"><input type="radio" name="billing" value="${k}" class="sr"${d.billing === k ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div>
      ${note('Info', 'You can add or remove mailboxes any time. We charge or credit the difference.')}</div>`;
  } else if (step === 'mailboxes') {
    title = 'Create your mailboxes';
    const want = Math.max(1, Number(d.count) || (d.mailboxes || []).length || 1);
    const list = Array.from({ length: want }, (_, i) => (d.mailboxes || [])[i] || (i === 0 ? { local: C.first(me).toLowerCase() || 'hello', owner: me, admin: true } : { local: i === 1 ? 'hello' : '', owner: i === 1 ? 'Shared inbox' : '' }));
    body = `<div class="cd2">${list.map((m, i) => `<div class="mb1"><div class="h"><b data-addr="${i}">${esc(m.local || 'name')}@${esc(d.domain)}</b>${tag(i === 0 ? 'blue' : 'grey', i === 0 ? 'Admin' : 'Member')}</div><div class="f2">${field('Name before @', `local${i}`, m.local, { attrs: `required maxlength="40" autocapitalize="off" data-local="${i}"` })}${field('Who uses it', `owner${i}`, m.owner, { attrs: 'maxlength="80"', ph: 'Full name or Shared inbox' })}</div></div>`).join('')}
      <button class="addl" type="button" data-addmb>${ic('Plus', 18)}Add another mailbox</button>
      ${field('Send login details to', 'send_to', d.send_to || C.D.user?.email || '', { type: 'email', attrs: 'required maxlength="120"', hint: 'Use an address you can read today, not the new one' })}
      <div class="lr1"><span class="c"><b>Turn on 2-step sign in for everyone</b><small>Recommended. Each person confirms with their phone.</small></span><button type="button" class="k-toggle" role="switch" aria-checked="${d.two_step !== false}" aria-label="2-step sign in" data-2s></button></div>
      ${note('Lock', 'Each person gets a temporary password and must change it on first sign in.')}</div>`;
  } else {
    title = 'Review and pay'; const c = cost(d);
    const pay = f?.payment_status && f.payment_status !== 'unpaid';
    next = pay ? 'Payment requested' : c.total ? `Pay ${N(c.total)}` : 'Send to your email agent';
    body = `<div class="cd2"><div>${dt('Domain', `${esc(d.domain)}${d.domain_mode === 'own' ? ', you own it' : ', 1 year'}`)}${dt('Plan', `${d.tier === 'standard' ? 'Business Standard' : 'Business Starter'}, ${d.billing === 'monthly' ? 'monthly' : 'yearly'}`)}${dt('Mailboxes', esc((d.mailboxes || []).map((m) => `${m.local}@`).join(', ')))}${dt('Registered to', esc(biz?.name || 'Your business'))}${dt('Login details to', esc(d.send_to || ''))}</div><hr>
      ${orderSummary(d).replace('<div class="os1"><b>Order summary</b>', '<div class="os1 flat">')}
      ${pay && c.total ? C.payBox(f) : note(c.total ? 'Lock' : 'Info', c.total ? 'You pay on the next screen by card, bank transfer or USSD, secured by Paystack. Queen starts as soon as it is paid.' : 'Nothing to pay: your plan covers it. Queen starts right away.')}</div>`;
    return { crumbs, html: `<div class="fl1">${rail}<form class="fm1" novalidate data-mf><h1>${title}</h1>${body}<div class="acts1">${btn('secondary', 'Back', href('mailboxes'))}<span class="sp"></span><button class="k-btn brand md" type="submit"${pay ? ' disabled' : ''}>${next}</button></div><p class="k-err" role="alert" data-err></p></form><aside class="sd1">${hand()}</aside></div>`, bind: () => bindFlow(f, step, d) };
  }
  return { crumbs, html: `<div class="fl1">${rail}<form class="fm1" novalidate data-mf><h1>${title}</h1>${body}<div class="acts1">${idx > 0 ? btn('secondary', 'Back', href(S[idx - 1][0])) : ''}<span class="sp"></span>${f ? '<button class="k-btn ghost md" type="button" data-draft>Save draft</button>' : ''}<button class="k-btn brand md" type="submit">${next}</button></div><p class="k-err" role="alert" data-err></p></form><aside class="sd1" data-sum>${orderSummary(d)}${hand()}</aside></div>`, bind: () => bindFlow(f, step, d) };
}
function collect(step, fm, d) {
  const o = { ...d };
  if (step === 'domain') { o.domain = clean(fm.domain.value); o.domain_mode = fm.mode.value; if (fm.connect) o.connect = fm.connect.value; const first = fm.first.value.trim().toLowerCase(); o.mailboxes = [{ ...(d.mailboxes?.[0] || { owner: C.D.profile?.full_name || '', admin: true }), local: first }, ...(d.mailboxes || []).slice(1)]; }
  if (step === 'plan') { o.tier = fm.tier.value; o.billing = fm.querySelector('[name=billing]:checked')?.value || 'yearly'; o.count = Math.max(1, Math.min(50, Number(fm.count.value) || 1)); const cur = o.mailboxes || []; o.mailboxes = Array.from({ length: o.count }, (_, i) => cur[i] || { local: '', owner: '' }); }
  if (step === 'mailboxes') {
    const n = fm.querySelectorAll('[data-local]').length;
    o.mailboxes = Array.from({ length: n }, (_, i) => ({ local: fm[`local${i}`].value.trim().toLowerCase(), owner: fm[`owner${i}`].value.trim(), admin: i === 0 }));
    o.count = n; o.send_to = fm.send_to.value.trim(); o.two_step = fm.querySelector('[data-2s]').getAttribute('aria-checked') === 'true';
  }
  return o;
}
function check(step, d) {
  if (step === 'domain') { if (!validDomain(d.domain || '')) return 'Enter a domain like yourbusiness.ng'; if (!/^[a-z0-9]([a-z0-9._-]{0,38}[a-z0-9])?$/.test(d.mailboxes?.[0]?.local || '')) return 'Use letters, numbers, dots or dashes before the @.'; }
  if (step === 'mailboxes') {
    const ls = d.mailboxes.map((m) => m.local);
    if (ls.some((l) => !/^[a-z0-9]([a-z0-9._-]{0,38}[a-z0-9])?$/.test(l))) return 'Each mailbox needs a name before the @, using letters, numbers, dots or dashes.';
    if (new Set(ls).size !== ls.length) return 'Two mailboxes have the same address.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.send_to || '')) return 'Add an email address for the login details.';
    if (d.send_to.toLowerCase().endsWith('@' + d.domain)) return 'Use an address you can read today, not one on the new domain.';
  }
  return '';
}
function bindFlow(f, step, d0) {
  const fm = document.querySelector('[data-mf]'); if (!fm) return; bindCommon(fm);
  const idx = S.findIndex((s) => s[0] === step);
  const err = (t) => { fm.querySelector('[data-err]').textContent = t || ''; };
  const run = async (b, fn) => { const t = b.textContent; b.disabled = true; try { await fn(); } catch (e) { err(C.friendly(e)); } finally { if (b.isConnected) { b.disabled = false; b.textContent = t; } } };
  const sum = document.querySelector('[data-sum]');
  const refresh = () => { if (!sum) return; try { const d = collect(step, fm, d0); sum.innerHTML = orderSummary(d) + hand(); } catch { /* partial form */ } };
  fm.addEventListener('input', refresh); fm.addEventListener('change', (e) => { if (e.target.name === 'mode') { const d = collect(step, fm, d0); C.nav(`${B()}new/?${d.domain_mode === 'own' ? 'own=1&' : ''}${f ? `id=${f.id}` : ''}`); } refresh(); });
  fm.querySelector('[data-2s]')?.addEventListener('click', (e) => { const b = e.currentTarget; b.setAttribute('aria-checked', String(b.getAttribute('aria-checked') !== 'true')); });
  fm.querySelectorAll('[data-local]').forEach((inp) => inp.addEventListener('input', () => { const h = fm.querySelector(`[data-addr="${inp.dataset.local}"]`); if (h) h.textContent = `${inp.value.trim().toLowerCase() || 'name'}@${d0.domain}`; }));
  fm.querySelector('[data-addmb]')?.addEventListener('click', (e) => run(e.currentTarget, async () => { const d = collect(step, fm, d0); d.mailboxes.push({ local: '', owner: '' }); d.count = d.mailboxes.length; await saveFiling(f, { data: d }); C.render(); }));
  fm.querySelector('[data-draft]')?.addEventListener('click', (e) => run(e.currentTarget, async () => { await saveFiling(f, { data: collect(step, fm, d0) }); C.toast('Draft saved.'); }));
  fm.addEventListener('submit', (e) => {
    e.preventDefault(); err('');
    const b = fm.querySelector('[type=submit]');
    if (step === 'review') return run(b, async () => {
      if (f.payment_status === 'unpaid' && cost(f.data).total > 0) { const r = await C.sb.rpc('enc_request_payment', { p_filing: f.id, p_method: 'card' }); if (r.error) throw r.error; }
      else if (f.payment_status === 'unpaid') { const r = await C.sb.rpc('enc_request_payment', { p_filing: f.id, p_method: 'wallet' }); if (r.error) throw r.error; }
      const r2 = await C.sb.rpc('enc_submit_filing', { p_filing: f.id }); if (r2.error) throw r2.error;
      await C.reload();
      const g = C.D.filings.find((x) => x.id === f.id);
      if (g && g.payment_status === 'awaiting' && Number(g.amount_ngn) > 0) { try { if (await C.pay(f.id, location.origin + `${B()}setup/`) === 'redirect') return; } catch (x) { C.toast(x.message); } }
      C.nav(`${B()}setup/`);
    });
    const d = collect(step, fm, d0); const m = check(step, d); if (m) return err(m);
    run(b, async () => {
      let ff = f;
      const title = `Business email, ${d.domain}`;
      if (!ff) ff = await createFiling('business-email', d, title);
      ff.title = title; ff.step = S[idx + 1][0];
      await saveFiling(ff, { data: d, title, step: S[idx + 1][0] });
      C.nav(`${B()}new/${S[idx + 1][0]}/?id=${ff.id}`);
    });
  });
}

// ---------- workspace ----------
const WT = [['mailboxes', 'Mailboxes'], ['domain', 'Domain'], ['dns', 'DNS records'], ['setup', 'Setup'], ['billing', 'Billing']];
const RECORDS = (d) => [['MX', '@', 'smtp.google.com', 'priority 1'], ['TXT', '@', 'v=spf1 include:_spf.google.com ~all', ''], ['CNAME', 'mail', 'ghs.googlehosted.com', ''], ['TXT', '@', d.verify_txt || 'google-site-verification=… (Queen sends this one)', '']];
function space(f, tab, sub) {
  const d = f.data || {}, X = C.extra?.[f.id];
  if (!X) loadExtra(f).then((x) => { C.extra = { ...(C.extra || {}), [f.id]: x }; C.render(); });
  const T = WT.some((t) => t[0] === tab) ? tab : tab === 'add' ? 'add' : 'mailboxes';
  const ready = f.status === 'approved';
  const head = `<nav class="k-tabs" aria-label="Business email">${WT.map(([k, t]) => `<a href="${B()}${k}/" data-link${k === T ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</nav>`;
  const tool = (ph) => `<div class="k-tool"><span class="sp"></span>${btn('secondary', `${ic('External link', 16)}Open Gmail`, 'https://mail.google.com/', 'target="_blank" rel="noopener"')}${btn('brand', 'Add mailbox', `${B()}add/`)}</div>`;
  let body;
  if (T === 'add') return addMailbox(f);
  if (T === 'mailboxes') {
    const mb = d.mailboxes || [];
    body = `${tool()}${ready ? '' : `<div class="bnr info">${ic('Clock', 20)}<span class="c"><b>${f.payment_status === 'awaiting' ? 'Waiting for payment' : 'Queen is setting this up'}</b><small>${f.payment_status === 'awaiting' ? `Pay ${N(f.amount_ngn)} and we start.` : 'Mailboxes go live once the domain is connected to Gmail, usually within a day.'}</small></span>${f.payment_status === 'awaiting' && Number(f.amount_ngn) > 0 ? `<button class="k-btn brand md" type="button" data-pay="${f.id}">Pay ${N(f.amount_ngn)}</button>` : btn('secondary', 'See progress', `${B()}setup/`)}</div>`}
      <div class="tb2 mb2" role="table"><div class="tr th" role="row"><span>Mailbox</span><span class="hm">Role</span><span class="hm">Added</span><span>Status</span><span></span></div>
      ${mb.map((m, i) => `<div class="tr" role="row"><span class="nm"><span class="av1 s36">${esc((m.local || '?').slice(0, 2).toUpperCase())}</span><span style="min-width:0"><b>${esc(m.local)}@${esc(d.domain)}</b><small>${esc(m.owner || (i ? 'Member' : 'Admin'))}</small></span></span><span class="hm">${m.admin ? 'Admin' : 'Member'}</span><span class="hm">${dm(f.submitted_at || f.created_at)}</span><span>${m.removed ? tag('grey', 'Removal requested') : ready ? tag('green', 'Active') : tag('blue', 'Setting up')}</span>${ready && !m.removed ? `<span style="position:relative"><button class="k-more" type="button" aria-label="More for ${esc(m.local)}" data-mm>${ic('More', 18)}</button><div class="k-menu" role="menu" hidden><button type="button" role="menuitem" data-req="Reset the password for ${esc(m.local)}@${esc(d.domain)}">${ic('Lock', 16)}Reset password</button><button type="button" role="menuitem" data-req="Suspend ${esc(m.local)}@${esc(d.domain)}">${ic('Clock', 16)}Suspend mailbox</button><button type="button" role="menuitem" data-req="Delete ${esc(m.local)}@${esc(d.domain)} and keep a copy of its email">${ic('Trash', 16)}Delete mailbox</button></div></span>` : '<span></span>'}</div>`).join('')}</div>
      ${note('Info', `${allow() ? `${Math.min(mb.length, allow())} of ${allow()} mailboxes included in ${C.plan().name}.` : 'On Free each mailbox is ₦4,500 a month.'} Groups and extra addresses are free: ask Queen for sales@ or accounts@.`)}`;
  } else if (T === 'domain') {
    body = `<div class="two1"><div class="cd2"><div class="st2-bar"><b style="font-size:18px">${esc(d.domain)}</b>${ready ? tag('green', 'Active') : tag('blue', 'Setting up')}</div><div>${dt(d.domain_mode === 'own' ? 'Owned by you' : 'Registered', d.domain_mode === 'own' ? 'Connected for email only' : ready ? `${dmy(f.updated_at)}, with NiRA` : 'Once payment lands')}${dt('Owner', esc(C.D.biz.find((b) => b.id === f.business_id)?.name || 'Your business'))}${d.domain_mode === 'own' ? '' : dt('Renews', ready ? dmy(new Date(new Date(f.updated_at).setFullYear(new Date(f.updated_at).getFullYear() + 1)).toISOString()) : 'One year after registration')}</div>${note('Info', 'We remind you 30 days before the domain renews.')}</div>
      <div class="sd1"><div class="cd2"><b>Want a website on this domain?</b><p class="lead">Point it to Wix, Shopify or your own server. Email keeps working.</p>${btn('secondary', 'Ask Queen', '', `data-req="Connect a website to ${esc(d.domain)}"`)}</div><div class="cd2"><b>Add another domain</b><p class="lead">So both addresses reach the same inbox.</p>${btn('secondary', 'Add a domain', '', `data-req="Add another domain to ${esc(d.domain)}"`)}</div></div></div>`;
  } else if (T === 'dns') {
    body = `${d.domain_mode === 'own' ? `<p class="lead">Sign in where you bought ${esc(d.domain)} (Whogohost, Namecheap, GoDaddy) and add these records. Queen checks them and tells you when mail is flowing.</p>` : `<p class="lead">We manage these for ${esc(d.domain)}. They are here for reference.</p>`}
      <div class="tb2 dns1" role="table"><div class="tr th" role="row"><span>Type</span><span>Host</span><span>Value</span><span></span></div>${RECORDS(d).map(([t, h, v, x]) => `<div class="tr" role="row"><span><b>${t}</b></span><span>${h}</span><span class="v"><code>${esc(v)}</code>${x ? `<small>${x}</small>` : ''}</span>${v.includes('…') ? '<span></span>' : `<button class="k-ib" type="button" aria-label="Copy ${t} value" data-copy="${esc(v)}">${ic('Copy', 16)}</button>`}</div>`).join('')}</div>
      ${note('Clock', 'Records can take up to 48 hours to spread. Queen confirms when each one is found.')}`;
  } else if (T === 'setup') {
    const paid = f.payment_status === 'paid' || f.payment_status === 'awaiting' && !f.amount_ngn;
    const st = [[paid || ready ? 'done' : f.payment_status === 'awaiting' ? 'now' : 'wait', 'Payment', paid || ready ? (f.amount_ngn ? `${N(f.amount_ngn)} received` : 'Covered by your plan') : f.amount_ngn ? `${N(f.amount_ngn)} requested, Queen sends the account` : 'Requested'],
      [ready || (paid && f.status === 'in_review') ? 'done' : paid ? 'now' : 'wait', d.domain_mode === 'own' ? 'Domain checked' : 'Domain registered', d.domain],
      [ready ? 'done' : paid && f.status === 'in_review' ? 'now' : 'wait', 'Mailboxes created', (d.mailboxes || []).map((m) => `${m.local}@`).join(', ')],
      [ready ? 'done' : 'wait', 'Connected to Gmail', 'Usually within a day'],
      [ready ? 'done' : 'wait', 'Sign in for the first time', `Login details go to ${d.send_to || 'your email'}`]];
    body = `<div class="two1"><div class="cd2"><b style="font-size:18px">${ready ? 'Your email is ready' : `We are setting up ${esc(d.domain)}`}</b><div class="tl1">${st.map(([s, t, sub]) => `<div class="${s}">${ic(s === 'done' ? 'Check circle' : s === 'now' ? 'Spinner' : 'Clock', 20)}<span><b>${esc(t)}</b><small>${esc(sub)}</small></span></div>`).join('')}</div>${note('Mail', 'You can leave this page. We update it the moment your inbox is ready.')}</div>
      <div class="sd1">${hand()}${(X?.msgs || []).length ? `<div class="cd2"><b>Messages with Queen</b>${X.msgs.slice(-6).map((m) => `<div class="lr1"><span class="c"><b>${esc(m.sender === 'staff' ? m.author_name || 'Your agent' : 'You')}</b><small style="white-space:normal">${esc(m.body)}</small></span><small style="font-size:12px;color:var(--text-tertiary)">${dm(m.created_at, true)}</small></div>`).join('')}</div>` : ''}<div class="cd2"><b>On your phone</b><ol class="ol1"><li>Install the Gmail app from the App Store or Play Store</li><li>Tap your photo, then Add another account, then Google</li><li>Sign in with your new address and the temporary password</li></ol></div>
      <div class="cd2"><b>Outlook, Apple Mail or another app</b>${[['Incoming (IMAP)', 'imap.gmail.com · port 993 · SSL'], ['Outgoing (SMTP)', 'smtp.gmail.com · port 465 · SSL'], ['Username', 'Your full email address']].map(([k, v]) => `<div class="lr1"><span class="c"><b>${k}</b><small>${v}</small></span></div>`).join('')}</div></div></div>`;
  } else {
    const c = cost(d);
    body = `<div class="two1"><div class="cd2"><div class="st2-bar"><b style="font-size:18px">${allow() ? `${C.plan().name} plan` : 'Pay as you go'}</b>${btn('secondary', 'Change plan', `${C.BASE}settings/billing/plans/`)}</div><div>${dt('Mailboxes', allow() ? `${allow()} included, using ${(d.mailboxes || []).length}` : `${(d.mailboxes || []).length} × ₦4,500 a month`)}${dt('Storage', d.tier === 'standard' ? '2 TB a mailbox' : '30 GB a mailbox')}${dt('Billing', d.billing === 'monthly' ? 'Monthly' : 'Yearly, 15% off')}${d.domain_mode === 'own' ? '' : dt('Domain', `${esc(d.domain)} · ${N(c.dom)} a year`)}${dt('This order', f.amount_ngn ? `${N(f.amount_ngn)} · ${f.payment_status === 'paid' ? 'paid' : 'awaiting payment'}` : 'Nothing to pay')}</div></div>
      <div class="sd1"><div class="cd2"><b>Need more than ${allow() || 'a few'}?</b><p class="lead">Each extra mailbox is ₦4,500 a month. Groups and extra addresses are always free.</p></div>${allow() < 20 ? `<div class="cd2"><b>${allow() ? 'Scale includes 20 mailboxes' : 'Growth includes 2 mailboxes'}</b><p class="lead">${allow() ? 'Plus 20% off every filing and 10 team members.' : 'Plus 10% off every filing and we file your annual returns.'}</p>${btn('brand', 'Upgrade', `${C.BASE}upgrade/`)}</div>` : ''}</div></div>`;
  }
  return { crumbs: [['Business email']], html: `<div class="ls1">${head}${body}</div>`, bind: () => bindSpace(f) };
}
function addMailbox(f) {
  const d = f.data || {};
  const used = (d.mailboxes || []).length, extra = used >= allow();
  return { crumbs: [['Business email', B()], ['Add a mailbox']], html: `<div class="fl1 solo"><form class="fm1" data-addf novalidate><h1>Add a mailbox</h1><div class="cd2">
    <div class="f2 at1">${field('Email address', 'local', '', { attrs: 'required maxlength="40" autocapitalize="off"', ph: 'sales' })}<span class="dom">@${esc(d.domain)}</span></div>
    ${field('Full name', 'owner', '', { attrs: 'maxlength="80"', ph: 'Tunde Bello' })}
    <p class="q">Role</p><div class="k-tiles">${['Member', 'Admin'].map((r, i) => `<label class="k-tile"><input type="radio" name="role" value="${r}"${i ? '' : ' checked'}>${ic(i ? 'Shield' : 'User', 18)}${r}</label>`).join('')}</div>
    ${field('Send login details to', 'send', '', { type: 'email', attrs: 'required maxlength="120"', ph: 'tunde.bello@gmail.com' })}
    <hr><div class="os1 flat"><div class="r"><span>Business Starter, 1 mailbox</span><span style="color:var(--text-primary)">${extra ? '₦4,500 a month' : `Included in ${C.plan().name}`}</span></div></div>
    ${note('Info', extra ? 'Queen confirms the prorated charge to your renewal date before adding it.' : `You are using ${used} of ${allow()} included mailboxes.`)}</div>
    <div class="acts1"><a class="k-btn secondary md" href="${B()}" data-link>Cancel</a><span class="sp"></span><button class="k-btn brand md" type="submit">Add mailbox</button></div><p class="k-err" role="alert" data-err></p></form><aside class="sd1">${hand()}</aside></div>`,
  bind: () => {
    const fm = document.querySelector('[data-addf]');
    fm.addEventListener('submit', (e) => {
      e.preventDefault(); const er = fm.querySelector('[data-err]');
      const local = fm.local.value.trim().toLowerCase();
      if (!/^[a-z0-9]([a-z0-9._-]{0,38}[a-z0-9])?$/.test(local)) return (er.textContent = 'Use letters, numbers, dots or dashes before the @.');
      if ((d.mailboxes || []).some((m) => m.local === local)) return (er.textContent = 'That address already exists.');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fm.send.value.trim())) return (er.textContent = 'Add an email address for the login details.');
      const b = fm.querySelector('[type=submit]'); b.disabled = true;
      ask(f, `Please add the mailbox ${local}@${d.domain} for ${fm.owner.value.trim() || 'a new teammate'} as ${fm.role.value}. Send login details to ${fm.send.value.trim()}.`)
        .then(() => { C.toast('Sent to your email agent. The mailbox shows here once it is created.'); C.nav(B()); })
        .catch((x) => { er.textContent = C.friendly(x); b.disabled = false; });
    });
  } };
}
async function ask(f, body) {
  const { error } = await C.sb.from('enc_messages').insert({ filing_id: f.id, owner_id: C.D.user.id, sender: 'customer', kind: 'message', author_name: C.D.profile?.full_name || null, body });
  if (error) throw error;
}
function bindSpace(f) {
  document.querySelectorAll('[data-mm]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); const m = b.nextElementSibling; m.hidden = !m.hidden; }));
  document.querySelectorAll('[data-req]').forEach((b) => b.addEventListener('click', async () => { b.disabled = true; try { await ask(f, `Please: ${b.dataset.req}.`); C.toast('Sent to your email agent. They confirm before changing anything.'); } catch (e) { C.toast(C.friendly(e)); } b.disabled = false; b.closest('.k-menu')?.setAttribute('hidden', ''); }));
  document.querySelectorAll('[data-copy]').forEach((b) => b.addEventListener('click', async () => { try { await navigator.clipboard.writeText(b.dataset.copy); C.toast('Copied.'); } catch { C.toast('Copy did not work. Select the value and copy it.'); } }));
}
