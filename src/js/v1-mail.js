// V1 · 07 Business email (Figma 412:292), on Delivrie.
// Setup: empty state and the four-step order (domain, mailboxes and billing, mailboxes, review and pay).
// Workspace tabs: Inbox (folders, mailboxes, labels, Compass summary and drafted replies, shared inbox with
// assignment and internal notes, compose, schedule, search), Mailboxes (detail, addresses and forwarding,
// out of office, someone is leaving), Groups, Signatures, Import, Domain, DNS records, Billing, Setup.
// Mail is kept in Encirco (enc_mail_* tables, read under RLS). Everything that changes mail or talks to
// Delivrie goes through the enc-mail edge function.
import { createFiling, saveFiling, field, note, steps, hand, dt, dm, dmy, N, ic, esc, bindCommon } from './v1-flows.js';

let C;
export function install(ctx) { C = ctx; C.ROUTES['business-email'] = route; }

const B = () => `${C.BASE}business-email/`;
const S = [['email', 'Domain and mailboxes'], ['review', 'Review and pay']];
const ALLOW = { starter: 0, growth: 2, firms: 20, enterprise: 20 };
const allow = () => ALLOW[C.plan().slug] ?? 0;
const GB30 = 30 * 1024 ** 3;
const tldPrice = (d) => (/\.(com|org)\.ng$/i.test(d) ? 9500 : /\.ng$/i.test(d) ? 15000 : 18000);
const clean = (d) => String(d || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, '');
const validDomain = (d) => /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9-]{2,63})+$/.test(d);
const LOCAL = /^[a-z0-9]([a-z0-9._-]{0,38}[a-z0-9])?$/;
const tag = (tone, t) => `<span class="k-tag ${tone}">${esc(t)}</span>`;
const btn = (style, label, href = '', attrs = '') => { const cls = `k-btn ${style}${/\b(sm|md|lg)\b/.test(style) ? '' : ' md'}`; return href ? `<a class="${cls}" href="${href}"${href.startsWith('/dashboard/') ? ' data-link' : ''} ${attrs}>${label}</a>` : `<button class="${cls}" type="button" ${attrs}>${label}</button>`; };
const ini = (s) => (String(s || '?').replace(/@.*/, '').split(/[\s._-]+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('') || '?').toUpperCase();
const av = (s, size = 36) => `<span class="av1 s${size}">${esc(ini(s))}</span>`;
const gb = (b) => (b >= 1024 ** 3 ? `${(b / 1024 ** 3).toFixed(1)} GB` : b >= 1024 ** 2 ? `${(b / 1024 ** 2).toFixed(1)} MB` : `${Math.max(0, Math.round((b || 0) / 1024))} KB`);
const when = (t) => { const d = new Date(t), n = new Date(); if (d.toDateString() === n.toDateString()) return d.toLocaleTimeString('en-NG', { hour: 'numeric', minute: '2-digit' }); const y = new Date(n); y.setDate(n.getDate() - 1); if (d.toDateString() === y.toDateString()) return 'Yesterday'; if (n - d < 6 * 864e5) return d.toLocaleDateString('en-NG', { weekday: 'short' }); return d.toLocaleDateString('en-NG', { day: 'numeric', month: 'short' }); };
const LABELS = { CAC: 'orange', Banks: 'blue', Customers: 'green' };
const labelTone = (l) => LABELS[l] || 'grey';

// Calls to enc-mail. Errors carry the function's own message.
async function fn(action, body = {}) {
  const { data, error } = await C.sb.functions.invoke('enc-mail', { body: { action, ...body } });
  if (error) { let m = 'Something went wrong. Try again.'; try { m = (await error.context.json()).error || m; } catch { /* keep the default */ } throw new Error(m); }
  if (data?.error) throw new Error(data.error);
  return data;
}

// Same formula as enc_email_total in the database, which sets the amount you are asked to pay.
function cost(d) {
  const n = Math.max(1, (d.mailboxes || []).length || 1), months = d.billing === 'monthly' ? 1 : 12, disc = months === 12 ? 0.85 : 1;
  const dom = (d.domain_mode || 'new') === 'new' && d.domain ? tldPrice(d.domain) : 0;
  const extra = Math.max(0, n - allow()) * 4500 * months * disc;
  const sub = dom + extra;
  return { dom, n, extra, months, vat: Math.round(sub * 0.075), total: Math.round(sub * 1.075) };
}
function orderSummary(d) {
  const c = cost(d), inc = Math.min(c.n, allow());
  return `<div class="os1"><b>Order summary</b>
    ${(d.domain_mode || 'new') === 'new' ? `<div class="r"><span>Domain, 1 year</span><span style="color:var(--text-primary)">${d.domain ? N(c.dom) : 'From ₦9,500'}</span></div>` : '<div class="r"><span>Your own domain</span><span style="color:var(--text-primary)">Free</span></div>'}
    ${inc ? `<div class="r"><span>${inc} ${inc === 1 ? 'mailbox' : 'mailboxes'}, in your ${C.plan().name} plan</span><span style="color:var(--text-primary)">Included</span></div>` : ''}
    ${c.extra ? `<div class="r"><span>${c.n - inc} ${c.n - inc === 1 ? 'mailbox' : 'mailboxes'} × ${c.months === 12 ? '12 months, 15% off' : '1 month'}</span><span style="color:var(--text-primary)">${N(c.extra)}</span></div>` : ''}
    <div class="r"><span>Setup</span><span style="color:var(--text-primary)">Free</span></div><div class="r"><span>VAT 7.5%</span><span style="color:var(--text-primary)">${N(c.vat)}</span></div><hr><div class="r t"><span>Total</span><b>${N(c.total)}</b></div></div>`;
}
const mine = () => C.D.filings.filter((f) => f.filing_slug === 'business-email');
const live = () => mine().find((f) => f.status !== 'draft' && f.status !== 'rejected');

// ---------- data ----------
const M = { loaded: false, loading: false, err: null, doms: [], boxes: [], imports: [], al: null, tried: new Set() };
const V = { box: null, folder: 'inbox', label: null, q: '', thread: null, threads: null, tkey: '', msgs: null, compose: null, ai: {}, chip: 'open', poll: null, pw: null };
async function load() {
  if (M.loading) return; M.loading = true; M.err = null;
  try {
    const [d, b, im] = await Promise.all([
      C.sb.from('enc_mail_domains').select('*').order('created_at'),
      C.sb.from('enc_mail_mailboxes').select('*').order('created_at'),
      C.sb.from('enc_mail_imports').select('*').order('created_at', { ascending: false }),
    ]);
    if (d.error) throw d.error; if (b.error) throw b.error;
    M.doms = d.data || []; M.boxes = b.data || []; M.imports = im.data || [];
    // A paid (or free) order that hasn't been set up yet: set it up now.
    const f = live();
    if (f && !M.doms.some((x) => x.filing_id === f.id) && !M.tried.has(f.id) && (f.payment_status === 'paid' || !(Number(f.amount_ngn) > 0)) && f.owner_id === C.D.user.id) {
      M.tried.add(f.id);
      try { await fn('provision', { filing_id: f.id }); M.loading = false; return load(); } catch (x) { M.err = x; }
    }
    M.loaded = true;
  } catch (x) { M.err = x; M.loaded = true; }
  M.loading = false; C.render();
}
const dom = () => M.doms.find((d) => d.owner_id === C.D.user.id) || M.doms[0] || null;
const isOwner = () => dom()?.owner_id === C.D.user.id;
const people = () => M.boxes.filter((m) => m.kind === 'person' && m.domain_id === dom()?.id);
const groupsOf = () => M.boxes.filter((m) => m.kind === 'group' && m.domain_id === dom()?.id);
const myBox = () => M.boxes.find((m) => m.user_id === C.D.user.id && m.kind === 'person');
const readable = () => M.boxes.filter((m) => m.status !== 'suspended' && (m.user_id === C.D.user.id || (m.kind === 'group' && (isOwner() || (m.members || []).includes(myBox()?.id)))));
const boxName = (id) => { const m = M.boxes.find((x) => x.id === id); return m ? m.name && m.kind === 'person' ? m.name : `${m.local}@` : ''; };

function route(p) {
  const [a = '', b = '', c = ''] = p;
  const id = new URLSearchParams(location.search).get('id');
  if (a === 'new') { const f = id ? mine().find((x) => x.id === id) : mine().find((x) => x.status === 'draft'); return flow(f || null, b === 'review' && f ? 'review' : 'email'); }
  if (a === 'join') return join();
  if (!M.loaded) { if (!M.loading) load(); return { crumbs: [['Business email']], html: '<div class="ls1"><p class="em1">Loading your email…</p></div>' }; }
  const f = live();
  if (!dom()) return f ? waiting(f) : empty();
  if (V.poll && a !== '' && a !== 'inbox') { clearInterval(V.poll); V.poll = null; }
  const d = dom();
  if (a !== 'setup') V.pw = null; // a mail app password is shown once, on the Setup tab only
  if (!a || a === 'inbox') return d.status === 'active' ? inbox() : setupTab();
  if (a === 'mailboxes' && b === 'new') return addMailbox();
  if (a === 'mailboxes' && b) return c === 'addresses' ? addresses(b) : c === 'leave' ? leaving(b) : mailbox(b);
  if (a === 'groups' && b) return groupForm(b === 'new' ? null : b);
  const T = { mailboxes: mailboxes, groups: groupList, signatures: signatures, import: importTab, domain: domainTab, dns: dnsTab, billing: billingTab, setup: setupTab }[a];
  return T ? T() : inbox();
}

function empty() {
  const draft = mine().find((x) => x.status === 'draft');
  return { crumbs: [['Business email']], html: `<div class="ls1"><div class="ep2"><span class="bg">${ic('Mail', 32)}</span><h1>Get email at your own domain</h1><p>Addresses like you@yourbusiness.ng, read right here in Encirco or in the mail app on your phone. We buy the domain, create the mailboxes and connect everything for you.</p>
    <div class="bf1">${[['Globe', 'Your own domain', '.ng, .com.ng or .com'], ['Inbox', 'Inbox, groups and shared inboxes', 'With Compass to draft replies'], ['Settings', 'We do the setup', 'DNS, security, logins']].map(([i, t, s]) => `<div><span class="k-ibox">${ic(i, 20)}</span><b>${t}</b><small>${s}</small></div>`).join('')}</div>
    <div class="row">${btn('brand', draft ? 'Continue setup' : 'Set up business email', `${B()}new/${draft ? `${draft.step === 'review' ? 'review/' : ''}?id=${draft.id}` : ''}`)}${btn('secondary', 'Use a domain I own', `${B()}new/?own=1`)}</div>
    <small>${allow() ? `${allow()} mailboxes included in ${C.plan().name}.` : '₦4,500 a mailbox a month on Free, or included in Growth and Scale.'} Domain from ₦9,500 a year.</small></div></div>` };
}
// An order exists but has no domain here yet: waiting for payment, or setup failed and can be retried.
function waiting(f) {
  const unpaid = Number(f.amount_ngn) > 0 && f.payment_status !== 'paid';
  return { crumbs: [['Business email']], html: `<div class="ls1"><div class="ep2"><span class="bg">${ic(unpaid ? 'Credit card' : 'Clock', 32)}</span><h1>${unpaid ? 'Waiting for your payment' : `Setting up ${esc(f.data?.domain || 'your email')}`}</h1>
    <p>${unpaid ? `Pay ${N(f.amount_ngn)} and we set up ${esc(f.data?.domain || 'your domain')} and its mailboxes straight away.` : M.err ? esc(C.friendly(M.err)) : 'This takes a few seconds.'}</p>
    <div class="row">${unpaid ? `<button class="k-btn brand md" type="button" data-pay="${f.id}">Pay ${N(f.amount_ngn)}</button>` : btn('brand', 'Try again', '', 'data-retry')}${btn('secondary', 'Ask Queen', `${C.BASE}support/new/?topic=email`)}</div></div></div>`,
  bind: () => {
    document.querySelector('[data-pay]')?.addEventListener('click', async (e) => { const b = e.currentTarget; b.disabled = true; try { await C.pay(f.id, location.origin + `${B()}setup/`); } catch (x) { C.toast(C.friendly(x)); b.disabled = false; } });
    document.querySelector('[data-retry]')?.addEventListener('click', () => { M.tried.delete(f.id); M.loaded = false; C.render(); });
  } };
}
function join() {
  const code = new URLSearchParams(location.search).get('code');
  return { crumbs: [['Business email']], html: `<div class="ls1"><div class="ep2"><span class="bg">${ic('Mail', 32)}</span><h1>Opening your mailbox</h1><p data-jm>One moment…</p></div></div>`,
    bind: async () => {
      const el = document.querySelector('[data-jm]');
      try { const r = await fn('claim', { code }); M.loaded = false; C.toast(`${r.mailbox.address} is yours. Welcome.`); C.nav(`${B()}inbox/`); }
      catch (x) { el.textContent = C.friendly(x); }
    } };
}

// ---------- setup flow ----------
function flow(f, step) {
  if (step !== 'review') step = 'email';
  const q = new URLSearchParams(location.search);
  const d = { domain_mode: q.get('own') ? 'own' : 'new', billing: 'yearly', tier: 'starter', connect: 'self', ...(f?.data || {}) };
  if (q.get('own')) d.domain_mode = 'own';
  const idx = S.findIndex((s) => s[0] === step);
  const href = (k) => `${B()}new/${k === 'email' ? '' : k + '/'}${f ? `?id=${f.id}` : ''}`;
  const rail = steps('Set up business email', S, step, (k, i) => i < idx, f ? href : null);
  const crumbs = [['Business email', B()], ['Set up business email']];
  const biz = C.D.biz.find((b) => b.id === (f?.business_id || C.curBiz()?.id));
  const guess = clean(biz?.name || '').replace(/\b(ltd|limited|plc|enterprises?)\b/g, '').replace(/[^a-z0-9]/g, '');
  const me = C.D.profile?.full_name || '';
  if (!d.domain && d.domain_mode === 'new' && guess) d.domain = `${guess}.ng`;
  if (step === 'email') {
    const own = d.domain_mode === 'own';
    const list = (d.mailboxes || []).length ? d.mailboxes : [{ local: C.first(me).toLowerCase() || 'hello', owner: me, admin: true }];
    const row = (m, i) => `<div class="mb1" data-mb="${i}"><div class="h"><b data-addr="${i}">${esc(m.local || 'name')}@${esc(d.domain || 'yourbusiness.ng')}</b>${i === 0 ? tag('blue', 'You, admin') : `<button class="k-more" type="button" aria-label="Remove this mailbox" data-rmmb>${ic('Trash', 16)}</button>`}</div><div class="f2">${field('Name before @', `local${i}`, m.local, { attrs: `required maxlength="40" autocapitalize="off" spellcheck="false" data-local="${i}"` })}${field('Who uses it', `owner${i}`, m.owner, { attrs: 'maxlength="80"', ph: i ? 'Full name, or Shared inbox' : 'Your name' })}</div></div>`;
    const body = `<div class="cd2"><div class="k-stack" role="radiogroup" aria-label="Domain">${[['new', 'Register a new domain', 'We buy it in your business’s name'], ['own', 'Use a domain I already own', 'We connect it, on Cloudflare in one click']].map(([k, t, sub]) => `<label class="k-ocard"><input type="radio" name="mode" value="${k}"${d.domain_mode === k ? ' checked' : ''}>${ic(k === 'new' ? 'Globe' : 'Link', 22)}<span class="t"><b>${t}</b><small>${sub}</small></span></label>`).join('')}</div>
      ${field(own ? 'Your domain' : 'Domain', 'domain', d.domain || '', { attrs: 'required maxlength="80" autocapitalize="off" spellcheck="false"', ph: 'yourbusiness.ng' })}
      <div class="mx-det1" data-det aria-live="polite">${own ? '' : note('Info', 'We check the domain is free before we buy it. If it is taken, Queen suggests the closest match before you pay. .ng and .com.ng domains are registered with NiRA in your company name.')}</div></div>
    <div class="cd2"><div class="st2-bar"><b>Mailboxes</b><small class="lead" style="margin:0">${allow() ? `${allow()} included in ${C.plan().name}, then ₦4,500 a month each` : '₦4,500 a mailbox a month'}</small></div>
      <div data-mbs>${list.map(row).join('')}</div>
      <button class="addl" type="button" data-addmb>${ic('Plus', 18)}Add another mailbox</button>
      <p class="lead" style="margin:0">Groups like sales@ and extra addresses are free. Add them after setup.</p></div>
    <div class="cd2"><p class="q" style="margin:0">Billing</p><div class="k-seg" role="radiogroup" aria-label="Billing">${[['monthly', 'Monthly'], ['yearly', 'Yearly, save 15%']].map(([k, t]) => `<label class="sg"><input type="radio" name="billing" value="${k}" class="sr"${d.billing === k ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div>
      ${field('Your email for updates', 'send_to', d.send_to || C.D.user?.email || '', { type: 'email', attrs: 'required maxlength="120"', hint: 'An address you can read today, not the new one' })}</div>`;
    return { crumbs, html: `<div class="fl1">${rail}<form class="fm1" novalidate data-mf><h1>${own ? 'Use a domain you already own' : 'Set up business email'}</h1>${body}<div class="acts1"><span class="sp"></span>${f ? '<button class="k-btn ghost md" type="button" data-draft>Save draft</button>' : ''}<button class="k-btn brand md" type="submit">Review</button></div><p class="k-err" role="alert" data-err></p></form><aside class="sd1" data-sum>${orderSummary(d)}${hand()}</aside></div>`, bind: () => bindFlow(f, step, d, row) };
  }
  const c = cost(d);
  const pay = f?.payment_status && f.payment_status !== 'unpaid';
  const next = pay ? 'Payment requested' : c.total ? `Pay ${N(c.total)}` : 'Set up my email';
  const body = `<div class="cd2"><div>${dt('Domain', `${esc(d.domain)}${d.domain_mode === 'own' ? ', you own it' : ', 1 year'}`)}${dt('Plan', `Encirco Mail, ${d.billing === 'monthly' ? 'monthly' : 'yearly'}`)}${dt('Mailboxes', esc((d.mailboxes || []).map((m) => `${m.local}@`).join(', ')))}${dt('Registered to', esc(biz?.name || 'Your business'))}${dt('Updates to', esc(d.send_to || ''))}${d.domain_mode === 'own' && d.dns?.host_name ? dt('Connecting', d.dns.host === 'cloudflare' ? 'Cloudflare, in one click after you pay' : `${esc(d.dns.host_name)}: we show you exactly where to add the records`) : ''}</div><hr>
    ${orderSummary(d).replace('<div class="os1"><b>Order summary</b>', '<div class="os1 flat">')}
    ${pay && c.total ? C.payBox(f) : note(c.total ? 'Lock' : 'Info', c.total ? 'You pay on the next screen by card, bank transfer or USSD, secured by Paystack. We set it up as soon as it is paid.' : 'Nothing to pay: your plan covers it. We set it up right away.')}</div>`;
  return { crumbs, html: `<div class="fl1">${rail}<form class="fm1" novalidate data-mf><h1>Review and pay</h1>${body}<div class="acts1">${btn('secondary', 'Back', href('email'))}<span class="sp"></span><button class="k-btn brand md" type="submit"${pay ? ' disabled' : ''}>${next}</button></div><p class="k-err" role="alert" data-err></p></form><aside class="sd1">${hand()}</aside></div>`, bind: () => bindFlow(f, step, d) };
}
function collect(step, fm, d) {
  const o = { ...d };
  if (step !== 'email') return o;
  o.domain = clean(fm.domain.value); o.domain_mode = fm.querySelector('[name=mode]:checked')?.value || 'new';
  o.billing = fm.querySelector('[name=billing]:checked')?.value || 'yearly';
  o.mailboxes = [...fm.querySelectorAll('[data-mb]')].map((el, i) => { const k = el.dataset.mb; return { local: fm[`local${k}`].value.trim().toLowerCase(), owner: fm[`owner${k}`].value.trim(), admin: i === 0 }; });
  o.count = o.mailboxes.length; o.send_to = fm.send_to.value.trim();
  return o;
}
function check(step, d) {
  if (step !== 'email') return '';
  if (!validDomain(d.domain || '')) return 'Enter a domain like yourbusiness.ng';
  const ls = d.mailboxes.map((m) => m.local);
  if (!ls.length) return 'Add at least one mailbox.';
  if (ls.some((l) => !LOCAL.test(l))) return 'Each mailbox needs a name before the @, using letters, numbers, dots or dashes.';
  if (new Set(ls).size !== ls.length) return 'Two mailboxes have the same address.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.send_to || '')) return 'Add an email address for updates.';
  if (d.send_to.toLowerCase().endsWith('@' + d.domain)) return 'Use an address you can read today, not one on the new domain.';
  return '';
}
// What we found about a domain someone already owns: where its DNS is and who gets its mail today.
function detectNote(dns) {
  if (!dns) return '';
  const where = dns.host === 'cloudflare' ? note('Check circle', 'Your DNS is on Cloudflare. After you pay, sign in to Cloudflare and we add the records for you.')
    : dns.host_name ? note('Info', `Your DNS is at ${dns.host_name}. After you pay, we show you exactly where to add each record there.`)
      : dns.ns?.length ? note('Info', 'After you pay, we show you the records to add where you manage this domain.') : note('Warning circle', 'We couldn’t find this domain online. Check the spelling, or register a new one.');
  const mail = dns.provider ? note('Mail', `This domain gets email at ${dns.provider} today. Nothing is lost: make your mailboxes here first, then switch one record and we track the move until all mail arrives in Encirco.`) : '';
  return where + mail;
}
function bindFlow(f, step, d0, row) {
  const fm = document.querySelector('[data-mf]'); if (!fm) return; bindCommon(fm);
  const err = (t) => { fm.querySelector('[data-err]').textContent = t || ''; };
  const run = async (b, work) => { const t = b.textContent; b.disabled = true; try { await work(); } catch (e) { err(C.friendly(e)); } finally { if (b.isConnected) { b.disabled = false; b.textContent = t; } } };
  const sum = document.querySelector('[data-sum]');
  const refresh = () => { if (!sum) return; try { sum.innerHTML = orderSummary(collect(step, fm, d0)) + hand(); } catch { /* partial form */ } };
  fm.addEventListener('input', refresh);
  if (step === 'email') {
    const paintAddr = () => { const dom = clean(fm.domain.value) || 'yourbusiness.ng'; fm.querySelectorAll('[data-mb]').forEach((el) => { const k = el.dataset.mb; el.querySelector(`[data-addr="${k}"]`).textContent = `${fm[`local${k}`].value.trim().toLowerCase() || 'name'}@${dom}`; }); };
    const wire = (el) => { el.querySelector('[data-rmmb]')?.addEventListener('click', () => { el.remove(); refresh(); }); };
    fm.querySelectorAll('[data-mb]').forEach(wire);
    fm.addEventListener('input', paintAddr);
    let n = fm.querySelectorAll('[data-mb]').length;
    fm.querySelector('[data-addmb]').addEventListener('click', () => { const i = n++; const box = fm.querySelector('[data-mbs]'); box.insertAdjacentHTML('beforeend', row({ local: i === 1 && !fm.querySelector('[data-mb] input[value="hello"]') ? 'hello' : '', owner: i === 1 ? 'Shared inbox' : '' }, i)); const el = box.lastElementChild; wire(el); bindCommon(el); paintAddr(); refresh(); el.querySelector('input')?.focus(); });
    fm.addEventListener('change', (e) => { if (e.target.name === 'mode') { const d = collect(step, fm, d0); C.nav(`${B()}new/?${d.domain_mode === 'own' ? 'own=1&' : ''}${f ? `id=${f.id}` : ''}`); } refresh(); });
    // Own domain: look up where its DNS is and who gets its mail, as soon as it looks like a domain.
    const det = fm.querySelector('[data-det]'); let last = '', timer;
    const look = async () => {
      const dom = clean(fm.domain.value);
      if (fm.querySelector('[name=mode]:checked')?.value !== 'own' || dom === last || !validDomain(dom)) return;
      last = dom; det.innerHTML = `<p class="lead" style="margin:0">Checking ${esc(dom)}…</p>`;
      try { const r = await fn('dns_host', { domain: dom }); if (clean(fm.domain.value) === dom) { d0.dns = r.dns; det.innerHTML = detectNote(r.dns); } } catch { det.innerHTML = ''; last = ''; }
    };
    fm.domain.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(look, 700); });
    if (d0.domain_mode === 'own' && d0.dns && clean(fm.domain.value) === d0.domain) { last = d0.domain; det.innerHTML = detectNote(d0.dns); } else look();
  }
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
      if (g && g.payment_status === 'awaiting' && Number(g.amount_ngn) > 0) { try { if (await C.pay(f.id, location.origin + `${B()}dns/`) === 'redirect') return; } catch (x) { C.toast(x.message); } }
      try { await fn('provision', { filing_id: f.id }); M.loaded = false; } catch { /* the setup page tries again */ }
      C.nav(`${B()}${f.data?.domain_mode === 'own' ? 'dns' : 'setup'}/`);
    });
    const d = collect(step, fm, d0); const m = check(step, d); if (m) return err(m);
    run(b, async () => {
      let ff = f;
      const title = `Business email, ${d.domain}`;
      if (!ff) ff = await createFiling('business-email', d, title);
      ff.title = title; ff.step = 'review';
      await saveFiling(ff, { data: d, title, step: 'review' });
      C.nav(`${B()}new/review/?id=${ff.id}`);
    });
  });
}

// ---------- workspace frame ----------
const WT = [['inbox', 'Inbox'], ['mailboxes', 'Mailboxes'], ['groups', 'Groups'], ['signatures', 'Signatures'], ['import', 'Import'], ['domain', 'Domain'], ['dns', 'DNS records'], ['billing', 'Billing'], ['setup', 'Setup']];
function frame(tab, body, bind, crumbs) {
  const tabs = isOwner() ? WT : WT.filter(([k]) => k === 'inbox' || k === 'setup');
  return { crumbs: crumbs || [['Business email']], html: `<div class="ls1 mx">${crumbs ? '' : `<nav class="k-tabs" aria-label="Business email">${tabs.map(([k, t]) => `<a href="${B()}${k}/" data-link${k === tab ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</nav>`}${body}</div>`, bind };
}
const pending = () => { const d = dom(); return d && d.status !== 'active' ? `<div class="bnr info">${ic('Clock', 20)}<span class="c"><b>${esc(d.domain)} isn't connected yet</b><small>${d.mode === 'own' ? 'Add the DNS records and mail starts arriving here.' : 'Queen is registering it and adding the records for you.'}</small></span>${btn('secondary', 'See DNS records', `${B()}dns/`)}</div>` : ''; };

// ---------- Inbox (469:3986, 469:4467, 469:4931, 469:5380, 469:5820) ----------
const FOLDERS = [['inbox', 'Inbox', 'Inbox'], ['starred', 'Starred', 'Star'], ['sent', 'Sent', 'Send'], ['drafts', 'Drafts', 'File'], ['scheduled', 'Scheduled', 'Clock'], ['spam', 'Spam', 'Alert'], ['trash', 'Trash', 'Trash']];
function link(o) {
  const cur = Object.fromEntries(new URLSearchParams(location.search));
  const n = { box: cur.box, f: cur.f, l: cur.l, q: cur.q, ...o };
  if ('box' in o || 'f' in o || 'l' in o || 'q' in o) { if (!('t' in o)) delete n.t; if (!('c' in o)) delete n.c; }
  const qs = new URLSearchParams(Object.entries(n).filter(([, v]) => v != null && v !== ''));
  return `${B()}inbox/${qs.toString() ? `?${qs}` : ''}`;
}
async function loadThreads(key) {
  const ids = V.box ? [V.box] : readable().map((m) => m.id);
  if (!ids.length) { V.threads = []; V.counts = {}; V.tkey = key; return C.render(); }
  try {
    let rows = [], drafts = {};
    if (['sent', 'drafts', 'scheduled'].includes(V.folder)) {
      const { data: ms, error } = await C.sb.from('enc_mail_messages').select('id, thread_id, status, to_addrs, subject, send_at, created_at').in('mailbox_id', ids).eq('direction', 'out').eq('status', V.folder === 'sent' ? 'sent' : V.folder === 'drafts' ? 'draft' : 'scheduled').order('created_at', { ascending: false }).limit(200);
      if (error) throw error;
      const tids = [...new Set((ms || []).map((m) => m.thread_id))].slice(0, 100);
      for (const m of ms || []) if (!drafts[m.thread_id]) drafts[m.thread_id] = m;
      if (tids.length) { const { data } = await C.sb.from('enc_mail_threads').select('*').in('id', tids); rows = (data || []).sort((a, b) => new Date(drafts[b.id].created_at) - new Date(drafts[a.id].created_at)); }
    } else {
      let q = C.sb.from('enc_mail_threads').select('*').in('mailbox_id', ids).order('last_at', { ascending: false }).limit(100);
      if (V.label) q = q.contains('labels', [V.label]).neq('folder', 'trash');
      else if (V.folder === 'starred') q = q.eq('starred', true).neq('folder', 'trash');
      else if (V.folder === 'spam' || V.folder === 'trash' || V.folder === 'archive') q = q.eq('folder', V.folder);
      else q = q.eq('folder', 'inbox').eq('has_inbound', true);
      if (V.q) { const s = V.q.replace(/[%,()]/g, ' ').trim(); q = q.or(`subject.ilike.%${s}%,contact.ilike.%${s}%,contact_name.ilike.%${s}%,snippet.ilike.%${s}%`); }
      const { data, error } = await q; if (error) throw error; rows = data || [];
    }
    const [un, dr, sc] = await Promise.all([
      C.sb.from('enc_mail_threads').select('mailbox_id').in('mailbox_id', readable().map((m) => m.id)).eq('folder', 'inbox').eq('unread', true).limit(1000),
      C.sb.from('enc_mail_messages').select('id', { count: 'exact', head: true }).in('mailbox_id', ids).eq('status', 'draft'),
      C.sb.from('enc_mail_messages').select('id', { count: 'exact', head: true }).in('mailbox_id', ids).eq('status', 'scheduled'),
    ]);
    const per = {}; for (const r of un.data || []) per[r.mailbox_id] = (per[r.mailbox_id] || 0) + 1;
    V.counts = { inbox: (un.data || []).filter((r) => ids.includes(r.mailbox_id)).length, drafts: dr.count || 0, scheduled: sc.count || 0, per };
    V.threads = rows; V.drafts = drafts; V.tkey = key; V.terr = null;
  } catch (x) { V.threads = []; V.terr = x; V.tkey = key; }
  C.render();
}
async function loadMsgs(t) {
  const { data, error } = await C.sb.from('enc_mail_messages').select('*').eq('thread_id', t.id).neq('status', 'canceled').order('created_at');
  V.msgs = error ? [] : data || []; V.mfor = t.id;
  if (t.unread) { t.unread = false; C.sb.from('enc_mail_threads').update({ unread: false }).eq('id', t.id).then(() => {}); }
  C.render();
  if (t.has_inbound && !t.ai && !V.ai[t.id] && V.msgs.some((m) => m.direction === 'in')) assist(t, false);
}
async function assist(t, fresh) {
  V.ai[t.id] = { busy: true }; C.render();
  try { const r = await fn('assist', { thread_id: t.id, fresh }); V.ai[t.id] = r.ai; t.ai = r.ai; } catch (x) { V.ai[t.id] = { err: C.friendly(x) }; }
  C.render();
}
const setT = async (t, patch) => { Object.assign(t, patch); const { error } = await C.sb.from('enc_mail_threads').update(patch).eq('id', t.id); if (error) C.toast(C.friendly(error)); };

function inbox() {
  const q = new URLSearchParams(location.search);
  V.box = readable().some((m) => m.id === q.get('box')) ? q.get('box') : null;
  V.folder = q.get('f') || 'inbox'; V.label = q.get('l') || null; V.q = q.get('q') || '';
  const tid = q.get('t'), cmp = q.get('c');
  const key = [V.box, V.folder, V.label, V.q].join('|');
  if (V.tkey !== key) { V.threads = null; V.tkey = key; loadThreads(key); }
  if (!V.poll) V.poll = setInterval(() => { if (!location.pathname.startsWith(`${B()}inbox`) && location.pathname !== B()) { clearInterval(V.poll); V.poll = null; return; } if (!document.querySelector('.mx-cmp textarea:focus, .mx-rep textarea:focus')) loadThreads(V.tkey); }, 45000);
  const g = V.box ? M.boxes.find((m) => m.id === V.box) : null;
  const shared = g?.kind === 'group' && g.shared;
  let list = V.threads || [];
  const chipN = (k) => list.filter((t) => (k === 'done' ? t.status === 'done' : k === 'assigned' ? t.status !== 'done' && t.assigned_to : t.status !== 'done' && !t.assigned_to)).length;
  if (shared) list = list.filter((t) => (V.chip === 'done' ? t.status === 'done' : V.chip === 'assigned' ? t.status !== 'done' && t.assigned_to : t.status !== 'done' && !t.assigned_to));
  const t = tid ? (V.threads || []).find((x) => x.id === tid) || (V.tcache?.id === tid ? V.tcache : null) : null;
  if (tid && !t && V.threads && V.tfetch !== tid) { V.tfetch = tid; C.sb.from('enc_mail_threads').select('*').eq('id', tid).maybeSingle().then(({ data }) => { if (data) { V.tcache = data; C.render(); } }); }
  if (t && V.mfor !== t.id) { V.msgs = null; V.mfor = t.id; loadMsgs(t); }
  const title = V.label ? V.label : g ? g.address : FOLDERS.find((f) => f[0] === V.folder)?.[1] || 'Inbox';
  const side = `<aside class="mx-side">${btn('brand', 'Compose', link({ c: 'new', t: null }), 'data-cmpgo')}
    <nav class="mx-f" aria-label="Folders">${FOLDERS.map(([k, n, i]) => `<a href="${link({ f: k === 'inbox' ? null : k, l: null, box: V.box, q: null })}" data-link${!V.label && V.folder === k ? ' aria-current="page"' : ''}>${ic(i, 18)}<span>${n}</span>${k === 'inbox' && V.counts?.inbox ? `<em>${V.counts.inbox}</em>` : k === 'drafts' && V.counts?.drafts ? `<em>${V.counts.drafts}</em>` : k === 'scheduled' && V.counts?.scheduled ? `<em>${V.counts.scheduled}</em>` : ''}</a>`).join('')}</nav>
    <p class="mx-h">Mailboxes</p><nav class="mx-f" aria-label="Mailboxes">${readable().map((m) => `<a href="${link({ box: V.box === m.id ? null : m.id, f: null, l: null, q: null })}" data-link${V.box === m.id ? ' aria-current="page"' : ''}>${ic(m.kind === 'group' ? 'Users' : 'User', 18)}<span>${esc(m.local)}@${m.kind === 'group' && m.shared ? ', shared' : ''}</span>${V.counts?.per?.[m.id] ? `<em>${V.counts.per[m.id]}</em>` : ''}</a>`).join('')}</nav>
    <p class="mx-h">Labels</p><nav class="mx-f" aria-label="Labels">${['CAC', 'Banks', 'Customers'].map((l) => `<a href="${link({ l: V.label === l ? null : l, f: null, q: null })}" data-link${V.label === l ? ' aria-current="page"' : ''}><i class="mx-dot ${labelTone(l)}"></i><span>${l}</span></a>`).join('')}</nav></aside>`;
  const row = (x) => {
    const dr = V.drafts?.[x.id];
    const href = V.folder === 'drafts' && dr ? link({ c: dr.id, t: null }) : link({ t: x.id, c: null });
    const who = V.folder === 'sent' || V.folder === 'drafts' || V.folder === 'scheduled' ? `To ${(dr?.to_addrs || [x.contact]).filter(Boolean).join(', ') || 'no one yet'}` : x.contact_name || x.contact || 'Unknown';
    const as = x.assigned_to ? M.boxes.find((m) => m.id === x.assigned_to) : null;
    return `<a class="mx-row${x.unread ? ' un' : ''}${t?.id === x.id ? ' on' : ''}" href="${href}" data-link>${av(x.contact_name || x.contact)}<span class="c"><span class="t"><b>${esc(who)}</b>${x.has_attachments ? ic('Paperclip', 14) : ''}<time>${V.folder === 'scheduled' && dr?.send_at ? `${dm(dr.send_at, true)}` : when(x.last_at)}</time>${x.unread ? '<i class="mx-u" aria-label="Unread"></i>' : ''}</span><span class="s">${esc(x.subject)}</span><span class="p">${esc(x.snippet || '')}</span>${(x.labels || []).length || as || shared ? `<span class="g">${as ? `${av(as.name || as.local, 20)}` : ''}${shared ? tag(x.status === 'done' ? 'green' : as ? 'blue' : 'orange', x.status === 'done' ? 'Done' : as ? 'Assigned' : 'Open') : ''}${(x.labels || []).map((l) => tag(labelTone(l), l)).join('')}</span>` : ''}</span></a>`;
  };
  const listCol = `<section class="mx-list" aria-label="Conversations"><div class="mx-lh"><b title="${esc(title)}">${esc(title)}</b><button class="k-more" type="button" aria-label="Refresh" data-refresh>${ic('Refresh', 18)}</button></div>
    <form class="mx-sr" data-srch role="search"><span>${ic('Search', 16)}</span><input name="q" value="${esc(V.q)}" placeholder="Search mail" aria-label="Search mail"></form>
    ${shared ? `<div class="mx-chips">${[['open', 'Open'], ['assigned', 'Assigned'], ['done', 'Done']].map(([k, n]) => `<button type="button" class="mx-chip" aria-pressed="${V.chip === k}" data-chip="${k}">${n} ${chipN(k)}</button>`).join('')}</div>` : ''}
    <div class="mx-rows">${V.threads === null ? '<p class="em1">Loading…</p>' : V.terr ? `<p class="em1">${esc(C.friendly(V.terr))}</p>` : list.length ? list.map(row).join('') : `<p class="em1">${V.q ? `Nothing matches “${esc(V.q)}”.` : V.folder === 'inbox' && !V.label ? 'No mail yet. New mail shows up here.' : 'Nothing here.'}</p>`}</div></section>`;
  const right = cmp ? composeView(cmp) : t ? readView(t, g) : `<section class="mx-read mx-none"><p class="em1">${ic('Mail open', 28)}<br>Choose a conversation to read it.</p></section>`;
  return frame('inbox', `${pending()}<div class="mx-in" data-view="${cmp || t ? 'read' : 'list'}">${side}${listCol}${right}</div>`, () => bindInbox(t, cmp));
}

function frameMail(m) {
  const html = String(m.html || '');
  const doc = `<!doctype html><html><head><meta charset="utf-8"><base target="_blank"><style>body{margin:0;font:15px/1.55 -apple-system,Segoe UI,Inter,Arial,sans-serif;color:#1a1a1a;word-wrap:break-word}img{max-width:100%;height:auto}blockquote{margin:0 0 0 8px;padding-left:10px;border-left:2px solid #ddd;color:#555}a{color:#0a5cff}</style></head><body>${html}</body></html>`;
  return `<iframe class="mx-frame" sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox" referrerpolicy="no-referrer" title="Email from ${esc(m.from_name || m.from_addr || '')}" srcdoc="${esc(doc)}"></iframe>`;
}
const txt = (s) => esc(s || '').replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>').replace(/\n/g, '<br>');
function readView(t, g) {
  const box = M.boxes.find((m) => m.id === t.mailbox_id);
  const shared = box?.kind === 'group' && box.shared;
  const msgs = V.msgs && V.mfor === t.id ? V.msgs.filter((m) => m.status !== 'draft') : null;
  const ai = V.ai[t.id] || t.ai;
  const last = msgs ? [...msgs].reverse().find((m) => m.direction !== 'note') : null;
  const lastIn = msgs ? [...msgs].reverse().find((m) => m.direction === 'in') : null;
  const members = shared ? (box.members || []).map((id) => M.boxes.find((m) => m.id === id)).filter(Boolean) : [];
  const as = M.boxes.find((m) => m.id === t.assigned_to);
  const comp = !lastIn ? '' : `<div class="mx-ai">${ai?.busy ? `<p>${ic('Sparkle', 16)} Compass is reading this…</p>` : ai?.err ? `<p>${ic('Sparkle', 16)} ${esc(ai.err)} <button class="k-btn ghost sm" type="button" data-ai>Try again</button></p>` : ai?.summary ? `<p class="h">${ic('Sparkle', 16)}<b>Compass summary</b></p><p>${esc(ai.summary)}</p><div class="r">${ai.reply ? `<button class="k-btn secondary sm" type="button" data-aidraft>${ic('Sparkle', 16)}Draft a reply</button>` : ''}${ai.invoice ? btn('secondary sm', `${ic('Invoice', 16)}Create invoice`, `${C.BASE}invoices/new/?q=${encodeURIComponent(`Invoice to ${t.contact_name || t.contact}: ${ai.summary}`)}`) : ''}</div>` : `<button class="k-btn ghost sm" type="button" data-ai>${ic('Sparkle', 16)}Summarize with Compass</button>`}</div>`;
  const msg = (m) => {
    if (m.direction === 'note') return `<div class="mx-note">${av(m.from_name, 24)}<span><b>${esc(m.from_name || 'Team')}</b> · internal note, only your team sees this<br>${txt(m.text)}</span></div>`;
    const out = m.direction === 'out';
    return `<article class="mx-msg"><header>${av(out ? box?.name || box?.local : m.from_name || m.from_addr)}<span class="c"><b>${esc(out ? (m.from_name || box?.local) : m.from_name || m.from_addr)}</b> <small>&lt;${esc(out ? m.from_addr : m.from_addr)}&gt;</small><small>to ${esc([...(m.to_addrs || []), ...(m.cc || [])].join(', '))}</small></span><time>${m.status === 'scheduled' ? `Scheduled for ${dm(m.send_at, true)}` : dm(m.created_at, true)}</time>${m.status === 'scheduled' ? `<button class="k-btn ghost sm" type="button" data-unsched="${m.id}">Cancel</button>` : ''}</header>${m === lastIn ? comp : ''}
      ${m.html ? frameMail(m) : `<div class="mx-txt">${txt(m.text)}</div>`}
      ${(m.attachments || []).length ? `<div class="mx-atts">${m.attachments.map((a, i) => `<button type="button" class="mx-att" data-att="${m.id}" data-i="${i}">${ic('File', 20)}<span><b>${esc(a.name)}</b><small>${esc((a.name.split('.').pop() || '').toUpperCase())} · ${gb(a.size)}</small></span>${ic('Download', 16)}</button>`).join('')}</div>` : ''}</article>`;
  };
  const fromBox = box?.kind === 'group' ? `${box.local}@` : `${box?.local || ''}@`;
  return `<section class="mx-read" aria-label="Conversation">
    <div class="mx-tool">${btn('ghost sm mx-back', `${ic('Arrow left', 16)}Back`, link({ t: null }))}
      ${shared ? `<label class="mx-asg"><span>Assigned to</span><select data-assign aria-label="Assigned to"><option value="">No one</option>${members.map((p) => `<option value="${p.id}"${p.id === t.assigned_to ? ' selected' : ''}>${esc(p.name || p.local)}</option>`).join('')}</select></label><span class="sp"></span>${tag(t.status === 'done' ? 'green' : 'orange', t.status === 'done' ? 'Done' : 'Open')}<button class="k-btn secondary sm" type="button" data-done>${ic('Check', 16)}${t.status === 'done' ? 'Reopen' : 'Mark as done'}</button>`
      : `<button class="k-more" type="button" aria-label="${t.folder === 'archive' ? 'Move to Inbox' : 'Archive'}" title="${t.folder === 'archive' ? 'Move to Inbox' : 'Archive'}" data-fold="${t.folder === 'archive' ? 'inbox' : 'archive'}">${ic(t.folder === 'archive' ? 'Inbox' : 'Archive', 18)}</button><button class="k-more" type="button" aria-label="${t.folder === 'trash' ? 'Move to Inbox' : 'Delete'}" title="${t.folder === 'trash' ? 'Move to Inbox' : 'Delete'}" data-fold="${t.folder === 'trash' ? 'inbox' : 'trash'}">${ic(t.folder === 'trash' ? 'Inbox' : 'Trash', 18)}</button><button class="k-more" type="button" aria-label="Mark unread" title="Mark unread" data-unread>${ic('Mail', 18)}</button>
      <span style="position:relative"><button class="k-more" type="button" aria-label="Labels" title="Labels" data-mm>${ic('Tag', 18)}</button><div class="k-menu" role="menu" hidden>${['CAC', 'Banks', 'Customers'].map((l) => `<button type="button" role="menuitemcheckbox" aria-checked="${(t.labels || []).includes(l)}" data-lab="${l}"><i class="mx-dot ${labelTone(l)}"></i>${l}${(t.labels || []).includes(l) ? ic('Check', 16) : ''}</button>`).join('')}</div></span>
      <button class="k-more" type="button" aria-label="${t.folder === 'spam' ? 'Not spam' : 'Report spam'}" title="${t.folder === 'spam' ? 'Not spam' : 'Report spam'}" data-fold="${t.folder === 'spam' ? 'inbox' : 'spam'}">${ic('Alert', 18)}</button><span class="sp"></span>`}
      <button class="k-more" type="button" aria-label="${t.starred ? 'Unstar' : 'Star'}" aria-pressed="${t.starred}" data-star>${ic('Star', 18)}</button></div>
    <div class="mx-subj"><h2>${esc(t.subject)}</h2>${(t.labels || []).map((l) => tag(labelTone(l), l)).join('')}</div>
    ${msgs === null ? '<p class="em1">Loading…</p>' : msgs.map(msg).join('')}
    ${msgs && last ? `<form class="mx-rep" data-rep><p class="h">${ic('Arrow left', 16)}${shared ? `<span class="k-seg sm" role="group"><button type="button" aria-pressed="true" data-mode="reply">Reply from ${esc(fromBox)}</button><button type="button" aria-pressed="false" data-mode="note">Note for your team</button></span>` : `Reply from ${esc(fromBox)}`}</p>
      <textarea name="body" rows="4" placeholder="${shared ? 'Write a reply, or switch to Note to message your team' : 'Write your reply'}" aria-label="Reply"></textarea>
      <div class="mx-files" data-files></div>
      <div class="mx-ra"><label class="k-more" title="Attach files" aria-label="Attach files">${ic('Paperclip', 18)}<input type="file" multiple hidden data-file></label><span class="sp"></span><span class="mx-sch" data-schw hidden><input type="datetime-local" data-sch aria-label="Send at"></span><button class="k-btn ghost sm" type="button" data-schbtn>${ic('Clock', 16)}Schedule</button><button class="k-btn brand sm" type="submit">${ic('Send', 16)}Send</button></div><p class="k-err" role="alert" data-err></p></form>` : ''}
  </section>`;
}

function composeView(cid) {
  const boxes = readable();
  if (!V.compose || V.compose.cid !== cid) {
    V.compose = { cid, id: cid === 'new' ? null : cid, from: V.box && boxes.some((b) => b.id === V.box) ? V.box : (myBox() || boxes[0])?.id, to: '', cc: '', bcc: '', subject: '', body: '', files: [], loading: cid !== 'new', saved: '' };
    const pre = new URLSearchParams(location.search);
    if (cid === 'new') { V.compose.to = pre.get('to') || ''; V.compose.subject = pre.get('s') || ''; }
    else C.sb.from('enc_mail_messages').select('*').eq('id', cid).maybeSingle().then(({ data }) => { if (data) Object.assign(V.compose, { from: data.mailbox_id, to: (data.to_addrs || []).join(', '), cc: (data.cc || []).join(', '), bcc: (data.bcc || []).join(', '), subject: data.subject || '', body: data.text || '', thread: data.thread_id }); V.compose.loading = false; C.render(); });
  }
  const c = V.compose;
  if (c.loading) return '<section class="mx-read"><p class="em1">Loading your draft…</p></section>';
  const fromM = boxes.find((b) => b.id === c.from);
  const sig = dom()?.signature?.on && fromM?.signature_on !== false;
  return `<section class="mx-read mx-cmp" aria-label="New message"><form data-cmp novalidate>
    <div class="mx-ch"><b>New message</b><a class="k-more" href="${link({ c: null })}" data-link aria-label="Close and keep the draft" data-close>${ic('Close', 18)}</a></div>
    <label class="mx-fl"><span>From</span><select name="from">${boxes.map((b) => `<option value="${b.id}"${b.id === c.from ? ' selected' : ''}>${esc(b.kind === 'group' ? `${b.name && b.name !== 'Shared inbox' ? b.name : b.local}` : b.name || C.D.profile?.full_name || b.local)}  ${esc(b.address)}</option>`).join('')}</select></label>
    <label class="mx-fl"><span>To</span><input name="to" value="${esc(c.to)}" autocomplete="email" inputmode="email" placeholder="name@company.com" aria-label="To"><button type="button" class="mx-ccb" data-ccb>Cc Bcc</button></label>
    <div data-ccw ${c.cc || c.bcc ? '' : 'hidden'}><label class="mx-fl"><span>Cc</span><input name="cc" value="${esc(c.cc)}" aria-label="Cc"></label><label class="mx-fl"><span>Bcc</span><input name="bcc" value="${esc(c.bcc)}" aria-label="Bcc"></label></div>
    <label class="mx-fl"><span>Subject</span><input name="subject" value="${esc(c.subject)}" maxlength="250" aria-label="Subject"></label>
    <textarea name="body" rows="12" placeholder="Write your message" aria-label="Message">${esc(c.body)}</textarea>
    ${sig ? `<p class="mx-sig">${ic('Signature', 16)}Your company signature is added when you send.</p>` : ''}
    <div class="mx-files" data-files>${(c.files || []).map((f, i) => `<span class="mx-att">${ic('File', 18)}<span><b>${esc(f.name)}</b><small>${gb(f.size)}</small></span><button type="button" class="k-more" aria-label="Remove ${esc(f.name)}" data-rmf="${i}">${ic('Close', 14)}</button></span>`).join('')}</div>
    <div class="mx-ra"><label class="k-more" title="Attach files" aria-label="Attach files">${ic('Paperclip', 18)}<input type="file" multiple hidden data-file></label><span class="sp"></span><small class="mx-saved" data-saved>${c.saved}</small><span class="mx-sch" data-schw hidden><input type="datetime-local" data-sch aria-label="Send at"></span><button class="k-btn ghost sm" type="button" data-schbtn>${ic('Clock', 16)}Schedule</button>${c.id ? '<button class="k-btn ghost sm" type="button" data-discard>Discard</button>' : ''}<button class="k-btn brand sm" type="submit">${ic('Send', 16)}Send</button></div>
    <p class="k-err" role="alert" data-err></p></form></section>`;
}
const toHtml = (s) => String(s || '').trim().split(/\n{2,}/).map((p) => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('');
const readFiles = (input, into, after) => {
  for (const f of input.files) {
    if (f.size > 20 * 1024 * 1024) { C.toast(`${f.name} is over 20 MB.`); continue; }
    const r = new FileReader(); r.onload = () => { into.push({ name: f.name, type: f.type, size: f.size, content: String(r.result).split(',')[1] }); after(); }; r.readAsDataURL(f);
  }
  input.value = '';
};
const schedTime = (root) => { const w = root.querySelector('[data-schw]'), v = root.querySelector('[data-sch]')?.value; return !w || w.hidden || !v ? null : new Date(v).toISOString(); };

function bindInbox(t, cmp) {
  const root = document.querySelector('.mx-in'); if (!root) return;
  root.querySelector('[data-refresh]')?.addEventListener('click', () => loadThreads(V.tkey));
  root.querySelector('[data-srch]')?.addEventListener('submit', (e) => { e.preventDefault(); C.nav(link({ q: e.currentTarget.q.value.trim() || null, f: null, l: null })); });
  root.querySelectorAll('[data-chip]').forEach((b) => b.addEventListener('click', () => { V.chip = b.dataset.chip; C.render(); }));
  root.querySelectorAll('.mx-frame').forEach((f) => { const fit = () => { try { f.style.height = `${Math.min(4000, f.contentDocument.documentElement.scrollHeight + 4)}px`; } catch { f.style.height = '480px'; } }; f.addEventListener('load', () => { fit(); setTimeout(fit, 400); }); });
  root.querySelectorAll('[data-att]').forEach((b) => b.addEventListener('click', async () => { b.disabled = true; try { const r = await fn('attachment', { message_id: b.dataset.att, i: Number(b.dataset.i) }); window.open(r.url, '_blank', 'noopener'); } catch (x) { C.toast(C.friendly(x)); } b.disabled = false; }));
  root.querySelectorAll('[data-unsched]').forEach((b) => b.addEventListener('click', async () => { b.disabled = true; try { await fn('cancel', { message_id: b.dataset.unsched }); C.toast('Not sent. It is back in Drafts.'); V.mfor = null; V.tkey = ''; C.render(); } catch (x) { C.toast(C.friendly(x)); b.disabled = false; } }));
  root.querySelectorAll('[data-mm]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); const m = b.nextElementSibling; m.hidden = !m.hidden; }));
  if (t) {
    root.querySelector('[data-star]')?.addEventListener('click', async () => { await setT(t, { starred: !t.starred }); C.render(); });
    root.querySelector('[data-unread]')?.addEventListener('click', async () => { await setT(t, { unread: true }); V.mfor = t.id; C.nav(link({ t: null })); });
    root.querySelectorAll('[data-fold]').forEach((b) => b.addEventListener('click', async () => { const f = b.dataset.fold; await setT(t, { folder: f }); C.toast(f === 'archive' ? 'Archived.' : f === 'trash' ? 'Moved to Trash.' : f === 'spam' ? 'Moved to Spam.' : 'Moved to Inbox.'); V.tkey = ''; C.nav(link({ t: null })); }));
    root.querySelectorAll('[data-lab]').forEach((b) => b.addEventListener('click', async () => { const l = b.dataset.lab, s = new Set(t.labels || []); if (s.has(l)) s.delete(l); else s.add(l); await setT(t, { labels: [...s] }); C.render(); }));
    root.querySelector('[data-assign]')?.addEventListener('change', async (e) => { await setT(t, { assigned_to: e.target.value || null }); C.toast(e.target.value ? `Assigned to ${boxName(e.target.value)}.` : 'Unassigned.'); C.render(); });
    root.querySelector('[data-done]')?.addEventListener('click', async () => { await setT(t, { status: t.status === 'done' ? 'open' : 'done' }); C.render(); });
    root.querySelector('[data-ai]')?.addEventListener('click', () => assist(t, true));
    const rep = root.querySelector('[data-rep]');
    root.querySelector('[data-aidraft]')?.addEventListener('click', () => { const a = V.ai[t.id] || t.ai; if (rep && a?.reply) { rep.body.value = a.reply; rep.body.focus(); } });
    if (rep) {
      let mode = 'reply'; const files = [];
      const paint = () => { rep.querySelector('[data-files]').innerHTML = files.map((f, i) => `<span class="mx-att">${ic('File', 18)}<span><b>${esc(f.name)}</b><small>${gb(f.size)}</small></span><button type="button" class="k-more" aria-label="Remove ${esc(f.name)}" data-rmf="${i}">${ic('Close', 14)}</button></span>`).join(''); rep.querySelectorAll('[data-rmf]').forEach((x) => x.addEventListener('click', () => { files.splice(Number(x.dataset.rmf), 1); paint(); })); };
      rep.querySelector('[data-file]').addEventListener('change', (e) => readFiles(e.target, files, paint));
      rep.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => { mode = b.dataset.mode; rep.querySelectorAll('[data-mode]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); rep.classList.toggle('note', mode === 'note'); rep.body.placeholder = mode === 'note' ? 'Only your team sees this note' : 'Write your reply'; }));
      rep.querySelector('[data-schbtn]').addEventListener('click', () => { const w = rep.querySelector('[data-schw]'); w.hidden = !w.hidden; if (!w.hidden) { const d = new Date(Date.now() + 36e5); d.setMinutes(0, 0, 0); rep.querySelector('[data-sch]').value = new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16); } });
      rep.addEventListener('submit', async (e) => {
        e.preventDefault(); const er = rep.querySelector('[data-err]'); er.textContent = '';
        const body = rep.body.value.trim(); if (!body && !files.length) { er.textContent = 'Write something first.'; return; }
        const b = rep.querySelector('[type=submit]'); b.disabled = true;
        try {
          if (mode === 'note') { await fn('note', { thread_id: t.id, body }); C.toast('Note added for your team.'); }
          else {
            const msgs = V.msgs || []; const lastIn = [...msgs].reverse().find((m) => m.direction === 'in'); const lastOut = [...msgs].reverse().find((m) => m.direction === 'out');
            const to = lastIn ? [lastIn.from_addr] : lastOut?.to_addrs || [t.contact];
            const at = schedTime(rep);
            await fn('send', { mailbox_id: t.mailbox_id, thread_id: t.id, to, html: toHtml(body), attachments: files, send_at: at });
            C.toast(at ? `Scheduled for ${dm(at, true)}.` : 'Sent.');
          }
          V.mfor = null; loadMsgs(t);
        } catch (x) { er.textContent = C.friendly(x); b.disabled = false; }
      });
    }
  }
  const cf = root.querySelector('[data-cmp]');
  if (cf) {
    const c = V.compose;
    const pull = () => Object.assign(c, { from: cf.from.value, to: cf.to.value, cc: cf.cc.value, bcc: cf.bcc.value, subject: cf.subject.value, body: cf.body.value });
    let timer = null;
    const save = async () => { pull(); if (!c.to && !c.subject && !c.body.trim()) return; try { const r = await fn('draft', { id: c.id, mailbox_id: c.from, thread_id: c.thread, to: c.to, cc: c.cc, bcc: c.bcc, subject: c.subject, html: toHtml(c.body) }); c.id = r.draft.id; c.thread = r.draft.thread_id; c.saved = 'Draft saved'; const s = cf.querySelector('[data-saved]'); if (s) s.textContent = c.saved; } catch { /* keep typing; Send reports problems */ } };
    cf.addEventListener('input', () => { pull(); c.saved = ''; clearTimeout(timer); timer = setTimeout(save, 1500); });
    cf.querySelector('[data-ccb]').addEventListener('click', () => { const w = cf.querySelector('[data-ccw]'); w.hidden = !w.hidden; });
    const paint = () => { C.render(); };
    cf.querySelector('[data-file]').addEventListener('change', (e) => { pull(); readFiles(e.target, c.files, paint); });
    cf.querySelectorAll('[data-rmf]').forEach((x) => x.addEventListener('click', () => { pull(); c.files.splice(Number(x.dataset.rmf), 1); C.render(); }));
    cf.querySelector('[data-close]').addEventListener('click', () => { clearTimeout(timer); save().then(() => { if (c.id) C.toast('Saved to Drafts.'); V.compose = null; V.tkey = ''; }); });
    cf.querySelector('[data-discard]')?.addEventListener('click', async () => { clearTimeout(timer); await fn('draft_delete', { id: c.id }).catch(() => {}); V.compose = null; V.tkey = ''; C.toast('Draft discarded.'); C.nav(link({ c: null })); });
    cf.querySelector('[data-schbtn]').addEventListener('click', () => { const w = cf.querySelector('[data-schw]'); w.hidden = !w.hidden; if (!w.hidden) { const d = new Date(Date.now() + 36e5); d.setMinutes(0, 0, 0); cf.querySelector('[data-sch]').value = new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16); } });
    cf.addEventListener('submit', async (e) => {
      e.preventDefault(); pull(); clearTimeout(timer); const er = cf.querySelector('[data-err]'); er.textContent = '';
      if (!c.to.trim()) { er.textContent = 'Add who it is to.'; return; }
      if (!c.subject.trim()) { er.textContent = 'Add a subject.'; return; }
      const b = cf.querySelector('[type=submit]'); b.disabled = true;
      try {
        const at = schedTime(cf);
        await fn('send', { mailbox_id: c.from, to: c.to, cc: c.cc, bcc: c.bcc, subject: c.subject, html: toHtml(c.body), attachments: c.files, send_at: at, draft_id: c.id, thread_id: c.thread });
        C.toast(at ? `Scheduled for ${dm(at, true)}.` : 'Sent.'); V.compose = null; V.tkey = ''; C.nav(link({ c: null, f: at ? 'scheduled' : 'sent' }));
      } catch (x) { er.textContent = C.friendly(x); b.disabled = false; }
    });
  }
}

// ---------- small helpers for the management screens ----------
const busy = async (b, work) => { if (!b || b.disabled) return; const t = b.innerHTML; b.disabled = true; try { await work(); } catch (x) { C.toast(C.friendly(x)); } finally { if (b.isConnected) { b.disabled = false; b.innerHTML = t; } } };
const refresh = async () => { M.loaded = false; await load(); };
const statusTag = (m) => (m.status === 'suspended' ? tag('grey', 'Suspended') : m.kind === 'person' && !m.user_id ? tag('blue', 'Invite sent') : (m.storage_bytes || 0) > GB30 * 0.9 ? tag('orange', 'Almost full') : tag('green', 'Active'));
const bar = (b) => { const p = Math.min(100, ((b || 0) / GB30) * 100); return `<span class="mx-bar${p > 90 ? ' hot' : ''}"><i style="width:${Math.max(p, 1)}%"></i></span><small>${gb(b)} of 30 GB</small>`; };
const count = () => ({ used: people().length, total: allow() + M.doms.reduce((a, d) => a + (d.paid_mailboxes || 0), 0) });
const toggle = (on, attrs) => `<button type="button" class="k-toggle" role="switch" aria-checked="${!!on}" ${attrs}></button>`;
const flip = (root) => root.querySelectorAll('.k-toggle').forEach((b) => b.addEventListener('click', () => b.setAttribute('aria-checked', String(b.getAttribute('aria-checked') !== 'true'))));
const on = (root, sel) => root.querySelector(sel)?.getAttribute('aria-checked') === 'true';

// ---------- Mailboxes (462:2548) ----------
function mailboxes() {
  const d = dom(), ps = people(), n = count(), q = (new URLSearchParams(location.search).get('q') || '').toLowerCase();
  const rows = [...ps, ...groupsOf().filter((g) => g.shared)].filter((m) => !q || `${m.address} ${m.name || ''}`.toLowerCase().includes(q));
  const used = ps.reduce((a, m) => a + (m.storage_bytes || 0), 0);
  const full = ps.find((m) => (m.storage_bytes || 0) > GB30 * 0.9);
  const body = `${pending()}<div class="mx-stats">${[['Mailboxes', `${n.used} of ${n.total || n.used}`, n.total ? `Included in your ${C.plan().name} plan` : 'Pay as you go'], ['Storage used', gb(used), '30 GB a mailbox'], ['Plan', C.plan().name, C.plan().trial ? 'Free trial' : 'Encirco Mail'], ['Domain', esc(d.domain), d.status === 'active' ? 'Connected' : 'Not connected yet']].map(([k, v, s]) => `<div class="cd2"><small>${k}</small><b>${v}</b><small>${s}</small></div>`).join('')}</div>
    <div class="k-tool"><form class="mx-sr wide" data-mbq role="search"><span>${ic('Search', 16)}</span><input name="q" value="${esc(q)}" placeholder="Search mailboxes" aria-label="Search mailboxes"></form><span class="sp"></span>${btn('secondary', 'Open inbox', `${B()}inbox/`)}${btn('brand', `${ic('Plus', 16)}Add mailbox`, `${B()}mailboxes/new/`)}</div>
    <div class="tb2 mx-mt" role="table"><div class="tr th" role="row"><span>Mailbox</span><span class="hm">Role</span><span class="hm">Storage</span><span>Status</span><span></span></div>
    ${rows.map((m) => `<a class="tr go" role="row" href="${m.kind === 'group' ? `${B()}groups/${m.id}/` : `${B()}mailboxes/${m.id}/`}" data-link><span class="nm">${av(m.kind === 'group' ? m.local : m.name || m.local)}<span style="min-width:0"><b>${esc(m.address)}</b><small>${esc(m.kind === 'group' ? `Shared inbox · ${(m.members || []).length} ${(m.members || []).length === 1 ? 'person' : 'people'}` : m.name || 'No name yet')}</small></span></span><span class="hm">${m.kind === 'group' ? 'Shared' : m.role === 'admin' ? 'Admin' : 'Member'}</span><span class="hm mx-st">${bar(m.storage_bytes)}</span><span>${statusTag(m)}</span><span>${ic('Chevron right', 18)}</span></a>`).join('') || '<p class="em1">No mailboxes match.</p>'}</div>
    ${full ? `<div class="bnr warn">${ic('Alert', 20)}<span class="c"><b>${esc(full.name || full.local)}’s mailbox is ${Math.round(((full.storage_bytes || 0) / GB30) * 100)}% full</b><small>Clear old attachments, or ask Queen for more storage.</small></span>${btn('secondary', 'Ask Queen', `${C.BASE}support/new/?topic=email&s=${encodeURIComponent(`More storage for ${full.address}`)}`)}</div>` : ''}`;
  return frame('mailboxes', body, () => { document.querySelector('[data-mbq]')?.addEventListener('submit', (e) => { e.preventDefault(); C.nav(`${B()}mailboxes/${e.currentTarget.q.value.trim() ? `?q=${encodeURIComponent(e.currentTarget.q.value.trim())}` : ''}`); }); });
}

// ---------- Mailbox detail (417:2134) ----------
function mailbox(id) {
  const m = M.boxes.find((x) => x.id === id);
  if (!m) return frame('mailboxes', '<p class="em1">That mailbox no longer exists.</p>');
  const me = m.user_id === C.D.user.id, own = isOwner();
  const inGroups = groupsOf().filter((g) => (g.members || []).includes(m.id));
  const body = `<div class="two1 mx-det"><div class="k-stack">
      <div class="cd2"><div class="st2-bar">${av(m.name || m.local, 48)}<span class="c"><b style="font-size:16px">${esc(m.address)}</b><small>${esc(m.name || 'No name yet')} · ${m.role === 'admin' ? 'Admin' : 'Member'}</small></span><span class="sp"></span>${me || readable().some((r) => r.id === m.id) ? btn('secondary', `${ic('Inbox', 16)}Open inbox`, `${B()}inbox/?box=${m.id}`) : ''}</div></div>
      <div class="cd2"><div class="st2-bar"><b>Storage</b><small>${gb(m.storage_bytes)} of 30 GB</small></div>${bar(m.storage_bytes).split('<small>')[0]}</div>
      <div class="cd2"><div class="st2-bar"><b>Other addresses that land here</b>${own || me ? btn('ghost', `${ic('Plus', 16)}Add address`, `${B()}mailboxes/${m.id}/addresses/`) : ''}</div>
        ${(m.aliases || []).length ? m.aliases.map((a) => `<div class="lr1">${ic('At', 18)}<span class="c"><b>${esc(a)}@${esc(dom().domain)}</b><small>Alias · free</small></span></div>`).join('') : '<p class="lead" style="margin:0">None yet. Add sales@ or accounts@ and the mail comes here.</p>'}</div>
      <div class="cd2"><b>Forwarding and out of office</b>${[['Forwarding', m.forward_to ? `To ${m.forward_to}${m.forward_keep ? ', keeping a copy here' : ''}` : 'Off'], ['Out of office', m.ooo?.on ? `${dmy(m.ooo.from)} to ${dmy(m.ooo.to)}` : 'Off'], ['Groups', inGroups.map((g) => `${g.local}@`).join(', ') || 'None']].map(([k, v]) => `<div class="lr1"><span class="c"><b>${k}</b><small>${esc(v)}</small></span></div>`).join('')}${own || me ? btn('secondary', 'Change', `${B()}mailboxes/${m.id}/addresses/`) : ''}</div>
      ${me ? `<div class="cd2"><b>Phone and computer</b><p class="lead" style="margin:0">${m.app_password_at ? `You made a mail app password on ${dmy(m.app_password_at)}. Making a new one stops the old one.` : 'Use this mailbox in Apple Mail, Outlook or the Gmail app with a password made just for mail apps.'}</p>${btn('secondary', m.app_password_at ? 'Make a new password' : 'Make a password for mail apps', `${B()}setup/`)}</div>` : ''}
    </div>
    <aside class="sd1"><div class="cd2"><div class="st2-bar">${statusTag(m)}<span class="sp"></span></div><b>Properties</b>
      ${[['User', 'Name', m.name || '—'], ['Shield', 'Role', m.role === 'admin' ? 'Admin' : 'Member'], ['Mail', 'Plan', 'Encirco Mail, 30 GB'], ['At', 'Recovery email', m.recovery_email || 'Not set'], ['Lock', 'Encirco login', m.user_id ? (me ? 'You' : 'Linked') : 'Not linked yet'], ['Calendar', 'Created', dmy(m.created_at)]].map(([i, k, v]) => `<div class="mx-prop"><small>${k}</small><span>${ic(i, 16)}${esc(v)}</span></div>`).join('')}</div>
      ${own && !me ? `<div class="k-stack">
        ${!m.user_id ? `<button class="k-btn secondary md block" type="button" data-inv>${ic('Send', 16)}${m.recovery_email ? 'Send login link again' : 'Add a recovery email to invite'}</button>` : ''}
        <a class="k-btn secondary md block" href="${B()}mailboxes/${m.id}/leave/" data-link>${ic('User', 16)}Someone is leaving</a>
        <button class="k-btn secondary md block" type="button" data-sus>${ic('Clock', 16)}${m.status === 'suspended' ? 'Turn mailbox back on' : 'Suspend mailbox'}</button>
        <button class="k-btn ghost md block dl1" type="button" data-del>${ic('Trash', 16)}Delete mailbox</button>
        <div class="cd2 warn" data-delc hidden><b>Delete ${esc(m.address)}?</b><p class="lead" style="margin:0">All of its email is deleted and can’t be brought back. To keep the mail, use Someone is leaving instead.</p><div class="row">${btn('secondary', 'Cancel', '', 'data-delno')}<button class="k-btn danger md" type="button" data-delyes>Delete mailbox</button></div></div></div>` : ''}
      ${own ? `<form class="cd2" data-props novalidate><b>Edit</b>${field('Name', 'name', m.name || '', { attrs: 'maxlength="80"' })}${me ? '' : field('Recovery email', 'recovery_email', m.recovery_email || '', { type: 'email', attrs: 'maxlength="120"', hint: 'Where their login link goes' })}${field('Job title', 'title', m.title || '', { attrs: 'maxlength="80"', hint: 'Used in the company signature' })}${me ? '' : `<p class="q">Role</p><div class="k-tiles">${['member', 'admin'].map((r) => `<label class="k-tile"><input type="radio" name="role" value="${r}"${m.role === r ? ' checked' : ''}>${ic(r === 'admin' ? 'Shield' : 'User', 18)}${r === 'admin' ? 'Admin' : 'Member'}</label>`).join('')}</div>`}<button class="k-btn brand md" type="submit">Save</button></form>` : ''}</aside></div>`;
  return frame('mailboxes', body, () => {
    const r = document.querySelector('.mx-det');
    r.querySelector('[data-inv]')?.addEventListener('click', (e) => busy(e.currentTarget, async () => { if (!m.recovery_email) { r.querySelector('[name=recovery_email]')?.focus(); C.toast('Add their recovery email in Edit, then send.'); return; } const x = await fn('invite', { ids: [m.id] }); C.toast(x.sent ? `Login link sent to ${m.recovery_email}.` : 'Nothing to send: they already opened it.'); }));
    r.querySelector('[data-sus]')?.addEventListener('click', (e) => busy(e.currentTarget, async () => { await fn('mailbox_save', { id: m.id, status: m.status === 'suspended' ? 'active' : 'suspended' }); await refresh(); C.toast(m.status === 'suspended' ? 'Mailbox turned back on.' : 'Mailbox suspended. Mail to it is held, and nobody can read or send from it.'); }));
    r.querySelector('[data-del]')?.addEventListener('click', () => { r.querySelector('[data-delc]').hidden = false; });
    r.querySelector('[data-delno]')?.addEventListener('click', () => { r.querySelector('[data-delc]').hidden = true; });
    r.querySelector('[data-delyes]')?.addEventListener('click', (e) => busy(e.currentTarget, async () => { await fn('mailbox_delete', { id: m.id }); await refresh(); C.toast(`${m.address} deleted.`); C.nav(`${B()}mailboxes/`); }));
    r.querySelector('[data-props]')?.addEventListener('submit', (e) => { e.preventDefault(); const f = e.currentTarget; busy(f.querySelector('[type=submit]'), async () => { const p = { id: m.id, name: f.name.value, title: f.title.value }; if (f.recovery_email) p.recovery_email = f.recovery_email.value; if (f.role) p.role = f.querySelector('[name=role]:checked')?.value; await fn('mailbox_save', p); await refresh(); C.toast('Saved.'); }); });
  }, [['Business email', B()], ['Mailboxes', `${B()}mailboxes/`], [m.address]]);
}

// ---------- Add mailbox (417:1859) ----------
function addMailbox() {
  const d = dom(), n = count(), extra = n.used >= n.total;
  return frame('mailboxes', `<div class="fl1 solo"><form class="fm1" data-addf novalidate><h1>Add a mailbox</h1><div class="cd2">
    <div class="f2 at1">${field('Email address', 'local', '', { attrs: 'required maxlength="40" autocapitalize="off" spellcheck="false"', ph: 'tunde' })}<span class="dom">@${esc(d.domain)}</span></div>
    ${field('Full name', 'owner', '', { attrs: 'maxlength="80"', ph: 'Tunde Bello' })}
    ${field('Job title', 'title', '', { attrs: 'maxlength="80"', ph: 'Sales lead' })}
    <p class="q">Role</p><div class="k-tiles">${['Member', 'Admin'].map((r, i) => `<label class="k-tile"><input type="radio" name="role" value="${r.toLowerCase()}"${i ? '' : ' checked'}>${ic(i ? 'Shield' : 'User', 18)}${r}</label>`).join('')}</div>
    ${field('Send their login link to', 'send', '', { type: 'email', attrs: 'required maxlength="120"', ph: 'tunde.bello@gmail.com', hint: 'An address they can read today. They open the mailbox from the link.' })}
    <hr><div class="os1 flat"><div class="r"><span>Encirco Mail, 1 mailbox</span><span style="color:var(--text-primary)">${extra ? '₦4,500 a month' : `Included in ${C.plan().name}`}</span></div></div>
    ${note('Info', extra ? 'You are using every mailbox you have. Ask Queen to add one: she confirms the charge to your renewal date first. Groups are always free.' : `You are using ${n.used} of ${n.total} mailboxes.`)}</div>
    <div class="acts1"><a class="k-btn secondary md" href="${B()}mailboxes/" data-link>Cancel</a><span class="sp"></span>${extra ? btn('brand', 'Ask Queen to add one', `${C.BASE}support/new/?topic=email&s=${encodeURIComponent(`Add a mailbox to ${d.domain}`)}`) : '<button class="k-btn brand md" type="submit">Add mailbox</button>'}</div><p class="k-err" role="alert" data-err></p></form>
    <aside class="sd1"><div class="cd2"><b>Address or group?</b><p class="lead" style="margin:0">A mailbox is for one person. For sales@ or support@ that several people answer, make a group: it’s free.</p>${btn('secondary', `${ic('Users', 16)}Create a group`, `${B()}groups/new/`)}</div>${hand()}</aside></div>`,
  () => {
    const fm = document.querySelector('[data-addf]');
    fm.addEventListener('submit', (e) => {
      e.preventDefault(); const er = fm.querySelector('[data-err]'); er.textContent = '';
      const local = fm.local.value.trim().toLowerCase();
      if (!LOCAL.test(local)) { er.textContent = 'Use letters, numbers, dots or dashes before the @.'; return; }
      const to = fm.send.value.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) { er.textContent = 'Add an email address for their login link.'; return; }
      busy(fm.querySelector('[type=submit]'), async () => {
        try {
          const r = await fn('mailbox_save', { domain_id: d.id, kind: 'person', local, name: fm.owner.value.trim(), title: fm.title.value.trim(), role: fm.querySelector('[name=role]:checked').value, recovery_email: to });
          let sent = 0; try { sent = (await fn('invite', { ids: [r.mailbox.id] })).sent; } catch { /* the mailbox exists; the link can be sent again */ }
          await refresh(); C.toast(sent ? `${r.mailbox.address} is ready. Login link sent to ${to}.` : `${r.mailbox.address} is ready. Send the login link from its page.`); C.nav(`${B()}mailboxes/${r.mailbox.id}/`);
        } catch (x) { er.textContent = C.friendly(x); }
      });
    });
  }, [['Business email', B()], ['Mailboxes', `${B()}mailboxes/`], ['Add a mailbox']]);
}

// ---------- Addresses and forwarding (462:3021) ----------
function addresses(id) {
  const m = M.boxes.find((x) => x.id === id);
  if (!m) return frame('mailboxes', '<p class="em1">That mailbox no longer exists.</p>');
  const own = isOwner(), o = m.ooo || {};
  const tz = (v) => (v ? String(v).slice(0, 10) : '');
  const body = `<div class="two1"><form class="k-stack" data-adr novalidate>
    <div class="cd2"><div class="st2-bar"><b>Other addresses that land here</b></div>
      <div data-als>${(m.aliases || []).map((a) => `<div class="lr1" data-al="${esc(a)}">${ic('Mail', 18)}<span class="c"><b>${esc(a)}@${esc(dom().domain)}</b><small>Alias · free</small></span>${own ? `<button class="k-more" type="button" aria-label="Remove ${esc(a)}@" data-rmal>${ic('Trash', 16)}</button>` : ''}</div>`).join('')}</div>
      ${own ? `<div class="f2 at1">${field('New address', 'newal', '', { attrs: 'maxlength="40" autocapitalize="off" spellcheck="false"', ph: 'orders' })}<span class="dom">@${esc(dom().domain)}</span></div>` : '<p class="lead" style="margin:0">Your account owner adds other addresses.</p>'}</div>
    <div class="cd2"><div class="st2-bar"><b>Forwarding</b>${toggle(!!m.forward_to, 'aria-label="Forwarding" data-fwd')}</div>
      ${field('Forward a copy of new mail to', 'fwd_to', m.forward_to || '', { type: 'email', attrs: 'maxlength="120"', ph: 'you@gmail.com' })}
      <label class="mx-ck"><span>Keep a copy in this mailbox</span><input type="checkbox" name="keep"${m.forward_keep !== false ? ' checked' : ''}></label></div>
    <div class="cd2"><div class="st2-bar"><b>Out of office reply</b>${toggle(o.on, 'aria-label="Out of office reply" data-ooo')}</div>
      <div class="f2">${field('From', 'from', tz(o.from), { type: 'date' })}${field('To', 'to', tz(o.to), { type: 'date' })}</div>
      <label class="k-ta"><span class="k-label">Message</span><textarea name="msg" maxlength="500" rows="4" data-cnt>${esc(o.message || `Thanks for your email. I am away. For anything urgent, write to ${groupsOf()[0]?.address || 'my team'}.`)}</textarea><small class="mx-cnt" data-cntv></small></label>
      <p class="lead" style="margin:0">People get this reply once every 4 days while you’re away.</p></div>
    <div class="acts1"><a class="k-btn secondary md" href="${B()}mailboxes/${m.id}/" data-link>Cancel</a><span class="sp"></span><button class="k-btn brand md" type="submit">Save changes</button></div><p class="k-err" role="alert" data-err></p></form>
    <aside class="sd1"><div class="cd2"><b>Address or group?</b><p class="lead" style="margin:0">An address only reaches this mailbox. Use a group when several people should get the same email.</p>${btn('secondary', `${ic('Users', 16)}Create a group`, `${B()}groups/new/`)}</div></aside></div>`;
  return frame('mailboxes', body, () => {
    const f = document.querySelector('[data-adr]'); flip(f);
    const cnt = () => { f.querySelector('[data-cntv]').textContent = `${f.msg.value.length} / 500`; }; cnt(); f.msg.addEventListener('input', cnt);
    f.querySelectorAll('[data-rmal]').forEach((b) => b.addEventListener('click', () => b.closest('[data-al]').remove()));
    f.addEventListener('submit', (e) => {
      e.preventDefault(); const er = f.querySelector('[data-err]'); er.textContent = '';
      const p = { id: m.id, forward_to: on(f, '[data-fwd]') ? f.fwd_to.value.trim() : '', forward_keep: f.keep.checked, ooo: { on: on(f, '[data-ooo]'), from: f.from.value || null, to: f.to.value || null, message: f.msg.value } };
      if (on(f, '[data-fwd]') && !p.forward_to) { er.textContent = 'Add the address to forward to, or turn forwarding off.'; return; }
      if (own) { const al = [...f.querySelectorAll('[data-al]')].map((x) => x.dataset.al); const nw = f.newal?.value.trim().toLowerCase(); if (nw) { if (!LOCAL.test(nw)) { er.textContent = 'Use letters, numbers, dots or dashes before the @.'; return; } al.push(nw); } p.aliases = al; }
      busy(f.querySelector('[type=submit]'), async () => { try { await fn('mailbox_save', p); await refresh(); C.toast('Saved.'); C.nav(`${B()}mailboxes/${m.id}/`); } catch (x) { er.textContent = C.friendly(x); } });
    });
  }, [['Business email', B()], [m.address, `${B()}mailboxes/${m.id}/`], ['Addresses and forwarding']]);
}

// ---------- Someone is leaving (462:3231) ----------
function leaving(id) {
  const m = M.boxes.find((x) => x.id === id);
  if (!m || !isOwner()) return frame('mailboxes', '<p class="em1">That mailbox no longer exists.</p>');
  const others = people().filter((p) => p.id !== m.id);
  const body = `<div class="fl1 solo"><form class="fm1" data-lv novalidate><h1>${esc(m.name || m.local)} is leaving</h1><div class="cd2">
    <p class="lead" style="margin:0">Their email moves to someone else, nothing is lost, and ${esc(m.address)} can keep working so customers still reach you.</p>
    <label class="k-field"><span>Move their email to</span><span class="k-box"><select name="to" required>${others.map((p) => `<option value="${p.id}">${esc(p.name || p.local)} · ${esc(p.address)}</option>`).join('')}</select></span></label>
    <label class="mx-ck"><span><b>Keep ${esc(m.address)} working</b><br><small>New mail to it goes to the person above</small></span><input type="checkbox" name="keep" checked></label>
    ${note('Info', 'Their mailbox is then closed and stops counting toward your plan. Their phone and computer apps stop working.')}</div>
    <div class="acts1"><a class="k-btn secondary md" href="${B()}mailboxes/${m.id}/" data-link>Cancel</a><span class="sp"></span><button class="k-btn brand md" type="submit"${others.length ? '' : ' disabled'}>Move email and close mailbox</button></div><p class="k-err" role="alert" data-err>${others.length ? '' : 'Add another mailbox first, so their email has somewhere to go.'}</p></form><aside class="sd1">${hand()}</aside></div>`;
  return frame('mailboxes', body, () => {
    const f = document.querySelector('[data-lv]');
    f.addEventListener('submit', (e) => { e.preventDefault(); busy(f.querySelector('[type=submit]'), async () => { const r = await fn('leave', { id: m.id, to: f.to.value, keep_address: f.keep.checked }); await refresh(); C.toast(`${r.moved} conversations moved to ${boxName(f.to.value)}.${r.kept.length ? ` ${m.address} keeps working.` : ''}`); C.nav(`${B()}mailboxes/`); }); });
  }, [['Business email', B()], [m.address, `${B()}mailboxes/${m.id}/`], ['Someone is leaving']]);
}

// ---------- Groups (462:3422, 462:3634) ----------
function groupList() {
  const gs = groupsOf();
  const body = `<div class="k-tool"><p class="lead" style="margin:0">One address that reaches several people. Free: groups don’t count toward your mailboxes.</p><span class="sp"></span>${btn('brand', `${ic('Plus', 16)}New group`, `${B()}groups/new/`)}</div>
    <div class="lr1-list">${gs.map((g) => `<a class="lr1 go" href="${B()}groups/${g.id}/" data-link><span class="k-ibox">${ic(g.shared ? 'Inbox' : 'Users', 18)}</span><span class="c"><b>${esc(g.address)}</b><small>${esc(g.description || g.name || 'Group')} · ${g.audience === 'company' ? 'Only people in the company' : 'Anyone on the internet'}</small></span><span class="mx-avs">${(g.members || []).slice(0, 4).map((id) => { const p = M.boxes.find((x) => x.id === id); return p ? av(p.name || p.local, 24) : ''; }).join('')}</span>${g.shared ? tag('purple', 'Shared inbox') : ''}${ic('Chevron right', 18)}</a>`).join('') || '<p class="em1">No groups yet. Make sales@ or support@ for the team.</p>'}</div>`;
  return frame('groups', body);
}
function groupForm(id) {
  const g = id ? M.boxes.find((x) => x.id === id) : null;
  if (id && !g) return frame('groups', '<p class="em1">That group no longer exists.</p>');
  const d = dom(), ps = people(), sel = new Set(g?.members || (myBox() ? [myBox().id] : []));
  const body = `<div class="two1"><form class="cd2" data-gf novalidate><b>${g ? 'Edit group' : 'Create a group'}</b>
    ${field('Group name', 'name', g?.description || g?.name || '', { attrs: 'maxlength="80" required', ph: 'Support' })}
    <div class="f2 at1">${field('Address', 'local', g?.local || '', { attrs: `maxlength="40" autocapitalize="off" spellcheck="false"${g ? ' disabled' : ' required'}`, ph: 'support' })}<span class="dom">@${esc(d.domain)}</span></div>
    <p class="q">Who is in it?</p><div class="mx-pick">${ps.map((p) => `<label class="mx-ck row"><input type="checkbox" name="mem" value="${p.id}"${sel.has(p.id) ? ' checked' : ''}>${av(p.name || p.local, 32)}<span><b>${esc(p.name || p.local)}</b><small>${esc(p.address)}</small></span></label>`).join('')}</div>
    <p class="q">Who can email this group?</p><div class="k-tiles">${[['anyone', 'Globe', 'Anyone'], ['company', 'Building', 'Only my company']].map(([k, i, t]) => `<label class="k-tile"><input type="radio" name="aud" value="${k}"${(g?.audience || 'anyone') === k ? ' checked' : ''}>${ic(i, 18)}${t}</label>`).join('')}</div>
    <div class="lr1"><span class="c"><b>Make it a shared inbox</b><small>Replies come from ${esc(g?.local || 'the group')}@ and everyone sees who answered</small></span>${toggle(g ? g.shared : true, 'aria-label="Shared inbox" data-sh')}</div>
    <div class="acts1">${g ? '<button class="k-btn ghost md dl1" type="button" data-gdel>Delete group</button>' : ''}<span class="sp"></span><a class="k-btn secondary md" href="${B()}groups/" data-link>Cancel</a><button class="k-btn brand md" type="submit">${g ? 'Save' : 'Create group'}</button></div><p class="k-err" role="alert" data-err></p></form>
    <aside class="sd1"><div class="cd2"><small>Customers will write to</small><b data-gaddr>${esc(g?.address || `support@${d.domain}`)}</b><p class="lead" style="margin:0" data-gwho></p></div></aside></div>`;
  return frame('groups', body, () => {
    const f = document.querySelector('[data-gf]'); flip(f);
    const who = () => { const names = [...f.querySelectorAll('[name=mem]:checked')].map((x) => boxName(x.value)); f.closest('.two1').querySelector('[data-gwho]').textContent = `${names.length ? `Emails reach ${names.join(' and ')}.` : 'Pick who gets the email.'} Groups are free and don’t count toward your mailboxes.`; if (!g) f.closest('.two1').querySelector('[data-gaddr]').textContent = `${f.local.value.trim().toLowerCase() || 'support'}@${d.domain}`; };
    who(); f.addEventListener('input', who); f.addEventListener('change', who);
    f.querySelector('[data-gdel]')?.addEventListener('click', (e) => busy(e.currentTarget, async () => { await fn('mailbox_delete', { id: g.id }).catch(async (x) => { throw x; }); await refresh(); C.toast('Group deleted.'); C.nav(`${B()}groups/`); }));
    f.addEventListener('submit', (e) => {
      e.preventDefault(); const er = f.querySelector('[data-err]'); er.textContent = '';
      const members = [...f.querySelectorAll('[name=mem]:checked')].map((x) => x.value);
      if (!members.length) { er.textContent = 'Pick at least one person.'; return; }
      const p = { kind: 'group', name: f.name.value.trim(), description: f.name.value.trim(), members, audience: f.querySelector('[name=aud]:checked').value, shared: on(f, '[data-sh]') };
      if (g) p.id = g.id; else { p.domain_id = d.id; p.local = f.local.value.trim().toLowerCase(); if (!LOCAL.test(p.local)) { er.textContent = 'Use letters, numbers, dots or dashes before the @.'; return; } }
      busy(f.querySelector('[type=submit]'), async () => { try { await fn('mailbox_save', p); await refresh(); C.toast(g ? 'Saved.' : `${p.local}@${d.domain} is ready.`); C.nav(`${B()}groups/`); } catch (x) { er.textContent = C.friendly(x); } });
    });
  }, [['Business email', B()], ['Groups', `${B()}groups/`], [g ? g.address : 'New group']]);
}

// ---------- Signatures (462:3827) ----------
function signatures() {
  const d = dom(), s = { on: true, name: 'each', title: 'each', company: C.D.biz.find((b) => b.id === d.business_id)?.name || '', phone: '', website: d.domain, ndpa: false, apply_to: [], ...(d.signature || {}) };
  const ps = people(), all = !(s.apply_to || []).length;
  const prev = (x) => { const me = myBox() || ps[0] || {}; const nm = x.name === 'fixed' ? x.name_text : me.name || C.D.profile?.full_name || 'Your name'; const ti = x.title === 'fixed' ? x.title_text : me.title || ''; return `<div class="mx-sigp"><p>Thanks, I will send the invoice today.</p><div class="r">${x.logo || x.showlogo ? `<span class="lg1 s40">${esc(ini(x.company || d.domain))}</span>` : ''}<span><b>${esc(nm || '')}</b><small>${esc([ti, x.company].filter(Boolean).join(', '))}</small><small class="a">${esc([x.phone, x.website].filter(Boolean).join(' · '))}</small>${x.ndpa ? '<small>This email may contain confidential information. We handle personal data under the Nigeria Data Protection Act 2023.</small>' : ''}</span></div></div>`; };
  const opt = (k, v) => `<label class="k-field"><span>${k === 'name' ? 'Name' : 'Job title'}</span><span class="k-box"><select name="${k}"><option value="each"${v === 'each' ? ' selected' : ''}>From each mailbox</option><option value="fixed"${v === 'fixed' ? ' selected' : ''}>The same for everyone</option></select></span></label>`;
  const body = `<div class="two1"><form class="cd2" data-sg novalidate><div class="st2-bar"><b>Company signature</b>${toggle(s.on, 'aria-label="Use a company signature" data-son')}</div>
    <div class="f2">${opt('name', s.name)}${opt('title', s.title)}</div>
    <div class="f2" data-fixed>${field('Name for everyone', 'name_text', s.name_text || '', { attrs: 'maxlength="80"' })}${field('Job title for everyone', 'title_text', s.title_text || '', { attrs: 'maxlength="80"' })}</div>
    ${field('Company', 'company', s.company, { attrs: 'maxlength="120"' })}${field('Phone', 'phone', s.phone, { type: 'tel', attrs: 'maxlength="40"', ph: '+234 803 555 0192' })}${field('Website', 'website', s.website, { attrs: 'maxlength="120"' })}
    <div class="lr1"><span class="c"><b>Show company initials badge</b><small>A small square with your company’s initials</small></span>${toggle(s.logo || s.showlogo, 'aria-label="Show company badge" data-logo')}</div>
    <div class="lr1"><span class="c"><b>Add NDPA confidentiality line</b><small>A short note under Nigeria’s data protection law</small></span>${toggle(s.ndpa, 'aria-label="NDPA line" data-ndpa')}</div>
    <p class="q">Use it on</p><div class="k-tiles">${[['all', `All ${ps.length} mailboxes`], ['some', 'Choose mailboxes']].map(([k, t]) => `<label class="k-tile"><input type="radio" name="use" value="${k}"${(k === 'all') === all ? ' checked' : ''}>${t}</label>`).join('')}</div>
    <div class="mx-pick" data-some${all ? ' hidden' : ''}>${ps.map((p) => `<label class="mx-ck row"><input type="checkbox" name="to" value="${p.id}"${(s.apply_to || []).includes(p.id) ? ' checked' : ''}>${av(p.name || p.local, 28)}<span><b>${esc(p.name || p.local)}</b><small>${esc(p.address)}</small></span></label>`).join('')}</div>
    <div class="acts1"><span class="sp"></span><button class="k-btn secondary md" type="button" data-test>Send test to me</button><button class="k-btn brand md" type="submit" data-apply>Apply</button></div><p class="k-err" role="alert" data-err></p></form>
    <aside class="sd1"><div class="cd2"><small>Preview</small><div data-prev>${prev(s)}</div></div></aside></div>`;
  return frame('signatures', body, () => {
    const f = document.querySelector('[data-sg]'); flip(f);
    const read = () => ({ on: on(f, '[data-son]'), name: f.name.value, title: f.title.value, name_text: f.name_text.value, title_text: f.title_text.value, company: f.company.value, phone: f.phone.value, website: f.website.value, showlogo: on(f, '[data-logo]'), ndpa: on(f, '[data-ndpa]'), apply_to: f.querySelector('[name=use]:checked').value === 'some' ? [...f.querySelectorAll('[name=to]:checked')].map((x) => x.value) : [] });
    const paint = () => { const x = read(); f.querySelector('[data-fixed]').hidden = x.name !== 'fixed' && x.title !== 'fixed'; f.querySelector('[data-some]').hidden = f.querySelector('[name=use]:checked').value !== 'some'; f.closest('.two1').querySelector('[data-prev]').innerHTML = prev(x); f.querySelector('[data-apply]').textContent = `Apply to ${x.apply_to.length || ps.length} ${(x.apply_to.length || ps.length) === 1 ? 'mailbox' : 'mailboxes'}`; };
    paint(); f.addEventListener('input', paint); f.addEventListener('change', paint); f.addEventListener('click', () => setTimeout(paint));
    const save = async () => { const x = read(); if (x.apply_to.length === 0 && f.querySelector('[name=use]:checked').value === 'some') throw new Error('Choose at least one mailbox.'); const r = await fn('signature', { domain_id: d.id, signature: x }); d.signature = { ...r.signature, showlogo: x.showlogo }; };
    f.querySelector('[data-test]').addEventListener('click', (e) => busy(e.currentTarget, async () => { await save(); await fn('signature_test', { domain_id: d.id }); C.toast(`Test sent to ${C.D.user.email}.`); }));
    f.addEventListener('submit', (e) => { e.preventDefault(); busy(f.querySelector('[data-apply]'), async () => { await save(); C.toast('Signature saved. It goes on every email sent from Encirco.'); }); });
  });
}

// ---------- Import (462:4053) ----------
function importTab() {
  const src = new URLSearchParams(location.search).get('src') || 'gmail';
  const SRC = [['gmail', 'Gmail'], ['yahoo', 'Yahoo'], ['outlook', 'Outlook or Hotmail'], ['other', 'Another provider']];
  const boxes = people();
  const body = `<div class="cd2"><div class="st2-bar"><b>Bring your old emails</b>${tag('green', 'Free')}</div><p class="q">Where are they now?</p>
      <div class="mx-src">${SRC.map(([k, t]) => `<a class="k-ocard${k === src ? ' on' : ''}" href="${B()}import/?src=${k}" data-link aria-current="${k === src}">${ic(k === 'other' ? 'Globe' : 'Mail', 18)}<b>${t}</b></a>`).join('')}</div>
      <form class="f2" data-imp novalidate>${field(`Your ${SRC.find((s) => s[0] === src)[1]} address`, 'account', '', { type: 'email', attrs: 'required maxlength="120"', ph: src === 'yahoo' ? 'you@yahoo.com' : src === 'outlook' ? 'you@outlook.com' : 'you@gmail.com' })}<label class="k-field"><span>Into</span><span class="k-box"><select name="box">${boxes.map((b) => `<option value="${b.id}"${b.user_id === C.D.user.id ? ' selected' : ''}>${esc(b.address)}</option>`).join('')}</select></span></label><button class="k-btn brand md" type="submit">${ic('Plus', 16)}Add an account</button></form><p class="k-err" role="alert" data-err></p></div>
    <div class="cd2"><b>Imports</b>${M.imports.length ? M.imports.map((x) => { const b = M.boxes.find((m) => m.id === x.mailbox_id); const p = x.status === 'done' ? 100 : x.progress || 0; return `<div class="lr1"><span class="c"><b>${esc(x.account)}</b><small>into ${esc(b?.address || 'a mailbox')}</small></span><span class="mx-imp"><span class="mx-bar"><i style="width:${Math.max(p, 2)}%"></i></span><small>${x.status === 'done' ? `Done${x.total ? ` · ${Number(x.total).toLocaleString('en-NG')} emails` : ''}` : x.status === 'importing' ? `${p}%` : x.status === 'failed' ? esc(x.note || 'Queen will be in touch') : 'Waiting to start'}</small></span>${tag(x.status === 'done' ? 'green' : x.status === 'importing' ? 'blue' : x.status === 'failed' ? 'red' : 'grey', x.status === 'done' ? 'Done' : x.status === 'importing' ? 'Importing' : x.status === 'failed' ? 'Needs you' : 'Queued')}</div>`; }).join('') : '<p class="lead" style="margin:0">Nothing imported yet.</p>'}</div>
    ${note('Info', 'Imports copy your emails into Encirco. Your old inbox keeps working and nothing is deleted. Queen will ask you to approve access from your old account, on a short call or by email.')}`;
  return frame('import', body, () => {
    const f = document.querySelector('[data-imp]');
    f.addEventListener('submit', (e) => { e.preventDefault(); const er = document.querySelector('[data-err]'); er.textContent = ''; if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.account.value.trim())) { er.textContent = 'Enter the email address you are moving from.'; return; } busy(f.querySelector('[type=submit]'), async () => { await fn('import', { mailbox_id: f.box.value, source: src, account: f.account.value }); await refresh(); C.toast('Added. Queen starts the import and keeps you posted here.'); }); });
  });
}

// ---------- Domain (462:4274) and DNS records (417:2593) ----------
function domainTab() {
  const d = dom(), biz = C.D.biz.find((b) => b.id === d.business_id), f = C.D.filings.find((x) => x.id === d.filing_id);
  const body = `<div class="two1"><div class="cd2"><div class="st2-bar"><b style="font-size:18px">${esc(d.domain)}</b>${d.status === 'active' ? tag('green', 'Connected') : d.status === 'verifying' ? tag('blue', 'Checking') : tag('orange', 'Not connected')}</div><div>${dt(d.mode === 'own' ? 'Owned by you' : 'Registered', d.mode === 'own' ? 'Used for email only' : f?.status === 'approved' ? `${dmy(f.updated_at)}, with NiRA` : 'Queen is registering it')}${dt('Owner', esc(biz?.name || 'Your business'))}${dt('Mail connected', d.verified_at ? dmy(d.verified_at) : 'Not yet')}${dt('Last checked', d.checked_at ? dm(d.checked_at, true) : 'Not yet')}${d.mode === 'own' ? '' : dt('Renews', f?.status === 'approved' ? dmy(new Date(new Date(f.updated_at).setFullYear(new Date(f.updated_at).getFullYear() + 1)).toISOString()) : 'One year after registration')}</div>${note('Info', d.mode === 'own' ? 'You keep the domain where you bought it. We only use its email records.' : 'We remind you 30 days before the domain renews.')}</div>
    <div class="sd1"><div class="cd2"><b>Want a website on this domain?</b><p class="lead">Point it to Wix, Shopify or your own server. Email keeps working.</p>${btn('secondary', 'Ask Queen', `${C.BASE}support/new/?topic=email&s=${encodeURIComponent(`Connect a website to ${d.domain}`)}`)}</div><div class="cd2"><b>Add another domain</b><p class="lead">So both addresses reach the same people.</p>${btn('secondary', 'Ask Queen', `${C.BASE}support/new/?topic=email&s=${encodeURIComponent(`Add another domain next to ${d.domain}`)}`)}</div></div></div>`;
  return frame('domain', body);
}
// Where to add records at each DNS host, in their own words. Hosts add the domain to the name themselves.
const HOST_GUIDE = {
  whogohost: ['Sign in to your Whogohost client area', 'Open Domains, then My Domains, then Manage next to your domain', 'Choose DNS Management (or cPanel, then Zone Editor) and add each record below'],
  qservers: ['Sign in to your QServers client area', 'Open Domains, then Manage Domain, then DNS Management', 'Add each record below'],
  truehost: ['Sign in to your Truehost client area', 'Open Domains, choose your domain, then Manage DNS', 'Add each record below'],
  web4africa: ['Sign in to your Web4Africa client area', 'Open Domains, then Manage, then DNS Management', 'Add each record below'],
  domainking: ['Sign in to DomainKing', 'Open My Domains, choose your domain, then DNS Management', 'Add each record below'],
  smartweb: ['Sign in to your SmartWeb client area', 'Open Domains, then Manage DNS', 'Add each record below'],
  namecheap: ['Sign in to Namecheap and open Domain List', 'Click Manage next to your domain, then Advanced DNS', 'Add the TXT records under Host Records. Under Mail Settings choose Custom MX, then add the MX records'],
  godaddy: ['Sign in to GoDaddy and open My Products', 'Next to your domain, choose DNS', 'Click Add New Record for each record below'],
  hostinger: ['Sign in to hPanel and open Domains', 'Choose your domain, then DNS / Nameservers', 'Add each record below'],
  route53: ['Open Route 53 in the AWS console, then Hosted zones', 'Choose your domain', 'Click Create record for each record below'],
  google: ['Open Cloud DNS in the Google Cloud console', 'Choose your domain’s zone', 'Click Add standard for each record below'],
  vercel: ['Open your Vercel dashboard, then Domains', 'Choose your domain, then DNS Records', 'Add each record below'],
  wix: ['Open your Wix dashboard, then Domains', 'Next to your domain, choose Manage DNS records', 'Add each record below'],
  squarespace: ['Open Squarespace, then Domains', 'Choose your domain, then DNS', 'Add each record below under Custom records'],
  digitalocean: ['Open Networking, then Domains, in DigitalOcean', 'Choose your domain', 'Add each record below'],
  bluehost: ['Sign in to Bluehost and open Domains', 'Choose your domain, then DNS', 'Add each record below'],
};
const CF_TOKEN_URL = 'https://dash.cloudflare.com/profile/api-tokens?' + new URLSearchParams({ permissionGroupKeys: JSON.stringify([{ key: 'zone', type: 'read' }, { key: 'dns', type: 'edit' }]), accountId: '*', zoneId: 'all', name: 'Encirco email setup' }).toString();
const MOVE = { waiting: ['orange', 'Waiting for the switch'], mixed: ['blue', 'Moving: some mail still goes to the old provider'], done: ['green', 'Moved: all mail arrives here'], stalled: ['orange', 'Nothing has changed for 2 days'] };
function dnsTab() {
  const d = dom(), recs = d.records || [], dns = d.dns || {}, mv = d.move;
  const q = new URLSearchParams(location.search);
  const GROUP = { dkim: 'Signs your mail so it isn’t marked as spam', sending: 'Lets Encirco send for you', receiving: 'Brings your mail into Encirco', dmarc: 'Recommended: tells mail apps what to do with fakes' };
  const st = (x) => (x === 'verified' ? tag('green', 'Found') : x === 'optional' ? tag('grey', 'Optional') : x === 'failed' ? tag('red', 'Not found') : tag('orange', 'Waiting'));
  const host = (n) => (n === '@' || !n ? '@' : n);
  const need = recs.filter((r) => r.status !== 'optional'), found = need.filter((r) => r.status === 'verified').length;
  const cf = dns.host === 'cloudflare';
  const guide = HOST_GUIDE[dns.host];
  const connect = d.mode !== 'own' ? '' : d.status === 'active' ? '' : cf ? `<div class="cd2 mx-cf"><div class="st2-bar"><span class="k-ibox">${ic('Globe', 20)}</span><span class="c"><b>Your DNS is on Cloudflare</b><small>Sign in and we add the records for you. Nothing you already have is changed.</small></span></div>
      <div class="row"><button class="k-btn brand md" type="button" data-cf>Connect with Cloudflare</button><button class="k-btn ghost md" type="button" data-cftok>Use a token instead</button></div>
      <form class="mx-tokf" data-cftf hidden novalidate>${field('Cloudflare API token', 'tok', '', { type: 'password', attrs: 'autocomplete="off" spellcheck="false"', hint: `<a href="${esc(CF_TOKEN_URL)}" target="_blank" rel="noopener">Create one on Cloudflare</a> with Zone read and DNS edit. We use it once and don’t keep it.` })}<button class="k-btn secondary md" type="submit">Add the records</button></form></div>`
    : guide ? `<div class="cd2"><b>Add these records at ${esc(dns.host_name)}</b><ol class="ol1">${guide.map((g) => `<li>${esc(g)}</li>`).join('')}</ol><p class="lead" style="margin:0">Copy the Host exactly as shown: ${esc(dns.host_name)} adds .${esc(d.domain)} on its own.</p></div>`
      : `<div class="cd2"><b>Add these records where you manage ${esc(d.domain)}</b><p class="lead" style="margin:0">${dns.ns?.length ? `Your domain’s DNS is at ${esc(dns.ns[0])}. ` : ''}Sign in there, open DNS settings and add each record. Most providers add .${esc(d.domain)} to the Host on their own.</p>${btn('ghost', 'Ask Queen to do it with you', `${C.BASE}support/new/?topic=email&s=${encodeURIComponent(`Help me add the DNS records for ${d.domain}`)}`)}</div>`;
  const moving = d.mode === 'own' && (dns.provider || mv) && mv?.status !== 'done' ? `<div class="cd2"><div class="st2-bar"><span class="k-ibox">${ic('Mail', 20)}</span><span class="c"><b>${esc(d.domain)} gets email at ${esc(mv?.provider || dns.provider || 'another provider')} today</b><small>Move it without losing a message.</small></span>${mv ? tag(...(MOVE[mv.status] || MOVE.waiting)) : ''}</div>
      <ol class="ol1"><li>Make a mailbox here for every address people use today. ${people().length ? `You have ${people().map((m) => `${m.local}@`).join(', ')}.` : ''}</li><li>Bring old emails over from Import, if you want them.</li><li>At ${esc(dns.host_name || 'your DNS host')}, delete the old MX records${(mv?.servers || dns.provider_servers || []).length ? ` (${esc((mv?.servers || dns.provider_servers).join(', '))})` : ''} and add the MX record above.</li></ol>
      <div class="row">${mv ? `<button class="k-btn secondary md" type="button" data-mv="check">${ic('Refresh', 16)}Check the move</button><button class="k-btn ghost md" type="button" data-mv="cancel">Keep my old provider</button>` : `<button class="k-btn brand md" type="button" data-mv="start">I’m ready to move</button>`}</div>
      <p class="lead" style="margin:0">${mv ? 'We check public DNS every 10 minutes and tell you when all mail arrives here.' : 'When you’re ready, we watch the switch and tell you when it’s done.'}</p></div>` : mv?.status === 'done' ? `<div class="bnr info">${ic('Check circle', 20)}<span class="c"><b>Moved from ${esc(mv.provider || 'your old provider')}</b><small>All mail for ${esc(d.domain)} now arrives in Encirco.</small></span></div>` : '';
  const body = `${q.get('cf_error') ? `<div class="bnr warn">${ic('Alert', 20)}<span class="c"><b>Cloudflare didn’t finish</b><small>${q.get('cf_error') === 'denied' ? 'You cancelled on Cloudflare. Try again when you’re ready.' : 'Try again, or use a token instead.'}</small></span></div>` : ''}
    ${d.mode === 'own' ? `<p class="lead">${d.status === 'active' ? `${esc(d.domain)} is connected.` : `Connect ${esc(d.domain)} and your mail switches on by itself. We check every 10 minutes.`}</p>` : `<p class="lead">Queen adds these records for ${esc(d.domain)}. They’re here for reference.</p>`}
    ${connect}${moving}
    <div class="k-tool">${d.status === 'active' ? tag('green', 'All records found') : tag('orange', `${found} of ${need.length} found`)}<small class="lead" style="margin:0 8px">${d.checked_at ? `Checked ${dm(d.checked_at, true)}` : ''}</small><span class="sp"></span><button class="k-btn secondary md" type="button" data-check>${ic('Refresh', 16)}Check now</button></div>
    <div class="tb2 dns1" role="table"><div class="tr th" role="row"><span>Type</span><span>Host</span><span>Value</span><span>Status</span><span></span></div>${recs.map((r) => `<div class="tr" role="row"><span><b>${esc(r.type)}</b></span><span><code>${esc(host(r.name))}</code></span><span class="v"><code>${esc(r.value)}</code><small>${esc(GROUP[r.group] || '')}${r.priority != null ? ` · priority ${r.priority}` : ''}</small></span><span>${st(r.status)}</span><button class="k-ib" type="button" aria-label="Copy ${esc(r.type)} value" data-copy="${esc(r.value)}">${ic('Copy', 16)}</button></div>`).join('') || '<p class="em1">Records appear here in a moment.</p>'}</div>
    ${cf ? note('Info', 'Adding them by hand on Cloudflare? Set every record to DNS only (grey cloud).') : ''}
    ${note('Clock', 'Records can take up to 48 hours to spread, usually minutes.')}`;
  return frame('dns', body, () => {
    const r = document.querySelector('.mx');
    // Back from Cloudflare: read what was added.
    const state = q.get('cf');
    if (state && V.cfDone !== state) { V.cfDone = state; fn('cf_result', { domain_id: d.id, state }).then((x) => { Object.assign(d, x.domain); const n = x.result?.result?.cloudflare?.created?.length ?? x.result?.result?.records_total; C.toast(x.result?.status === 'done' ? `Cloudflare is connected${n ? `: ${n} records added` : ''}. We switch your mail on once they’re found.` : (x.result?.error || 'Cloudflare didn’t finish. Try again.')); history.replaceState(null, '', `${B()}dns/`); C.render(); }).catch((x) => C.toast(C.friendly(x))); }
    r.querySelector('[data-cf]')?.addEventListener('click', (e) => busy(e.currentTarget, async () => { const x = await fn('cf_connect', { domain_id: d.id }); location.href = x.url; }));
    r.querySelector('[data-cftok]')?.addEventListener('click', () => { const f = r.querySelector('[data-cftf]'); f.hidden = !f.hidden; if (!f.hidden) f.tok.focus(); });
    r.querySelector('[data-cftf]')?.addEventListener('submit', (e) => { e.preventDefault(); const f = e.currentTarget; if (!f.tok.value.trim()) { f.tok.focus(); return; } busy(f.querySelector('[type=submit]'), async () => { const x = await fn('cf_connect', { domain_id: d.id, api_token: f.tok.value }); f.tok.value = ''; Object.assign(d, x.domain); const n = x.cloudflare?.created?.length || 0; C.toast(n ? `${n} records added on Cloudflare.` : 'The records were already there.'); C.render(); }); });
    r.querySelectorAll('[data-mv]').forEach((b) => b.addEventListener('click', () => busy(b, async () => { const x = await fn('move', { domain_id: d.id, step: b.dataset.mv }); Object.assign(d, x.domain || {}, { move: x.move }); C.toast(b.dataset.mv === 'start' ? 'We’re watching for the switch.' : b.dataset.mv === 'cancel' ? `Kept. Put back ${(x.restore || []).join(', ') || 'your old MX records'} if you removed them.` : (MOVE[x.move?.status] || MOVE.waiting)[1] + '.'); C.render(); })));
    r.querySelector('[data-check]')?.addEventListener('click', (e) => busy(e.currentTarget, async () => { const [x] = await Promise.all([fn('verify', { domain_id: d.id }), d.mode === 'own' ? fn('dns_host', { domain_id: d.id }).then((y) => { d.dns = y.dns; }).catch(() => {}) : null]); Object.assign(d, x.domain); C.toast(x.domain.status === 'active' ? 'All records found. Your mail is on.' : 'Not everything is there yet. We keep checking.'); C.render(); }));
    r.querySelectorAll('[data-copy]').forEach((b) => b.addEventListener('click', async () => { try { await navigator.clipboard.writeText(b.dataset.copy); C.toast('Copied.'); } catch { C.toast('Copy did not work. Select the value and copy it.'); } }));
  });
}

// ---------- Billing (462:4514, 462:4737) ----------
function billingTab() {
  const n = count(), d = dom(), extra = Math.max(0, n.used - allow());
  const body = `<div class="two1"><div class="cd2"><div class="st2-bar"><b style="font-size:18px">${allow() ? `${C.plan().name} plan` : 'Pay as you go'}</b>${btn('secondary', 'Change plan', `${C.BASE}settings/billing/plans/`)}</div><div>${dt('Mailboxes', `${n.used} of ${n.total || n.used}${allow() ? `, ${allow()} included` : ''}`)}${dt('Paid mailboxes', extra ? `${extra} × ₦4,500 a month${d.billing === 'yearly' ? ', billed yearly with 15% off' : ''}` : 'None')}${dt('Groups and extra addresses', 'Free')}${dt('Storage', '30 GB a mailbox')}${dt('Billing', d.billing === 'monthly' ? 'Monthly' : 'Yearly, 15% off')}</div></div>
    <div class="sd1"><div class="cd2"><b>Need more mailboxes?</b><p class="lead">Each extra mailbox is ₦4,500 a month. Queen confirms the prorated charge before adding it.</p>${btn('secondary', 'Ask Queen', `${C.BASE}support/new/?topic=email&s=${encodeURIComponent(`Add mailboxes to ${d.domain}`)}`)}</div>${allow() < 20 ? `<div class="cd2"><b>${allow() ? 'Scale includes 20 mailboxes' : 'Growth includes 2 mailboxes'}</b><p class="lead">${allow() ? 'Plus 20% off every filing and 10 team members.' : 'Plus 10% off every filing, and we file your annual returns. ₦10,000 a month, or ₦8,000 a month billed yearly.'}</p>${btn('brand', 'Upgrade', `${C.BASE}upgrade/`)}</div>` : ''}</div></div>`;
  return frame('billing', body);
}

// ---------- Setup: progress, phone and computer (462:4976, 417:2850) ----------
function setupTab() {
  const d = dom(), f = C.D.filings.find((x) => x.id === d.filing_id), me = myBox();
  const recs = (d.records || []).filter((r) => r.status !== 'optional');
  const st = [['done', 'Order', f?.amount_ngn ? `${N(f.amount_ngn)} paid` : 'Covered by your plan'], ['done', d.mode === 'own' ? 'Domain added' : 'Domain', d.domain],
    [d.status === 'active' ? 'done' : 'now', 'DNS records found', d.status === 'active' ? 'Mail is flowing' : `${recs.filter((r) => r.status === 'verified').length} of ${recs.length} found. We keep checking.`],
    [d.status === 'active' ? 'done' : 'wait', 'Mailboxes ready', people().map((m) => `${m.local}@`).join(', ')]];
  const invitees = people().filter((m) => !m.user_id);
  const pw = V.pw;
  const body = `${d.status === 'active' ? '' : `<div class="cd2"><b style="font-size:18px">We are setting up ${esc(d.domain)}</b><div class="tl1">${st.map(([s, t, sub]) => `<div class="${s}">${ic(s === 'done' ? 'Check circle' : s === 'now' ? 'Spinner' : 'Clock', 20)}<span><b>${esc(t)}</b><small>${esc(sub)}</small></span></div>`).join('')}</div>${isOwner() ? btn('brand', 'See DNS records', `${B()}dns/`) : ''}</div>`}
    <div class="two1"><div class="k-stack"><div class="cd2"><div class="st2-bar"><b>On your phone</b>${tag('green', 'Easiest')}</div><ol class="ol1"><li>Open the Gmail, Outlook or Mail app and choose Add account, then Other or IMAP</li><li>Enter ${esc(me?.address || 'your new address')} and the password you make below</li><li>Use the settings in the next box if the app asks</li></ol></div>
      <div class="cd2"><b>Outlook, Apple Mail or another app</b>${[['Incoming (IMAP)', 'imap.delivrie.io · port 993 · SSL'], ['Outgoing (SMTP)', 'smtp.delivrie.io · port 465 · SSL'], ['Username', me?.address || 'Your full email address']].map(([k, v]) => `<div class="lr1"><span class="c"><b>${k}</b><small>${esc(v)}</small></span><button class="k-btn ghost sm" type="button" data-copy="${esc(v.split(' · ')[0])}">${ic('Copy', 16)}Copy</button></div>`).join('')}
        <div class="lr1"><span class="c"><b>Password</b><small>${pw ? '<code class="mx-pw">' + esc(pw) + '</code> Copy it now: it is shown once.' : me?.app_password_at ? `Made on ${dmy(me.app_password_at)}. A new one stops the old one.` : 'A password just for mail apps, not your Encirco sign in.'}</small></span>${pw ? `<button class="k-btn ghost sm" type="button" data-copy="${esc(pw)}">${ic('Copy', 16)}Copy</button>` : me ? `<button class="k-btn secondary sm" type="button" data-pw${d.status === 'active' ? '' : ' disabled'}>${me.app_password_at ? 'Make a new password' : 'Make a password'}</button>` : ''}</div>
        ${note('Info', 'Mail apps show your last 30 days of email. Everything older stays here in Encirco, searchable.')}</div></div>
      <aside class="sd1">${isOwner() ? `<div class="cd2"><b>Send login details to your team</b><p class="lead" style="margin:0">Each person gets a link to open their mailbox in Encirco.</p><div class="mx-pick">${invitees.map((m) => `<label class="mx-ck row"><input type="checkbox" name="inv" value="${m.id}"${m.recovery_email ? ' checked' : ' disabled'}>${av(m.name || m.local, 28)}<span><b>${esc(m.name || m.local)}</b><small>${esc(m.recovery_email || 'Add a recovery email on their page')}</small></span></label>`).join('') || '<p class="lead" style="margin:0">Everyone has opened their mailbox.</p>'}</div>${invitees.length ? `<button class="k-btn brand md block" type="button" data-send>${ic('Send', 16)}Send</button>` : ''}</div>` : ''}${hand()}</aside></div>`;
  return frame('setup', body, () => {
    const r = document.querySelector('.mx');
    const sendB = r.querySelector('[data-send]');
    const cnt = () => { if (sendB) { const n = r.querySelectorAll('[name=inv]:checked').length; sendB.innerHTML = `${ic('Send', 16)}Send to ${n} ${n === 1 ? 'person' : 'people'}`; sendB.disabled = !n; } };
    cnt(); r.addEventListener('change', cnt);
    sendB?.addEventListener('click', () => busy(sendB, async () => { const ids = [...r.querySelectorAll('[name=inv]:checked')].map((x) => x.value); const x = await fn('invite', { ids }); C.toast(`Sent to ${x.sent} ${x.sent === 1 ? 'person' : 'people'}.`); }));
    r.querySelector('[data-pw]')?.addEventListener('click', (e) => busy(e.currentTarget, async () => { const x = await fn('app_password', { id: me.id }); V.pw = x.password; me.app_password_at = new Date().toISOString(); C.render(); }));
    r.querySelectorAll('[data-copy]').forEach((b) => b.addEventListener('click', async () => { try { await navigator.clipboard.writeText(b.dataset.copy); C.toast('Copied.'); } catch { C.toast('Copy did not work. Select it and copy.'); } }));
  });
}
